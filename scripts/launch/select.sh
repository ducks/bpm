# An atomic local pointer. Recheck every byte before selection, including rollback.
set -euo pipefail
id=${1:?validated candidate name}
[[ $id =~ ^[a-zA-Z0-9_-]+$ && ! -L dist && ! -L dist/candidates ]]
root=dist/candidates/$id
[[ -d $root && ! -L $root && -f $root/checked.sha256 && ! -L $root/checked.sha256 ]]
[[ ! -e dist/first-pulse || -L dist/first-pulse ]]
(
    cd "$root"
    test -z "$(find survey evidence site ! -type d ! -type f -print -quit)"
    find survey evidence site -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum | cmp - checked.sha256
)
build/bpm survey validate "$root/survey"
node scripts/launch/audit.mjs "$root"
tmp=dist/.first-pulse-$$
ln -s "candidates/$id" "$tmp"
mv -Tf "$tmp" dist/first-pulse
echo "Selected $id"
