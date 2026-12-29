# Local evidence, schema 1

Each CLI JSON response is one object. `schema` is 1, `kind` is the verb (usage on bad arguments), `diagnostics` contains codes, and `coverage` contains unresolved observations. An empty coverage array means complete extraction within the supported metadata subset. It says nothing about effective authority. `data.lines` is display text. Use `data.facts` for queries and `data.changes` for diff. Each change contains `action` and `fact`. Added and removed refer to declarations. Rerouted means a shortest witness changed. Unconfirmed means the new observation has gaps. Diagnostics and coverage are prefixed with from- or to- in comparisons.

Snapshots are separate, canonical JSON documents produced by snapshot --output. See examples/A.json and examples/C.json. The schema is defined in cli/graph.blood and checked in cli/diff.blood. All keys are required and serialization order is fixed.

| Key | Type and meaning |
|---|---|
| schema | integer 1 |
| format | blood-0.0.23-local, BPM's bounded native data reader |
| root | selected package name, empty only with incomplete evidence |
| facts | sorted array, at most 1024 observations |
| gaps | array of coverage codes, up to 64 distinct entries |
| issues | observed metadata inconsistencies |

A fact has six strings. owner is the declaring package, target is its child or the chain for a Grant, evidence is the root-relative metadata file, route is the shortest application prefix plus this edge, kind is the observed field and value is its spelling. Empty target means package scope. Empty route means unconnected or unavailable. The evidence reference is the file plus owner, target and kind. Reordering manifests leaves references stable.

- node records a workspace directory or locked origin. entry, src, toolchain and version describe package context. edge distinguishes deps, test_deps and locked adjacency. alias preserves the declared name. source and requested-* retain selector and subpath. url and requested-url are opaque std.hash.blake3 hex fingerprints, since raw URLs can carry secrets. ref, rev, commit, path, hash, test_only and digest are lock observations.
- request means Package.caps, test-request means test_caps, grant means Dep.caps and via means Grant.caps. locked records lock caps. These are distinct evidence sources. Each capability has its own fact. The value [] means an explicitly empty list. An omitted field produces no fact. ffi-symbol records Ffi.symbols. ffi and callback record edge permission, with via- and locked- prefixes for those scopes. unresolved marks an unbound path.
- A comparison matches owner, target, kind, value and evidence. Source, revision, role and package replacements appear as individual deltas. Shared names with multiple origins give an ambiguity gap. Never interpret a delta as a semver upgrade. No runtime confirmation is encoded.

Readers require the exact format, known kinds, bounded printable fields and canonical re-encoding. They reject incompatible input before policy evaluation. No signature or attestation is implied. Use trusted snapshots or re-extract both directories for enforcement. Names, relative paths and revision labels remain visible, so review before sharing.

## Pulse report schema 1

Pulse inputs are a separate canonical JSON format, bounded to 128 KiB. See pulse/fixtures/ for examples. A CLI response places the original report under data.pulse. Upgrade filters the human summary, diagnostics and decision by target while retaining all source rows in JSON.

- producer identifies the Rust service build. observed_at is UTC Unix seconds at completion. repository, package, version, revision and source identify the opted-in repository and native release. runtime is BLAKE3 of the exact trusted Nix runtime descriptor. prior is the optional BLAKE3 digest of the compared report bytes. These fingerprints do not authenticate the author.
- caps, added and removed describe sorted manifest declarations. An empty prior means there is no comparison. Recovery requires a prior repeated failure followed by a pass for the same repository, package, architecture, toolchain, image and runtime. Source revisions may differ.
- observations has 2–12 rows with role, architecture, toolchain version, immutable image ID, status, sanitized reason, attempts, elapsed_ms, change and recovery. Attempts exclude preflight. Status values are passed, build_failure, test_failure, inconsistent, timeout, unsupported_platform and runner_unavailable. Change is baseline, compatible, regression or inconclusive. BPM checks the comparison against the recorded evidence.
- pulse displays all observations. upgrade requires --preview and compares the previous compiler with current by default or development via --to development. Neither command runs a build. Reports older than --max-age seconds (default 604800, range 1–31536000) return 3 with stale-report and cannot trigger a regression decision. Missing evidence for a selected target also returns 3. A fresh confirmed regression returns 6 for upgrade, taking priority over an unrelated gap. Malformed or future-dated evidence returns 4. Missing files return 5. Publication time, trusted origin and source selection are the operator's responsibility.

