# First Pulse • local release rehearsal

The release root is dist/first-pulse/site. Start it with `make launch-preview` and open http://127.0.0.1:8080/. Choose a package below the trace to inspect the observation. The report lives at /research/complete-blood-count/. The hosting and private font rules in site/README.md apply. No deployment, release, DNS update, scheduler or upstream report is part of this workflow.

## What was already available

| Surface | Starting state | Milestone 8 |
| --- | --- | --- |
| Blood Count | Pinned inventory, native probes, resumable attempts and sealed export | Checkout attribution, graph witnesses, distribution and component counts |
| Pulse | Docker runner for opt-in indexed releases and a demonstration fixture | Separate pinned upstream library workspaces using the same isolation settings and per-phase evidence |
| Website | Static GPD site, inventory search and simulated CRT | Evidence-backed mode, filterable package and check records, research downloads |
| Historical readings | No comparable published snapshots | Verified first-parent cutoffs and an interval with comparable inventories |
| Blood Pressure | Small deterministic generators and shell driver | Wide, shared, cyclic and isolated inputs, warm-up, repeated timings and peak memory |
| Refresh | Manual builds | Locked local run, validation, offline repeat, browser gate, atomic selection and rollback |

## Provision once

Use x86_64 Linux, Bash, GNU coreutils, GNU time, Git, curl, util-linux, procps, Node 24, npm and Nix with flakes enabled. Enter `nix develop`. Confirm `blood --version` reports 0.0.23. Keep TMPDIR outside the checkout. Provide the archive in blood.nix or fetch it explicitly. Use a new clean extraction. The driver refuses a different source digest or revision. An updated upstream release needs a reviewed population allowlist and new pins.

```sh
mkdir -p .work
export BLOOD_REV=f3fc22cb0beab5bef698feaf274a7d472deb61af
export BLOOD_ARCHIVE="$PWD/.work/$BLOOD_REV.tar.gz"
curl -fLsS "https://codeload.github.com/anomalyco/blood/tar.gz/$BLOOD_REV" -o "$BLOOD_ARCHIVE"
echo "c60354962c04f70e8a442c07977edf244d5383e2d626469df023f9e4fc55b4f9  $BLOOD_ARCHIVE" | sha256sum -c -
export BLOOD_SRC=$(mktemp -d "$PWD/.work/source.XXXXXXXX")
tar xzf "$BLOOD_ARCHIVE" -C "$BLOOD_SRC" --strip-components=1
npm --prefix site ci
(cd site && npx playwright install chromium firefox)
make launch-history
make pulse-provision
make launch-rehearsal
```

The last two provisioning steps are optional. History provisioning checks scripts/launch/history.tsv against the complete first-parent log and downloads only locked archives. Pulse provisioning requires Docker and the existing Pulse dependencies. Review pulse/provision.sh before running it. Rehearsal never provisions workers or fetches project dependencies. Use PULSE=0 or PRESSURE=0 to omit those studies. Missing worker images leave checks unavailable. No simulated measurement fills an empty cell.

CLI tests, sentinel checks and demo browser tests run first. The private stages then run serially. The default LAUNCH_SECONDS is 1800 for the combined research and release stages. ITEM_SECONDS is 90 for survey subprocesses, PHASE_SECONDS is 150 per worker phase and REPEATS is 5 after warm-up. SURVEY_TIME may specify the absolute GNU time binary. The script checks for 1.45 GB free and records disk, RAM, cores, stage exit status and private logs. Native pkg info probes receive a clean environment, offline settings, a verified archive and a 15 second process timeout. They do not execute package code. The inspection reader has separate byte, file, edge and time limits in docs/schema.md.

## Replay and refresh

Run `make launch-refresh` manually for an opt-in daily check. It revalidates and reuses today's selected pin on the same UTC day. Use launch-rehearsal for a fresh run even on the same day. No background job is installed. Retain all failed attempts, the last good release, one prior rollback target and the supporting private evidence. There is no automated pruning. Inspect disk space before new runs.

