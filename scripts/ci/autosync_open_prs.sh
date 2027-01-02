#!/usr/bin/env bash
# Post-merge auto-sync: bring every open, non-draft train PR up to date with
# origin/stage so a sibling merge never leaves a PR conflicted or red on stale
# derived files. Designed to be called by the post-merge workflow after each
# stage push; also runnable by hand.
#
#   AUTOSYNC_DRY_RUN=1 bash scripts/ci/autosync_open_prs.sh   # list only, no pushes
#   AUTOSYNC_DISPATCH=1 bash scripts/ci/autosync_open_prs.sh  # after each push,
#         dispatch qa.yml and quality.yml on the PR ref (needed because
#         GITHUB_TOKEN pushes never trigger CI). qa and quality skip their
#         suite when a pull_request run already covers that head SHA, and run
#         it when none does. Do not dispatch dead-code-check.yml: GitHub reads
#         workflow_dispatch from the default branch (main), and main's copy
#         has no workflow_dispatch, so that call is HTTP 422. qa.yml's
#         workflow_dispatch run includes the dead-code job.
#
# Skip list: held/parked PRs that must never be auto-touched, bot branches,
# drafts, head refs main and stage, and any head repo other than
# jnrahme/marsharbel. One PR at a time; a non-derived conflict (exit 2) or an
# owner-action blocker (exit 4: a reviewed English master digest changed and
# the reviewed catalog needs a human refresh) stops that PR only and is
# reported in the run summary with its specific owner action. Never merges,
# never force-pushes, never pushes main or stage, never comments on PRs. Regen takes ~20 min, so the PR branch often
# moves underneath the sync; a non-fast-forward push is retried once from
# the new tip instead of being dropped.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
# AUTOSYNC_BASE: the branch PRs target (default stage; a scratch branch for proofs).
# AUTOSYNC_OWN_EMAIL: when set, only touch PRs whose own commits are all by this
# author (or the sync's own identity). Every PR here shares one GitHub login, so
# the login cannot tell the agent's branches from the owner's.
BASE_BRANCH="${AUTOSYNC_BASE:-stage}"
export AUTOSYNC_BASE="$BASE_BRANCH"
# The loop checks out each PR branch, which swaps scripts/ci/* for that branch's (older) copies.
# Run from stage's copies in /tmp so the sync logic is always current, and give the runner an identity.
if [ -z "${AUTOSYNC_COPY:-}" ]; then
  AD=$(mktemp -d); cp scripts/ci/autosync_open_prs.sh scripts/ci/sync_pr_with_stage.sh scripts/ci/prepush_regen.sh scripts/ci/regen_shared_derived.sh scripts/ci/classify_sync_failure.sh "$AD/"
  AUTOSYNC_COPY=1 AUTOSYNC_DIR="$AD" exec bash "$AD/autosync_open_prs.sh" "$@"
fi
git config --global user.name >/dev/null 2>&1 || git config --global user.name "marsharbel-autosync"
git config --global user.email >/dev/null 2>&1 || git config --global user.email "autosync@users.noreply.github.com"

# 1155: Arabic movie page, held for native review. Each sync re-runs QA (~19 min).
SKIP_PR='^(947|939|578|579|559|806|1018|1155|1390|1448|1469|1475|1476)$'
SKIP_BRANCH='^(bot/|promote/)'
SUMMARY=()

# Checkout the PR tip and run the stage merge + regen. Exit 3 if checkout fails;
# otherwise the sync script's own status (0 ok, 2 non-derived conflict, 1 error).
autosync_apply() {
  local number="$1" branch="$2"
  git merge --abort 2>/dev/null || true
  git checkout -q -f -B "sync-$number" "origin/$branch" || return 3
  AUTOSYNC_PREPUSH="$AUTOSYNC_DIR/prepush_regen.sh" AUTOSYNC_REGEN="$AUTOSYNC_DIR/regen_shared_derived.sh" AUTOSYNC_CLASSIFY="$AUTOSYNC_DIR/classify_sync_failure.sh" bash "$AUTOSYNC_DIR/sync_pr_with_stage.sh"
}

# 0 pushed, 11 remote moved (retryable, not a force-push), 14 any other push failure.
autosync_push() {
  local branch="$1" out
  if out=$(git push -q origin "HEAD:${branch}" 2>&1); then
    return 0
  fi
  printf '%s\n' "$out" >&2
  # GitHub says "fetch first"; local git says "non-fast-forward" or
  # "tip of your current branch is behind". Anything else (auth, protected
  # branch) is not retried.
  if printf '%s\n' "$out" | grep -Eq 'fetch first|non-fast-forward|tip of your current branch is behind'; then
    return 11
  fi
  return 14
}

git fetch -q origin "$BASE_BRANCH" --prune
start_branch=$(git rev-parse --abbrev-ref HEAD)
# The train = PRs with auto-merge on or activity in the last 14 days. Older parked
# PRs (docs packs, previews) are left exactly as they are - syncing them is churn.
if ! prs=$(gh pr list --base "$BASE_BRANCH" --state open --limit 100 --json number,headRefName,headRepository,isDraft,mergeable,updatedAt,autoMergeRequest --jq '.[] | select(.isDraft|not) | select((.autoMergeRequest != null) or ((now - (.updatedAt | fromdateiso8601)) < 1209600)) | "\(.number) \(.headRepository.nameWithOwner // "-") \(.headRefName) \(.mergeable)"'); then
  echo "gh pr list failed" >&2
  exit 1
fi
if [ -z "$prs" ]; then
  echo "no open train PRs (non-draft, and auto-merge on or updated within 14 days)"
fi

