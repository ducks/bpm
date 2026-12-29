# Blood Count — A survey of the Blood package ecosystem

Moist Research handoff • blood-count • provisional accession • 2026-12-29 UTC

The local Bloodwork registry lists BW-001, BW-002 and BW-005. It provides no reservation for this study. No accession has been assigned.

## Findings for the first-party distribution

At Blood f3fc22cb0beab5bef698feaf274a7d472deb61af, BPM inspected all 116 selected manifests. **113/116 (97.4%)** were complete within the declaration model. The other three, ffv1, flac and yaml, omit Package.caps. Blood 0.0.23 reports an empty list for each. BPM preserves the distinction between omission and an explicit empty request. All three stay in the denominator.

1. Native info covered 116/116 identities (100.0%, zero unmatched). All 345/345 comparable fields agreed (100.0%). That is 116 names, 116 regular dependency name lists and 113 explicit capability sets. Three of 348 possible fields were unknown. No independent claim about the other declarations follows.
2. The regular graph contains 80 distinct parent-child edges, 18 shared children and no cycles or unresolved references. Both tls and ui.tokens have seven direct dependents. The seven for tls are http, http.tls, pg, quic, redis, sql.pg and tls.io. The path grpc → http → tls.io → tls has three steps even though http also directly names tls. A shortest witness would miss that longer path. The next three by direct dependents are http (6), color (4) and proto (4), with ties broken by inventory order.
3. We counted 99 individual regular capability requests and 81 direct edge grants. The 80 complete explicit empty sets are not a safety verdict. There are 21 FFI declarations, 12 affirmative edge FFI permissions, zero callbacks and zero via grants in this cohort. Separately there are 17 test dependency declarations, 122 test capability requests and one test edge capability grant.

These are properties of one checkout. No estimate of the number of community projects, deployment safety, compatibility rate, performance trend or historical growth follows.

## Reproduction on x86_64 Linux

Use Nix with nix-command and flakes. The initial shell and source archive require provisioning. After provisioning the campaign is offline. Start at the BPM repository root. Use new output names on every independent run. For a source archive already in the local Nix store, the following is sufficient inside nix develop.

```sh
mkdir -p build
export BLOOD_ARCHIVE=/nix/store/df4ynlfwz7vg02kgsgllgblh4m3hm42c-f3fc22cb0beab5bef698feaf274a7d472deb61af
export BLOOD_SRC=$(mktemp -d "$PWD/build/blood.XXXXXXXX")
tar xzf "$BLOOD_ARCHIVE" --strip-components=1 -C "$BLOOD_SRC"
make survey-plan
make survey-integration RUN=build/base
make survey-first-party NATIVE=build/base.native RUN=build/repeat
build/bpm survey compare build/base build/repeat
make survey-report RUN=build/base
build/bpm survey explain build/base git --json
make survey-export RUN=build/base SURVEY_EXPORT=dist/count
make survey-validate SURVEY_EXPORT=dist/count
nu tests/incomplete.nu dist/count
```

Alternatively supply the archive from the source URL in blood.nix. Verify SHA-256 c60354962c04f70e8a442c07977edf244d5383e2d626469df023f9e4fc55b4f9 before extraction. The integration script checks this pin and the full snapshot digest. Its trusted native step uses an additional disposable copy. The ordinary survey subcommands have no subprocess capability. Use the local development compiler through BPM_BLOOD only for explicit native comparisons.

Other independent commands are make survey-test, make survey-smoke, make survey-dogfood, make survey-stress and make ci dist. For GNU time metrics set SURVEY_TIME to its absolute executable. Set BLOODWORK and REWRITE to sibling project roots when needed. The default sibling paths are ../bloodwork and ../rewrite-in-blood. Supply BW_REVISION, RIB_REVISION and BLOOD_REVISION for provenance or leave the local label and rely on the content pins. The separate make pulse-demo command uses pre-provisioned, network-disabled Docker workers. No live build runs as part of inventory discovery.