The campaign prints RUN. Keep runs/ private. Set RUN to that directory when replaying. These commands read saved attempts without executing package code. The native exporter and research projection are each rebuilt twice and compared byte for byte. Browser verification uses both the preview and fallback fonts. Selection happens only after all checks pass.

```sh
export RUN=runs/20261229T054741Z-jHuywY9r
build/bpm survey explain "$RUN/count/base" grpc --json
build/bpm survey explain "$RUN/count/base" yaml --json
build/bpm survey compare "$RUN/count/day1" "$RUN/count/base"
make launch-release RUN="$RUN"
make launch-preview
```

For just a clean static rebuild from the selected export use the following commands. The generated preview directory is separate from the immutable candidate.

```sh
candidate=$(realpath dist/first-pulse)
make site SURVEY="$candidate/survey" EVIDENCE="$candidate/evidence"
make site-test SURVEY="$candidate/survey" EVIDENCE="$candidate/evidence"
```

Use a fresh private directory under runs/ for independent stages. The count stage deliberately checkpoints after four attempts and resumes using the same campaign seal. Reuse its exact run command and inputs with --resume if interrupted during the survey. For other incomplete stages start a new run, retaining the failed attempt. The release gate refuses unfinished studies.

```sh
mkdir -p runs
export RUN=$(mktemp -d runs/local-XXXXXXXX)
make launch-count RUN="$RUN"
make launch-pulse RUN="$RUN"
make launch-pressure RUN="$RUN"
make launch-release RUN="$RUN"
readlink dist/first-pulse
```

Record the basename of the previous selection. To roll back, run `make launch-rollback CANDIDATE=rc-XXXXXXXX` with that basename. The selector rechecks the candidate's file list, hashes, native export and cross-file invariants before a single local symlink replacement. An interrupted staging build has no checked manifest. Keep private inputs and the local candidate parent outside the web root.

## What the run established

I froze the pinned catalog before parsing. Of 186 manifest roots, 116 were first-party packages and 70 were outside scope. The package guide listed exactly those 116 names. I kept nested examples and explicit test projects out of the population. The manifest path identifies a package within each snapshot. Duplicate names or aliases and unresolved edges yield incomplete evidence. The detector refuses symlinks. The two normalized runs matched after dropping elapsed time. All 116 names and regular dependency lists agreed with native info. All 113 explicitly declared request sets agreed too. The other three manifests omitted caps, which the native reader presented as empty. There were no unresolved disagreements.

I found three changes worth following.

1. Both tls and ui.tokens had seven direct dependents. In the same 116-node graph, 76 packages had no regular dependency. There were 80 edges, 44 indirect-only ordered pairs and 56 weak components. The longest path was three edges after collapsing strongly connected components. grpc reaches tls through http directly and through http and tls.io. There were no cycles or unresolved declarations.
2. The previous comparable observation had 113 packages, 73 edges, 97 capability requests and 79 explicit grants. The baseline had 116 packages, 80 edges, 99 requests and 81 grants. html, mcp and mcp.stdio appeared. No root disappeared, and neither survey recorded a failed inspection. quic added .Fs while http.h3 extended the corresponding grant. This is declaration evidence only.
3. The pure lz4 workspace ran all 42 tests twice on fresh Blood 0.0.23 workers. Both runs passed. The rest of the sample showed why a compiler check alone is insufficient.

The archive commit time was 2026-12-25 07:44:59 UTC. For each offset I selected the latest first-parent ancestor at or before the UTC target. The one-day pin was 21 seconds early. Both three and seven days reached 5a34411bb54248d821159028fedd37de91f726ec with no catalog. No ancestor reached the 14-day cutoff. The only comparable span was 86,421 seconds. I kept native comparisons out of historical deltas. There is no two-week trend.

I caught a reporting defect during the first replay. The export reconstructed the Markdown report with the legacy BPM base even when the stored inventory had the current revision. A schema-compatible optional field now preserves the measured base. The regression checks an explicit revision and the legacy export. The earlier attempt remains private and the corrected campaign uses a different extractor and inventory seal.

