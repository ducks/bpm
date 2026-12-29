# No scheduler and no upload. Provision dependencies before invoking.
set -euo pipefail
umask 077
[[ ! -L runs && ! -L dist ]]
mkdir -p runs
exec 8>runs/.launch.lock
flock -n 8 || { echo 'Campaign in progress' >&2; exit 1; }
read -r _ _ pin _ _ <scripts/launch/history.tsv
export BLOOD_REV=${BLOOD_REV:-$pin}
test "$BLOOD_REV" = "$pin"
if [[ ${1:-} == daily && -L dist/first-pulse ]]; then
    previous=$(readlink dist/first-pulse)
    today=$(date -u +%F)
    if jq -e --arg date "$today" --arg pin "$pin" '.revision==$pin and (.observed|todate|startswith($date))' dist/first-pulse/survey/packages.json >/dev/null; then
        bash scripts/launch/select.sh "${previous##*/}"
        echo 'Already observed today'
        exit 0
    fi
fi
: "${BLOOD_SRC:?set BLOOD_SRC}" "${BLOOD_ARCHIVE:?set BLOOD_ARCHIVE}"
r=$(mktemp -d "runs/$(date -u +%Y%m%dT%H%M%SZ)-XXXXXXXX")
echo "Campaign $r"
date +%s >"$r/start"
df -Pk . >"$r/disk"
free -h >"$r/memory"
nproc >"$r/cores"
(( $(awk 'NR==2{print $4}' "$r/disk") > 1450000 )) || { echo 'Need 1.45GB of working space'; exit 1; }
stage() {
    local name=$1 rc=0
    shift
    printf '%q ' "$@" >>"$r/invocations"
    "$@" >"$r/$name.log" 2>&1 || rc=$?
    echo " exit=$rc" >>"$r/invocations"
    tail -c 360 "$r/$name.log"
    return "$rc"
}
stage count bash -x scripts/launch/count.sh "$r"
if [[ ${PULSE:-1} == 1 ]]; then stage pulse bash scripts/launch/pulse.sh "$r/pulse"; fi
if [[ ${PRESSURE:-1} == 1 ]]; then stage bench bash -x scripts/launch/pressure.sh "$r/bench"; fi
stage release bash scripts/launch/release.sh "$r"
date +%s >"$r/finished"
