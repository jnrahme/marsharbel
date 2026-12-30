#!/bin/bash
# four.sh <name> [cam] : the four hours of one look side by side
cd /marsharbel-work/Motion-2026-12-29/terrain/valley2/look; k=${2:-wide}
if [ $k = wide ]; then f="[0][1]hstack[a];[2][3]hstack[b];[a][b]vstack"; else f="hstack=4"; fi
ffmpeg -v error -y -i $1-$k-dawn.png -i $1-$k-day.png -i $1-$k-evening.png -i $1-$k-night.png -filter_complex "$f" $1-$k-four.png
