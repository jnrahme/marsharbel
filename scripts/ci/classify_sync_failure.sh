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
#
# Class 4 requires the terminal diagnostic bound to its own raise, all of:
#   1. the exact failing step that can raise it: "GEN-FAIL i18n-pass-<n>"
#      (build-international.py is the only regen step importing i18n.exact_master);
#   2. the log's terminal non-empty line matches exactly
#      ^ValueError: [A-Za-z0-9_-]+: complete master digest changed; refresh reviewed catalog$
#      (anchored; no spaces in the master name; ValueError: prefix required);
#   3. the final traceback block (from the last "Traceback (most recent call last):"
#      header to the end of the log) contains ONLY traceback content - frame
#      lines ('  File "..."') and indented source lines, no stray output and no
#      other exception line before the terminal one;
#   4. the block's last frame is anchored as a traceback frame into
#      i18n/exact_master.py, and the source line under it is the file's ACTUAL
#      digest raise statement (read from scripts/i18n/exact_master.py at
#      classification time, so a reworded raise fails closed to generic).
# If reliable discrimination is not possible, the log stays generic: the caller
# retains the full log (tee) as the owner follow-up and no speculative catalog
# route is taken. The script itself always exits 0; the printed class is the result.
set -uo pipefail
log="${1:-}"
if [ -z "$log" ] || [ ! -f "$log" ]; then
  echo "1 error"
  exit 0
fi
generic() { echo "1 error"; exit 0; }

# 1. exact failing step
grep -qE '^GEN-FAIL i18n-pass-[0-9]+$' "$log" || generic

# terminal non-empty lines, trailing whitespace stripped
# (no mapfile and no "head -n -1" here: a Mac has bash 3.2 and BSD tools)
lines=()
while IFS= read -r line; do lines+=("$line"); done < <(sed -e 's/[[:space:]]*$//' "$log" | awk 'NF')
n=${#lines[@]}
[ "$n" -ge 4 ] || generic
last="${lines[$((n-1))]}"
src="${lines[$((n-2))]}"
frame="${lines[$((n-3))]}"

# 2. exact terminal ValueError line (anchored; master is a bare identifier)
printf '%s' "$last" | grep -Eq '^ValueError: [A-Za-z0-9_-]+: complete master digest changed; refresh reviewed catalog$' || generic

# 3/4. final traceback block is pure traceback content ending at this exception
block=$(awk '/^Traceback \(most recent call last\):$/{buf=""; grab=1; next} grab{buf=buf $0 "\n"} END{printf "%s", buf}' "$log")
[ -n "$block" ] || generic
bad=$(printf '%s' "$block" | sed -e 's/[[:space:]]*$//' | awk 'NF' | sed '$d' | grep -cvE '^(  File "|    [^[:space:]])') || true
[ "$bad" = "0" ] || generic
# no exception-looking line inside the block before the terminal one
printf '%s' "$block" | sed -e 's/[[:space:]]*$//' | awk 'NF' | sed '$d' | grep -Eq '^[A-Za-z_][A-Za-z0-9_.]*(Error|Exception)(: |$)' && generic

# the block's last frame is exact_master, and the source line under it is the
# file's ACTUAL digest raise statement
printf '%s' "$frame" | grep -Eq '^  File "([^"]*/)?i18n/exact_master\.py", line [0-9]+, in [A-Za-z_][A-Za-z0-9_]*$' || generic
master_src="${EXACT_MASTER_SRC:-scripts/i18n/exact_master.py}"
raise=$(grep 'complete master digest changed' "$master_src" 2>/dev/null | sed 's/^[[:space:]]*//')
case "$raise" in ''|*$'\n'*) generic ;; esac # missing, or more than one such line
[ "$src" = "    $raise" ] || generic

name=$(printf '%s' "$last" | sed -E 's/^ValueError: ([A-Za-z0-9_-]+): complete master digest changed.*/\1/')
echo "4 reviewed-digest ${name:-unknown}"
exit 0
