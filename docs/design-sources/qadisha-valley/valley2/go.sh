#!/bin/bash
# go.sh <log name> <dev.py arguments...> : one look in its own session
cd /marsharbel-work/Motion-2026-12-29/terrain/valley2; L=$1; shift
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python dev.py -- "$@" 2>&1 | grep -vE "^(Fra|$)|Saved|Deprec|use_nodes"
