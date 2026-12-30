set -euo pipefail
umask 077
r=${1:?specify RUN}
[[ -d $r/count && ! -L $r && ! -L dist && ! -L dist/candidates ]]
mkdir -p dist/candidates
candidate=$(mktemp -d dist/candidates/rc-XXXXXXXX)
echo "Staging $candidate"
bash scripts/launch/stage.sh "$r" "$candidate"
bash site/analytics.sh "$candidate/site"
node tests/launch.mjs "$candidate"
RELEASE_SITE=$candidate/site node site/test.mjs
GPD_FONTS=0 RELEASE_SITE=$candidate/site node site/test.mjs
(
    cd "$candidate"
    find survey evidence site -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum >checked.sha256
)
bash scripts/launch/select.sh "${candidate##*/}"
