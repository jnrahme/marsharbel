#!/bin/bash
# go.sh <proof arguments> : one look, in the foreground, only what matters is printed
export CYCLES_CONCURRENT_STATES_MAX=2097152; D=$(cd "$(dirname "$0")" && pwd)
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python $D/proof.py -- "$@" 2>&1 | grep -v "^Fra\|^$\|Saved:\|Read blend\|Reading\|Blender 5\|Blender quit"