## Blood Bank schema 1

A Git snapshot contains the canonical Circulation catalog FILE and a companion FILE.profiles. The companion is a canonical JSON object with schema 1, packages and reports, limited to 128 KiB. Use fixtures/bank/index.json.profiles as a serialization example. Keep both files under the same Git review. The optional --pin matches data.pin, the lowercase BLAKE3 hex digest over the canonical catalog, one LF and the canonical companion, excluding surrounding whitespace. Obtain the expected pin through a trusted channel. A pin stored alongside the files supports replay and cannot authenticate a publisher on its own.

- packages has exactly one profile per unique catalog name in ascending name order. Its fields are name, path (currently "."), license (a simple identifier), maintainers (one to sixteen sorted unique slugs) and docs (one root filename). These publisher claims apply across versions. BPM checks the docs file exists when source is available. License and maintainer identity require human review.
- reports holds zero or more stored Pulse reports, at most one per release. Validation binds package, version, repository, commit, tree digest and caps to an indexed release. The report is historical evidence supplied with the index. No freshness, signature or current compatibility guarantee follows from a successful match.
- FILE.sources is the default Circulation cache. Override it with --cache DIR. Its contents can be distributed separately since the catalog pins each tree digest. An absent entry yields unknown evidence. Malformed or mismatched entries fail verification. Search and outdated omit yanked releases.
- data.listings contains publisher, profile, observedCaps, evidence, nativeEdit and optional pulse. Empty observedCaps means unknown. Only tree-digest-and-manifest evidence with an explicit [] qualifies for --cap none. Other filters require an exact declared capability. The nativeEdit field records successful metadata reconciliation in staging, including previews. It says nothing about source compilation. Empty listing arrays are omitted. data.releases retains the corresponding Circulation release records.

## Universal Donor schema 1

Use canonical compact JSON in the field order in cli/donor.blood, with optional surrounding whitespace. The two examples are fixtures/donor/ranks.json and fixtures/donor/runs.json. Unknown fields, including commands, fail validation. IDs are restricted ASCII tokens. Digests are lowercase SHA-256 hex unless indicated otherwise.

- Requirements (64 KiB) contains schema, scope, evidence, required, targets and untested. The evidence pin hashes the trimmed compact evidence bytes. Each required case has a unique id, property, stdin digest and expected outcome from the caller. Put the most useful boundary check first. Each allowed target has a unique name, target source digest and manifest digest. Untested lists up to 64 explicitly excluded topics.
- Evidence (1 MiB) contains schema, producer and runs. Supply 1–32 uniquely named candidates. Map a rewrite-in-blood schema 2 donor run to name, target and manifest (identity.target and identity.package), run (run.sha256), observed (finish in UTC seconds), scope and cases. Drop environment, paths, commands and reproduction arguments. Only completed exact stream comparisons without file effects fit this format.
- Scope contains language, package, revision (40 hex Git commit), original and adapter digests, operation, domain, errors, platform, compiler (compiler.sha256), contract and suite (identity.contract and identity.cases). Choose explicit stable operation, domain and error policy identifiers with the caller. An exact scope match is required.
- Both case sets have 1–128 unique IDs. Each observed case has id, property, stdin digest, source and target. Each outcome contains code (normal exit 0–255), stdout and stderr digests. Never project timeouts or signals as normal exits. The expected outcome is independently specified. All three outcomes must agree. Removing a failed case from the requirements cannot turn a larger run into an accepted subset.
- data.donors lists observed identities, decision, supported case labels, incompatible labels with the differing field, untested topics or missing witnesses, and a suggested next step. A verified-subset decision is limited to that complete test set. Exit 0 requires at least one such candidate. Exit 3 means retain all, 2 means invalid options, 4 invalid metadata or pin, and 5 unreadable input. A future observation is invalid.

## Blood Count, survey schema 1

The offline verbs accept --json and --offline. Only the external integration helper runs a trusted compiler. Survey plans and measurements use an explicit --source directory. The plan performs discovery and hashing, prints estimates and limits, and creates no run. --native DIR imports precomputed native info JSON named NAME.json. Use a trusted, immutable directory of observations. Records are advisory. They cannot authenticate a compiler invocation.

