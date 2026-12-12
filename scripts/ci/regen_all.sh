#!/usr/bin/env bash
# The canonical regenerate-everything command (Joey Dec 12: one regen-all).
#
# Rebuilds EVERY derived artifact a PR can carry - generated pages, i18n
# outputs, home.css, navigation, same-page control + manifest, search index,
# sitemap lastmod, feeds, books, media sitemaps, BQ shard lists - then runs
# the freshness guards. It delegates to prepush_regen.sh so there is one
# implementation and no drift.
#
#   npm run regen                 # full regenerate + verify (slow, complete)
#   npm run regen -- --fast       # regenerate + verify, skipping the two
#                                 #   slowest guards (pages --check ~9 min,
#                                 #   i18n --check ~6 min); CI still runs both
#   npm run regen -- --check      # verify only, no writes
#   npm run regen -- --regen-only # regenerate only (CI autosync)
#
# ISOLATION (reviewer rule, Dec 12): regeneration runs in a detached scratch
# worktree at HEAD, never in your checkout. Your worktree bytes - staged or
# unstaged - are never read and never written by this script. Outputs are
# applied back ONLY when the run exits 0 AND every protected path came out
# identical to HEAD; otherwise nothing is applied and the scratch tree is
# deleted. There is no restore path because nothing is ever overwritten.
#
# PROTECTED PINS ARE VERIFY-ONLY HERE: the wrapper never applies writes to
# protected pins - the saint home bindings/copy (locales/*/home-copy.json,
# locales/en/home-bindings.json, locales/en/saint-of-day-copy.json) or the
# authored travel fixture hashes (scripts/qa/fixtures/travel-authored-heads-
# f6e0d947.json and scripts/qa/test_travel_authored_final_hashes.py).
# prepush_regen.sh honors PROTECTED_PINS_VERIFY_ONLY=1 (always set by the
# wrapper) by checking instead of writing. A stale protected pin is an owner
# action: run the writer by hand, review the diff, and commit it yourself.
#
# Before pushing, the fast gate (scripts/ci/check_derived_fresh.sh, wired into
# the pre-push hook and the static-fast CI workflow) catches stale derived
# files in seconds; run this command when it fails.
set -euo pipefail
ROOT="$(git rev-parse --show-toplevel)"

PROTECTED_PATHS=(
  locales/en/home-bindings.json
  locales/en/saint-of-day-copy.json
  scripts/qa/fixtures/travel-authored-heads-f6e0d947.json
  scripts/qa/test_travel_authored_final_hashes.py
)
while IFS= read -r f; do PROTECTED_PATHS+=("$f"); done < <(git -C "$ROOT" ls-files 'locales/*/home-copy.json')

TMP="$(mktemp -d "${TMPDIR:-/tmp}/regen-all.XXXXXX")"
cleanup() { git -C "$ROOT" worktree remove --force "$TMP" >/dev/null 2>&1 || rm -rf "$TMP"; }
trap cleanup EXIT

git -C "$ROOT" worktree add --detach --quiet "$TMP" HEAD
# Generators resolve node_modules from the repo root; the scratch worktree only
# has the tracked symlink. Point it at the real installed tree when one exists.
if [ -d "$ROOT/node_modules" ] && [ ! -d "$TMP/node_modules" ]; then
  rm -f "$TMP/node_modules" 2>/dev/null || true
  ln -s "$ROOT/node_modules" "$TMP/node_modules"
fi

set +e
# Run INSIDE the scratch worktree: generators resolve paths from the cwd's
# repo root, so anything they write lands in the isolated tree, never here.
(cd "$TMP" && PROTECTED_PINS_VERIFY_ONLY=1 ./scripts/ci/prepush_regen.sh "$@")
rc=$?
set -e
if [ "$rc" -ne 0 ]; then
  echo "regen-all: regen failed in the isolated tree (rc=$rc); your checkout is untouched" >&2
  exit "$rc"
fi

# Protected-path verification: every protected pin in the scratch tree must be
# byte-identical to HEAD. Any difference fails closed; nothing is applied.
protected_moved=0
for p in "${PROTECTED_PATHS[@]}"; do
  in_head=$(git -C "$ROOT" cat-file -e "HEAD:$p" 2>/dev/null && echo yes || echo no)
  if [ "$in_head" = "yes" ]; then
    if ! git -C "$TMP" diff --quiet HEAD -- "$p"; then
      echo "regen-all: protected pin $p changed under the wrapper (owner action - write and review it by hand); nothing applied" >&2
      protected_moved=1
    fi
  else
    if [ -f "$TMP/$p" ]; then
      echo "regen-all: protected pin $p appeared under the wrapper (not in HEAD); nothing applied" >&2
      protected_moved=1
    fi
  fi
done
if [ "$protected_moved" -ne 0 ]; then
  exit 1
fi

# Apply: only non-protected changes, as a patch onto the user's checkout. The
# user's own uncommitted bytes outside the regen output set are never touched;
# if the patch cannot apply cleanly onto their tree, fail and leave it as-is.
patch=$(mktemp "${TMPDIR:-/tmp}/regen-all-patch.XXXXXX")
excludes=(':(exclude)node_modules')
for p in "${PROTECTED_PATHS[@]}"; do excludes+=(":(exclude)$p"); done
if git -C "$TMP" diff --binary HEAD -- . "${excludes[@]}" > "$patch" && [ -s "$patch" ]; then
  if ! git -C "$ROOT" apply "$patch"; then
    echo "regen-all: outputs could not apply cleanly onto your checkout; nothing applied. Regenerate by hand or commit/stash your local changes first." >&2
    rm -f "$patch"

# New derived files are untracked in the scratch tree (not in git diff); copy
# them over, skipping protected paths and node_modules.
while IFS= read -r f; do
  case "$f" in node_modules|node_modules/*) continue;; esac
  skip=0
  for p in "${PROTECTED_PATHS[@]}"; do [ "$f" = "$p" ] && skip=1; done
  [ "$skip" = 1 ] && continue
  mkdir -p "$ROOT/$(dirname "$f")"
  cp "$TMP/$f" "$ROOT/$f"
  echo "regen-all: added $f"
done < <(git -C "$TMP" ls-files --others --exclude-standard)
    exit 1
  fi
  echo "regen-all: applied regenerated outputs (protected pins excluded)"
else
  echo "regen-all: everything already fresh"
fi
rm -f "$patch"

# New derived files are untracked in the scratch tree (not in git diff); copy
# them over, skipping protected paths and node_modules.
while IFS= read -r f; do
  case "$f" in node_modules|node_modules/*) continue;; esac
  skip=0
  for p in "${PROTECTED_PATHS[@]}"; do [ "$f" = "$p" ] && skip=1; done
  [ "$skip" = 1 ] && continue
  mkdir -p "$ROOT/$(dirname "$f")"
  cp "$TMP/$f" "$ROOT/$f"
  echo "regen-all: added $f"
done < <(git -C "$TMP" ls-files --others --exclude-standard)
