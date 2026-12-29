set -euo pipefail
t=$(mktemp -d)
trap 'rm -rf "$t"' EXIT
# Refresh time only in temporary replay copies. Keep stored evidence unchanged.
for x in regression recovery; do
    jq -c --argjson now "$(date +%s)" '.observed_at=$now' "pulse/fixtures/pulse-$x.json" >"$t/$x"
done
expect() {
    local expected=$1 status=0
    shift
    build/bpm "$@" --json >"$t/out" || status=$?
    test "$status" = "$expected" || { cat "$t/out"; exit 1; }
}
expect 3 pulse --report "$t/regression"
jq -e '.data.pulse.observations[2].status=="runner_unavailable"' "$t/out"
expect 6 upgrade --preview --report "$t/regression"
jq -e '.diagnostics==["confirmed-regression"]' "$t/out"
expect 3 upgrade --preview --to development --report "$t/regression"
expect 0 upgrade --preview --report "$t/recovery"
jq -e '.data.pulse.added==".Clock" and .data.pulse.observations[1].recovery' "$t/out"
expect 2 upgrade --report "$t/recovery"
expect 5 pulse --report "$t/missing"
jq -c '.observed_at=1' "$t/regression" >"$t/stale"
expect 3 upgrade --preview --report "$t/stale"
jq -e '.coverage==["stale-report"] and .diagnostics==[]' "$t/out"
for change in '.schema=2' '.observations[1].attempts=1' '.observations[1].status="runner_unavailable"' '.observations[0].role="current"' '.observations[1].toolchain="\u001b[0m"' '.extra=true'; do
    jq -c "$change" "$t/regression" >"$t/invalid"
    expect 4 pulse --report "$t/invalid"
done
