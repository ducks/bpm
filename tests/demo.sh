set -eu
t=$(mktemp -d)
trap 'rm -rf "$t"' EXIT
for state in A B C D; do
    cp -R "fixtures/$state" "$t/"
    status=0
    build/bpm snapshot --project "$t/$state" --output "$t/$state.json" >/dev/null || status=$?
    if [[ $state == D ]]; then test "$status" = 3; else test "$status" = 0; fi
done
build/bpm why helper --project "$t/C"
for pair in AB BC AC; do
    echo "=== ${pair:0:1} -> ${pair:1:1}"
    build/bpm diff --from "$t/${pair:0:1}.json" --to "$t/${pair:1:1}.json"
done
echo '=== C -> D (expect unknown policy rejection)'
status=0
build/bpm diff --from "$t/C.json" --to "$t/D.json" --fail-on unknown --json >"$t/result" || status=$?
test "$status" = 6
jq -e '.coverage | select(length > 0)' "$t/result"
