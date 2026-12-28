set -euo pipefail
t=$(mktemp -d)
trap 'rm -rf "$t"' EXIT
cp -R fixtures/* "$t/"
b=$PWD/build/bpm
cd "$t"
expect() {
    local want=$1 status=0
    shift
    "$b" "$@" --json >out || status=$?
    if [[ $status != "$want" ]]; then echo "unexpected $status for $*"; cat out; exit 1; fi
    jq -es 'length==1 and .[0].schema==1' out >/dev/null
}
assert_json() { jq -e "$1" out >/dev/null || { cat out; exit 1; }; }
hashes() { find A B C D sentinel -type f -print0 | sort -z | xargs -0 sha256sum; }
hashes >before
env -i "$b" --help | grep 'Offline'
env -i "$b" --version | grep 20261228
unset BPM_BLOOD
expect 5 doctor
BPM_BLOOD=/missing/compiler expect 5 doctor
expect 0 config
expect 2 why
expect 2 diff --from A --to B --fail-on invalid
expect 0 info --project sentinel
(cd sentinel && "$b" check && "$b" tree)
test ! -e sentinel/EXECUTED
expect 0 why helper --project C --offline
assert_json '.data.lines[1]=="app -> report -> helper" and (.data.facts|length)==2'
expect 0 list --direct --project A
assert_json '.data.facts|length==1'
expect 0 inspect report --project C
assert_json 'any(.data.facts[]; .kind=="request" and .owner=="helper" and .value==".Fs")'
expect 4 check --project B
expect 0 check --project C
expect 0 snapshot --project A --output a.json
expect 5 snapshot --project C --output a.json
expect 0 snapshot --project C --output c.json
expect 0 diff --from a.json --to c.json
cp out stable
expect 0 diff --from A --to C
cmp out stable
expect 6 diff --from A --to C --fail-on new-grant
expect 3 diff --from C --to D
assert_json 'all(.data.changes[]; .action!="removed")'
expect 6 diff --from A --to D --fail-on unknown
sed 's/"schema":1/"schema":2/' a.json >future
expect 4 diff --from future --to D --fail-on unknown
hashes >after
cmp before after
cp -R routes changed
sed -i 's/caps: \[\]/caps: [.Fs]/' changed/long/package.blood
expect 6 diff --from routes --to changed --fail-on new-grant
assert_json 'any(.data.changes[]; .fact.kind=="grant" and .fact.route=="app -> long -> shared")'
expect 0 tree --project routes
assert_json 'any(.data.lines[]; contains("[repeat]"))'
echo 'Package { caps: [], name: "shared" }' >changed/shared/package.blood
cp routes/long/package.blood changed/long/
expect 0 diff --from routes --to changed
assert_json '.data.changes==[]'
echo 'Package { name: "shared", caps: [], deps: [Dep { name: "app", caps: [.Fs] }] }' >changed/shared/package.blood
expect 0 tree --project changed
assert_json 'any(.data.lines[]; contains("[cycle]"))'
expect 4 check --project changed
assert_json 'any(.diagnostics[]; .=="dependency-cycle")'
echo 'Package { name: "long", caps: [.Fs], deps: [Dep { name: "alias", source: .Path { path: "../shared" } }] }' >changed/long/package.blood
expect 0 info alias --project changed
assert_json 'any(.data.facts[]; .kind=="alias" and .target=="shared")'
cp routes/shared/package.blood changed/shared/
sed -i 's|../shared|../../C|' changed/long/package.blood
expect 3 check --project changed
expect 3 why missing --project changed
expect 4 why missing --project C
mv changed/shared outside
ln -s ../outside changed/shared
expect 3 tree --project changed
ln -s C indirect
expect 3 info --project indirect
expect 5 snapshot --project C --output indirect/bad
mkdir ext
echo 'Package { name: "ext", caps: [], deps: [Dep { name: "d", source: .Git { url: "https://secret@example.invalid/x", tag: "v1" } }] }' >ext/package.blood
expect 3 info --project ext
assert_json 'any(.coverage[]; contains("missing-lock"))'
if grep -q secret out; then exit 1; fi
echo 'Lock { schema_version: 9, deps: [] }' >ext/package.lock
expect 3 check --project ext
assert_json 'any(.coverage[]; contains("unsupported-package.lock"))'
echo 'Lock { deps: [LockedDep { name: "d", url: "https://private/a", rev: "v1", hash: "fake" }, LockedDep { name: "d", url: "https://private/b", rev: "v1", hash: "fake" }] }' >ext/package.lock
expect 4 info d --project ext
assert_json 'any(.coverage[]; contains("ambiguous-d"))'
cp -R ext replacement
sed -i 's/private\/b/private\/c/;s/rev: "v1"/rev: "v2"/' replacement/package.lock
sed -i 's/name: "d"/name: "d", allow_ffi: true, allow_callbacks: ["ready"]/' replacement/package.blood
expect 6 diff --from ext --to replacement --fail-on ffi
assert_json 'any(.data.changes[]; .fact.kind=="url") and any(.data.changes[]; .fact.kind=="rev") and any(.data.changes[]; .fact.kind=="callback")'
if grep -Eq 'private|secret' out; then exit 1; fi
echo 'broken' >ext/package.blood
expect 3 tree --project ext
head -c 65537 /dev/zero >ext/package.blood
expect 3 check --project ext
mkdir deep
for i in {0..28}; do
    mkdir "deep/p$i"
    echo "Package { name: \"p$i\", caps: [], deps: [Dep { name: \"p$((i+1))\" }] }" >"deep/p$i/package.blood"
done
printf 'Workspace { members: [' >deep/workspace.blood
printf '"p%s", ' {0..28} >>deep/workspace.blood
echo '] }' >>deep/workspace.blood
expect 3 tree --project deep
assert_json 'any(.data.lines[]; contains("[truncated]"))'
mkdir grant
echo 'Package { name: "app", caps: [.Fs], deps: [Dep { name: "net", source: .Blood }], grants: [Grant { via: ["net","io"], caps: [.Fs], allow_ffi: true, allow_callbacks: ["on_read"] }] }' >grant/package.blood
expect 3 inspect app --project grant
assert_json 'any(.data.facts[]; .kind=="via" and .value==".Fs" and .route=="app -> net -> io")'
assert_json 'any(.data.facts[]; .kind=="via-callback" and .value=="on_read")'
sed 's/"request"/"future"/' c.json >invalid.json
expect 4 diff --from invalid.json --to C --fail-on unknown
sed 's/\.Fs/\.Mystery/g' c.json >invalid.json
expect 4 diff --from C --to invalid.json
echo 'replay passed'
