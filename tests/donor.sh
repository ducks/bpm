set -euo pipefail
t=$(mktemp -d)
trap 'rm -rf "$t"' EXIT
b=$PWD/build/bpm
cp fixtures/donor/*.json "$t/"
cd "$t"
expect() {
    local expected=$1 status=0
    shift
    BPM_BLOOD=/missing "$b" equivalent "$@" --json >out || status=$?
    test "$expected" = "$status" || { cat out; exit 1; }
}
expect 3 --from python requests
expect 3 --from rust serde_json --require ranks.json --evidence runs.json
expect 2 --from rust bloodwork --require ranks.json
test "$(head -c -1 runs.json | sha256sum | cut -d' ' -f1)" = "$(jq -r .evidence ranks.json)"
# Simulate fresh observations in temporary copies only. Never refresh published evidence.
now=$(date +%s)
jq -cj --argjson now "$now" '.runs[].observed=$now' runs.json >fresh
pin_copy() {
    jq -c --arg hash "$(sha256sum "$1" | cut -d' ' -f1)" '.evidence=$hash' ranks.json >spec
}
pin_copy fresh
query=(--from rust bloodwork --require spec --evidence fresh)
expect 0 "${query[@]}"
jq -e '.data.donors[0] | .decision=="verified-subset" and (.supported|length)==11' out
jq -e '.data.donors[1] | .decision=="retain" and .incompatible==["RANK/ten/stdout","RANK/twenty/stdout"]' out
expect 3 "${query[@]}" --compiler "$(printf '%064d' 0)"
jq -e 'all(.data.donors[]; .next=="repeat-on-requested-compiler" and .supported==[])' out
expect 3 "${query[@]}" --platform aarch64-linux
expect 2 "${query[@]}" --max-age 0
cp spec original
for change in '.scope.errors="ignore"' '.scope.operation="sum"' '.scope.domain="float"' \
    '.scope.revision=("a"*40)' '.scope.suite=("b"*64)' '.targets[].target=("c"*64)' \
    '.required |= .[1:]' '.required[0].stdin=("d"*64)' '.required[0].expected.code=42'; do
    jq -c "$change" original >spec
    expect 3 "${query[@]}"
    jq -e 'all(.data.donors[]; .decision=="retain")' out >/dev/null
done
cp original spec
jq -cj '.runs[].observed=1' fresh >modified
changed=(--from rust bloodwork --require spec --evidence modified)
expect 4 "${changed[@]}"
pin_copy modified
expect 3 "${changed[@]}"
jq -e 'all(.data.donors[]; .next=="refresh-observations")' out
for change in '.schema=2' '.runs += [.runs[0]]' '.runs[0].cases=[]' '.runs[0].observed+=3600' \
    '.runs[0].cases[0].target.code=256' '.runs[0].scope.operation="touch EXECUTED"' '.command="touch EXECUTED"'; do
    jq -cj "$change" fresh >modified
    pin_copy modified
    expect 4 "${changed[@]}"
done
test ! -e EXECUTED
echo 'Universal Donor replay passed'
