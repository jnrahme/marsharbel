#!/bin/bash
cd /marsharbel-work/Motion-2026-12-29/terrain/valley
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python hours.py -- "$@" 2>&1 | grep -vE "^(Fra|$)|Saved|Deprec|use_nodes"
