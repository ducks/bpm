# Scope and development notes

The first pass required roughly a thousand lines of Blood including unit tests. Most work went into restricting the data grammar, keeping edge context through normalization, and making the loader, cache and compiler agree in Nix. No bootstrap language was needed. std.sys.Fs, MemFs, TempDir, Process, std.json and the ordinary collection types all worked. Blood rejects closing the same linear descriptor twice on an error path. exclusive explicitly closes on write failure and consumes the descriptor once on success.

## Two small reproducers

In an isolated checkout with the 0.0.23 wrapper, run the following from a disposable parent.

    blood new hello
    cd hello
    BLOOD_CACHE_DIR="$PWD/cache" blood check

The compiler refuses a cache inside its checkout. Use a separate writable root. Next, using an external cache, create a result symlink to an existing directory beside the project.

    mkdir ../empty
    ln -s ../empty result
    blood check

The loader rejects result as a symbolic link when scanning the whole package. This also occurs after nix build. BPM uses src set to cli to restrict discovery. These observations describe 0.0.23 behavior and make no claim of compiler defects.

## Evidence limits

- Supply the workspace root explicitly. No search of parents, glob expansion, additional analysis roots, Git checkout manipulation or cache traversal. With one entry BPM selects it. Otherwise a single member is selected or a deterministic fallback is marked ambiguous. Test edges retain test_deps labels. They participate in reachability.
- The recursive data reader accepts simple native records, literal lists, line comments, ASCII identifiers and restricted strings. It flags escaped strings, complex expressions, glob members, unrecognized fields, unsupported Ffi options and unknown versions. It rejects a whole affected file with a zero-based byte offset. It does not enforce every native grammar or type constraint. Unrecognized data cannot establish empty authority. Missing Package.caps contributes a gap even when Blood accepts the package.
- The review covers declarations, including appropriate caller ceilings and direct allowances. No effective service flow is inferred. External locks, transitive Grant chains, source integrity, digest freshness and fetched code cannot be independently confirmed from these files. Remote nodes remain incomplete even with a pin. BPM checks selected mismatches and cycles. Use blood check separately on trusted sources for the full verdict. No sandbox is implied.
- Workspace names are graph keys. Multiple sources under one name retain separate evidence but traversal can conflate them, so ambiguity always limits coverage. A path alias resolves to the listed member. Snapshot identity is structural. Multiple identical facts are compared as a set. Shortest witnesses use alphabetical breadth-first search. why adds at most four incoming alternatives, without enumerating all paths through shared ancestors.
- Metadata is limited to 64 KiB per file, 64 members, 512 member records, 256 child records per file, 128 list values, 1024 facts and 1024 bytes per route. Tree stops at depth 24 or 256 lines with a marker. Snapshots are capped at 2 MiB. Preserve the canonical serialization. A manually altered file can lie about evidence. Never trust provenance from a snapshot alone.
- Inputs must stay stationary. Directory components are checked with lstat and files opened with bounded no-follow reads. A hostile concurrent directory swap is outside this model. Use an immutable copy or read-only mount. init requires a stable trusted parent. It reserves a fresh directory and creates only new files. If storage fails mid-copy a partial new directory may remain for manual review. The native staging directory is disposable.
- tests/replay.sh creates malformed cycles, duplicate lock names, fake digests, unknown fields, unsafe paths and truncated chains. fixtures/routes is a metadata-only graph for shared grants. D is intentionally unsupported. A and C are real accepted workspaces. B is the rejected proposal. The sentinel is read only.
