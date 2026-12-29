# Rebuild from sealed observations, with no compiler or package invocation.
set -euo pipefail
umask 077
r=${1:?private run}
candidate=${2:?fresh candidate directory}
[[ $candidate =~ ^dist/candidates/[A-Za-z0-9_-]+$ ]]
[[ ! -L dist && ! -L dist/candidates && ! -L $candidate && -d $candidate ]]
[[ -z $(ls -A "$candidate") ]]
test -f "$r/count/finished"
for d in pulse bench; do
    [[ ! -d $r/$d || -s $r/$d/finished ]] || { echo "Incomplete $d" >&2; exit 1; }
done
b=build/bpm
repeat=$(mktemp -d "$r/rebuild.XXXXXXXX")
# Never let stale derived results stand in for the stored run.
replay() {
    local expected=$1 rc=0
    shift
    "$b" survey "$@" --json >"$repeat/check" || rc=$?
    [[ $rc == 0 || $rc == 3 ]]
    cmp "$expected" "$repeat/check"
}
replay "$r/count/findings.json" findings "$r/count/base"
replay "$r/count/self.json" explain "$r/count/projects/bpm" bpm
for day in 1 3; do
    if [[ -d $r/count/day$day ]]; then
        "$b" survey show "$r/count/day$day" --json >"$repeat/show" || test $? = 3
        diff <(jq .data.survey "$repeat/show") <(jq .data.survey "$r/count/day$day.json")
        if [[ -e $r/count/change$day.json ]]; then
            replay "$r/count/change$day.json" compare "$r/count/day$day" "$r/count/base"
        fi
    fi
done
for to in "$candidate" "$repeat"; do
    "$b" survey export "$r/count/base" --output "$to/survey"
    "$b" survey validate "$to/survey"
    node scripts/launch/export.mjs "$r" "$to"
done
diff -qr "$candidate/survey" "$repeat/survey"
diff -qr "$candidate/evidence" "$repeat/evidence"
echo 'Offline replay matched'
SURVEY=$candidate/survey EVIDENCE=$candidate/evidence RELEASE_SITE=$candidate/site PARTIAL=0 bash site/render.sh
node scripts/launch/audit.mjs "$candidate"
