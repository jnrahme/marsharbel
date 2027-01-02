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
# UI and layout changes run their browser-quality specs here, hooks or not. The pre-push hook runs the
# same script, and parts that passed on this commit are not run twice.
bash scripts/ci/ui_gate.sh "$remote"
# Explicit refspec: a branch tracking origin/stage with push.default=upstream must not move stage.
exec git push --set-upstream "$remote" "refs/heads/$branch:refs/heads/$branch"