### Scope of the worker results

The existing Pulse runner expects an indexed release and worker plan. The upstream library cohort has no corresponding indexed releases. The library adapter uses the same pinned local Docker images and resource model. It copies only selected directories from the verified archive into disposable workspaces, retaining upstream relative paths. The selection is lz4 for a pure library, git for grants, walk for native access and tui for transitive dependencies. These four cover 4/116 first-party roots. Results include the regular and test dependencies in each workspace. Do not generalize this selection.

In the original rehearsal each phase started a fresh container with no network, no project credentials, a read-only root and source, a non-root UID, dropped capabilities, no new privileges, 2 CPUs, 1 GiB memory, 96 PIDs and a 640 MiB scratch filesystem. Only the compiler, its Nix tool closure and selected inputs are mounted. The trusted probes run version, pkg info, check, test --list and test. Check is the compiler's library check. There was no standalone executable build, separate runtime probe or artifact byte comparison.

Blood 0.0.23 checked all four workspaces. git discovery ended with exit 137, so its test outcome is unknown. The walk suite executed 113 tests and failed one involving FIFOs, symlinks and oversized files. A process returned a nonzero status. The cause has not been isolated. tui discovered 805 tests but exceeded the execution budget. For 0.0.22, git failed to load a symbol in verify's tests. The tui sample failed an audit in terminal that expects source outside the reduced workspace. The compiler hash reported by the 0.0.22 test runner differs from its version identity. These are the original observations. See the [follow-up](#milestone-9-verification) for the worker corrections and identity review.

### Self-inspection

```text
$ build/bpm tree --project .
bpm
Blood 0.0.23 metadata • bpm • declarations only
```

The copied BPM project had no regular dependencies, no indirect destinations and no edge grants. The reader found .Clock, .Env, .Fs, .Process, .Random and .Stdio. The native comparator agreed on three of three fields. Source checksums and Git status matched before and after. This demonstrates self-inspection. The existing Blood Bank install test uses disposable indexed fixtures and does not demonstrate that BPM can install itself.

The independent dogfood cohort contained 10 Bloodwork experiments, one Blood Pressure package, one Operation Soft Serve package, six rewrite solutions, 24 upstream applications and four upstream examples. All 46 were partial in their isolated roots. Omitted declarations and missing workspace context limit the evidence. None contributes to the 116-package denominator. The local rewrite checkout had edits and is identified by the copied snapshot digest in the private inventory. The design system was excluded.


## Engineering handoff • 2026-12-29 UTC

**Go for local review** of the pinned research, its 24-hour comparison and the labeled synthetic study. Show verified 0.0.23 workspace observations individually. Hold the cross-version verdict and any two-week trend. Publication still belongs to the owner. Keep the tested font fallbacks unless domain rights have been confirmed.

The corrected run was 20261229T054741Z-jHuywY9r. It ran from 05:47:41 through 05:52:41 UTC, 300 seconds after preflight. The local selector points to rc-TcES21iz. The first attempt, 20261229T053106Z-4kV1RdpO, is retained separately. The corrected run's private evidence includes count/base, count/native, count/projects, count/day1, count/day3, pulse, bench, invocations and the stage logs. The separate projects-attributed read reproduced the self record after dropping elapsed time. Git status and CLI input checksums were unchanged during measurement.

| Input | Identity |
| --- | --- |
| Blood revision | f3fc22cb0beab5bef698feaf274a7d472deb61af |
| Blood tree | 1837bf45c5913f4dbf947c8503bcf0dd1540f6aa |
| Earlier comparable pin | 88256a9d114b1b082ac57976b1bd528e9f584221 |
| BPM base plus local edits | 43a1a7819f0062c90d0bf8a290096ea646a96f2e |
| Extractor SHA-256 | 4e732238c61e0ea5a1cfa0a675cc6bc14dad88238738cc9345da5dc5d390f39d |
| BPM binary SHA-256 | fc20132c90fa2e32f20e231ef68e6ff2267e785b516e1e614061c2a4b45b3669 |
| Campaign inventory seal | becd247c72248dc84fd449cfff893b7cc29bb0ef1d4abb5962ccac658936100a |
| Target | x86_64 Linux, 8 logical CPUs, 31 GiB RAM, Blood 0.0.23, BPM 20261228 |

