#!/usr/bin/env bash
# Renders the production stills for Aelvora with bounded time per shot.
# Usage: BPY_PYTHON=/path/to/python-with-bpy scripts/blender/render-all.sh <out_dir> [quality]
#   quality: final (default) | preview
# Skips shots whose PNG already exists (checkpointing); delete a file to re-render it.
set -euo pipefail
OUT=${1:-renders}
Q=${2:-final}
PY=${BPY_PYTHON:-python3}
THREADS=${THREADS:-4}
HERE="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$OUT"
if [ "$Q" = preview ]; then W=640; WH=640; S=16; SS=16; S2=16; else W=1920; WH=2560; S=112; SS=160; S2=96; fi
run() { # name shot time width samples
  local f="$OUT/$1.png"
  if [ -s "$f" ]; then echo "skip $f (exists)"; return; fi
  echo "render $1 ($2/$3 ${4}px ${5}spp) $(date +%T)"
  timeout 1800 "$PY" "$HERE/aelvora.py" -- --shot "$2" --time "$3" --width "$4" --samples "$5" --threads "$THREADS" --out "$f" \
    2>&1 | grep -E "^\[aelvora|Error" || echo "!! $1 failed or timed out"
}
run hero-day   hero   day   "$WH" "$S"
run hero-night hero   night "$WH" "$S"
run suite      suite  day   "$W"  "$SS"
run dining     dining day   "$W"  "$S"
# v2 shots (rooms, wellness, coast, evening variants)
run terrace-room   terrace day   "$W" "$S2"
run cliff-plunge   plunge  day   "$W" "$S2"
run spa-grotto     spa     day   "$W" "$S2"
run jetty          jetty   day   "$W" "$S2"
run dining-night   dining  night "$W" "$S2"
run suite-night    suite   night "$W" "$S2"
run villa-dusk     villa   night "$W" "$S2"
echo "done $(date +%T)"
