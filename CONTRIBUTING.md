# Contributing

Start with AGENTS.md and docs/limitations.md. Reproduce a metadata problem in a small fixture with explicit caps. Label malformed data and compare trusted cases with the pinned compiler in a temporary home. Keep the extraction and interpretation changes separate from presentation. Add a Blood unit test for each domain rule and a replay assertion for the CLI. Run make ci, then nix flake check. Run make docker-test for container changes and nix build .#nixos-test for NixOS changes. No publishing is part of these checks.

Use UTC DateVer for releases and independent integer schema versions. Include the exact toolchain output, command, expected evidence, observed exit status and redacted example with a bug report.
