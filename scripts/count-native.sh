# Explicit trusted integration only. The inspected tree is never a compiler cwd.
set -euo pipefail
archive=$(realpath "${1:?supply the pinned upstream tarball}")
echo "c60354962c04f70e8a442c07977edf244d5383e2d626469df023f9e4fc55b4f9  $archive" | sha256sum -c -
out=$(realpath -m "${2:?new destination}")
mkdir "$out"
t=$(mktemp -d "$PWD/build/reference.XXXXXXXX")
trap 'rm -rf "$t"' EXIT
mkdir "$t/input" "$t/home" "$t/self"
cp package.blood "$t/self/"
tar xzf "$archive" -C "$t/input" --strip-components=1
mkdir "$t/input/.git" "$t/self/.git"
compiler=${BPM_BLOOD:?use nix develop}
probe() {
    (ulimit -f 1024; ulimit -v 2097152; ulimit -t 12
    timeout -k 2 15 env -i HOME="$t/home" PATH=/usr/bin:/bin BLOOD_CACHE_DIR="$t/cache" BLOOD_TOOLCHAIN=local BLOOD_TOOLCHAIN_AUTO=0 BLOOD_CALLS=off BLOOD_OFFLINE=1 "$compiler" "$@")
}
cd "$t/input"
probe --version | tee "$out/version" | grep 'blood 0.0.23 '
(cd "$t/self"; probe pkg info bpm --json >"$out/bpm.json")
tree() { find . -type f -print0 | sort -z | xargs -0 sha256sum | sha256sum; }
tree >"$out/before.sha256"
# Independent name probes using the distribution's directory convention and known exceptions.
while read -r f; do
    dir=${f%/*}
    name=${dir#pkg/}
    case "$name" in core) name=blood_core;; bsqlite/oracle/acid) name=bsqlite.acid;; esac
    name=${name//\//.}
    probe pkg info "$name" --json >"$out/$name.json" || echo "$name" >>"$out/missing"
done < <(find pkg -name package.blood | sort)
tree >"$out/after.sha256"
diff -u "$out/before.sha256" "$out/after.sha256"
