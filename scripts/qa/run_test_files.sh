#!/usr/bin/env bash
# Run Python test files side by side, each in its own process, from the folder that holds it.
#   bash scripts/qa/run_test_files.sh scripts/qa/test_a.py scripts/qa/test_b.py ...
# Every file runs, also after a failure, and every failure is listed with the end of its output.
# Fails closed: the result is good only if each file given has reported success.
# PREPUSH_JOBS sets how many run at once (default: half the processors, between 2 and 8).
set -euo pipefail
# In a linked worktree Git gives its hook GIT_DIR and more. A test that builds a small repository of its own would then
# work on the real one. Nothing of the running push may reach a test.
for name in $(env | sed -n 's/^\(GIT_[A-Z0-9_]*\)=.*/\1/p'); do unset "$name"; done
[ "$#" -gt 0 ] || { echo 'run_test_files: no test files given' >&2; exit 2; }

cores=$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 4)
jobs=${PREPUSH_JOBS:-$((cores / 2))}
case "$jobs" in ''|*[!0-9]*) echo "run_test_files: PREPUSH_JOBS must be a number, not '$jobs'" >&2; exit 2 ;; esac
if [ -z "${PREPUSH_JOBS:-}" ]; then
  if [ "$jobs" -lt 2 ]; then jobs=2; elif [ "$jobs" -gt 8 ]; then jobs=8; fi
fi
[ "$jobs" -ge 1 ] || { echo 'run_test_files: PREPUSH_JOBS must be at least 1' >&2; exit 2; }

RESULTS=$(mktemp -d)
export RESULTS
trap 'rm -rf -- "$RESULTS"' EXIT

# One file: its output goes to a log, and success leaves a mark. A crash or a kill leaves no mark.
# shellcheck disable=SC2016
one='
  number=${1%%:*}; file=${1#*:}
  cd "$(dirname "$file")" || exit 1
  python3 "$(basename "$file")" >"$RESULTS/$number.log" 2>&1 </dev/null && : >"$RESULTS/$number.ok"
'
n=0
for file in "$@"; do n=$((n + 1)); printf '%s:%s\0' "$n" "$file"; done |
  xargs -0 -n 1 -P "$jobs" bash -c "$one" run_test_files || true

n=0
failed=0
for file in "$@"; do
  n=$((n + 1))
  [ -f "$RESULTS/$n.ok" ] && continue
  failed=$((failed + 1))
  printf '\nFAILED: %s\n' "$file" >&2
  if [ -s "$RESULTS/$n.log" ]; then tail -n 40 "$RESULTS/$n.log" >&2; else echo '(no output: it did not run or was stopped)' >&2; fi
done
if [ "$failed" -gt 0 ]; then printf '\n%s of %s test files failed\n' "$failed" "$n" >&2; exit 1; fi
printf '%s test files passed, %s at a time\n' "$n" "$jobs"
