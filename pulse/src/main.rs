use std::os::unix::fs::PermissionsExt;
mod docker;
mod model;
use docker::Runtime;
use model::*;
use serde::Deserialize;
use std::{
    fs,
    io::{Read, Write},
    path::Path,
    process::Command,
    time::{Duration, Instant, SystemTime, UNIX_EPOCH},
};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;

fn input(path: &str) -> Result<Vec<u8>> {
    let mut data = vec![];
    fs::File::open(path)?.take(131073).read_to_end(&mut data)?;
    if data.len() > 131072 {
        return Err("input exceeds 128 KiB".into());
    }
    Ok(data)
}

#[derive(Deserialize)]
struct Install {
    data: Payload,
}
#[derive(Deserialize)]
struct Payload {
    releases: Vec<Package>,
}
#[derive(Deserialize)]
struct Package {
    repository: String,
    name: String,
    version: String,
    revision: String,
    hash: String,
    caps: String,
}

fn install(plan: &Plan, index: &str, cache: &str, dest: &Path) -> Result<(Package, bool)> {
    let bpm = std::env::var_os("PULSE_BPM")
        .ok_or("set PULSE_BPM to the trusted absolute bpm executable")?;
    if !Path::new(&bpm).is_absolute() {
        return Err("absolute PULSE_BPM required".into());
    }
    let out = Command::new(&bpm)
        .env_clear()
        .args([
            "install",
            "--offline",
            "--json",
            "--release",
            &plan.release,
            "--index",
            index,
            "--cache",
            cache,
            "--output",
        ])
        .arg(dest)
        .output()?;
    if !out.status.success() {
        return Err("BPM refused cached source".into());
    }
    let pkg = serde_json::from_slice::<Install>(&out.stdout)?
        .data
        .releases
        .pop()
        .ok_or("missing release")?;
    if pkg.repository != plan.repository
        || pkg.revision != plan.revision
        || pkg.hash != plan.hash
        || plan.release != format!("{}@{}", pkg.name, pkg.version)
    {
        return Err("opt-in pin mismatch".into());
    }
    // Blood requires an entry for executable builds. Ask BPM for the declaration
    // rather than parsing the manifest again in the monitoring service.
    let info = Command::new(bpm)
        .env_clear()
        .args(["info", "--json", "--project"])
        .arg(dest)
        .output()?;
    if !info.status.success() {
        return Err("incomplete package metadata".into());
    }
    let document: serde_json::Value = serde_json::from_slice(&info.stdout)?;
    let facts = document["data"]["facts"]
        .as_array()
        .ok_or("missing manifest facts")?;
    Ok((pkg, facts.iter().any(|f| f["kind"] == "entry")))
}

fn main() -> Result<()> {
    if std::env::var_os("PULSE_DOCKER").is_some_and(|p| !Path::new(&p).is_absolute()) {
        return Err("absolute PULSE_DOCKER required".into());
    }
    let args: Vec<_> = std::env::args().skip(1).collect();
    if !matches!(args.len(), 5 | 6) {
        return Err("usage: blood-pulse PLAN RUNTIME INDEX CACHE NEW_REPORT [PRIOR_REPORT]".into());
    }
    let plan: Plan = serde_json::from_slice(&input(&args[0])?)?;
    if !plan.valid() {
        return Err(
            "require opt-in, immutable pins and one previous/current pair per target".into(),
        );
    }
    let bytes = input(&args[1])?;
    let runtime: Runtime = serde_json::from_slice(&bytes)?;
    if !runtime.valid() {
        return Err("invalid Nix runtime".into());
    }
    let fingerprint = blake3::hash(&bytes).to_hex().to_string();
    let output = Path::new(&args[4]);
    if output.try_exists()? {
        return Err("report already exists".into());
    }
    let tmp = tempfile::Builder::new()
        .prefix("pulse-")
        .tempdir_in("/tmp")?;
    let source = tmp.path().join("source");
    let (pkg, executable) = install(&plan, &args[2], &args[3], &source)?;
    // Private parent stays 0700. The container UID can traverse only the read-only bind.
    fs::set_permissions(tmp.path(), fs::Permissions::from_mode(0o700))?;
    fs::set_permissions(&source, fs::Permissions::from_mode(0o755))?;
    for f in fs::read_dir(&source)? {
        fs::set_permissions(f?.path(), fs::Permissions::from_mode(0o444))?;
    }
    let mut report = Report {
        schema: 1,
        producer: concat!("blood-pulse-", env!("CARGO_PKG_VERSION")).into(),
        observed_at: 0,
        repository: pkg.repository,
        package: pkg.name,
        version: pkg.version,
        revision: pkg.revision,
        source: pkg.hash,
        runtime: fingerprint,
        caps: pkg.caps,
        prior: String::new(),
        added: String::new(),
        removed: String::new(),
        observations: vec![],
    };
    let prior = if let Some(path) = args.get(5) {
        let raw = input(path)?;
        let prev: Report = serde_json::from_slice(&raw)?;
        if prev.schema != 1
            || prev.repository != report.repository
            || prev.package != report.package
            || prev.producer != report.producer
            || prev.observed_at > SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs()
        {
            return Err("incompatible history".into());
        }
        report.prior = blake3::hash(&raw).to_hex().to_string();
        report.added = delta(&report.caps, &prev.caps);
        report.removed = delta(&prev.caps, &report.caps);
        Some(prev)
    } else {
        None
    };
    let smoke = tmp.path().join("smoke");
    fs::create_dir(&smoke)?;
    fs::write(
        smoke.join("package.blood"),
        "Package { name: \"probe\", entry: \"probe.main\", caps: [] }\n",
    )?;
    fs::write(
        smoke.join("main.blood"),
        "namespace probe\npub fn main() -> u8 { 0 }\ntest \"probe\" { assert main() == 0 }\n",
    )?;
    fs::set_permissions(&smoke, fs::Permissions::from_mode(0o755))?;
    for f in fs::read_dir(&smoke)? {
        fs::set_permissions(f?.path(), fs::Permissions::from_mode(0o444))?;
    }
    let budget = Duration::from_secs(plan.timeout_seconds);
    for worker in plan.workers {
        let probe = runtime.probe(&worker, &smoke, budget);
        let start = Instant::now();
        let (status, reason, attempts) = if probe.0 == Status::Passed {
            confirm(|| runtime.run(&worker, &source, budget, executable))
        } else {
            (probe.0, probe.1, 0)
        };
        report.observations.push(Observation {
            role: worker.role,
            architecture: worker.architecture,
            toolchain: worker.toolchain,
            image: worker.image,
            status,
            reason,
            attempts,
            elapsed_ms: start.elapsed().as_millis() as u64,
            change: String::new(),
            recovery: false,
        });
    }
    classify(&mut report.observations, prior.as_ref(), &report.runtime);
    report.observed_at = SystemTime::now().duration_since(UNIX_EPOCH)?.as_secs();
    let mut file = tempfile::NamedTempFile::new_in(output.parent().unwrap_or(Path::new(".")))?;
    serde_json::to_writer(&mut file, &report)?;
    writeln!(file)?;
    file.as_file().sync_all()?;
    file.persist_noclobber(output)?;
    Ok(())
}
