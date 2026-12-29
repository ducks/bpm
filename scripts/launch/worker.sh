# One disposable library phase. Use only the pinned archive authenticated by the campaign.
set -euo pipefail
src=$(realpath "$1")
version=$2
pkg=$3
shift 3
case "$version" in 0.0.22|0.0.23) ;; *) exit 125;; esac
case "$pkg" in lz4|git|walk|tui) ;; *) exit 125;; esac
image=$(cat "build/pulse/$version.id")
[[ $image =~ ^sha256:[a-f0-9]{64}$ ]] || exit 125
runtime=build/pulse/runtime.json
args=()
while read -r path; do
    [[ $path =~ ^/nix/store/[a-zA-Z0-9.+_-]+$ ]] || exit 125
    args+=(--mount "type=bind,src=$path,dst=$path,readonly")
done < <(jq -r '.closure[]' "$runtime")
clang=$(jq -r .clang "$runtime")
core=$(jq -r .core "$runtime")
name="bpm-check-$$-$RANDOM"
trap 'docker rm -f "$name" >/dev/null 2>&1 || true' EXIT
timeout -k 3 "${PHASE_SECONDS:-45}" docker run --name "$name" --rm --pull=never --platform=linux/amd64 \
    --network=none --read-only --cap-drop=ALL --security-opt=no-new-privileges --user=65532:65532 \
    --pids-limit=96 --memory=1g --memory-swap=1g --cpus=2 --ulimit=nofile=256:256 --ulimit=core=0 \
    --log-driver=none --tmpfs /tmp:exec,nosuid,nodev,size=640m,mode=1777 \
    "${args[@]}" --mount "type=bind,src=$src,dst=/src,readonly" --workdir="/src/pkg/$pkg" \
    -e HOME=/tmp -e LD_LIBRARY_PATH=/lib -e BLOOD_DB=/tmp/db -e BLOOD_CACHE_DIR=/tmp/cache \
    -e BLOOD_OFFLINE=1 -e BLOOD_TOOLCHAIN_AUTO=0 -e BLOOD_TOOLCHAIN=local -e BLOOD_CALLS=off \
    -e BLOOD_CC="$clang/bin/clang" -e PATH="$clang/bin:$core/bin" --entrypoint=/blood "$image" "$@" --json
