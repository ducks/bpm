# Copy metadata and Blood sources as regular files, without invoking project tooling.
set -euo pipefail
out=${1:?new destination}
base=$(git rev-parse HEAD)
extractor=$(sha256sum cli/*.blood | sha256sum | cut -d' ' -f1)
mkdir "$out" "$out/inputs"
run() {
    local key=$1 from=$2 rev=$3 status=0
    shift 3
    if [[ ! -d "$from" ]]; then echo unavailable >"$out/$key.status"; return; fi
    local dest=$out/inputs/$key
    mkdir "$dest"
    while IFS= read -r -d '' path; do
        rel=${path#"$from"/}
        mkdir -p "$dest/$(dirname "$rel")"
        cp --no-dereference "$path" "$dest/$rel"
    done < <(find "$from" -type f \( -name '*.blood' -o -name package.lock \) -print0)
    build/bpm survey run --source "$dest" --profile dogfood --bpm-revision "$base" --extractor "$extractor" --revision "$rev" --output "$out/$key" "$@" --json >"$out/$key.json" || status=$?
    [[ $status == 0 || $status == 3 ]] || exit "$status"
}
mkdir "$out/self"
cp package.blood "$out/self"
cp -R cli "$out/self/"
flags=()
if [[ -n ${NATIVE:-} ]]; then flags=(--native "$NATIVE"); fi
run bpm "$out/self" "$(git rev-parse HEAD)" "${flags[@]}"
bw=${BLOODWORK:-../bloodwork}
rib=${REWRITE:-../rewrite-in-blood}
run bloodwork "$bw/experiments" "${BW_REVISION:-local}"
run soft-serve "$bw/workloads/icecream/blood" "${BW_REVISION:-local}"
run pressure "$bw/studies/BW-002" "${BW_REVISION:-local}"
run rewrite "$rib/solutions" "${RIB_REVISION:-local}"
run upstream-apps "${BLOOD_SRC:-.missing}/apps" "${BLOOD_REVISION:-local}"
run upstream-examples "${BLOOD_SRC:-.missing}/examples" "${BLOOD_REVISION:-local}"
