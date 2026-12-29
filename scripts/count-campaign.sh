set -euo pipefail
base=${1:?new run directory}
src=${BLOOD_SRC:?set BLOOD_SRC to the extracted compiler pin}
pin=f3fc22cb0beab5bef698feaf274a7d472deb61af
id=$(sha256sum cli/*.blood | sha256sum | cut -d' ' -f1)
common=(--source "$src" --profile first-party --revision "$pin" --extractor "$id")
if [[ -n ${NATIVE:-} ]]; then common+=(--native "$NATIVE"); fi
build/bpm survey plan "${common[@]}" --output "$base" | tee /dev/stderr | grep -q 'snapshot=341a32e4696a4722ba626b6368b07a3ccb5f289bf70dadc01cfac8929fad91b1' || {
    echo 'Expected the exact upstream source snapshot from blood.nix' >&2; exit 1;
}
build/bpm survey run "${common[@]}" --output "$base" --json || test $? = 3
build/bpm survey show "$base" --json >"$base/summary.json" || test $? = 3
build/bpm survey report "$base" >"$base/report.md" || test $? = 3
jq -e '.data.survey | .eligible>0 and .not_attempted==0 and .eligible==(.complete+.partial+.unsupported+.timed_out+.failed)' "$base/summary.json" >/dev/null
