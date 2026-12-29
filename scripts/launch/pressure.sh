# Deterministic (no random inputs). One warm-up followed by timed fresh inventories.
set -euo pipefail
umask 077
out=${1:?new run}
timer=${SURVEY_TIME:-$(type -P time)}
reps=${REPEATS:-5}
[[ $reps =~ ^[1-9]$ ]]
mkdir "$out"
ulimit -v 1572864 -f 16384
sha256sum build/bpm >"$out/binary"
date +%s >"$out/start"
echo "${ITEM_SECONDS:-90}" >"$out/limit"
for shape in chain diamond fan wide cycle isolated; do
    sizes=(10 100 1000)
    case "$shape" in
        fan|wide) sizes=(100 1000 10000);;
        cycle|isolated) sizes=(1 10 1000);;
    esac
    for size in "${sizes[@]}"; do
        if (( $(df -Pk "$out" | awk 'NR==2{print $4}') < 700000 )); then break; fi
        key=$out/$shape-$size
        echo "$key"
        "$timer" -f '%e %M' -o "$key.generate" timeout 30 build/bpm survey generate --shape "$shape" --size "$size" --output "$key"
        for ((i=0;i<=reps;i++)); do
            rc=0
            "$timer" -q -f '%e %M' -o "$key.$i.time" timeout "${ITEM_SECONDS:-90}" build/bpm survey run --profile stress --source "$key" --files 30000 --output "$key.$i.run" --json >"$key.$i.json" || rc=$?
            echo "$rc" >"$key.$i.rc"
            if [[ $rc != 0 && $rc != 3 ]]; then break; fi
            jq -c '.data.survey|del(.elapsed_ns)' "$key.$i.json" >"$key.$i.normal"
            cmp "$key.0.normal" "$key.$i.normal"
            if [[ $i == 0 ]]; then
                root=$(jq -r '.inventory.roots[]|select(.dir=="p0")|.id' "$key.0.run/inventory.json")
                build/bpm survey explain "$key.0.run" "$root" --json >"$key.explain" || test $? = 3
            else
                # Discard only redundant synthetic checkpoints after checking their totals.
                rm -rf "$key.$i.run"
            fi
        done
        if [[ $rc == 124 || $rc == 137 ]]; then break; fi
    done
done
sha256sum -c "$out/binary"
date +%s >"$out/finished"