| Campaign | Attempted | Completed and limitations |
| --- | ---: | --- |
| Real inventory | 116 twice | 113 complete and 3 partial each time, no failed or unattempted records |
| Independent metadata | 116 | 345 of 345 comparable fields agreed, 3 unknown |
| Current worker checks | 4 | 4 compiler checks passed, 3 discovered suites, 1 worker interruption |
| Current worker tests | 3 | 1 passed, 1 failed, 1 timeout, git skipped after discovery |
| Previous worker | 4 | 1 load failure, 3 executed suites, 1 reported pass and 2 reported failures, test identity unresolved |
| Fresh lz4 repeats | 2 | Both reported 42 of 42, only the current identity matched |
| Self | 1 | 1 complete, 3 fields independently confirmed |
| Other project roots | 46 | 46 partial, no complete or failed inspections |
| History | 5 target dates | 2 comparable pins, 1 empty tree selected twice, 1 unavailable date |
| Synthetic | 18 shapes and sizes | 108 analyses including warm-ups, 13 complete cases, 3 cycle detections, 2 bounded wide-root rejections |

The synthetic study ran for 38 seconds. The 10,000-node shared-child input retained 9,999 edges. Five warm-cache analyses took a median 2.04 s, range 2.02–2.16 s, with peak RSS 19,648 KiB. The 1,000-node wide root was unsupported. The 10,000-node wide root exceeded the 64 KiB manifest read limit. Both stayed in the denominator. Report /research/blood-pressure/ and raw samples /research/blood-pressure/results.json separately from the real survey. Do not treat the two incomplete graphs as zero dependencies.

### Verification record

The shell had the pinned compiler, patchelf, Node 24 and GNU time on PATH or configured explicitly. The machine already had the two provisioned Pulse images and Playwright browsers. The archive and historical revisions were cached at the following local paths for this run.

```sh
export TMPDIR=/tmp
export BLOOD_ARCHIVE=/nix/store/df4ynlfwz7vg02kgsgllgblh4m3hm42c-f3fc22cb0beab5bef698feaf274a7d472deb61af
export BLOOD_SRC=.work/m8/trusted HISTORY_DIR=.work/m8/archives
export SURVEY_TIME=/nix/store/0b6n1yq24vs9xwlxzbla0jvidaghwabz-time-1.10/bin/time
nix --offline develop -c make -B ci
bash scripts/launch/history.sh
make launch-rehearsal
nix --offline build . --out-link .work/m8/new-result
.work/m8/new-result/bin/bpm --version
CARGO_NET_OFFLINE=true make pulse-test
make launch-refresh
make launch-refresh
make launch-rollback CANDIDATE=metadata-mTe5OVv9
make launch-rollback CANDIDATE=rc-TcES21iz
make site-overlay REFERENCE=.work/bedside/BPM-GPD/previews
```

The machine-specific paths and candidate IDs above are a run record. For other checkouts use the provisioning instructions. The installed binary printed 20261228. All 19 Blood tests, CLI replays, native integration and five Pulse worker tests passed. A temporary directory inside the checkout had initially blocked the native test's cache. Moving TMPDIR outside the checkout resolved it. The browser check now waits for the query URL update before asserting the search state.

The release test crawled 128 documents and 141 internal destinations. Chromium and Firefox covered 11 widths, both themes, script-free fallback, keyboard input, touch emulation and a 720 CSS pixel viewport at device scale 2 as a 200% layout proxy. Browser chrome zoom and physical touch hardware were not exercised. The preview and fallback screenshots are in build/bedside and build/bedside-fallback. The GPD comparison retains the separate navigation divider and substitutes the mode selector and real package link for the original monitor caption.

