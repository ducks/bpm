# BPM • Blood Package Manager

**Keep your dependencies alive.**

Blood can explain why a package is present and reject insufficient grants. BPM compares two local states, including a proposed update that Blood refuses. It shows who declared a capability, which parent approved it and where to review the change. Inspection is offline and never runs package code.

```sh
nix run . -- diff --from fixtures/A --to fixtures/B
```

The Linux release produced this output with stderr merged into stdout.

```text
added request .Fs  app -> report -> helper  [helper/package.blood]
removed request explicit empty list  app -> report -> helper  [helper/package.blood]
to-missing-.Fs-report-helper
```

The update makes helper check for package.lock using std.sys.Fs.exists. In B, report has yet to allow that access. Blood refuses B. In the reviewed C fixture both report and app widen their ceilings and approve their own outgoing edges. The approval on report → helper is distinct from the one on app → report. The declarations alone cannot prove runtime behavior.

```sh
nix develop -c make demo
nix run . -- diff --from fixtures/B --to fixtures/C
nix run . -- diff --from fixtures/A --to fixtures/C --fail-on new-grant
```

The last command intentionally exits 6. The demo uses temporary copies and also checks a fourth, incomplete snapshot. D has an unknown grant field, so a previously observed permission cannot safely be called removed.

## Circulation

Run `nix develop -c make circulation` to submit a local Git fixture, validate and approve a deterministic index, detect tampering, and install offline. See docs/circulation.md for the review process, commands, supported standalone packages and cache recovery. This workflow requires a configured Git identity for the disposable fixture.

## Pulse

Preview a toolchain change from a cached report with `nix run . -- upgrade --preview --report pulse/fixtures/pulse-regression.json`. Blood 0.0.22 passed, and 0.0.23 rejected the same trace API twice. The preview exits 6 while the evidence is fresh. Try pulse/fixtures/pulse-recovery.json for the repaired package. Older captures return 3. See docs/pulse.md for the optional Rust service and live worker demo.

## Install and build

Target x86_64-linux with an x86-64-v3 CPU. Enable Nix features nix-command and flakes, or append the global option `--extra-experimental-features 'nix-command flakes'` to nix. The initial provisioning may download pinned inputs. No global compiler, nix-ld, daemon for BPM, account or registry is required.

```sh
nix build
./result/bin/bpm --help
nix develop
make doctor
make ci
make dist
```

Use result/bin/bpm from any directory while its Nix closure is retained. The release tarball under dist/ requires the matching Nix glibc store path. Use the non-root Docker image to bundle the runtime. After provisioning, try `nix develop --offline -c make ci`, `nix flake check --offline`, `nix build .#nixos-test` (KVM) and `make docker-test` in the shell. Docker tests run read-only with no network. make clean removes build/ and dist/ only. The development compiler cache defaults to $HOME/.cache/bpm/blood under Make. Override BLOOD_CACHE_DIR with a writable directory outside this checkout.

## Local review

Run from the repository in a Nix development shell. All examples use disposable outputs.

```sh
make build
bpm="$PWD/build/bpm"
work=$(mktemp -d)
"$bpm" --version
"$bpm" config
"$bpm" doctor --json
"$bpm" init "$work/hello"
"$bpm" info --project fixtures/C
"$bpm" info helper --project fixtures/C
"$bpm" list --project fixtures/C
"$bpm" list --direct --project fixtures/C
"$bpm" tree --project fixtures/C
"$bpm" why helper --project fixtures/C
"$bpm" inspect report --project fixtures/C
"$bpm" check --project fixtures/C
"$bpm" snapshot --project fixtures/A --output "$work/before.json"
"$bpm" snapshot --project fixtures/C --output "$work/after.json"
"$bpm" diff --from "$work/before.json" --to "$work/after.json"
"$bpm" diff --from "$work/before.json" --to fixtures/C --json
```

Use `nu tests/grants.nu fixtures/A fixtures/C` with Nushell to filter data.changes for added grant and via facts. The script projects route, value and evidence. For a separate shared-child example, tests/replay.sh changes only long → shared in fixtures/routes. The shortest route to shared is direct, but the new .Fs allowance travels through long.

--project selects the package or workspace root, defaulting to the current directory. diff uses its two explicit operands. --offline is always in effect. --json applies to each command. Only doctor and init launch a compiler. Circulation commands select their own explicit input and output paths. Explicitly set BPM_BLOOD to a trusted absolute executable outside inspected projects. The Nix shell supplies the pin. The binary never searches PATH or accepts compiler selection from metadata. The probes run in a temporary home with local toolchain selection and downloads disabled. config reports origins without printing paths or raw environment values.

init requires a new destination in an existing trusted directory. It delegates creation to blood new. snapshot only writes an explicitly named new observation file. Neither changes an existing project manifest or lock. check examines metadata consistency, missing edge permissions, ceilings and cycles. Use native blood check separately for a trusted project's source-level verdict.

## Automation contract

JSON responses have schema 1, kind, data, diagnostics and coverage. See docs/schema.md and docs/examples/ for the canonical snapshot format. Plain diagnostics go to stderr. Do not treat a successful comparison as approval.

| Exit | Meaning |
|---|---|
| 0 | Completed, possibly with changes or proposal diagnostics |
| 2 | Invalid arguments |
| 3 | Incomplete evidence, including syntax outside the reader subset |
| 4 | Invalid snapshot, failed consistency check, absent or ambiguous selection |
| 5 | Compiler, creation or output unavailable |
| 6 | Requested diff policy matched or upgrade regression confirmed |

Use `--fail-on new-grant,ffi,unknown`. Invalid arguments or unusable snapshots stop first. Otherwise any selected violation wins over incomplete coverage. new-grant includes new or rerouted nonempty edge, transitive and locked permissions and FFI boundaries. ffi includes callbacks and declared symbols. unknown matches gaps on either side. A request by itself is not an approval. check returns 4 for known violations even alongside gaps.

## Compatibility and limits

| Input | Coverage |
|---|---|
| Blood 0.0.23 package and explicit workspace members | Bounded local data subset including .Path, aliases, test edges and explicit caps |
| Lock schema 1, .Blood, .Git and external Grant | Observations only. No remote fetch, digest verification or effective authority confirmation |
| Other toolchains, glob members, unknown fields, missing evidence | Incomplete or incompatible |

Use stable files. The reader refuses symlink components and external path reads. See docs/limitations.md for race assumptions, bounds and unsupported syntax, docs/upstream.md for the pinned compatibility table, and docs/specimen.md for reproduction. The CLI itself lists zero dependencies beyond implicit std and declares .Clock, .Env, .Fs, .Process, .Random and .Stdio. No FFI grants were observed in its manifest.

This independent project uses MIT licensing. ROADMAP.md records the Milestone 3 and 4 implementations and future work. No registry or hosted service is part of this release.
