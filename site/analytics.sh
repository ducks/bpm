# Keep sealed release assembly offline. Read exactly the reviewed GPD revision.
set -euo pipefail
site=${1:?rendered site directory}
gpd=${GPD_REPO:-../generalpurpose.design}
revision=4c8620a5da77fcbe4e630ec762e6284721598c8b
scratch=$(mktemp -d)
trap 'rm -f "$scratch/install.py" "$scratch/gpd-analytics.js"; rmdir "$scratch"' EXIT
for file in install.py gpd-analytics.js; do
    git -C "$gpd" show "$revision:analytics/$file" > "$scratch/$file"
done
python3 "$scratch/install.py" "$site" --production --hostname bpm.getmoist.dev
