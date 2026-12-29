# Trusted library probes. Each phase uses a fresh offline Docker worker.
set -euo pipefail
umask 077
out=${1:?private output}
archive=${BLOOD_ARCHIVE:?pinned archive}
echo "c60354962c04f70e8a442c07977edf244d5383e2d626469df023f9e4fc55b4f9  $archive" | sha256sum -c -
mkdir "$out"
printf '%s\n' lz4 git walk tui lz4 >"$out/selection"
export PHASE_SECONDS=${PHASE_SECONDS:-150}
echo "$PHASE_SECONDS" >"$out/limit"
tree() { (cd "$1"; find . -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum | sha256sum | cut -d' ' -f1); }
run() {
    local phase=$1 rc=0
    shift
    local f="$base/$phase"
    date +%s >"$f.time"
    printf '%q ' bash scripts/launch/worker.sh "$src" "$v" "$pkg" "$@" >"$f.cmd"
    (ulimit -f 4096; PULSE_IMAGE=$(cat "$base/image") bash scripts/launch/worker.sh "$src" "$v" "$pkg" "$@") >"$f.json" 2>"$f.err" || rc=$?
    echo "$rc" >"$f.rc"
    echo "$pkg $v $phase $rc"
    [[ $rc == 0 ]] && jq -e '.ok == true' "$f.json" >/dev/null
}
for sample in lz4 git walk tui lz4-repeat; do
    pkg=${sample%-repeat}
    # All parent directories inside the mount are searchable by the non-root worker.
    src=$out/$sample/src
    mkdir -p "$src"
    case $pkg in
        lz4|walk) paths=("pkg/$pkg");;
        git) paths=(pkg/git pkg/diff pkg/walk pkg/verify);;
        tui) paths=(pkg/tui pkg/terminal pkg/ansi pkg/ui/doc pkg/ui/tokens pkg/fuzzy std/rt/term_exit);;
    esac
    # Preserve the upstream paths and the declared regular and test dependencies.
    tar xzf "$archive" --strip-components=1 -C "$src" "${paths[@]/#/blood-f3fc22cb0beab5bef698feaf274a7d472deb61af/}"
    echo 'Workspace { members: ["pkg/**"] }' >"$src/workspace.blood"
    test -z "$(find "$src" -type l -print -quit)"
    chmod -R a+rX "$src"
    tree "$src" >"$out/$sample/input"
    for v in 0.0.23 0.0.22; do
        base=$out/$sample/$v
        mkdir "$base"
        if [[ ! -s build/pulse/$v.id || ! -f build/pulse/runtime.json ]]; then continue; fi
        cp "build/pulse/$v.id" "$base/image"
        run version --version && jq -e --arg v "$v" '.version==$v' "$base/version.json" >/dev/null || continue
        run resolution pkg info "$pkg" && jq -e --arg p "$pkg" '.name==$p and .source.path==("pkg/"+$p)' "$base/resolution.json" >/dev/null || continue
        run check check || continue
        run discovery test --list || continue
        jq -e '.listed>0' "$base/discovery.json" >/dev/null || continue
        run test test || true
    done
    test "$(tree "$src")" = "$(cat "$out/$sample/input")"
done
date +%s >"$out/finished"
