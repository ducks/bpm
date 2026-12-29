use crate::model::{Outcome, Status::*, Worker};
use serde::Deserialize;
use std::{
    io::Read,
    path::Path,
    process::{Command, Stdio},
    sync::atomic::{AtomicU64, Ordering},
    thread,
    time::{Duration, Instant},
};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Runtime {
    clang: String,
    core: String,
    closure: Vec<String>,
}

impl Runtime {
    pub fn valid(&self) -> bool {
        self.closure.len() <= 128
            && self.closure.contains(&self.clang)
            && self.closure.contains(&self.core)
            && self.closure.iter().all(|p| {
                p.strip_prefix("/nix/store/").is_some_and(|s| {
                    s.len() > 33
                        && s.bytes()
                            .all(|b| b.is_ascii_alphanumeric() || b"._+-".contains(&b))
                })
            })
    }
}

fn docker() -> Command {
    let mut c =
        Command::new(std::env::var_os("PULSE_DOCKER").unwrap_or_else(|| "/usr/bin/docker".into()));
    c.env_clear()
        .env("HOME", "/nonexistent")
        .env("DOCKER_HOST", "unix:///var/run/docker.sock")
        .stdin(Stdio::null());
    c
}

fn drain(mut reader: impl Read + Send + 'static) -> thread::JoinHandle<Vec<u8>> {
    thread::spawn(move || {
        let mut bytes = Vec::new();
        let _ = reader.by_ref().take(8192).read_to_end(&mut bytes);
        let _ = std::io::copy(&mut reader, &mut std::io::sink());
        bytes
    })
}

fn cleanup(name: &str) {
    if let Ok(mut child) = docker()
        .args(["rm", "-f", name])
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
    {
        for _ in 0..50 {
            if matches!(child.try_wait(), Ok(Some(_))) {
                return;
            }
            thread::sleep(Duration::from_millis(100));
        }
        let _ = child.kill();
        let _ = child.wait();
    }
}

static NEXT: AtomicU64 = AtomicU64::new(0);
impl Runtime {
    fn phase(&self, w: &Worker, dir: &Path, phase: &str, budget: Duration) -> Outcome {
        let name = format!(
            "blood-pulse-{}-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        );
        let mut cmd = docker();
        cmd.args([
            "run",
            "--name",
            &name,
            "--rm",
            "--pull=never",
            "--platform=linux/amd64",
            "--network=none",
            "--read-only",
            "--cap-drop=ALL",
            "--security-opt=no-new-privileges",
            "--user=65532:65532",
            "--pids-limit=96",
            "--memory=1g",
            "--memory-swap=1g",
            "--cpus=2",
            "--ulimit=nofile=256:256",
            "--ulimit=core=0",
            "--log-driver=none",
            "--tmpfs",
            "/tmp:exec,nosuid,nodev,size=640m,mode=1777",
            "--workdir=/src",
            "--entrypoint=/blood",
        ]);
        for path in &self.closure {
            cmd.args([
                "--mount",
                &format!("type=bind,src={path},dst={path},readonly"),
            ]);
        }
        cmd.args([
            "--mount",
            &format!("type=bind,src={},dst=/src,readonly", dir.display()),
        ]);
        for s in [
            "HOME=/tmp",
            "LD_LIBRARY_PATH=/lib",
            "BLOOD_DB=/tmp/db",
            "BLOOD_CACHE_DIR=/tmp/cache",
            "BLOOD_OFFLINE=1",
            "BLOOD_TOOLCHAIN_AUTO=0",
            "BLOOD_TOOLCHAIN=local",
            "BLOOD_CALLS=off",
            &format!("BLOOD_CC={}/bin/clang", self.clang),
            &format!("PATH={}/bin:{}/bin", self.clang, self.core),
        ] {
            cmd.args(["-e", s]);
        }
        cmd.arg(&w.image).arg(phase);
        if phase == "build" {
            cmd.args(["-o", "/tmp/program"]);
        }
        let unavailable = || (RunnerUnavailable, "worker-unavailable".into());
        let Ok(mut child) = cmd.stdout(Stdio::piped()).stderr(Stdio::piped()).spawn() else {
            return unavailable();
        };
        let out = drain(child.stdout.take().unwrap());
        let err = drain(child.stderr.take().unwrap());
        let start = Instant::now();
        let status = loop {
            match child.try_wait() {
                Ok(Some(s)) => break s,
                Ok(None) if start.elapsed() < budget => thread::sleep(Duration::from_millis(40)),
                other => {
                    let _ = child.kill();
                    let _ = child.wait();
                    cleanup(&name);
                    return if other.is_ok() {
                        (Timeout, phase.trim_start_matches('-').into())
                    } else {
                        unavailable()
                    };
                }
            }
        };
        let stdout = String::from_utf8_lossy(&out.join().unwrap_or_default()).into_owned();
        let stderr = String::from_utf8_lossy(&err.join().unwrap_or_default()).into_owned();
        if phase == "--version" {
            return if status.success() && stdout.starts_with(&format!("blood {} ", w.toolchain)) {
                (Passed, "version".into())
            } else {
                unavailable()
            };
        }
        if status.success() {
            return (Passed, phase.into());
        }
        if status.code() != Some(1)
            || [
                "could not start clang",
                "No space left",
                "I/O fault",
                "Permission denied",
            ]
            .iter()
            .any(|s| stderr.contains(s) || stdout.contains(s))
        {
            return unavailable();
        }
        let reason = if stderr.contains("rejected trait_impl") {
            "trait_impl"
        } else {
            phase
        };
        (
            if phase != "test" {
                BuildFailure
            } else {
                TestFailure
            },
            reason.into(),
        )
    }

    pub fn probe(&self, w: &Worker, smoke: &Path, budget: Duration) -> Outcome {
        if !supported(&w.architecture) {
            return (UnsupportedPlatform, "hardware".into());
        }
        for phase in ["--version", "build", "test"] {
            let result = self.phase(w, smoke, phase, budget);
            if result.0 == Timeout {
                return result;
            }
            if result.0 != Passed {
                return (
                    RunnerUnavailable,
                    format!("preflight-{}", phase.trim_start_matches('-')),
                );
            }
        }
        (Passed, "ready".into())
    }

    pub fn run(&self, w: &Worker, source: &Path, budget: Duration, executable: bool) -> Outcome {
        let result = self.phase(
            w,
            source,
            if executable { "build" } else { "check" },
            budget,
        );
        if result.0 != Passed {
            return result;
        }
        let result = self.phase(w, source, "test", budget);
        if !executable && result.0 == Passed {
            (Passed, "check-test".into())
        } else {
            result
        }
    }
}

fn supported(arch: &str) -> bool {
    #[cfg(all(target_os = "linux", target_arch = "x86_64"))]
    {
        arch == "x86_64-linux"
            && std::is_x86_feature_detected!("avx2")
            && std::is_x86_feature_detected!("bmi1")
            && std::is_x86_feature_detected!("lzcnt")
            && std::is_x86_feature_detected!("f16c")
            && std::is_x86_feature_detected!("bmi2")
            && std::is_x86_feature_detected!("fma")
    }
    #[cfg(not(all(target_os = "linux", target_arch = "x86_64")))]
    {
        let _ = arch;
        false
    }
}