A metadata-only candidate passed separately. An incomplete candidate and a changed observation date were rejected. Selecting the earlier checked version removed the benchmark route and restored the demo. Selecting the full version restored Pulse and matched the saved checksums. Two daily refreshes reused the selected snapshot. A clean build from its resolved physical directories matched every rendered file. The native CLI intentionally rejects a symlink parent in a survey path.

### Draft announcement • unsent

We inspected 116 packages in one Blood revision. Blood’s own tooling agreed on all 345 fields we could compare. Three packages left capability requests unspecified. Follow a dependency from the monitor to its manifest, see where the evidence ends, and reproduce the inspection locally.

## Milestone 9 verification

On 2026-12-29, GitHub Pages confirmed valid DNS for bpm.getmoist.dev but served a certificate for *.github.io. Reattaching the existing custom domain triggered certificate issuance. HTTPS enforcement is enabled. Check the live endpoints without disabling certificate verification.

```sh
curl -fsSI http://bpm.getmoist.dev/
curl -fsSI https://bpm.getmoist.dev/
curl -fsSI https://bpm.getmoist.dev/research/complete-blood-count/
```

### Worker changes

Run `make launch-pulse RUN=...` in a fresh Nix development shell with the pinned archive, provisioned images and an existing empty run directory. The library campaign retains the full workspace test selection and the original offline isolation. Each phase has 150 seconds by default, two CPUs, 3 GiB of memory and 1,200 MiB of scratch space. Scratch counts against memory. The indexed Rust worker keeps its own limits.

- The walk FIFO test failed under the original worker. With only the global LD_LIBRARY_PATH override removed it passed. Nix subprocesses now use their own library paths.
- Git discovery completed with the revised resource budget. The workspace's 42 failing parity tests needed the Git executable. Only this worker receives the pinned Git closure, mounted read-only.
- The terminal audit in the tui workspace reads std/rt/term_exit relative to the repository root. The campaign extracts that directory from the same checked archive and starts all workers at /src. The new tui input digest differs from the first rehearsal. Replays accept either reviewed digest and reject mixed pairs.

### Compiler identity

The [0.0.22 driver](https://github.com/anomalyco/blood/blob/0d07ddcf89721ce27cff19f8a346029fc0f28937/compiler/drive/cli.blood) distinguishes the binary identity used for version output from the stabilized image used by K2 queries. The [test runner](https://github.com/anomalyco/blood/blob/0d07ddcf89721ce27cff19f8a346029fc0f28937/compiler/drive/test_run/exec/run.blood) emits the query identity. Both release archives matched the SHA-256 pins in pulse/provision.sh. Copying /blood from stopped containers and comparing it to the corresponding release archive member gave identical SHA-256 digests.

| Blood | SHA-256 of /blood |
| --- | --- |
| 0.0.22 | `00ef5d447d5caaf6ee633e00cf645aeb4904c7fd9f0e381145721d99067bfc88` |
| 0.0.23 | `94a976eface5c6d2aa6e47ecc67791e0efbd041c6cc01b56c430428855e3d654` |

The compatibility table recognizes the exact reviewed 0.0.22 Docker image, version hash and test hash together. A different combination stays unverified. Each sample pins one image across phases. The export also compares the discovered and executed suite identities. This review does not establish a compiler regression.

### Follow-up results

The fresh x86_64 Linux campaign used the same Blood source revision as the first rehearsal. The local preview reuses the original Blood Count and pressure observations with their original timestamps.

| Workspace | Blood 0.0.23 passed / executed | Blood 0.0.22 passed / executed |
| --- | ---: | ---: |
| lz4 | 42 / 42 | 42 / 42 |
| git | 658 / 658 | Skipped after load failure |
| walk | 113 / 113 | 113 / 113 |
| tui | 805 / 805 | 805 / 805 |

The counts include dependency tests, so summing rows would double-count some tests. Blood 0.0.22 could not load references to `std.tape.ShrinkCursor` in the pinned verify sources required by diff's tests. Keeping the same sources preserves the comparison. The git workspace therefore has no test verdict on that compiler.
