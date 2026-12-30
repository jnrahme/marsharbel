#!/bin/bash
# build.sh : makes hill.blend new, only the short messages
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python "$(cd "$(dirname "$0")" && pwd)/hill.py" -- "$@" 2>&1 | grep -v "^Fra\|^$\|Saved:\|Read blend\|Reading\|Blender 5\|Blender quit"
