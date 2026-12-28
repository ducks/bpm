set -euo pipefail
b=$PWD/build/bpm
t=$(mktemp -d)
trap 'rm -rf "$t"' EXIT
cp -R fixtures/{A,B,C} "$t/"
cp tests/captures/{refusal.txt,why.json} "$t/"
cd "$t"
export HOME=$t BLOOD_CACHE_DIR=$t/cache
"$b" doctor --json | jq -e '.diagnostics==[]'
"$b" init ./hello
test -s hello/package.blood
if "$b" init ./hello; then exit 1; fi
ln -s missing linked
if "$b" init linked; then exit 1; fi
for x in A C; do
    (cd "$x"; blood pkg lock --offline; blood check; blood pkg info helper --json)
    rm -rf "$t/cache"
done
cd B
if blood check >actual 2>&1; then exit 1; fi
diff -u ../refusal.txt actual
blood pkg why helper --json | diff -u ../why.json -
"$b" why helper | grep -F 'app -> report -> helper'
