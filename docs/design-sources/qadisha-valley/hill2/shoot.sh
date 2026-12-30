#!/bin/bash
# shoot.sh <log> <proof arguments> : one picture after the other in the background
mkdir -p /marsharbel-work/Motion-2026-12-29/terrain/hill2/tmp
D=/marsharbel-work/Motion-2026-12-29; log=$D/terrain/hill2/tmp/$1; shift
$D/tools/away.sh "$log" /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python $D/terrain/hill2/proof.py -- "$@"
