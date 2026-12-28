# Bloodwork specimen for local replay

BPM 20261228, Linux x86_64, Blood 0.0.23 (#1b505c10, store vintage #ce5d0f30), upstream f3fc22cb0beab5bef698feaf274a7d472deb61af. The specimen is the native workspace fixtures/A through fixtures/C and deliberately incomplete fixtures/D. Canonical A and C observations are stored in docs/examples/. Hash the files with sha256sum when collecting a run.

    nix develop -c make release
    nix develop -c make test-integration demo
    build/release/bpm diff --from fixtures/A --to fixtures/B --json
    build/release/bpm diff --from fixtures/B --to fixtures/C --fail-on new-grant
    build/release/bpm diff --from fixtures/C --to fixtures/D --fail-on unknown

Expected statuses of the three comparisons are 0, 6 and 6. Check the added .Fs request by helper, the report → helper and app → report approvals, and incomplete evidence. Native check accepts A and C and refuses B. Replay evidence in tests/captures is local and no results are submitted.
