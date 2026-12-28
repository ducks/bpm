# Working on BPM

Keep CLI behavior and domain tests in Blood under cli/. Read package.blood first. Its src field keeps compiler discovery away from Nix symlinks and fixtures. Use the pinned compiler and the explicit Blood package structure.

Enter nix develop. Run blood --version, blood guide packages and blood guide std. The expected release is 0.0.23. The source URL and verified hash are in blood.nix. Read skills/blood/SKILL.md and references/language.md from that exact archive, or use https://github.com/anomalyco/blood/tree/f3fc22cb0beab5bef698feaf274a7d472deb61af/skills/blood. Look up signatures with blood map --sig 'std.sys.*' or blood show --docs inside a trusted package. Compile a tiny probe with blood new in a disposable directory when syntax is uncertain.

Run blood test while iterating and make ci before handoff. Keep caches outside the checkout. Use tests/native.sh for trusted native comparisons. Never invoke Blood, hooks, commands or tools from a target during inspection. Keep unknown evidence visible, update replay tests and docs/schema.md for format changes, and preserve the distinction between requests and approvals. Do not commit local outputs or captured private data.
