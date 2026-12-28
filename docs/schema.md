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
