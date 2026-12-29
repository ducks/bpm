set -euo pipefail
b=$PWD/build/bpm
t=$(mktemp -d)
trap 'rm -rf "$t"' EXIT
cp -R fixtures/bank "$t/"
cd "$t"
pin=$(cat bank/index.pin)
idx=bank/index.json
bank() { "$b" "$@" --index "$idx" --pin "$pin" --offline --json; }
refuse() {
    local want=$1 rc=0
    shift
    "$@" >out || rc=$?
    test "$rc" = "$want" || { cat out; exit 1; }
}
BPM_BLOOD=/missing bank search --cap none | jq -e '[.data.listings[].publisher.name]==["pulsekit"]'
bank search tracekit --cap none | jq -e '.data.listings // [] | length==0'
bank search --cap .Fs | jq -e '[.data.listings[].publisher.version]==["1.1.0"]'
bank info tracekit@1.0.0 | jq -e '.data.listings[0] | .publisher.caps=="[]" and .evidence=="unknown"'
bank info tracekit@1.0.1 | jq -e '.data.listings[0].pulse.observations[1].status=="passed"'
refuse 4 "$b" search --index "$idx" --pin bad
mkdir cold
bank search --cache cold --cap none | jq -e '(.data.listings // [])==[]'
cp -R "$idx.sources" broken
echo '{}' >broken/bpm-v1-9e*
refuse 4 bank search --cache broken
sed 's/"version":"1.0.1"/"version":"1.0.0"/' "$idx.profiles" >bad.profiles
cp "$idx" bad
refuse 4 "$b" search --index bad
for version in 1.0.0 1.1.0; do
    root=$t/$version
    mkdir -p "$root/app"
    echo 'Workspace { members: ["app","pulsekit"] }' >"$root/workspace.blood"
    echo 'Package { name: "app", version: "0.1.0", entry: "app.main" }' >"$root/app/package.blood"
    cp "$root/app/package.blood" before
    release=pulsekit@$version
    "$b" install --index "$idx" --cache "$idx.sources" --release "$release" --output "$root/pulsekit"
    project=(--project "$root" --member app)
    bank add "$release" "${project[@]}" | jq -e '.data.listings[0].nativeEdit=="0.0.23 pkg add verified"'
    grants=()
    if test "$version" = 1.1.0; then
        refuse 6 bank add "$release" "${project[@]}" --apply
        grants=(--grant .Fs)
    fi
    refuse 6 bank add "$release" "${project[@]}" --apply --grant .Net
    cmp before "$root/app/package.blood"
    test ! -e "$root/package.lock"
    bank add "$release" "${project[@]}" --apply "${grants[@]}" >out
    grep -F '../pulsekit' "$root/app/package.blood"
    grep -F 'deps: []' "$root/package.lock"
    bank outdated "${project[@]}" | jq -e 'any(.data.listings[]; .publisher.version=="1.2.0")'
    cp "$root/app/package.blood" linked
    bank remove "$release" "${project[@]}" >out
    cmp linked "$root/app/package.blood"
    bank remove "$release" "${project[@]}" --apply >out
    grep -F 'deps: []' "$root/app/package.blood"
    ln -s "$root/pulsekit/package.blood" "$root/pulsekit/extra.blood"
    refuse 4 bank add "$release" "${project[@]}"
    unlink "$root/pulsekit/extra.blood"
    echo '// changed' >>"$root/pulsekit/pulsekit.blood"
    refuse 4 bank add "$release" "${project[@]}"
done
echo 'Blood Bank replay passed'
