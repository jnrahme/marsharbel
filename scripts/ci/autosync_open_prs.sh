#!/usr/bin/env bash
# Post-merge auto-sync: bring every open, non-draft train PR up to date with
# origin/stage so a sibling merge never leaves a PR conflicted or red on stale
# derived files. Designed to be called by the post-merge workflow after each
# stage push; also runnable by hand.
#
#   AUTOSYNC_DRY_RUN=1 bash scripts/ci/autosync_open_prs.sh   # list only, no pushes
#   AUTOSYNC_DISPATCH=1 bash scripts/ci/autosync_open_prs.sh  # after each push,
#         dispatch qa.yml + quality.yml on the PR ref (needed because
#         GITHUB_TOKEN pushes never trigger CI; the dispatched runs attach to
#         the same head SHA, so the PR's checks and auto-merge work normally)
#
# Skip list: held/parked PRs that must never be auto-touched, bot branches,
# drafts, head refs main and stage, and any head repo other than
# jnrahme/marsharbel. One PR at a time; a non-derived conflict stops that PR
# only and is reported in the summary. Never merges, never force-pushes,
# never pushes main or stage.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
# The loop checks out each PR branch, which swaps scripts/ci/* for that branch's (older) copies.
# Run from stage's copies in /tmp so the sync logic is always current, and give the runner an identity.
if [ -z "${AUTOSYNC_COPY:-}" ]; then
  AD=$(mktemp -d); cp scripts/ci/autosync_open_prs.sh scripts/ci/sync_pr_with_stage.sh scripts/ci/prepush_regen.sh "$AD/"
  AUTOSYNC_COPY=1 AUTOSYNC_DIR="$AD" exec bash "$AD/autosync_open_prs.sh" "$@"
fi
git config --global user.name >/dev/null 2>&1 || git config --global user.name "marsharbel-autosync"
git config --global user.email >/dev/null 2>&1 || git config --global user.email "autosync@users.noreply.github.com"

SKIP_PR='^(947|939|578|579|559|806|1018)$'
SKIP_BRANCH='^(bot/|promote/)'
SUMMARY=()

git fetch -q origin stage --prune
# The train = PRs with auto-merge on or activity in the last 14 days. Older parked
# PRs (docs packs, previews) are left exactly as they are - syncing them is churn.
prs=$(gh pr list --base stage --state open --limit 100 --json number,headRefName,headRepository,isDraft,mergeable,updatedAt,autoMergeRequest --jq '.[] | select(.isDraft|not) | select((.autoMergeRequest != null) or ((now - (.updatedAt | fromdateiso8601)) < 1209600)) | "\(.number) \(.headRepository.nameWithOwner // "-") \(.headRefName) \(.mergeable)"')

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
  behind=$(git rev-list --count "origin/$branch..origin/stage" 2>/dev/null || echo 0)
  if [ "$behind" = "0" ] && [ "$mergeable" != "CONFLICTING" ]; then
    SUMMARY+=("#$number $branch: current, nothing to do")
    continue
  fi
  echo "== #$number $branch: $behind behind, mergeable=$mergeable =="
  if [ "${AUTOSYNC_DRY_RUN:-0}" = "1" ]; then
    SUMMARY+=("#$number $branch: WOULD sync ($behind behind)")
    continue
  fi
  git fetch -q origin "$branch"
  if ! git checkout -q -B "sync-$number" "origin/$branch"; then
    SUMMARY+=("#$number $branch: checkout failed")
    continue
  fi
  rc=0
  AUTOSYNC_PREPUSH="$AUTOSYNC_DIR/prepush_regen.sh" bash "$AUTOSYNC_DIR/sync_pr_with_stage.sh" || rc=$?
  if [ "$rc" = "0" ]; then
    if git push -q origin "HEAD:$branch"; then
      SUMMARY+=("#$number $branch: synced and pushed")
      if [ "${AUTOSYNC_DISPATCH:-0}" = "1" ]; then
        gh workflow run qa.yml --ref "$branch" || true
        gh workflow run quality.yml --ref "$branch" || true
        SUMMARY+=("#$number $branch: checks dispatched")
      fi
    else
      SUMMARY+=("#$number $branch: push FAILED (permissions?)")
    fi
  elif [ "$rc" = "2" ]; then
    git merge --abort 2>/dev/null || true
    SUMMARY+=("#$number $branch: NON-DERIVED conflict - needs a human rebase, left untouched")
  else
    git merge --abort 2>/dev/null || true
    SUMMARY+=("#$number $branch: sync script error rc=$rc")
  fi
  git checkout -q - 2>/dev/null || git checkout -q stage 2>/dev/null || true
  git branch -q -D "sync-$number" 2>/dev/null || true
done <<< "$prs"

echo "=== autosync summary ==="
printf '%s\n' "${SUMMARY[@]}"
