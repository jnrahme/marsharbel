#!/usr/bin/env bash
# Finish the required check (qa or browser-quality) after dispatch-gate.
#
# A job skipped by `if:` is reported as success and will satisfy a required
# check. skip-success may exit 0 only because a pull_request run of this
# workflow already succeeded for the same head SHA, or, on a stage push, for
# the same tree. covered_run is that run. skip-failure must exit 1
# so a failed pull_request run is not replaced by that implicit success.
# mode=run requires every named job result to be success.
set -euo pipefail

result="${GATE_RESULT:-}"
mode="${GATE_MODE:-}"
covered="${GATE_COVERED_RUN:-}"

if [ "$result" != "success" ]; then
  echo "dispatch-gate result=${result:-missing}; refusing to report the required check green" >&2
  exit 1
fi

case "$mode" in
  skip-success)
    echo "pull_request run ${covered:-unknown} already succeeded; duplicate suite skipped"
    exit 0
    ;;
  skip-failure)
    echo "pull_request run ${covered:-unknown} already failed for this SHA; not reporting success" >&2
    exit 1
    ;;
  run)
    ;;
  *)
    echo "unexpected dispatch-gate mode=${mode:-missing}" >&2
    exit 1
    ;;
esac

if [ -z "${GATE_JOB_RESULTS:-}" ]; then
  echo "mode=run but GATE_JOB_RESULTS is empty" >&2
  exit 1
fi

ok=1
for pair in $GATE_JOB_RESULTS; do
  name="${pair%%=*}"
  value="${pair#*=}"
  echo "$name: $value"
  if [ "$name" = "$pair" ] || [ -z "$name" ] || [ "$value" != "success" ]; then
    ok=0
  fi
done
test "$ok" = 1
