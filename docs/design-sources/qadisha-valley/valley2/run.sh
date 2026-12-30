#!/bin/bash
# run.sh <log> <script.py> <options...> : one Blender in its own session, only what matters goes into tmp/<log>.log
cd /marsharbel-work/Motion-2026-12-29/terrain/valley2; export CYCLES_CONCURRENT_STATES_MAX=2097152; L=$1; S=$2; shift 2
../../tools/away.sh tmp/$L.log /bin/bash -c '/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python "$0" -- "$@" 2>&1 | grep -vE "^(Fra|$)|Saved|Deprec|use_nodes|Read blend|Blender 5"' $S "$@"
