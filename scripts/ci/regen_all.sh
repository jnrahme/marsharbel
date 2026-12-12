#!/usr/bin/env bash
# The canonical regenerate-everything command (Joey Dec 12: one regen-all).
#
# Rebuilds EVERY derived artifact a PR can carry - generated pages, i18n
# outputs, home.css, navigation, same-page control + manifest, search index,
# sitemap lastmod, feeds, books API/pages/shelf, media sitemaps, BQ shard
# lists - then runs the freshness guards. It delegates to prepush_regen.sh so
# there is one implementation and no drift.
#
#   npm run regen                 # full regenerate + verify (slow, complete)
#   npm run regen -- --fast       # regenerate + verify, skipping the two
#                                 #   slowest guards (pages --check ~9 min,
#                                 #   i18n --check ~6 min); CI still runs both
#   npm run regen -- --check      # verify only, no writes
#   npm run regen -- --regen-only # regenerate only (CI autosync)
#
# PROTECTED PINS ARE VERIFY-ONLY HERE (reviewer rule, Dec 12): the wrapper
# never writes protected pins - the saint home bindings/copy
# (locales/*/home-copy.json, locales/en/home-bindings.json,
# locales/en/saint-of-day-copy.json) or the authored travel fixture hashes
# (scripts/qa/fixtures/travel-authored-heads-f6e0d947.json and
# scripts/qa/test_travel_authored_final_hashes.py). prepush_regen.sh honors
# PROTECTED_PINS_VERIFY_ONLY=1 by checking instead of writing; this wrapper
# additionally snapshots those exact paths before the run and restores + fails
# if ANY of them moved. A stale protected pin is an owner action: run the
# writer directly by hand, review the diff, and commit it yourself.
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
# every locale's home-copy.json
while IFS= read -r f; do PROTECTED_PATHS+=("$f"); done < <(git -C "$ROOT" ls-files 'locales/*/home-copy.json')

snap() { # snap <file>: sha256 of existing protected paths, one per line
  local p
  for p in "${PROTECTED_PATHS[@]}"; do
    if [ -f "$ROOT/$p" ]; then sha256sum "$ROOT/$p"; fi
  done
  return 0
}

BEFORE="$(snap)"
export PROTECTED_PINS_VERIFY_ONLY=1
"$ROOT/scripts/ci/prepush_regen.sh" "$@"
AFTER="$(snap)"

if [ "$BEFORE" != "$AFTER" ]; then
  echo "regen-all: a protected pin changed under the wrapper; restoring and failing (owner action - write and review it by hand):" >&2
  RESTORE=()
  for p in "${PROTECTED_PATHS[@]}"; do
    git -C "$ROOT" cat-file -e "HEAD:$p" 2>/dev/null && RESTORE+=("$p")
  done
  git -C "$ROOT" status --porcelain -- "${RESTORE[@]}" >&2 || true
  [ "${#RESTORE[@]}" -gt 0 ] && git -C "$ROOT" checkout -- "${RESTORE[@]}"
  exit 1
fi