while read -r number repo branch mergeable; do
  [ -z "$number" ] && continue
  # A PR from main or stage, or from a fork, would push that ref on origin.
  if [ "$branch" = "main" ] || [ "$branch" = "stage" ] || [ "$repo" != "jnrahme/marsharbel" ]; then
    echo "#$number skipped: head ${repo}:$branch (refusing main, stage, and foreign heads)"
    SUMMARY+=("#$number $branch: skipped (main, stage, or foreign head)")
    continue
  fi
  if echo "$number" | grep -Eq "$SKIP_PR" || echo "$branch" | grep -Eq "$SKIP_BRANCH"; then
    SUMMARY+=("#$number $branch: skipped (hold list)")
    continue
  fi
  # A refspec with a destination updates origin/$branch. `git fetch origin $branch`
  # only fills FETCH_HEAD when the remote fetch spec is narrow, and a missing
  # tracking ref used to count as "0 behind" and get skipped. The leading +
  # updates the local tracking ref after a rebase; it does not force-push.
  if ! git fetch -q origin "+refs/heads/${branch}:refs/remotes/origin/${branch}"; then
    SUMMARY+=("#$number $branch: fetch failed")
    continue
  fi
  if [ -n "${AUTOSYNC_OWN_EMAIL:-}" ]; then
    authors=$(git log --no-merges --format=%ae "origin/${BASE_BRANCH}..origin/${branch}" 2>/dev/null | sort -u)
    others=$(printf '%s\n' "$authors" | grep -vxF -e "$AUTOSYNC_OWN_EMAIL" -e "autosync@users.noreply.github.com" | grep -c .)
    if ! printf '%s\n' "$authors" | grep -qxF "$AUTOSYNC_OWN_EMAIL" || [ "$others" != "0" ]; then
      SUMMARY+=("#$number $branch: skipped (not only this agent's commits)")
      continue
    fi
  fi
  if ! behind=$(git rev-list --count "origin/${branch}..origin/${BASE_BRANCH}" 2>/dev/null); then
    SUMMARY+=("#$number $branch: behind-count failed")
    continue
  fi
  if [ "$behind" = "0" ] && [ "$mergeable" != "CONFLICTING" ]; then
    SUMMARY+=("#$number $branch: current, nothing to do")
    continue
  fi
  echo "== #$number $branch: $behind behind, mergeable=$mergeable =="
  if [ "${AUTOSYNC_DRY_RUN:-0}" = "1" ]; then
    SUMMARY+=("#$number $branch: WOULD sync ($behind behind)")
    continue
  fi
  rc=0
  autosync_apply "$number" "$branch" || rc=$?
  if [ "$rc" = 0 ]; then
    autosync_push "$branch" || rc=$?
  fi
  if [ "$rc" = 11 ]; then
    # The branch moved during regen (run 47663452617: #1109 was rejected
    # "fetch first" after a 20-minute regen, and the job still exited 0).
    echo "#$number $branch: push rejected (remote moved); retrying once from the new tip"
    rc=0
    if ! git fetch -q origin "+refs/heads/${branch}:refs/remotes/origin/${branch}"; then
      rc=1
    fi
    if [ "$rc" = 0 ]; then
      autosync_apply "$number" "$branch" || rc=$?
    fi
    if [ "$rc" = 0 ]; then
      autosync_push "$branch" || rc=$?
    fi
  fi
  if [ "$rc" = "0" ]; then
    SUMMARY+=("#$number $branch: synced and pushed")
    if [ "${AUTOSYNC_DISPATCH:-0}" = "1" ]; then
      # GitHub reads workflow_dispatch from the default branch (main).
      # main's dead-code-check.yml has no workflow_dispatch, so dispatching
      # that file is HTTP 422. qa.yml is dispatchable and its
      # workflow_dispatch run includes dead-code.
      gh workflow run qa.yml --ref "$branch" || true
      gh workflow run quality.yml --ref "$branch" || true
      # fast-gates.yml is workflow_dispatch. GitHub reads that trigger from
      # main, so this is HTTP 422 until the file is on main, and || true
      # keeps the sync moving. pull_request runs still produce the check.
      gh workflow run fast-gates.yml --ref "$branch" || true
      SUMMARY+=("#$number $branch: checks dispatched")
    fi
  elif [ "$rc" = "2" ]; then
    git merge --abort 2>/dev/null || true
    SUMMARY+=("#$number $branch: NON-DERIVED conflict - needs a human rebase, left untouched")
  elif [ "$rc" = "4" ]; then
    # Owner action: a reviewed English master digest changed; the reviewed
    # catalog refresh is a human decision the bot must never make. Report the
    # specific remedy in the run summary; the PR itself is left untouched.
    git merge --abort 2>/dev/null || true
    SUMMARY+=("#$number $branch: BLOCKED - reviewed digest refresh needed; owner must refresh the reviewed catalog (scripts/i18n/exact_master.py), left untouched")
  elif [ "$rc" = "3" ]; then
    SUMMARY+=("#$number $branch: checkout failed")
  elif [ "$rc" = "11" ] || [ "$rc" = "14" ]; then
    SUMMARY+=("#$number $branch: push FAILED")
  else
    git merge --abort 2>/dev/null || true
    SUMMARY+=("#$number $branch: sync script error rc=$rc")
  fi
  # The retry checks out sync-$number twice, so "checkout -" can land back on
  # that temp branch. Return to the branch we started on before deleting it.
  git checkout -q "$start_branch" 2>/dev/null || git checkout -q -f "$start_branch" 2>/dev/null || git checkout -q "$BASE_BRANCH" 2>/dev/null || true
  git branch -q -D "sync-$number" 2>/dev/null || true
done <<< "$prs"

echo "=== autosync summary ==="
printf '%s\n' "${SUMMARY[@]}"
