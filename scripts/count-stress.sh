set -euo pipefail
out=${1:?new destination}
mkdir "$out"
for shape in chain fan diamond; do
    for size in 10 100 1000; do
        key=$shape-$size
        build/bpm survey generate --shape "$shape" --size "$size" --output "$out/$key"
        cmd=(build/bpm survey run --profile stress --source "$out/$key" --output "$out/$key.run" --json)
        if [[ -n ${SURVEY_TIME:-} ]]; then
            "$SURVEY_TIME" -f 'wall_seconds=%e max_rss_KiB=%M' -o "$out/$key.time" "${cmd[@]}" >"$out/$key.json"
        else
            "${cmd[@]}" >"$out/$key.json"
        fi
        edges=$((size-1))
        if [[ $shape == diamond ]]; then edges=$((size*2-3)); fi
        jq -e --argjson nodes "$size" --argjson edges "$edges" '.data.survey | .nodes==$nodes and .edges==$edges' "$out/$key.json"
    done
done
