# Standalone trusted fixture. No Git operations in the caller's repository.
set -euo pipefail
export PULSE_BPM="$PWD/build/bpm"
PULSE_DOCKER=${PULSE_DOCKER:-$(command -v docker)}
export PULSE_DOCKER
runner=$PWD/pulse/target/debug/blood-pulse
runtime=$PWD/build/pulse/runtime.json
previous=$(cat build/pulse/0.0.22.id)
current=$(cat build/pulse/0.0.23.id)
out=$(mktemp -d "$PWD/build/pulse/run.XXXXXXXX")
echo "Reports in $out"
cp -R fixtures/pulse "$out/project"
cd "$out"
mkdir cache
git init -q -b main project
git -C project add -- '*.blood'
one=$(git -C project commit-tree "$(git -C project write-tree)" -m "Trace API compatibility fixture")
observe() {
    local rev=$1 version=$2
    shift 2
    local common=(--objects project/.git/objects)
    "$PULSE_BPM" submit "${common[@]}" --owner ducks --repo ducks/tracekit --rev "$rev" --output "$version.proposal"
    "$PULSE_BPM" index --initial --approve "${common[@]}" --submission "$version.proposal" --output "$version.index"
    "$PULSE_BPM" fetch "${common[@]}" --index "$version.index" --release "tracekit@$version" --cache cache
    jq --arg a "$previous" --arg b "$current" '{
       schema:1,opt_in:true,repository,release:(.name+"@"+.version),revision,hash,timeout_seconds:60,
       workers:[
        {role:"previous",architecture:"x86_64-linux",toolchain:"0.0.22",image:$a},
        {role:"current",architecture:"x86_64-linux",toolchain:"0.0.23",image:$b},
        {role:"development",architecture:"x86_64-linux",toolchain:"missing-demo",image:("sha256:"+("0"*64))}
       ]
    }' "$version.proposal" >"$version.plan"
    "$runner" "$version.plan" "$runtime" "$version.index" cache "$version.json" "$@"
    jq '.observations[] | [.role,.status,.attempts,.change,.reason,.recovery]' -c "$version.json"
}
observe "$one" 1.0.0
jq -e '.observations[0].status=="passed" and .observations[1].change=="regression" and .observations[1].attempts==2 and .observations[2].status=="runner_unavailable"' 1.0.0.json
sed -i 's/1.0.0/1.0.1/;s/caps: \[\]/caps: [.Clock]/' project/package.blood
sed -i 's/if std.log.TraceId.zero().*/0/' project/main.blood
git -C project add -- '*.blood'
two=$(git -C project commit-tree "$(git -C project write-tree)" -p "$one" -m "Use compatible trace API fixture")
observe "$two" 1.0.1 1.0.0.json
jq -e '.added==".Clock" and .observations[1].recovery' 1.0.1.json
status=0
"$PULSE_BPM" upgrade --preview --report 1.0.0.json || status=$?
test "$status" = 6
"$PULSE_BPM" upgrade --preview --report 1.0.1.json
status=0
"$PULSE_BPM" upgrade --preview --to development --report 1.0.1.json || status=$?
test "$status" = 3
