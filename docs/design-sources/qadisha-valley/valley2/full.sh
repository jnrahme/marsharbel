#!/bin/bash
# full.sh : builds valley.blend from the script
cd /marsharbel-work/Motion-2026-12-29/terrain/valley2
/usr/bin/time -l /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup --python valley.py -- "$@" 2>&1 | grep -E "valley|Error|error|line|real|maximum resident"
