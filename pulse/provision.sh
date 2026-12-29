# Run from the repository root. This step alone may download release tarballs.
set -euo pipefail
: "${PULSE_CLANG:?enter nix develop}" "${PULSE_CORE:?enter nix develop}" "${PULSE_LIB:?enter nix develop}"
mkdir -p build/pulse
t=$(mktemp -d "$PWD/build/pulse/stage.XXXXXXXX")
trap 'rm -rf "$t"' EXIT
nix-store -qR "$PULSE_CLANG" "$PULSE_CORE" | sort -u >"$t/closure"
jq -Rn --arg clang "$PULSE_CLANG" --arg core "$PULSE_CORE" '{clang:$clang,core:$core,closure:[inputs]}' <"$t/closure" >build/pulse/runtime.json
for version in 0.0.22 0.0.23; do
    case $version in
        0.0.22) sha=f2189452575967f00d754e8a9c67dc6a915f9d8e8110b65514dcf52547e20b7b ;;
        0.0.23) sha=22bc7b4896607dfc0d69dab91db54416b94367b81646e77d12054f682866ec9a ;;
    esac
    file=blood-$version-linux-x86_64.tar.gz
    archive=${PULSE_ARCHIVES:-build/pulse}/$file
    if [[ ! -f $archive ]]; then
        curl -fsSL --max-filesize 180000000 --max-time 240 -o "$t/$file" "https://github.com/anomalyco/blood/releases/download/v$version/$file"
        mv "$t/$file" "$archive"
    fi
    echo "$sha  $archive" | sha256sum -c -
    dir=$t/$version
    mkdir -p "$dir/lib" "$dir/lib64"
    tar -xzf "$archive" -C "$dir" blood std-store
    cp -L "$PULSE_LIB"/lib/{libc.so.6,libpthread.so.0,libm.so.6,libdl.so.2} "$dir/lib/"
    cp -L "$PULSE_LIB"/lib/ld-linux-x86-64.so.2 "$dir/lib64/"
    docker build --network none -f pulse/Dockerfile --iidfile "build/pulse/$version.id" -t "bpm-pulse:$version" "$dir"
done
