#!/usr/bin/env bash
# Drape and export every garment and fit, then regenerate the app's garment index.
#   tools/garments/build_all.sh [parallel jobs, default 3]
#   ONLY="tee tank" tools/garments/build_all.sh   # just those garments
set -euo pipefail
cd "$(dirname "$0")/../.."
BLENDER="${BLENDER:-$HOME/tools/blender-5.2.3-linux-x64/blender}"
JOBS="${1:-3}"
OUT=assets/models/garments
LOGS="${TMPDIR:-/tmp}/garment-logs"
mkdir -p "$OUT" "$LOGS"

# script name : fits
SPECS=(
  "tee:slim regular oversized"
  "tank:slim regular"
  "camp:regular relaxed"
  "overshirt:regular oversized"
  "hoodie:regular oversized"
  "bomber:regular oversized"
  "jeans:slim straight relaxed"
  "chinos:slim regular"
  "cargo:regular relaxed"
  "sneakers:regular chunky"
  "boots:regular chunky"
  "loafers:regular chunky"
)

run() {
  local g="$1" f="$2"
  if "$BLENDER" --background --python tools/garments/drape.py -- "$g" --fit "$f" --out "$OUT" >"$LOGS/$g-$f.log" 2>&1 \
     && grep -q "^exported" "$LOGS/$g-$f.log"; then
    echo "ok   $g $f"
  else
    echo "FAIL $g $f (see $LOGS/$g-$f.log)"
  fi
}

for spec in "${SPECS[@]}"; do
  g="${spec%%:*}"
  if [ -n "${ONLY:-}" ] && [[ " $ONLY " != *" $g "* ]]; then continue; fi
  for f in ${spec#*:}; do
    while [ "$(jobs -rp | wc -l)" -ge "$JOBS" ]; do wait -n; done
    run "$g" "$f" &
  done
done
wait
python3 tools/garments/gen_index.py
npx prettier --write src/components/three/garments.generated.ts >/dev/null 2>&1 || true
