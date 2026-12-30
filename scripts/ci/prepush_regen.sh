#!/usr/bin/env bash
# scripts/ci/prepush_regen.sh - regenerate EVERY derived artifact a PR can
# stale, then run every freshness guard CI runs, before pushing.
#
# Why: every red first-CI-run this week traced to a stale derived artifact
# (EN masters + rebinds, mirror-policy + search index + travel fixture,
# same-page manifest, sitemap lastmod, saint home bindings, citation-home
# delta). Browser-quality shard membership is computed at run time from the
# Playwright collection; regen still refreshes the seed lists, but a new page
# does not need a hand-edited shard file to be covered. A feature PR must be
# green on its first full CI run.
#
# Usage:
#   bash scripts/ci/prepush_regen.sh          # regenerate, then verify
#   bash scripts/ci/prepush_regen.sh --check  # verify only (what CI runs)
#   bash scripts/ci/prepush_regen.sh --regen-only  # regenerate only, no guards (CI autosync; guards run in CI proper)
#   bash scripts/ci/prepush_regen.sh --fast   # regenerate + verify, skipping the two slowest guards
#                                             # (pages --check ~9 min, i18n --check ~6 min); CI still runs both.
#   (--fast is a regen mode: regeneration itself already rebuilds pages and i18n to fixpoint.)
#
# SITEMAP_BASELINE overrides the sitemap-lastmod comparison base
# (default: origin/stage, the PR base semantics CI uses).
#
# Not automated on purpose:
#   - config/locale-mirror-policy.json entries carry semantic values (family,
#     parity flags, baseRevision); the guard fails with the exact missing
#     pages instead of inventing entries (never weaken a proof).
#   - scripts/qa/shard-manifest.tsv regen needs measured CI timings as input;
#     the guard (test_shard_manifest) checks step-inventory completeness and
#     names scripts/qa/build_shard_manifest.py when it fails.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
# Same clock and collation as the freshness checks. sitemap lastmod uses
# date.today(); search-index sort uses localeCompare. A laptop TZ or LANG
# must not commit bytes CI will reject.
export TZ=UTC
export LC_ALL=C.UTF-8
export LANG=C.UTF-8
if [ "$(node -p 'process.versions.node.split(".")[0]')" != "20" ]; then
  echo "prepush_regen: warning: node $(node -v); CI freshness checks run on Node 20" >&2
fi
MODE="${1:-}"
FAST=0; [ "$MODE" = "--fast" ] && { FAST=1; MODE=""; }
export SITEMAP_BASELINE="${SITEMAP_BASELINE:-origin/stage}"

FAILS=()
LOG=$(mktemp) || exit 1
trap 'rm -f -- "$LOG"' EXIT

gen() { # gen <name> <cmd...>  - a generator failing hard aborts the run.
  local name="$1"; shift
  if "$@" >"$LOG" 2>&1; then
    echo "gen  $name"
  else
    echo "GEN-FAIL $name" >&2; tail -25 "$LOG" >&2; exit 1
  fi
}

guard() { # guard <name> <cmd...>  - failures collect; reported at the end.
  local name="$1"; shift
  if "$@" >"$LOG" 2>&1; then
    echo "PASS $name"
  else
    echo "FAIL $name"; FAILS+=("$name"); tail -8 "$LOG"
  fi
}

tree_state() { { git status --porcelain; git diff; } | md5sum; }

if [ "$MODE" != "--check" ]; then
  gen sync-navigation        node scripts/sync-navigation.mjs
  gen home-css               node scripts/build-home-css.mjs
  gen daily-saint            python3 scripts/build_daily_saint.py
  gen pages                  node scripts/build-pages.mjs
  # reads the freshly built index.html + manifest; must follow the pages build
  # Protected pin: under PROTECTED_PINS_VERIFY_ONLY (the regen-all wrapper),
  # never write it - verify only; a stale protected pin is an owner action.
  if [ "${PROTECTED_PINS_VERIFY_ONLY:-0}" = "1" ]; then
    gen saint-home-bindings    python3 scripts/i18n/refresh_saint_home_bindings.py --check
  else
    gen saint-home-bindings    python3 scripts/i18n/refresh_saint_home_bindings.py
  fi

  # build-international to fixpoint (it converges in <= 4 passes).
  converged=0
  for i in 1 2 3 4; do
    before="$(tree_state)"
    gen "i18n-pass-$i"       python3 scripts/build-international.py
    after="$(tree_state)"
    if [ "$before" = "$after" ]; then echo "i18n converged after pass $i"; converged=1; break; fi
  done
  [ "$converged" = 1 ] || { echo "GEN-FAIL i18n did not converge in 4 passes" >&2; exit 1; }

  gen same-page-control      python3 scripts/build-same-page-control.py
  gen search-index           node scripts/build-search-index.mjs
  gen news-desk              python3 scripts/build_news_desk.py
  gen feeds                  python3 scripts/build_feeds.py
  gen news-thumbs            python3 scripts/build_news_thumbs.py
  gen nader-context          python3 scripts/build_nader_context.py
  gen saint-day-archive      python3 scripts/build_saint_day_archive.py
  gen eucharistic-miracles   python3 scripts/build-eucharistic-miracles.py
  gen testimony-baseline     node scripts/build-testimony-baseline.mjs
  gen media-sitemaps         python3 scripts/build-media-sitemaps.py
  # app feeds + books API are read from the built pages: run after i18n/pages
  gen books-api              node scripts/books/build-api.mjs
  # story pages and shelf regenerate from content/books/<slug>/page.json, the
  # canonical source; CI's books:check fails the PR when the committed html lags
  gen books-pages            node scripts/books/pages.mjs build
  gen books-shelf            node scripts/books/shelf.mjs build
  gen bq-shards              node scripts/ci/regen_bq_shard_lists.mjs

  # Authored-travel fixture: proof-gated repin, only when the guard fails
  # (the repin re-renders build-international in-process and is slow).
  if ! python3 -m unittest discover -s scripts/qa -p test_travel_authored_final_hashes.py >"$LOG" 2>&1; then
    if [ "${PROTECTED_PINS_VERIFY_ONLY:-0}" = "1" ]; then
      echo "GEN-FAIL authored travel fixture hashes are stale; repinning is an owner action, refusing to write under the regen-all wrapper" >&2
      exit 1
    fi
    gen travel-fixture-repin python3 scripts/qa/repin_authored_final_hashes.py --write
  fi
  # Fixed point for the freshness checks. Earlier passes compose pages, then
  # i18n / books / the SEO image inference can move those bytes. build-pages
  # --check, the head-fragment byte test, and test_seo.py all require the
  # served page to match the source composition (head-social image included).
  # The manifest hash is taken after that, from the bytes those checks read.
  gen pages-fixed-point      node scripts/build-pages.mjs
  gen same-page-fixed-point  python3 scripts/build-same-page-control.py
  # Stamp the final served bytes, not an intermediate tree. A late page
  # composition pass can create a real sitemap change across UTC midnight.
  gen sitemap-lastmod        python3 scripts/sitemap_lastmod.py
