# Pulse • Blood compatibility reports

Pulse is an optional Rust service. Each invocation consumes an operator-approved plan and a Circulation cache, runs a matrix of isolated jobs, and writes one new static JSON file. BPM needs only that file. There is no API, background client, automatic package approval or toolchain switch.

## Offline review

    bpm pulse --report pulse/fixtures/pulse-regression.json --json
    bpm upgrade --preview --report pulse/fixtures/pulse-regression.json
    bpm upgrade --preview --report pulse/fixtures/pulse-recovery.json
    bpm upgrade --preview --report pulse/fixtures/pulse-recovery.json --to development

The files are real local captures from disposable Git fixtures. The repository label ducks/tracekit is an example. There is no remote submission. The previous compiler accepted std.log.TraceId.zero(). Blood 0.0.23 removed that API. Its build rejected the same source twice with trait_impl. The second package revision removes that call and declares .Clock. This demonstrates recovery by a source change. It does not show a compiler fix or prove clock use. See the 0.0.23 api-diff.txt and UPGRADE.md assets at https://github.com/anomalyco/blood/releases/tag/v0.0.23.

The development row deliberately selects an absent image to exercise missing capacity. For a real development build, supply its exact Docker image ID and version token as printed by blood --version. Previous and current are mandatory per architecture. Development is opt-in. The shipped Linux worker checks CPU features and exercises a known-good executable and test before touching a package. Other hardware returns unsupported_platform.

## Live demo

Use a local Linux x86_64-v3 machine with Nix, Cargo and Rust (tested with 1.100.1), curl, Docker Engine and configured Git identity. The daemon must see the same /tmp and /nix/store as the service. Run in the trusted BPM checkout.

    nix develop
    make pulse-provision
    make pulse-test
    make pulse-demo

Provisioning downloads the locked Cargo dependencies and two official release archives. pulse/provision.sh checks SHA-256 before extracting only the compiler and standard store. Set PULSE_ARCHIVES to an existing directory containing those archives to reuse them. The Docker builds use scratch without network access. The runtime descriptor enumerates the Nix Clang and coreutils closures. Keep their store paths alive and reprovision after changing the shell. Images stay local. make clean removes the local build directory, including generated demo reports, but leaves Docker images and Cargo's target directory alone.

The demo creates an independent Git fixture in build/pulse/run.*, pins both revisions through Circulation, tests the matrix twice and reads the reports offline. It never pushes. tests/pulse.sh replays the stored cases with fresh timestamps in temporary copies. The CI suite runs replay and Rust tests without requiring Docker access for the Pulse worker.

## Operate a monitor

Use a trusted machine dedicated to untrusted builds. Obtain explicit repository consent and review the exact release through docs/circulation.md. Copy pulse/example.plan.json into private operator configuration and replace all fixture values with the approved release, source hash and locally verified image IDs. Omit the development row unless requested. Never let submitted code supply a plan, executable, runtime descriptor or image.

    export PULSE_BPM="$PWD/build/bpm"
    export PULSE_DOCKER="$(command -v docker)"
    cargo build --manifest-path pulse/Cargo.toml --release --locked
    pulse/target/release/blood-pulse plan.json build/pulse/runtime.json index.json cache new.json prior.json

The final prior report is optional. Output creation is exclusive. Transfer the file over a trusted channel. Retain old reports as evidence. The runner rejects unapproved or yanked releases, pin mismatches, unavailable cache content and malformed plans before scheduling builds. A successful invocation means a report was written. Read the rows for compatibility.

The sample systemd units under pulse/ are optional and disabled by default. Install the binary at /opt/blood-pulse/bin/blood-pulse. Configure a dedicated blood-pulse user, /etc/blood-pulse/runtime.env with absolute PULSE_BPM and PULSE_DOCKER, and a working directory /var/lib/blood-pulse/NAME containing plan.json, runtime.json, index.json, cache/ and a writable reports/ directory. The timer starts blood-pulse@NAME.service daily. Each run writes a separate invocation ID. The template records independent reports. Supply a trusted prior report as the final service argument to enable historical drift and recovery comparisons. No service is enabled by BPM.

## Worker boundary

The operator account has Docker access, which carries host-level privileges. The service clears the CLI environment, uses a local daemon and never exposes the socket to the job. BPM verifies the cache and installs into fresh staging. Each version check, preflight, build and test gets a disposable non-root container. Only read-only source and the enumerated immutable compiler closure are mounted. No repository credentials, Git directory or persistent compiler cache is shared. Do not put secrets into the selected image or source. The job can read those inputs.

Worker settings include no networking, a read-only root, no added privileges or Linux capabilities, 2 CPUs, 1 GiB memory including swap, 96 processes, 256 descriptors and 640 MiB temporary storage. The plan sets a 1–300 second wall budget per phase. Timeout kills the client and requests forced container removal. Cleanup after daemon failure is best effort. Raw compiler output is drained with bounded retention and omitted from reports. Containers share a kernel. Use a dedicated disposable host or VM for hostile code.

The service uses Blood's build and test commands for applications. Libraries without an entry use check and test. The latter still runs native tests. A successful command does not establish test coverage. Every candidate package failure gets a fresh attempt. Both phase and diagnostic category must repeat. An inconsistent result or failed retry infrastructure stays inconclusive. A regression also requires a passing previous row on the same architecture and a different immutable image. The comparison identifies a changed toolchain environment, without assigning blame to the compiler. Elapsed time is operational telemetry and never a compatibility threshold.
