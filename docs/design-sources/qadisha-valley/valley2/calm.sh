#!/bin/bash
# calm.sh <others> <free %> <command...> : waits (at most 25 minutes) until no more than that many other Blenders run and that much memory is free, then runs the command
o=$1; f=$2; shift 2
for i in $(seq 1 150); do
  n=$(pgrep -f "MacOS/Blender -b" | wc -l); free=$(memory_pressure | awk '/free percentage/{gsub("%","",$NF); print $NF}')
  [ "$n" -le "$o" ] && [ "${free:-0}" -ge "$f" ] && break; sleep 10
done
echo "started after $i rounds, others $n, free $free %"; "$@"
