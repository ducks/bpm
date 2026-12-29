# Pinned, serial, offline campaign with immutable per-item observations.
set -euo pipefail
umask 077
r=${1:?run}
src=${BLOOD_SRC:?set BLOOD_SRC}
archive=${BLOOD_ARCHIVE:?set BLOOD_ARCHIVE}
read -r _ _ pin tree hash <scripts/launch/history.tsv
test "${BLOOD_REV:-$pin}" = "$pin"
test ! -L "$src"
echo "$hash  $archive" | sha256sum -c -
mkdir "$r/count"
d=$r/count
git status --porcelain >"$d/before"
sha256sum package.blood cli/*.blood >"$d/self-before"
base=$(git rev-parse HEAD)
id=$(sha256sum cli/*.blood | sha256sum | cut -d' ' -f1)
echo "$base $id $pin $tree" >"$d/identity"
sha256sum build/bpm >"$d/binary"
blood --version >"$d/compiler"
build/bpm --version >"$d/version"
inspect() {
    local status=0
    timeout "${ITEM_SECONDS:-90}" build/bpm survey "$@" --json || status=$?
    echo "$status $*" >>"$d/status"
    [[ $status == 0 || $status == 3 ]]
}
common=(--profile first-party --bpm-revision "$base" --extractor "$id")
flags=("${common[@]}" --revision "$pin" --source "$src")
inspect plan "${flags[@]}" >"$d/plan"
grep -q 'snapshot=341a32e4696a4722ba626b6368b07a3ccb5f289bf70dadc01cfac8929fad91b1' "$d/plan"
# Metadata pilots from a disposable copy, including an application with grants.
mkdir "$d/pilot"
for p in lz4 tui git; do
    mkdir "$d/pilot/$p"
    cp "$src/pkg/$p/package.blood" "$d/pilot/$p/"
done
cp package.blood "$d/pilot/"
inspect run --source "$d/pilot" --output "$d/smoke" >"$d/smoke.json"
for p in bpm lz4 tui git; do inspect explain "$d/smoke" "$p" >"$d/$p.pilot"; done
# Only the verified release archive reaches the native metadata tool.
bash scripts/count-native.sh "$archive" "$d/native"
flags+=(--native "$d/native")
inspect run "${flags[@]}" --take 4 --output "$d/base" >"$d/part.json"
inspect run "${flags[@]}" --output "$d/base" --resume >"$d/base.json"
inspect findings "$d/base" >"$d/findings.json"
build/bpm survey report "$d/base" >"$d/report.md" || test $? = 3
for p in grpc git ffv1 flac yaml tui walk lz4; do inspect explain "$d/base" "$p" >"$d/$p.json"; done
inspect run "${flags[@]}" --output "$d/repeat" >"$d/repeat.json"
normalize() { jq -cs 'map(.reading | del(.elapsed_ns))' "$1"/????????????????????????????????????????????????????????????????.json; }
normalize "$d/base" >"$d/normalized"
normalize "$d/repeat" | cmp - "$d/normalized"
jq -e '.data.survey|.not_attempted==0 and .eligible>0' "$d/base.json"
export NATIVE=$d/native BLOOD_REVISION=$pin
export BW_REVISION=$(git -C "${BLOODWORK:-../bloodwork}" rev-parse HEAD 2>/dev/null || echo local)
export RIB_REVISION=$(git -C "${REWRITE:-../rewrite-in-blood}" rev-parse HEAD 2>/dev/null || echo local)
bash scripts/count-dogfood.sh "$d/projects"
inspect explain "$d/projects/bpm" bpm >"$d/self.json"
inspect plan "${common[@]}" --revision "$pin" --source "$src" >"$d/after-plan"
cmp "$d/plan" "$d/after-plan"
git status --porcelain >"$d/after"
sha256sum -c "$d/self-before" >"$d/self-after"
diff -u "$d/before" "$d/after" >"$d/worktree.diff" || echo 'Review concurrent workspace edits'
while read -r day epoch rev tree digest; do
    file=${HISTORY_DIR:-.work/history}/$rev.tar.gz
    if [[ $day == 0 ]]; then continue; fi
    if [[ ! -f $file ]]; then continue; fi
    echo "$digest  $file" | sha256sum -c -
    tmp=$(mktemp -d "$d/source.XXXXXXXX")
    tar -xzf "$file" --strip-components=1 -C "$tmp"
    inspect run "${common[@]}" --revision "$rev" --source "$tmp" --output "$d/day$day" >"$d/day$day.json"
    if jq -e '.data.survey.eligible>0' "$d/day$day.json" >/dev/null; then
        inspect compare "$d/day$day" "$d/base" >"$d/change$day.json"
    fi
    rm -rf "$tmp"
done <scripts/launch/history.tsv
sha256sum -c "$d/binary"
date +%s >"$d/finished"