## What the run represents

BPM base 3c0e77683b6d7144aea05c24d04d866c7fdd682c with local extractor bb58e585b7f24f3d4c8a13c2fb7d5287771124fe178eb0530684f138a5a5ed15. This second digest is sha256sum cli/*.blood piped into sha256sum. The reader targets Blood 0.0.23 (#1b505c10, store vintage #ce5d0f30). The measurement host was x86_64 Linux. First observation epoch 1798510311, repeat 1798510313. The shared inventory seal was fa0f5c94db349feddeb0a787f3de036bd6a4690ebd79fba6e0594875a1c33ac6. Both full inventory payloads and every reading except elapsed_ns compared identically. We had one exact upstream source revision locally. Pulse compiler archives are separate inputs.

The sorted manifest walk found 186 roots. Upstream workspace.blood selects pkg/** recursively. Of 119 pkg roots, ui.examples, abi.export_tests and the bsqlite.acid crash oracle are examples or tests. The pilot included the latter until inspection of its documentation. The final rule was frozen before both reported runs. There are 26 nested eligible paths below the first directory level. A separate pass over backtick names before the colon in pkg/README.md found 116 distinct names with exactly the same membership. No duplicate eligible names. A third check ran native info on all 119 pkg names including the directory exceptions core → blood_core and bsqlite/oracle/acid → bsqlite.acid.

The 70 exclusions comprise 24 applications, 17 benchmarks, seven examples/tests, the standard library, compiler and docs, and 19 other roots or tools. Standard library modules are not counted as packages. The private inventory records every path and reason. A primary ID hashes the relative root, independent of a mutable package name. Each observation also carries a manifest digest, revision and snapshot context. Compare runs within the same source lineage. Moving a root is removal plus addition. A name alone never merges two observations.

### Independent observations and gaps

The starting commands were build/bpm info --project ROOT --json for BPM itself and pkg/ansi, pkg/http and pkg/git under the extracted archive. The gRPC replay used the cached prior release. Raw outputs, version, failing regression and corrected observations are under build/count/before and build/count/after with build/count/change.diff. Native corroboration is in build/count/first.native. To reproduce the original failure, use the base BPM commit in a separate checkout against pkg/http. The parser stopped at byte 730, the batches declaration, before exposing the package. 76 pkg manifests use batches. A failing test preceded the reader fix. It accepts bounded Batch lists, unloaded patterns, platform Link metadata and wrapped Ffi while continuing to reject unknown authority. Build flags remain opaque. Running info on a single detached root still leaves sibling dependencies unresolved. Survey reads the full population.

Native info confirmed no ANSI requirements, the HTTP regular children html, schedule, tls and tls.io, and the git edges to diff and walk. Inspect git to see the latter receives .Env and .Fs, both edges receive allow_ffi, and git itself requests .Env and .Fs. The witness is pkg/git/package.blood, Package.deps, Dep.name walk and Dep.caps. This confirms the location of the approval. No runtime access was measured.

Native info used the disposable pinned workspace, private home/cache, local compiler selection, offline environment and bounded output, CPU, memory and wall time. It left the complete file hash list unchanged. See scripts/count-native.sh. This is trusted process execution without a network namespace. tests/native.sh separately exercises pkg lock --offline, info, why and check on trusted fixtures. Lock can write a file. Add/remove can rewrite both manifest and lock. Fetch, update and external synchronization remain excluded. Read-only observation never calls them. The ordinary CLI already provides dependency review, snapshots, Blood Bank, Circulation, Pulse and Universal Donor. The survey reuses the grammar, evidence semantics and existing Pulse client. It adds no registry, resolver, compiler launcher or daemon.

Use comparison labels agreement, representation-difference, unsupported-comparison and unresolved-disagreement. The last requires manual reduction against the exact input and native release before classifying it as a confirmed BPM defect or an upstream discrepancy candidate. The omitted caps are representation differences. The initial batch parser failure was a BPM defect. There were no unresolved native contradictions. Native tests do not independently verify edge permissions, aliases, FFI behavior or every possible path.

## Separate investigations

**Dogfood.** build/count/dogfood contains distinct frozen Blood inputs. BPM’s single package declares no dependencies, no grants and six requested capabilities (.Clock, .Env, .Fs, .Process, .Random, .Stdio). Native info matched all three comparable fields. Input hashes were stable. Bloodwork contributed ten experiment roots, one Soft Serve root and one Blood Pressure root. Six rewrite-in-blood solution roots, 24 upstream apps and four examples were inspected separately. All 46 non-BPM roots were partial due to omitted caps, unresolved edges or both. The copied subsets do not pull in dependencies from other trees. No surrounding Rust project counts as a Blood package. Bloodwork base 56b91f5d546b23e588dc2f7abd20bd15e91d51e2 and rewrite-in-blood base 33a7415ab7f650dc8df23c381fe3df4120b85d8b describe local inputs. Their inventory content seals take precedence over Git labels.

**Antibodies.** The opt-in local Pulse run is build/pulse/run.7GaLpkgU. For Tracekit 1.0.0 at 0939e6c1b41955ab858df866f0ace43991d93593, Blood 0.0.22 passed its test. Blood 0.0.23 failed to build twice with trait_impl. The repaired source 01c489a3ddd5402fab361d01d13677b8770bfc49 passed on both. It added a .Clock declaration. The selected development runner was unavailable. This is one confirmed fixture build regression and one source recovery, zero observed test regressions, two unavailable development observations. Test discovery counts and standalone runtime outcomes are unavailable in this report. Use build/bpm pulse --report FILE --json to inspect the stored records. Exit 3 records incomplete coverage. None of these package revisions belongs to the upstream cohort.

**Coagulation.** Blood Pressure’s compiler workload does not supply this dependency topology, so survey generate constructs deterministic metadata only. Independent count assertions use N−1 edges for chains and fans, 2N−3 for overlapping diamonds. All nine cases passed. GNU time measured the entire local command. These single runs include output I/O. A zero shown below is below display resolution.

| Synthetic nodes | Chain seconds / peak KiB | Fan seconds / peak KiB | Diamond seconds / peak KiB |
|---|---|---|---|
| 10 | 0.00 / 3456 | 0.00 / 3328 | 0.00 / 3328 |
| 100 | 0.04 / 3456 | 0.02 / 3584 | 0.02 / 3712 |
| 1000 | 0.29 / 4864 | 0.28 / 4864 | 0.32 / 5248 |

See build/survey-stress for captures. Fan-in to one child yielded 999 incoming edges. The largest diamond yielded 1,997 edges and 998 shared children. Traversal visits each reachable identity at most once per start, with no path expansion. A cyclic fixture collapses to depth zero. Invalid metadata, missing children, duplicates, lock corruption and limits are exercised in tests/survey.sh.

**Vital Signs.** The same-source comparison is build/count/stability.json. Controlled transitions are build/count/AB.txt, BC.txt and CD.txt. B adds a helper .Fs request without approval. C approves report → helper and app → report and raises the parent ceilings. D obscures the report edge with unsupported syntax. The missing observation cannot establish removal. In build/count/drift.json an existing .Fs reaches shared through app → long → shared. Only long changes its outgoing approval. The project-wide set remains unchanged and the direct app → shared edge remains empty. tests/replay.sh reconstructs this witness with BPM diff.

## Release advice

Publish only after review. The exact inventory, scoped inspection coverage, comparable field agreement and three named gaps are suitable for the first website panel. Label graph and permission counts as declarations within this pin. Keep the synthetic exercise, dogfood, Tracekit results and performance measurements out of the ecosystem headline. Hide historical and compatibility rates until there is a second comparable ecosystem observation. Sources and evidence remain local.
