# Blood 0.0.23 compatibility

Every row below refers to f3fc22cb0beab5bef698feaf274a7d472deb61af and the Linux x86_64 release. The compiler prints `blood 0.0.23 (#1b505c10, store vintage #ce5d0f30)`. The two short identifiers are compiler output, separate from the source commit. The release and source pair is shared with Bloodwork. The source-built standard store worked with the release. Archive SHA-256 values were recomputed locally.

| Artifact | SHA-256 |
|---|---|
| https://github.com/anomalyco/blood/releases/download/v0.0.23/blood-0.0.23-linux-x86_64.tar.gz | 22bc7b4896607dfc0d69dab91db54416b94367b81646e77d12054f682866ec9a |
| https://codeload.github.com/anomalyco/blood/tar.gz/f3fc22cb0beab5bef698feaf274a7d472deb61af | c60354962c04f70e8a442c07977edf244d5383e2d626469df023f9e4fc55b4f9 |

Starting points were https://github.com/anomalyco/blood and https://blood-lang.org/. Use skills/blood/SKILL.md at the pin. Its syntax overview still mentions v0.0.22. The dev link skills/blood/references/packages.md is absent in this archive. Use `blood guide packages` and compiler/drive_core/workspace/{manifest/parse,lock}.blood as the versioned references. The pinned nixpkgs tree had no by-name Blood language package here. blood.nix reuses the local Bloodwork MIT derivation. autoPatchelfHook supplies the loader and libraries for the upstream ELF, the wrapper selects Clang and LLD, and compilation reads a prebuilt standard store. docs/releasing.md lists x86-64-v3 (AVX2) and glibc 2.34+ for the compiler. This flake supplies its own glibc. Only the x86_64-linux output is exposed.

## Controlled probes

Run in temporary homes with independent compiler caches. Help for each pkg operation, including search, returned the shared usage. Invoking search, tree and diff themselves confirmed rejection. tests/captures/pkg.txt, why.json and refusal.txt preserve the small outputs.

| Operation and input | Observed result | Writes and offline behavior | BPM decision and open questions |
|---|---|---|---|
| --help, --version, guide packages, pkg --help | text, global --json and --frozen, pkg --offline and --dry-run | worked locally with launcher pinned | doctor probes version and pkg help only. Flags vary by verb |
| new hello, new helper --lib, new trial --workspace | package.blood and starter code or workspace.blood, dotfiles and AGENTS.md | creates files locally | init stages new in a private directory. Future file sets need review |
| pkg add ../helper --offline inside app | added Dep with .Path and ../helper | rewrote package.blood locally | observe source and alias. External fetch behavior untested |
| pkg remove report --dry-run in A/app | would remove report | local preview | no BPM removal. Atomicity untested |
| pkg update --offline --dry-run in A/app | unchanged | local preview | external version selection left to Blood |
| pkg lock --offline then pkg fetch --offline | zero verified externals, Lock with empty deps | lock writes package.lock. Fetch needs populated caches for externals | workspace nodes come from manifests. External bytes unverified |
| pkg why helper --json in B | chains from app, report and helper even when check rejects | local pkg interface, no compiler store per help | choose application route. A .Path alias queried by alias failed natively, canonical name worked. BPM also looks up aliases |
| pkg info helper --json in A and C | workspace path and caps [] versus ["Fs"] | local | native [] also appeared for a package omitting caps. Preserve absence |
| pkg search, tree, diff | argument errors | local | BPM supplies tree and snapshot review. No central registry in guide |
| map, check, lint, test, build | outlines, verdicts, native executable | compiler cache writes, default store sync, local after provisioning | trusted builds only. map covers workspace symbols. No general workspace metadata export found |
| check in A/B/C | pass, missing .Fs, pass | local, can populate store | replay exact B rejection. BPM compares even refused proposals |
| fmt | unknown command | local | fmt-check checks whitespace and native syntax |
| toolchain selection, guide packages | parent pins, default compiler and possible switch/download | local wrapper forces local, disables auto selection | BPM never probes within a target. No test of downloads |

A project can use .Blood at its compiler tag, .Path or implicit workspace member by name, or .Git with a selector and optional subpath. The lock records external LockedDep rows with revision/commit, digest, optional source and transitive names. Schema defaults to 1. std is implicit. A fresh executable has no declared dependency. Workspace members can be enumerated explicitly or with globs. BPM supports explicit lists. Unresolved paths stay unknown.

Package.caps is a ceiling, and omitting it leaves a workspace package unrestricted by that field. Dep.caps is an edge allowance. A workspace dependency declaring a capability needs coverage by its caller and edge. Test budgets are separate. An external transitive Grant uses a via chain at the workspace or standalone root. Fetched manifests cannot grant themselves that authority. allow_callbacks requires external approval and allow_ffi. Passing a service to a function can matter even with caps: []. BPM does not analyze needs, provide or runtime effects.

Future inventory from source and guide only, except BLAKE3 used for URL fingerprints. pkg/http includes HTTP and TLS, pkg/tar covers tar formats, std.compress includes gzip and zstd, std.tasks supports concurrent work, and std.hash and std.crypto provide integrity primitives. Upstream warns that crypto and TLS are unaudited. No remote acquisition or unpacking in BPM.
