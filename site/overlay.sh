set -euo pipefail
ref=${1:?supply the previews directory from BPM-GPD.zip}
for theme in light dark; do
    for engine in chromium firefox; do
        dest=build/bedside/$engine-1536-$theme
        magick "$ref/BPM-GPD-${theme^}.png" "$dest.png" -compose Blend -define compose:args=50 -composite "$dest-overlay.png"
    done
done
