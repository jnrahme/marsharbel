#!/usr/bin/env bash
# Fast derived-file freshness gate: reject a push whose generated files are
# stale, in seconds, before the slower suites run.
#
# Why: stale derived bytes reached stage repeatedly (stale same-page-manifest
# in #1219, stale home.css three times in #1238). Each was caught only by a
# later CI job, leaving the PR red for hours. The exact generators stay the
# authority; this gate runs the sub-15-second exact checks plus a
# diff-coupling screen for the one artifact whose check takes minutes.
#
#   bash scripts/ci/check_derived_fresh.sh            # full fast gate
#   DERIVED_FRESH_BASE=origin/stage (default; three-dot diff base for the screen)
#   DERIVED_FRESH_ONLY=screen  # seam for tests: only the diff-coupling screen
#
# Checks:
#   1. home.css vs its sources (exact, ~0.5s) - scripts/build-home-css.mjs --check
#   2. shared primary navigation (exact, ~0.1s) - scripts/sync-navigation.mjs --check
#   3. keyed English master digests (exact, ~0.4s) - scripts/qa/check_master_digests.py
#   4. sitemap lastmod (exact, ~10s) - scripts/sitemap_lastmod.py --check
#   5. same-page-copy.js vs locales/same-page-copy.json (exact, <1s)
#   6. same-page-manifest screen (milliseconds): the full manifest check
#      regenerates every page (~5 min), but the manifest records sha256 of
#      the served bytes for proof-chained pages. For each served HTML file the
#      diff changes, if the manifest references the file's OLD sha256 but not
#      its NEW one, the manifest is stale (the #1219 failure mode). Pages whose
#      bytes no manifest hash tracks (e.g. #1242's link additions) pass clean.
#      A change to the manifest's pending input or shared copy catalog without
#      a manifest change also fails. CI still runs the full regeneration check.
#
# Exit 0 fresh; exit 1 with the failing item and the canonical fix command.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
REGEN="npm run regen (scripts/ci/regen_all.sh)"
FAILS=()

fail() { FAILS+=("$1"); printf '[derived-fresh] STALE: %s\n' "$1" >&2; }

# 6. diff-coupling screen (runs first: milliseconds, no build tools needed).
manifest_screen() {
  local base="${DERIVED_FRESH_BASE:-origin/stage}"
  git rev-parse --verify -q "$base" >/dev/null || { echo '[derived-fresh] screen skipped: no base ref' >&2; return 0; }
  [ -f same-page-manifest.js ] || return 0
  local changed
  changed=$(git diff --name-only "${base}...HEAD") || return 0
  # Served canonical HTML: root and locale dirs, never sources/templates/docs.
  local page old new
  while IFS= read -r page; do
    [ -f "$page" ] || continue
    git cat-file -e "${base}:${page}" 2>/dev/null || continue
    old=$(git show "${base}:${page}" | sha256sum | cut -d' ' -f1)
    new=$(sha256sum "$page" | cut -d' ' -f1)
    if grep -q "$old" same-page-manifest.js && ! grep -q "$new" same-page-manifest.js; then
      fail "same-page-manifest.js is stale for $page: regenerate it with $REGEN (full regeneration check runs in CI)"
    fi
  done < <(printf '%s\n' "$changed" | grep -E '^([a-zA-Z0-9_-]+\.html|[a-z]{2}(-[a-zA-Z]+)?/.+\.html|miracles/.+\.html|mysteries/.+\.html)$' || true)
  if ! printf '%s\n' "$changed" | grep -q '^same-page-manifest\.js$'; then
    if printf '%s\n' "$changed" | grep -q '^locales/same-page-manifest\.pending\.json$' \
       || printf '%s\n' "$changed" | grep -q '^locales/same-page-copy\.json$'; then
      fail "same-page-manifest.js is stale for its changed inputs: regenerate it with $REGEN"
    fi
  fi
}

manifest_screen

run_check() { # run_check <label> <cmd...> - on failure, show the check's own reason.
  local label="$1"; shift
  local out
  if ! out=$("$@" 2>&1); then
    printf '%s\n' "$out" | tail -5 >&2
    fail "$label (fix, or regenerate with $REGEN)"
  fi
}

if [ "${DERIVED_FRESH_ONLY:-}" != "screen" ]; then
  run_check "home.css is stale (edit styles.css, then regen)" node scripts/build-home-css.mjs --check
  run_check "shared navigation is stale" node scripts/sync-navigation.mjs --check
  run_check "keyed English master digest check failed" python3 scripts/qa/check_master_digests.py
  run_check "sitemap.xml lastmod is stale" python3 scripts/sitemap_lastmod.py --check
  python3 - <<'PY' || fail "same-page-copy.js differs from locales/same-page-copy.json (run $REGEN)"
import json
expected = 'window.SC_SAME_PAGE_COPY = ' + json.dumps(json.load(open('locales/same-page-copy.json')), ensure_ascii=False, separators=(',', ':')) + ';\n'
raise SystemExit(0 if open('same-page-copy.js').read() == expected else 1)
PY
fi

if [ "${#FAILS[@]}" -gt 0 ]; then
  printf '[derived-fresh] %d stale item(s); regenerate before pushing.\n' "${#FAILS[@]}" >&2
  exit 1
fi
echo '[derived-fresh] all fast derived checks fresh'
