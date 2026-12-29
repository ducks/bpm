use serde::{Deserialize, Serialize};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Plan {
    pub schema: u32,
    pub opt_in: bool,
    pub repository: String,
    pub release: String,
    pub revision: String,
    pub hash: String,
    pub timeout_seconds: u64,
    pub workers: Vec<Worker>,
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Worker {
    pub role: String,
    pub architecture: String,
    pub toolchain: String,
    pub image: String,
}

pub fn hex(s: &str, len: usize) -> bool {
    s.len() == len
        && s.bytes()
            .all(|b| b.is_ascii_hexdigit() && !b.is_ascii_uppercase())
}

impl Plan {
    pub fn valid(&self) -> bool {
        let label = |s: &str| {
            !s.is_empty()
                && s.len() <= 80
                && s.bytes()
                    .all(|b| b.is_ascii_alphanumeric() || b"._-".contains(&b))
        };
        self.schema == 1
            && self.opt_in
            && hex(&self.revision, 40)
            && self
                .hash
                .strip_prefix("blake3:")
                .is_some_and(|x| hex(x, 64))
            && (1..=300).contains(&self.timeout_seconds)
            && (2..=12).contains(&self.workers.len())
            && self.workers.iter().all(|w| {
                label(&w.toolchain)
                    && label(&w.architecture)
                    && matches!(w.role.as_str(), "previous" | "current" | "development")
                    && w.image.strip_prefix("sha256:").is_some_and(|x| hex(x, 64))
                    && ["previous", "current", "development"].iter().all(|role| {
                        let n = self
                            .workers
                            .iter()
                            .filter(|x| x.architecture == w.architecture && x.role == *role)
                            .count();
                        n == 1 || (*role == "development" && n == 0)
                    })
            })
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug, Deserialize, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Status {
    Passed,
    BuildFailure,
    TestFailure,
    UnsupportedPlatform,
    RunnerUnavailable,
    Timeout,
    Inconsistent,
}

impl Status {
    pub fn failed(self) -> bool {
        matches!(self, Self::BuildFailure | Self::TestFailure)
    }
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Observation {
    pub role: String,
    pub architecture: String,
    pub toolchain: String,
    pub image: String,
    pub status: Status,
    pub reason: String,
    pub attempts: u32,
    pub elapsed_ms: u64,
    pub change: String,
    pub recovery: bool,
}

#[derive(Serialize, Deserialize)]
#[serde(deny_unknown_fields)]
pub struct Report {
    pub schema: u32,
    pub producer: String,
    pub observed_at: u64,
    pub repository: String,
    pub package: String,
    pub version: String,
    pub revision: String,
    pub source: String,
    pub runtime: String,
    pub caps: String,
    pub prior: String,
    pub added: String,
    pub removed: String,
    pub observations: Vec<Observation>,
}

pub type Outcome = (Status, String);

// Never promote infrastructure trouble or a non-repeating failure to a regression.
pub fn confirm(mut run: impl FnMut() -> Outcome) -> (Status, String, u32) {
    let first = run();
    if !first.0.failed() {
        return (first.0, first.1, 1);
    }
    let second = run();
    if first == second {
        (first.0, first.1, 2)
    } else if second.0.failed() || second.0 == Status::Passed {
        (Status::Inconsistent, "did-not-repeat".into(), 2)
    } else {
        (second.0, second.1, 2)
    }
}

pub fn classify(rows: &mut [Observation], prior: Option<&Report>, runtime: &str) {
    for i in 0..rows.len() {
        let row = &rows[i];
        let baseline = rows
            .iter()
            .find(|x| x.architecture == row.architecture && x.role == "previous")
            .unwrap();
        let recovered = prior.is_some_and(|p| {
            p.runtime == runtime
                && row.status == Status::Passed
                && p.observations.iter().any(|x| {
                    x.image == row.image
                        && x.architecture == row.architecture
                        && x.toolchain == row.toolchain
                        && x.status.failed()
                        && x.attempts == 2
                })
        });
        let change = if row.role == "previous" {
            "baseline"
        } else if baseline.status != Status::Passed || row.image == baseline.image {
            "inconclusive"
        } else if row.status.failed() && row.attempts == 2 {
            "regression"
        } else if row.status == Status::Passed {
            "compatible"
        } else {
            "inconclusive"
        };
        rows[i].change = change.into();
        rows[i].recovery = recovered;
    }
}

pub fn delta(a: &str, b: &str) -> String {
    a.split(',')
        .filter(|x| *x != "[]" && !b.split(',').any(|y| y == *x))
        .collect::<Vec<_>>()
        .join(",")
}

#[cfg(test)]
mod tests {
    use super::*;
    use Status::*;

    #[test]
    fn retries_failures_only() {
        for status in [Passed, RunnerUnavailable, UnsupportedPlatform, Timeout] {
            assert_eq!(confirm(|| (status, "probe".into())).2, 1);
        }
        for status in [BuildFailure, TestFailure] {
            assert_eq!(
                confirm(|| (status, "failure".into())),
                (status, "failure".into(), 2)
            );
        }
    }

    #[test]
    fn changed_failure_or_flake_is_inconclusive() {
        for second in [Passed, TestFailure, RunnerUnavailable, Timeout] {
            let mut runs = [BuildFailure, second].into_iter();
            let (result, _, count) = confirm(|| (runs.next().unwrap(), "reason".into()));
            assert_eq!(count, 2);
            assert!(!result.failed());
        }
    }

    #[test]
    fn pinned_comparison_and_recovery() {
        let mut p: Report =
            serde_json::from_str(include_str!("../fixtures/pulse-regression.json")).unwrap();
        classify(&mut p.observations, None, &p.runtime);
        assert_eq!(p.observations[1].change, "regression");
        assert_eq!(p.observations[2].change, "inconclusive");
        let mut next: Report =
            serde_json::from_str(include_str!("../fixtures/pulse-recovery.json")).unwrap();
        next.observations[1].elapsed_ms = u64::MAX;
        classify(&mut next.observations, Some(&p), &next.runtime);
        assert_eq!(next.observations[1].change, "compatible");
        assert!(next.observations[1].recovery);
        classify(&mut next.observations, Some(&p), "different-runtime");
        assert!(!next.observations[1].recovery);
        p.observations[0].status = RunnerUnavailable;
        classify(&mut p.observations, None, &p.runtime);
        assert_eq!(p.observations[1].change, "inconclusive");
    }

    #[test]
    fn declaration_drift_is_directional() {
        assert_eq!(delta(".Fs,.Net", ".Fs"), ".Net");
        assert_eq!(delta("[]", ".Fs"), "");
        assert_eq!(delta(".Fs", "[]"), ".Fs");
    }

    #[test]
    fn requires_consent_and_pinned_matrix() {
        let mut plan: Plan = serde_json::from_str(include_str!("../example.plan.json")).unwrap();
        assert!(plan.valid());
        plan.opt_in = false;
        assert!(!plan.valid());
        plan.opt_in = true;
        plan.workers[1].image = "latest".into();
        assert!(!plan.valid());
    }
}
