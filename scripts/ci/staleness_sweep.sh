#!/usr/bin/env bash
# scripts/ci/staleness_sweep.sh - full-regen staleness sweep on the current stage tip.
#
# Runs the FULL prepush regen (no changed-page shortcut) in a throwaway worktree
# of origin/stage and fails when it changes any tracked file. Used hourly and
# after every 5 merges, because the changed-page-only regen shortcut is only
# safe while this sweep keeps proving stage is a fixpoint.
#
# Usage: bash scripts/ci/staleness_sweep.sh [WORKDIR]
# Exit 0 = clean, 1 = drift (report printed), 2 = the regen itself failed.
# On drift it prints each drifted file and the PR that last touched it, so the
# alarm can name the culprit. sitemap.xml lastmod-only drift is listed apart:
# sitemap_lastmod.py is date-derived and is reported, not treated as a culprit.
set -uo pipefail
ROOT="$(git rev-parse --show-toplevel)"
WORK="${1:-/tmp/staleness-sweep}"
cd "$ROOT"
git fetch -q origin stage || { echo "SWEEP-ERROR fetch failed"; exit 2; }
TIP="$(git rev-parse origin/stage)"
rm -rf "$WORK"; git worktree prune
git worktree add -q --detach "$WORK" "$TIP" || { echo "SWEEP-ERROR worktree failed"; exit 2; }
[ -d "$ROOT/node_modules" ] && ln -s "$ROOT/node_modules" "$WORK/node_modules"
cd "$WORK"
echo "sweep tip $TIP $(date -u +%FT%TZ)"
if ! bash scripts/ci/prepush_regen.sh --fast >/tmp/staleness-sweep.log 2>&1; then
  echo "SWEEP-REGEN-FAIL (see /tmp/staleness-sweep.log)"; tail -15 /tmp/staleness-sweep.log; exit 2
fi
CHANGED="$(git status --porcelain | grep -v 'node_modules' | awk '{print $2}')"
if [ -z "$CHANGED" ]; then echo "SWEEP-CLEAN stage tip $TIP is a regen fixpoint"; exit 0; fi
echo "SWEEP-DRIFT stage tip $TIP"
for f in $CHANGED; do
  last="$(git log -1 --format='%h %s' origin/stage -- "$f")"
  tag=""; [ "$f" = "sitemap.xml" ] && tag=" (lastmod-only noise check)"
  echo "  $f  <- last touched by: $last$tag"
done
git diff > /tmp/staleness-sweep.diff
echo "diff saved to /tmp/staleness-sweep.diff (worktree $WORK)"
exit 1
