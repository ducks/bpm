# Roadmap

## Milestone 2 — Blood Bank

Implemented on feature/milestone-2. See README.md for pinned offline discovery and the two-member native workspace edit workflow.

Build community discovery through a Git-backed metadata index. Recheck upstream registry plans and third-party source support before defining the format. Favor upstream-compatible references and a static, versioned index. Record immutable source identity, package paths, license, maintainers, documentation, toolchain observations and capability evidence. Reject ambiguous names and unverifiable metadata. Separate publisher assertions from independent observations.

Add local-index search, package information, capability filters and outdated checks where meaningful. Add and remove should delegate to the verified native toolchain with a reviewable proposed change and explicit approval for grants. If arbitrary external sources are unsupported, ship discovery with a clear limitation. Never invent a second package ecosystem solely to bypass upstream constraints.

**Exit test:** A clean checkout can search a pinned index offline, inspect an entry, preview a supported addition and reconcile the resulting native metadata. Unknown authority never passes a capability-free filter.

## Milestone 3 — Circulation

Implemented locally on feature/milestone-3. See docs/circulation.md for the reviewed Git import, index and offline source installation workflow. Milestone 2 discovery remains separate.

Introduce a reviewed submission and distribution workflow. Begin with pull-request metadata submissions, a local validator, immutable revision checks, source integrity verification, release history, yanking policy and static documentation. Define ownership, collision handling, update provenance and recovery before considering hosted publishing. No arbitrary build execution in metadata review.

Investigate native offline fetching and caching first. Use established integrity tooling. Bound downloads and extraction, protect paths, cache immutably and expose explicit cleanup. Keep publishing opt-in. Never overwrite a released version silently.

**Exit test:** Submit a fixture locally, validate it, create a deterministic index, fetch a pinned approved source, detect a modified artifact and reproduce an offline installation or document the upstream blocker.

## Milestone 4 — Pulse

Implemented as an optional Rust service and offline Blood client. See docs/pulse.md for the supported x86_64 Linux worker and replayable evidence.

Design Pulse as a separate Rust monitoring service with Blood as its first ecosystem. Keep BPM functional when Pulse is down. Exchange versioned static reports before adding an API. Use opt-in repositories and disposable isolated workers with restricted networking, resource budgets, no ambient credentials and immutable inputs. Treat source builds as untrusted execution. A temporary directory alone provides no isolation.

Compare previous, current and explicitly selected development toolchains across verified hardware targets. Distinguish build failure, test failure, unsupported platform, unavailable runner, timeout and stale evidence. Track capability drift and recovery. Confirm a regression with a fresh run before reporting it. Keep benchmark noise distinct from broken compatibility.

Add bpm pulse and an upgrade preview consuming cached observations. Include toolchain, architecture, package revision, observation time and report provenance. Scrapyard workers are optional.

**Exit test:** A previously passing package fails under a second toolchain, the report identifies the changed condition, BPM exposes it offline and a missing worker never becomes a package failure.

## Milestone 5 — Universal Donor

Implemented in the offline equivalent command. See docs/donor.md for the Bloodwork ranks example and evidence limits.

Use portable evidence from rewrite-in-blood and Bloodwork to search for replacements by behavior. Add commands such as bpm equivalent --from rust serde_json and bpm equivalent --from python requests. Match operations, input domains, error behavior, platform, target revision and evidence freshness. Package name similarity is only a discovery hint.

Report supported subsets, known incompatibilities, untested properties and the smallest useful verification step. Permit retaining the original. Keep cross-project data optional and support offline, schema-validated imports. Never execute commands embedded in imported evidence.

**Exit test:** Demonstrate one bounded, verified substitution and one superficially similar candidate rejected because it misses a required property. Replacing a compiler or evidence scope must invalidate an unsupported recommendation.

---

## Milestone 6 — Complete Blood Count

Local implementation and baseline in docs/blood-count.md. Survey freezes a manifest inventory, compares optional native observations and produces a validated local website export. The baseline covers the pinned first-party catalog. No publication, historical trend or community-wide coverage claim.

## Milestone 7 — Bedside Monitor

Implemented locally in site/. The static site pairs a reversible monitor demo with a separate dated Blood Count catalog. See site/README.md for build and verification. Publication and DNS remain with the owner.

## Milestone 8 — First Pulse

Local release rehearsal, independent library observations, graph witnesses, dated comparisons and separate synthetic stress reports. See docs/first-pulse.md. Compiler comparisons remain conditional on matching identities and test inputs.

## Milestone 9 — Public launch and reliability

HTTPS is enforced on bpm.getmoist.dev and the HTTP redirect has been verified. All four pinned workspaces passed on Blood 0.0.23. The compatibility table verifies the reviewed 0.0.22 identity pair and retains the git workspace load failure. The original evidence replayed successfully. The refreshed local candidate passed the release checks.

**Exit test** — The homepage and research report load with certificate verification enabled. All four Blood 0.0.23 workspaces discover and execute their full suites. The previous compiler's unresolved symbols block its affected suite. The exporter rejects changes to the discovered tests and a replay from the same observations produces identical public data. Publishing refreshed results remains a separate owner action.

See [the verification record](docs/first-pulse.md#milestone-9-verification).
