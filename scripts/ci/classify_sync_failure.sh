#!/usr/bin/env bash
# Classify a failed autosync regen log so the sync loop can tell an
# owner-action blocker from a generic error.
#
#   scripts/ci/classify_sync_failure.sh <log-file>
#
# Prints one line: "<exit-class> <reason>". Exit classes:
#   4  owner action required - a reviewed English master digest changed and the
#      reviewed catalog must be refreshed by a human (scripts/i18n/exact_master.py).
#      The bot must never refresh a reviewed catalog itself; reason carries the
#      master name so the report names the exact remedy.
#   1  any other failure (generic sync error).
# The script itself always exits 0; the printed class is the result.
set -uo pipefail
log="${1:-}"
if [ -n "$log" ] && [ -f "$log" ] && grep -q 'complete master digest changed' "$log"; then
  name=$(grep -o "[A-Za-z0-9_-]*: complete master digest changed" "$log" | head -1 | cut -d: -f1)
  echo "4 reviewed-digest ${name:-unknown}"
else
  echo "1 error"
fi
exit 0
