#!/usr/bin/env bash
# Full rebuild: narration -> frames -> score/mix -> mp4. Usage: ./build.sh [python-with-kokoro]
set -euo pipefail
cd "$(dirname "$0")"
PY="${1:-python3}"
"$PY" voice.py                     # build/narration.wav + timeline.js
rm -rf build/frames && node render.js 4   # build/frames/*.jpg + build/shots.json
"$PY" mix.py                       # build/mix.wav
mkdir -p out
ffmpeg -loglevel error -y -framerate 60 -i build/frames/%05d.jpg -i build/mix.wav \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p -profile:v high -level 4.2 -r 60 \
  -c:a aac -b:a 192k -ar 48000 -movflags +faststart -shortest out/to-himself.mp4
echo "wrote out/to-himself.mp4"
