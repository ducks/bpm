set -euo pipefail
if [[ ! -v SURVEY && -d dist/survey ]]; then export SURVEY=dist/survey; fi
if [[ -n ${SURVEY:-} && ${PARTIAL:-0} != 1 ]]; then
    build/bpm survey validate "$SURVEY"
    node site/build.mjs --validated
else
    node site/build.mjs
fi
