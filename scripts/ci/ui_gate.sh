#!/usr/bin/env bash
# The browser gate of a push: the affected browser-quality specs, on every project CI runs (phones,
# tablet, laptop, wide desktop). Called by scripts/ci/safe_push.sh and by .githooks/pre-push, so a plain
# git push meets the same gate. Exits non-zero when the push must not happen.
set -euo pipefail
root=$(git rev-parse --show-toplevel)
cd "$root"
# A hook inherits GIT_DIR and friends; a spec that makes its own repository must not see them.
gitdir=$(cd "$(git rev-parse --git-dir)" && pwd)
# shellcheck disable=SC2046
unset $(git rev-parse --local-env-vars)
# A branch behind stage is refused before any spec runs: its result would describe an old site.
python3 scripts/ci/branch_guard.py --fetch "${1:-origin}"
specs=$(python3 scripts/ci/ui_affected_specs.py)
if [[ -n "$specs" ]]; then
  head=$(git rev-parse --verify HEAD)
  [[ -z "$(git status --porcelain --untracked-files=normal -- . ':!node_modules')" ]] || {
    echo '[push] Refused: commit, stash or revert local changes before the browser checks.' >&2; exit 1; }
  [[ -x node_modules/.bin/playwright ]] || {
    echo '[push] Refused: this change needs browser checks. Run npm ci and npx playwright install chromium webkit, then npm run push.' >&2; exit 1; }
  echo "[push] UI change: running $(wc -l <<<"$specs") browser-quality spec file(s) before pushing." >&2
  # A spec that opens WebKit skips itself where WebKit is missing, so a push from there would prove nothing.
  if grep -qiw webkit $specs; then
    node -e "require('@playwright/test').webkit.launch().then(b => b.close())" >/dev/null 2>&1 || {
      echo '[push] Refused: these specs use WebKit. Run npx playwright install --with-deps webkit, then npm run push.' >&2; exit 1; }
  fi
  # No mapfile here: a Mac has bash 3.2.
  list=()
  while IFS= read -r spec; do list+=("$spec"); done <<<"$specs"
  # PUSH_UI_SHARDS=N splits the run; passed parts are remembered for this exact
  # commit, so a run cut off by a time limit resumes where it stopped.
  shards=${PUSH_UI_SHARDS:-1}
  [[ "$shards" =~ ^[1-9][0-9]*$ ]] || { echo '[push] Refused: PUSH_UI_SHARDS must be a positive number.' >&2; exit 1; }
  passed=$gitdir/ui-checks
  mkdir -p "$passed"
  # The config reuses any server already on its port and follows BASE_URL. Give
  # it a free port and no BASE_URL so the specs can only see this checkout.
  port=$(python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')
  for ((i = 1; i <= shards; i++)); do
    [[ -e "$passed/$head-$i-of-$shards" ]] && continue
    env -u BASE_URL PORT="$port" node_modules/.bin/playwright test --config playwright.config.cjs "${list[@]}" \
      --shard="$i/$shards" --output="$passed/results" || {
      echo "[push] Refused: browser-quality checks failed (part $i of $shards)." >&2; exit 1; }
    : > "$passed/$head-$i-of-$shards"
  done
  [[ "$(git rev-parse --verify HEAD)" == "$head" ]] || { echo '[push] Refused: HEAD moved during the checks.' >&2; exit 1; }
fi
