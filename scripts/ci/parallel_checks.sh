#!/usr/bin/env bash
# Run labeled shell commands at the same time, then fail closed.
#
# Each command is one shell string, executed with the same bash flags GitHub
# uses for a `run:` step. Its stdout and stderr go to a separate file under
# ${RUNNER_TEMP}/i18n-parallel-checks (${TMPDIR:-/tmp} when RUNNER_TEMP is
# unset). Children do not write the timings file. After every command has
# exited, this script prints the logs in argument order, appends one
# "seconds<TAB>exit<TAB>label" row per command to ${CI_TIMINGS_FILE}, and
# exits 1 if any command failed or its result file is missing.
#
# Usage: parallel_checks.sh <label> <command> [<label> <command> ...]
set -euo pipefail

if [[ $# -lt 2 || $(($# % 2)) -ne 0 ]]; then
  echo "usage: parallel_checks.sh <label> <command> [<label> <command> ...]" >&2
  exit 2
fi

# Concurrent interpreters otherwise share scripts/**/__pycache__. Those files
# are gitignored, and the checks do not assert on bytecode.
export PYTHONDONTWRITEBYTECODE=1

base="${RUNNER_TEMP:-${TMPDIR:-/tmp}}"
if [[ -z "${base}" || "${base}" == "/" ]]; then
  echo "parallel_checks: refusing log directory under '${base}'" >&2
  exit 2
fi
log_root="${base}/i18n-parallel-checks"
rm -rf "${log_root}"
mkdir -p "${log_root}"

labels=()
commands=()
while [[ $# -gt 0 ]]; do
  labels+=("$1")
  commands+=("$2")
  shift 2
done

run_one() {
  local index="$1"
  local command="$2"
  local log="${log_root}/${index}.log"
  local meta="${log_root}/${index}.meta"
  local start end rc elapsed
  start=$(date +%s)
  set +e
  bash --noprofile --norc -eo pipefail -c "${command}" >"${log}" 2>&1
  rc=$?
  set -e
  end=$(date +%s)
  elapsed=$((end - start))
  printf '%s\n%s\n' "${rc}" "${elapsed}" >"${meta}.tmp"
  mv "${meta}.tmp" "${meta}"
}

for index in "${!labels[@]}"; do
  run_one "${index}" "${commands[$index]}" &
done

# run_one writes its own status file and returns 0. A killed child has no
# status file; keep going so every surviving log is still printed.
wait || true

timings="${CI_TIMINGS_FILE:-tmp/ci-timings.tsv}"
mkdir -p "$(dirname "${timings}")"

rcs=()
elapseds=()
any_failed=0
for index in "${!labels[@]}"; do
  meta="${log_root}/${index}.meta"
  rc=1
  elapsed=0
  if [[ -f "${meta}" ]]; then
    rc="$(sed -n '1p' "${meta}")"
    elapsed="$(sed -n '2p' "${meta}")"
  fi
  if [[ ! "${rc}" =~ ^[0-9]+$ || ! "${elapsed}" =~ ^[0-9]+$ || "${rc}" -ne 0 ]]; then
    any_failed=1
    if [[ ! "${rc}" =~ ^[0-9]+$ ]]; then
      rc=1
    fi
    if [[ ! "${elapsed}" =~ ^[0-9]+$ ]]; then
      elapsed=0
    fi
  fi
  rcs[$index]="${rc}"
  elapseds[$index]="${elapsed}"
done

for index in "${!labels[@]}"; do
  printf '%s\t%s\t%s\n' "${elapseds[$index]}" "${rcs[$index]}" "${labels[$index]}" >> "${timings}"
done

for index in "${!labels[@]}"; do
  echo "::group::${labels[$index]} (exit ${rcs[$index]}, ${elapseds[$index]}s)"
  printf '%s\n' "---- ${labels[$index]} (exit ${rcs[$index]}, ${elapseds[$index]}s) ----"
  if [[ -f "${log_root}/${index}.log" ]]; then
    cat "${log_root}/${index}.log"
  else
    echo "no output captured" >&2
  fi
  echo "::endgroup::"
done

if [[ "${any_failed}" -ne 0 ]]; then
  exit 1
fi
