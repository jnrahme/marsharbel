#!/usr/bin/env bash
# First substantive QA check and opt-in local pre-push check.
# Tests the declared fast families only; canonical comparisons run separately.
# Client hooks are bypassable. The required server-side check is `qa`.
set -uo pipefail
ROOT="$(git rev-parse --show-toplevel)" || exit 1
cd "$ROOT" || exit 1
REGEN="npm run regen (scripts/ci/regen_all.sh)"
FAILS=()

fail() { FAILS+=("$1"); printf '[derived-fresh] STALE: %s\n' "$1" >&2; }

# Bind to immutable committed bytes: a dirty tree means the check could pass
# on content that is not what gets pushed.
state=$(git status --porcelain --untracked-files=normal -- . ':!node_modules') || exit 1
if [ -n "$state" ]; then
  echo '[derived-fresh] worktree differs from HEAD; commit, stash or revert before pushing (checked bytes must equal the pushed commit)' >&2
  exit 1
fi
  run_check() { # run_check <label> <cmd...> - on failure, show the check's own reason.
    local label="$1"; shift
    local out
    if ! out=$("$@" 2>&1); then
      printf '%s\n' "$out" | tail -5 >&2
      fail "$label (fix, or regenerate with $REGEN)"
    fi
  }

  run_check "home.css is stale (edit styles.css, then regen)" node scripts/build-home-css.mjs --check
  run_check "store-tote.js is stale (edit scripts/store-tote.src.js or the build tool, then npm run build:store-tote)" node scripts/build-store-tote.mjs --check
  run_check "shared navigation is stale" node scripts/sync-navigation.mjs --check
  run_check "keyed English master digest check failed" python3 scripts/qa/check_master_digests.py --base "${DERIVED_FRESH_BASE:-origin/stage}"
  run_check "sitemap.xml lastmod is stale" python3 scripts/sitemap_lastmod.py --check
  run_check "same-page-copy.js differs from locales/same-page-copy.json" python3 -c "import json,sys; expected='window.SC_SAME_PAGE_COPY = '+json.dumps(json.load(open('locales/same-page-copy.json')),ensure_ascii=False,separators=(',',':'))+';\n'; sys.exit(0 if open('same-page-copy.js').read()==expected else 1)"
  run_check "search index is stale" node scripts/build-search-index.mjs --check
  run_check "books API is stale" node scripts/books/build-api.mjs --check
  run_check "feeds are stale" python3 scripts/build_feeds.py --check
  run_check "media sitemaps are stale" python3 scripts/build-media-sitemaps.py --check
  run_check "content-api news extract is stale" node scripts/content-api/extract-news-from-homes.mjs --check
  run_check "content-api news feed is stale" node scripts/content-api/extract-news-feed.mjs --check
  run_check "content-api saint extract is stale" node scripts/content-api/extract-saint-of-day.mjs --check
  run_check "content schema check failed" python3 scripts/qa/check_content_schemas.py

if [ "${#FAILS[@]}" -gt 0 ]; then
  printf '[derived-fresh] %d stale item(s); regenerate before pushing.\n' "${#FAILS[@]}" >&2
  exit 1
fi
echo '[derived-fresh] all fast derived checks fresh'
