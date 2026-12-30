#!/usr/bin/env bash
# npm run push [remote]: push the current branch only after the secret guard and the
# fast derived-file freshness check pass. Works where Git hooks are disabled.
# With the repo hooks installed, .githooks/pre-push already runs both, so this
# only pushes (no check runs twice on the same commit).
set -euo pipefail
root=$(git rev-parse --show-toplevel)
cd "$root"
remote=${1:-origin}
branch=$(git symbolic-ref --quiet --short HEAD) || { echo '[push] Refused: detached HEAD.' >&2; exit 1; }
case "$branch" in
  stage|main) echo "[push] Refused: open a pull request instead of pushing $branch." >&2; exit 1 ;;
esac
if [[ "$(git config --get core.hooksPath || true)" != .githooks || ! -x .githooks/pre-push ]]; then
  head=$(git rev-parse --verify HEAD)
  python3 scripts/ci/check_no_deploy_secrets.py --ref "$head" || { echo '[push] Refused: deploy-secret guard failed.' >&2; exit 1; }
  bash scripts/ci/check_derived_fresh.sh || {
    echo '[push] Refused: derived files are stale. Run npm run regen, apply and commit the patch, then npm run push.' >&2
    exit 1
  }
  [[ "$(git rev-parse --verify HEAD)" == "$head" ]] || { echo '[push] Refused: HEAD moved during the checks.' >&2; exit 1; }
fi
# UI and layout changes run their browser-quality specs here, hooks or not.
specs=$(python3 scripts/ci/ui_affected_specs.py)
if [[ -n "$specs" ]]; then
  head=$(git rev-parse --verify HEAD)
  [[ -z "$(git status --porcelain --untracked-files=normal -- . ':!node_modules')" ]] || {
    echo '[push] Refused: commit, stash or revert local changes before the browser checks.' >&2; exit 1; }
  [[ -x node_modules/.bin/playwright ]] || {
    echo '[push] Refused: this change needs browser checks. Run npm ci and npx playwright install chromium, then npm run push.' >&2; exit 1; }
  echo "[push] UI change: running $(wc -l <<<"$specs") browser-quality spec file(s) before pushing." >&2
  # No mapfile here: a Mac has bash 3.2.
  list=()
  while IFS= read -r spec; do list+=("$spec"); done <<<"$specs"
  # PUSH_UI_SHARDS=N splits the run; passed parts are remembered for this exact
  # commit, so a run cut off by a time limit resumes where it stopped.
  shards=${PUSH_UI_SHARDS:-1}
  [[ "$shards" =~ ^[1-9][0-9]*$ ]] || { echo '[push] Refused: PUSH_UI_SHARDS must be a positive number.' >&2; exit 1; }
  passed=$(git rev-parse --git-dir)/ui-checks
  mkdir -p "$passed"
  # The config reuses any server already on its port and follows BASE_URL. Give
  # it a free port and no BASE_URL so the specs can only see this checkout.
  port=$(python3 -c 'import socket; s = socket.socket(); s.bind(("127.0.0.1", 0)); print(s.getsockname()[1])')
  for ((i = 1; i <= shards; i++)); do
    [[ -e "$passed/$head-$i-of-$shards" ]] && continue
    env -u BASE_URL PORT="$port" node_modules/.bin/playwright test --config playwright.config.cjs "${list[@]}" \
      --project=small-phone --project=phone --project=laptop --shard="$i/$shards" --output="$passed/results" || {
      echo "[push] Refused: browser-quality checks failed (part $i of $shards)." >&2; exit 1; }
    : > "$passed/$head-$i-of-$shards"
  done
  [[ "$(git rev-parse --verify HEAD)" == "$head" ]] || { echo '[push] Refused: HEAD moved during the checks.' >&2; exit 1; }
fi
# Explicit refspec: a branch tracking origin/stage with push.default=upstream must not move stage.
exec git push --set-upstream "$remote" "refs/heads/$branch:refs/heads/$branch"
