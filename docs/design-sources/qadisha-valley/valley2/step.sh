#!/bin/bash
# step.sh <name> <hours> <cams> <scale> <spp> [more options of hours.py] : builds valley.blend with the worn grids of last time and looks at it; log in tmp/<name>.log
cd /marsharbel-work/Motion-2026-12-29/terrain/valley2; export CYCLES_CONCURRENT_STATES_MAX=2097152; n=$1; h=$2; c=$3; q=$4; p=$5; shift 5; B=/Applications/Blender.app/Contents/MacOS/Blender
$B -b --factory-startup --python valley.py -- old 2>&1 | grep -E "Error|error|line|saved|plants|patches"
$B -b --factory-startup --python hours.py -- name=$n hours=$h cams=$c scale=$q spp=$p hill chapel "$@" 2>&1 | grep -vE "^(Fra|$)|Saved|Deprec|use_nodes|Read blend|Blender"
