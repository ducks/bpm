set -euo pipefail
unset EVIDENCE RELEASE_SITE
export BPM_TEST_SITE=1
tmp=$(mktemp -d build/site-test.XXXXXXXX)
trap 'rm -rf "$tmp"' EXIT
reject() {
    if SURVEY="$1" PARTIAL="${2:-0}" bash site/render.sh >"$tmp/log" 2>&1; then
        echo "Unexpectedly accepted invalid site data" >&2
        exit 1
    fi
}
PARTIAL=0 SURVEY='' bash site/render.sh
test -f build/site-fixture/packages/markdown/index.html
reject "$tmp/missing"
build/bpm survey generate --size 10 --output "$tmp/input"
build/bpm survey run --profile stress --source "$tmp/input" --output "$tmp/run" >/dev/null
build/bpm survey export "$tmp/run" --synthetic --output "$tmp/export"
PARTIAL=0 SURVEY="$tmp/export" bash site/render.sh
test ! -e build/site-fixture/packages/markdown
grep -q 'Synthetic examples' build/site-fixture/packages/index.html
echo '{}' >"$tmp/export/summary.json"
reject "$tmp/export"
reject "$tmp/export" 1
mkdir "$tmp/partial"
src=$tmp/export/packages.json
partial=$tmp/partial/packages.json
jq '.packages=[.packages[0]|{id,name}]' "$src" >"$partial"
SURVEY="$tmp/partial" PARTIAL=1 bash site/render.sh
grep -q Unknown "build/site-fixture/packages/$(jq -r .packages[0].id "$src")/index.html"
for change in '.schema=2' '.packages[0].id="../escape"' '.packages[0].name="<script>"' \
    '.packages[0].direct=["missing"]' '.packages[1].id=.packages[0].id' '.packages[1].name=.packages[0].name'; do
    jq "$change" "$src" >"$partial"
    reject "$tmp/partial" 1
done
echo 'Site input checks passed'
