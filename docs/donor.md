# Universal Donor

Use equivalent to check one proposed substitution at a time. The source language and package select the caller’s contract. A set of reviewed target revisions can have completely different names. BPM never infers compatibility from names.

```sh
make build
build/bpm equivalent --from rust bloodwork \
  --require fixtures/donor/ranks.json --evidence fixtures/donor/runs.json --json |
  jq '.data.donors[] | {name, decision, incompatible, next}'
```

## A decision for Bloodwork

Bloodwork’s Rust history builder computes nearest ranks at P50, P95 and P99. The example covers only that calculation through a byte-stream adapter. It takes ASCII decimal u64 samples separated by LF with an optional final LF, up to 4096 bytes. Successful output has one decimal and LF per result. Empty input produces no ranks. Invalid samples produce exit 2, empty stdout and invalid followed by LF on stderr.

| Blood target | Saved comparisons | Decision while fresh |
|---|---|---|
| ranks | 11 of 11 matched | Verified for these cases only |
| ranks-negative | 9 of 11 matched | Retain Rust. Stdout differed on ten and twenty |

For a caller check, pass nine zeros and one one, each on a separate line. Expect 0, 1, 1 on separate lines. The mutant uses P90 for the second line and returns 0, 0, 1. Retain the Rust scheduler and tracing in either case. Interpolation, floating point, large streams and scheduler behavior remain untested. Nothing here measures performance or triggers migration.

## Evidence provenance

The fixtures are a portable projection of stored rewrite-in-blood schema 2 runs for the Bloodwork specimen. The donor repository checkout was 33a7415ab7f650dc8df23c381fe3df4120b85d8b. The original helper is src/ice.rs lines 233–241 at Bloodwork revision 9ce052c7bfe1361c170460315fae3f6c054ec9b1. The extracted helper matched those bytes. The observed environment was x86_64-linux and Blood 0.0.23.

During fixture preparation, both compact sorted-key run seals were recomputed. The source, adapter, contract, manifest, corrected target and P90 mutation were checked against corpus/ranks. For all 22 comparisons, saved stdin, stdout, stderr and termination records were checked against the run records. The Rust outcomes also matched the literal contract expectations. No program was rerun to make these fixtures. The records preserve the original finish times. The public BW-006 proposal summary alone lacks the case evidence required here.

- https://github.com/ducks/bloodwork/blob/9ce052c7bfe1361c170460315fae3f6c054ec9b1/src/ice.rs
- https://github.com/ducks/rewrite-in-blood/tree/33a7415ab7f650dc8df23c381fe3df4120b85d8b/corpus/ranks
- https://github.com/ducks/rewrite-in-blood/blob/33a7415ab7f650dc8df23c381fe3df4120b85d8b/docs/donors.md

## Import and replay

Review a producer’s sealed run and raw files in its own workflow before exporting the restricted fields in docs/schema.md. Supply a trusted --require file independently of --evidence. Their hashes bind an exact capture to a decision. Anyone able to replace both files can fabricate an observation. BPM checks the portable projection offline. It has no access to raw runs, runtime binaries or a producer’s private paths.

Use --compiler with the SHA-256 of the intended Blood executable and --platform with its platform ID when evaluating a different environment. Otherwise BPM uses the pins in --require. It never probes the host compiler for this command. Changing the intended target requires updating the caller’s target or manifest digest. Recollect evidence after any such change.

The default maximum age is seven days. --max-age accepts 1 through 31536000 seconds. Old observations stay useful for review and yield retain. To exercise both decisions after expiry, run bash tests/donor.sh after make build. The replay simulates fresh and stale times on temporary copies only. Running equivalent without a pair of files, for example build/bpm equivalent --from python requests, returns 3 with a coverage gap. No service or implicit index is consulted.
