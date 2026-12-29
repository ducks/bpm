set -euo pipefail
t=$(mktemp -d)
trap 'rm -rf "$t"' EXIT
b=$PWD/build/bpm
cp -R fixtures/{A,B,C,D,routes,sentinel} "$t/"
cd "$t"
expect() {
    local want=$1 rc=0
    shift
    BPM_BLOOD=/missing "$b" survey "$@" --json >out || rc=$?
    [[ $want == "$rc" ]] || { echo "expected $want, saw $rc for $*"; cat out; exit 1; }
    jq -e '.schema==1' out >/dev/null
}
mkdir empty
expect 3 run --source empty --output zero
expect 3 report zero
grep -q 'unavailable (0/0)' out
expect 4 run --source sentinel --output sentinel/inside
expect 4 plan --source missing
expect 2 run --source A
expect 4 plan --source A --files 1
expect 4 plan --source A --bytes 1
expect 4 run --source A --edges 1 --output limited
expect 4 run --source A --output-bytes 20 --output tiny
ln -s sentinel linked
expect 4 run --source linked --output bad
expect 4 run --source A --output linked/dump
ln -s ../A empty/link
expect 4 plan --source empty
find sentinel -type f -exec sha256sum {} + | sort >before
expect 0 run --profile third-party --source sentinel --output safe
expect 0 report safe
expect 4 export safe --output leak
test ! -e sentinel/EXECUTED
find sentinel -type f -exec sha256sum {} + | sort | cmp before -
expect 0 generate --shape diamond --size 10 --output generated
expect 3 run --profile stress --source generated --output trial --take 3
jq -e '.data.survey.not_attempted==7' out
expect 4 run --resume --source generated --output trial
expect 4 run --profile stress --resume --source generated --output trial --extractor changed
echo ' ' >>generated/p0/package.blood
expect 4 run --profile stress --resume --source generated --output trial
sed -i '$d' generated/p0/package.blood
expect 0 run --profile stress --resume --source generated --output trial
jq -e '.data.survey | .nodes==10 and .edges==17 and .depth==9 and .shared==8' out
expect 0 explain trial p0
jq -e '.data.observation.transitive==7' out
expect 4 export trial --output invalid
expect 0 export trial --synthetic --output site
expect 0 export trial --synthetic --output again
diff -r site again
expect 0 validate site
echo '{}' >site/summary.json
expect 4 validate site
cp again/summary.json site/
echo secret >site/private
expect 4 validate site
jq -c '.packages[0].direct=["missing"]' again/packages.json >bad-ref
cp bad-ref again/packages.json
expect 4 validate again
expect 0 generate --size 10 --shape cycle --output loop
expect 3 run --source loop --output loop-run
jq -e '.data.survey | .cyclic==10 and .depth==0' out
mkdir broken
echo 'Package { name: "x", caps: [], deps: [Dep { name:"y" }, Dep { name:"y" }] }' >broken/package.blood
echo 'broken' >broken/package.lock
expect 3 run --source broken --output errors
expect 0 explain errors x
jq -e '.data.observation.reasons | contains(["malformed-lock","duplicate-alias","unresolved-edge"])' out
mkdir broken/other
cp broken/package.blood broken/other/
expect 3 run --source broken --output duplicate
expect 4 explain duplicate x
echo 'Package { name:"x", private:"TOKEN-secret" }' >broken/package.blood
expect 3 run --source broken --output unsupported
expect 3 report unsupported
! grep -q TOKEN out
expect 0 run --source routes --output initial
sed -i 's/caps: \[\]/caps: [.Fs]/' routes/long/package.blood
expect 0 run --source routes --output changed
expect 0 compare initial changed
grep -q 'added long -> shared deps grants=.Fs' out
expect 0 run --source C --output approved
expect 3 run --source D --output incomplete
expect 3 compare approved incomplete
! grep -q 'removed report -> helper' out
mkdir failed
touch failed/package.blood
expect 3 run --source failed --output failed-run
jq -e '.data.survey.failed==1' out
expect 0 generate --shape chain --size 3 --output ordered
mkdir reordered
cp -R ordered/{p2,p1,p0} reordered/
expect 0 run --source ordered --output test-order
expect 0 run --source reordered --output test-reorder
diff <(jq .seal test-order/inventory.json) <(jq .seal test-reorder/inventory.json)
cp -R test-order tampered
record=$(find tampered -type f ! -name inventory.json | head -1)
sed -i 's/"complete"/"partial"/' "$record"
expect 4 show tampered
expect 0 plan --source ordered --output unwritten
test ! -e unwritten
expect 0 findings trial
jq -e '.data.findings | .components==1 and .distribution==[1,1,8] and .indirect_pairs==28 and .maximum==2 and (.leaders|length)==8' out
expect 0 generate --shape isolated --size 3 --output islands
expect 0 run --source islands --profile stress --output separate
expect 0 findings separate
jq -e '.data.findings | .components==3 and .distribution==[3]' out
expect 0 generate --shape cycle --size 1 --output self-loop
expect 3 run --source self-loop --profile stress --output single-cycle
jq -e '.data.survey | .cyclic==1 and .depth==0' out
base=1111111111111111111111111111111111111111
expect 4 plan --source islands --bpm-revision wrong
expect 0 run --profile stress --source islands --output attributed --bpm-revision "$base"
expect 0 export attributed --synthetic --output publication
expect 0 validate publication
grep -q "BPM $base " publication/report.md
echo "Blood Count replay passed"