```sh
build/bpm survey plan --source fixtures/C --profile smoke
build/bpm survey run --source fixtures/C --profile smoke --output build/sample --take 1
build/bpm survey run --source fixtures/C --profile smoke --output build/sample --resume
build/bpm survey show build/sample --json
build/bpm survey explain build/sample helper
build/bpm survey report build/sample
build/bpm survey compare build/count/first build/count/repeat
build/bpm survey export build/count/first --output dist/count-new
build/bpm survey validate dist/count-new
build/bpm survey generate --size 10 --shape diamond --output build/example
build/bpm survey run --profile stress --source build/example --output build/example-run
build/bpm survey export build/example-run --synthetic --output dist/example
```

A first partial run exits 3. Interrupt between items with Ctrl-C. Resume requires the identical inventory including source and native digests, limits, profile, --revision and --extractor. Completed attempts are immutable, including failures. A missing attempt contributes not-attempted. Use a new destination to repeat a failure. Atomic publication by same-filesystem hard link prevents a partial JSON payload from becoming a completed attempt. Keep inputs stationary, only use trusted output parents and avoid concurrent writers. A final snapshot hash check detects changed input. Discard the run if this check fails. No protection against an active directory swap is claimed.

### Private records

- inventory.json is a Campaign with started (Unix seconds), inventory and seal (BLAKE3 of canonical inventory JSON). Traversal skips .git and rejects links and special entries. Source identity hashes the ordered concatenation of each relative file path’s BLAKE3 hex and its file bytes’ SHA-256 hex. Empty directories contribute to the entry count. Limits and the catalog headings are included in the inventory seal. Roots store a BLAKE3 relative directory ID, directory, group and SHA-256 manifest digest. The group explains exclusions. A first-party scan selects pkg/** except the three designated example/test roots. Smoke, dogfood, stress and opt-in third-party select all roots in their supplied tree. Use separate input trees for unrelated workspaces. There is no ambient dependency resolution.
- ID.json is an attempt. Its seal hashes the inventory seal, one LF and canonical reading JSON using BLAKE3. Direct adjacency, reverse counts and reachability are derived after loading all attempts. The CLI does not treat saved source directories as paths to reopen when reporting. Private reports and comparisons are for trusted locally generated runs only. Integrity checks detect accidental edits and cannot establish authorship.
- The single reader processes up to 1,500 roots by default outside stress mode. Defaults are --files 20000 entries including directories, --bytes 536870912 total bytes, --depth 32 filesystem levels, --edges 10000 declarations, --output-bytes 16777216 aggregate attempt bytes and --timeout-ms 2000 per metadata inspection. Individual snapshot files are capped at 8 MiB and manifests at 64 KiB. The elapsed limit is cooperative and assessed after bounded local parsing. It cannot interrupt a stalled kernel read. Native integration probes have a separate hard process timeout. Traversal or aggregate budget exhaustion refuses the operation. It never silently samples the denominator. Files already recorded remain available for diagnosis.
- Complete means this package’s manifest parsed, Package.caps was explicit, and its declared dependencies had unambiguous named targets in scope. The reader does not typecheck, prove effective permissions, interpret link flags or guarantee dependency installability. A malformed local lock is partial. No workspace-level grant inheritance or lock-based remote resolution is inferred. Third-party sources stay external. Test dependencies are recorded separately from regular reachability.
- Dependency resolution matches .Path relative to the declaring directory against inventory entries only, or an unqualified name against a unique member. direct lists distinct regular target IDs. reverse counts unique direct parents, transitive counts other reachable identities excluding direct children and self, depth is longest component path in edges, and cycle marks cycle membership. Before depth calculation, mutual reachability is collapsed. Equal ranks follow inventory order. Path rankings are suppressed when there are cycles. A comparison requires the same extractor, policy, schema and platform. An unreadable endpoint yields unknown evidence.

### Local website export

The validated real snapshot is under dist/survey. The explicitly synthetic example is under dist/survey-synthetic. Neither directory is a deployment target. Links are relative. Fetch summary.json before loading the heavier records.

| File | Fields and provenance |
|---|---|
| manifest.json | Study, schema, population, observation time and BLAKE3 seals of all other artifacts |
| summary.json | Counts derived from the complete package array, including terminal status totals, excluded roots, comparable and agreed fields, elapsed_ns summed over manifest inspections |
| packages.json | Population, source, revision, native digest, inventory seal, extractor, observed epoch seconds, excluded total and readings |
| packages/ID.json | One identical reading selected by its 64-hex ID |
| graph.json | Each node’s id and resolved regular direct target IDs |
| capabilities.json | Package.caps, FFI presence and per-edge Dep declarations. Empty string is missing evidence, [] is an explicit empty list |
| compatibility.json and changes.json | Null value with coverage and reason when there is no matched multi-toolchain cohort or comparable history |
| methodology.md, schema.json and report.md | Short method, units, identifiers and rendered lab report |

For each reading, caps and tests are Package.caps and Package.test_caps. ffi is presence of Package.ffi. Each declaration carries its deps, test_deps or grants field, target name or via sequence, source, path, caps, allow_ffi as ffi and allow_callbacks as callbacks. Count each cap on each edge. Compare name and sorted regular child names plus explicit caps against the matching native workspace path. Coverage is complete/eligible. Comparison coverage is compared/eligible. Agreement is agreed/comparable. The missing field count is three times eligible minus comparable. Zero denominators are unavailable. Missing records never establish zero authority.

The publisher accepts the reviewed first-party source, revision and name/manifest allowlist only. The allowlist is SHA-256 over sorted ID, name and manifest digest triples separated by single spaces and terminated by LF. Re-review before adding another revision. Synthetic export requires stress and --synthetic with generated pN names. Other profiles are private. Publication rejects unapproved identities, paths, source URLs, callback names, free-form diagnostics, unknown caps and unresolved references. Validation rebuilds graph facts, totals, drill-downs, report and seals from canonical records and rejects extra files or byte differences. A completely rewritten self-consistent bundle is not a signed attestation. Keep the private inventory for independent review.

## First Pulse additions

`survey plan` and `survey run` accept `--bpm-revision SHA` for the checkout base. Schema 1 packages.json adds optional bpm_revision when the campaign supplies a nonlegacy base. Older exports retain their original encoding and attribution. The separate extractor identifies local source edits. `survey findings DIR --json` adds data.findings with weak component count, a direct-degree histogram indexed from zero, indirect-only pair count, counts of packages requesting .Fs and .Net, the highest reverse degree and all tying IDs. Each record has an ID, direct parent IDs and one shortest path for every reachable destination excluding the root and direct neighbors. Paths include both endpoints. Limits are 500 records and 50,000 non-root path steps. Unresolved declarations are absent from these graph statistics.

Stress inventories permit up to 10,000 roots with sufficient --files. Fan and wide support 10,000 generated nodes. Chain, diamond, cycle and isolated support 1,000. These limits do not expand the public package allowlist.

The release directory keeps the native survey intact. Its single-baseline compatibility and change placeholders describe that survey alone. A sibling evidence/manifest.json binds survey/manifest.json and each sidecar with SHA-256. site/evidence.mjs validates the exact public fields, reviewed input identities, counts, paths, chronology and phase constraints. Each dataset uses schema 1.

- launch.json contains the baseline identity, self-inspection, graph findings, dated snapshot summaries and optional pulse. Times are UTC epoch seconds. History includes requested day offsets, actual commits, source digests and changes relative to the baseline. Additions and removals use stable root IDs.
- pulse.checks is in selection and compiler order. repeat is separate. Input is the SHA-256 of the sorted per-file SHA-256 list. Image identifies the pinned Docker image. Compiler comes from the version command and testCompiler comes from test discovery or execution. Null counts are unknown. Skipped means unmet prerequisite. A timeout or worker failure never establishes a failed test. A test failure requires a nonzero executed and failed count. The monitor requires matched identities, successful discovery and the current compiler. For executed tests the exporter checks the compiler hash, workspace head and the full set of test IDs, names and cone hashes against discovery. Both compiler rows must use the same input. The original tui input remains valid for replay alongside the corrected input with terminal audit sources.
- For Blood 0.0.23 the version and test hashes must match. For 0.0.22 the compatibility table accepts only the reviewed image and pair of hashes in site/evidence.mjs. A rebuilt image needs independent verification. A verified identity alone establishes neither passing tests nor a regression.
- pressure.json is a separate synthetic population. Each case has a shape, requested size, generation seconds, exit code, graph outcomes and an array of measured wall seconds and peak RSS in KiB. The warm-up is excluded. No benchmark contributes to inventory, Pulse or history totals.

Only the site subdirectory is a static web root. The versioned evidence files and checked.sha256 provide local integrity checks. Authenticity still depends on controlled generation and independent review.