fi

if [ "$MODE" = "--regen-only" ]; then echo "prepush_regen: regen-only, guards skipped"; exit 0; fi

if [ "$FAST" = 0 ]; then
  guard pages-check          node scripts/build-pages.mjs --check
  guard i18n-check           npm run i18n:check
fi
guard home-css-check         node scripts/build-home-css.mjs --check
guard sync-navigation-check  node scripts/sync-navigation.mjs --check
guard daily-saint-check      python3 scripts/build_daily_saint.py --check
guard saint-home-bindings    python3 scripts/i18n/refresh_saint_home_bindings.py --check
guard same-page-control      python3 scripts/build-same-page-control.py --check
guard search-index-check     node scripts/build-search-index.mjs --check
guard news-desk-check        python3 scripts/build_news_desk.py --check
guard feeds-check            python3 scripts/build_feeds.py --check
guard news-thumbs-check      python3 scripts/build_news_thumbs.py --check
guard nader-context-check    python3 scripts/build_nader_context.py --check
guard saint-archive-check    python3 scripts/build_saint_day_archive.py --check
guard eucharistic-check      python3 scripts/build-eucharistic-miracles.py --check
guard testimony-baseline     node scripts/build-testimony-baseline.mjs --check
guard media-sitemaps-check   python3 scripts/build-media-sitemaps.py --check
guard books-check            npm run books:check
guard sitemap-lastmod-check  python3 scripts/sitemap_lastmod.py --check
guard bq-shard-plan          node --test scripts/tests/bq_shard_plan.test.mjs
guard bq-shard-partition     node scripts/ci/check_bq_shard_lists.mjs
guard qa-shard-manifest      python3 -m unittest discover -s scripts/qa -p test_shard_manifest.py
guard locale-mirror-policy   python3 -m unittest discover -s scripts/qa -p test_locale_mirror_policy.py
guard sitemap-dates          python3 -m unittest discover -s scripts/qa -p test_generated_sitemap_dates.py
guard news-revision-pin      python3 -m unittest discover -s scripts/qa -p test_news_desk.py
guard travel-authored-hashes python3 -m unittest discover -s scripts/qa -p test_travel_authored_final_hashes.py
# Copy PRs must not open red on the i18n gate (hardcoded wording / catalog drift) or the SEO head-tag gate.
# i18n-check above ends with this same policy check. It runs alone where that did not run (--fast), and
# after any failure, because i18n-check stops before it when the build check fails.
if [ "$FAST" = 1 ] || [ "${#FAILS[@]}" -ne 0 ]; then
  guard i18n-policy          python3 scripts/qa/check_i18n_policy.py
fi
guard seo-head-tags          python3 scripts/qa/test_seo.py

if [ "${#FAILS[@]}" -ne 0 ]; then
  echo
  echo "prepush_regen: ${#FAILS[@]} guard(s) failing:" >&2
  printf ' - %s\n' "${FAILS[@]}" >&2
  echo "locale-mirror-policy failures list the pages needing policy entries; add them with real family/status values (never guessed)." >&2
  echo "qa-shard-manifest failures: regenerate with scripts/qa/build_shard_manifest.py from fresh CI timings." >&2
  echo "bq-shard-partition failures: the runtime plan could not partition the Playwright collection. A new page is assigned automatically and does not need a shard-list edit." >&2
  exit 1
fi
echo "prepush_regen: all guards green - derived artifacts match committed content."
