#!/bin/bash
# all.sh <name> <"old" or "new"> <hours.py options...> : builds valley.blend, then looks at it
cd /marsharbel-work/Motion-2026-12-29/terrain/valley2; n=$1; o=$2; shift 2
./full.sh $o; ./calm.sh 2 28 ./hours.sh name=$n "$@"
