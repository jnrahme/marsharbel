#!/usr/bin/env bash
# Open a reviewed PR and arm its protected-branch merge, unless held for the owner.
set -euo pipefail
hold=false
if [[ "${1:-}" != "--qa-reviewed" ]]; then
  echo 'Usage: open-reviewed-pr.sh --qa-reviewed [--hold] <gh pr create options>' >&2
  echo 'Confirm local checks and rendered review first. --hold is required for owner-approval work.' >&2
  exit 2
fi
shift
if [[ "${1:-}" == "--hold" ]]; then hold=true; shift; fi
head=""
previous=""
for arg in "$@"; do
  if [[ "$previous" == "--head" || "$previous" == "-H" ]]; then head="$arg"; fi
  case "$arg" in --head=*|-H=*) head="${arg#*=}";; esac
  previous="$arg"
  case "$arg" in
    --base|--base=*|--repo|--repo=*|-R|-R=*|--draft|-d)
      echo "Unsupported option: $arg. This opener targets non-draft stage PRs in jnrahme/marsharbel." >&2
      exit 2;;
  esac
done
if [[ -z "$head" ]]; then echo "Use --head with an already pushed branch." >&2; exit 2; fi
python3 "$(dirname "${BASH_SOURCE[0]}")/check_duplicate_stage_pr.py" --head "$head"
url=$(gh pr create --repo jnrahme/marsharbel --base stage "$@")
printf '%s\n' "$url"
if [[ "$hold" == false ]]; then
  gh pr merge "$url" --repo jnrahme/marsharbel --auto --squash
  echo 'Auto-merge armed. Required branch checks still gate publication.'
else
  echo 'Held for owner review. Auto-merge was not enabled.'
fi
