# Trusted fixture only. Never use this harness to build an incoming submission.
set -euo pipefail
b=$PWD/build/bpm
t=$(mktemp -d "$PWD/build/circulation.XXXXXX")
state=$(mktemp -d)
trap 'rm -rf "$t" "$state"' EXIT
cp -R fixtures/circulation "$t/publisher"
cd "$t"
mkdir cache
git init -q -b main publisher
snapshot() {
    git -C publisher add -- '*.blood'
    git -C publisher commit-tree "$(git -C publisher write-tree)" -m "Disposable BPM distribution fixture" "$@"
}
first=$(snapshot)
git -C publisher update-ref refs/heads/main "$first"
sed -i 's/1.0.0/1.1.0/' publisher/package.blood
second=$(snapshot -p "$first")
ln -s /nonexistent publisher/unsafe.blood
unsafe=$(snapshot -p "$second")
export HOME=$t BLOOD_CACHE_DIR=$state/compiler BLOOD_PKG_CACHE=$state/native
objects=publisher/.git/objects
proposal=(--owner ducks --repo ducks/pulsekit --objects "$objects")
review=(--objects "$objects" --submission proposal.json)
selected=(--release pulsekit@1.0.0 --cache cache)
reject() {
    local expected=$1 status=0
    shift
    "$b" "$@" --json >error.json || status=$?
    if [[ $status == 0 ]] || ! jq -e --arg reason "$expected" '.diagnostics==[$reason]' error.json >/dev/null; then
        cat error.json
        exit 1
    fi
    echo "Rejected $expected"
}
reject invalid-revision submit "${proposal[@]}" --rev main --output bad
reject unsupported-git-mode submit "${proposal[@]}" --rev "$unsafe" --output bad
"$b" submit "${proposal[@]}" --rev "$first" --output proposal.json
"$b" validate "${review[@]}"
sed 's/"caps":"\[\]"/"caps":".Fs"/' proposal.json >wrong.json
reject source-mismatch validate --objects "$objects" --submission wrong.json
reject invalid-arguments-see---help index --initial "${review[@]}" --output bad
for dest in v1.json repeated.json; do
    "$b" index --initial --approve "${review[@]}" --output "$dest"
done
cmp v1.json repeated.json
reject unsafe-or-existing-output index --initial --approve "${review[@]}" --output v1.json
reject version-reserved index --index v1.json --approve "${review[@]}" --output bad
"$b" submit "${proposal[@]}" --rev "$second" --output next.json
sed 's/"owner":"ducks"/"owner":"other"/' next.json >wrong.json
reject ownership-conflict validate --index v1.json --objects "$objects" --submission wrong.json
"$b" index --index v1.json --approve --objects "$objects" --submission next.json --output v2.json
"$b" history --index v2.json --json | jq -e '[.data.releases[].version]==["1.0.0","1.1.0"]'
"$b" fetch --objects "$objects" --index v2.json "${selected[@]}"
"$b" yank --index v2.json --release pulsekit@1.0.0 --reason broken --output v3.json
reject release-yanked install --index v3.json "${selected[@]}" --output bad
reject release-yanked fetch --index v3.json "${selected[@]}" --objects "$objects"
reject version-reserved validate --index v3.json "${review[@]}"
sed -i 's/value \* 2/value * 3/' cache/*.json
reject source-mismatch install --index v2.json "${selected[@]}" --output bad
reject source-mismatch fetch --index v2.json "${selected[@]}" --objects "$objects"
test ! -e bad
"$b" evict --index v3.json "${selected[@]}"
"$b" fetch --index v2.json "${selected[@]}" --objects "$objects"
# Compare with the pinned toolchain's native hash in a disposable local checkout.
blood new consumer >/dev/null
(cd consumer && BLOOD_OFFLINE=0 blood pkg add "file://$t/publisher" --rev="$first" --name=pulsekit >/dev/null)
grep -F "$(jq -r .hash proposal.json)" consumer/package.lock
mv publisher disconnected
(cd consumer && blood pkg fetch --offline)
"$b" install --offline --index v2.json "${selected[@]}" --output installed
reject unsafe-or-existing-output install --index v2.json "${selected[@]}" --output installed
(cd installed && blood test)
"$b" evict --index v2.json "${selected[@]}"
test -z "$(ls -A cache)"
echo 'Verified offline source installation and explicit eviction'
