# Explicit provisioning only. Reconcile each chosen pin with the complete first-parent log.
set -euo pipefail
store=${HISTORY_DIR:-.work/history}
mkdir -p "$store"
repo=$store/history.git
read -r _ anchor pin _ _ <scripts/launch/history.tsv
if [[ ! -d $repo ]]; then
    git init -q --bare "$repo"
    git -C "$repo" fetch --no-tags --filter=tree:0 https://github.com/anomalyco/blood.git "$pin"
fi
test "$(git -C "$repo" rev-parse --is-shallow-repository)" = false
git -C "$repo" log --first-parent --format='%ct %H %T' "$pin" >"$store/ancestors"
for days in 0 1 3 7 14; do
    selected=$(awk -v t="$((anchor-days*86400))" '$1<=t && $1>best {best=$1; pick=$0} END{print pick}' "$store/ancestors")
    key=$days
    if [[ $days == 7 ]]; then key=3; fi
    test "$selected" = "$(awk -v k="$key" '$1==k {print $2,$3,$4}' scripts/launch/history.tsv)"
    echo "$days $selected"
done
while read -r day epoch rev tree sum; do
    if [[ $day == 0 ]]; then continue; fi
    file=$store/$rev.tar.gz
    if [[ ! -f $file ]]; then
        curl -fsSL --max-time 180 "https://codeload.github.com/anomalyco/blood/tar.gz/$rev" -o "$file.part"
        echo "$sum  $file.part" | sha256sum -c -
        mv "$file.part" "$file"
    fi
    echo "$sum  $file" | sha256sum -c -
done <scripts/launch/history.tsv
