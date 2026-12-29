#!/bin/sh
# Renders every chart in charts/ to apps/mobile/assets/songs/<id>.m4a and its song entry to entries/<id>.song.json.
# usage: tools/songs/render.sh <soundfont.sf2>   (see README.md)
set -eu
here=$(cd "$(dirname "$0")" && pwd)
soundfont=${1:?usage: render.sh <soundfont.sf2>}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
for chart in "$here"/charts/*.json; do
  id=$(basename "$chart" .json)
  python3 -I "$here/render.py" "$chart" "$work" "$soundfont"
  uv run --no-project --with numpy --with scipy python -I "$here/guitar_synth.py" "$work" "$id" "$here/../../apps/mobile/assets/songs"
  cp "$work/$id.song.json" "$here/entries/$id.song.json"
done
