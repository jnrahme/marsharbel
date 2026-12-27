#!/usr/bin/env bash
# Fast static gates that CI would otherwise discover 5-25 minutes after the push.
# Same commands as CI, same order, no network, no browser. The unit tests run side by side.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"
# On macOS the temporary folder is reached through a link (/var), and some proofs refuse files behind a link.
TMPDIR="$(cd "${TMPDIR:-/tmp}" && pwd -P)"
export TMPDIR

# sitemap_lastmod: on a branch, compare page bytes against the base ref so
# transient commits that revert each other do not bump lastmod (squash parity).
if git rev-parse --verify -q origin/stage >/dev/null; then
  export SITEMAP_BASELINE=origin/stage
fi

step() { printf '\n[prepush] %s\n' "$1"; }

# The pre-push hook first runs check_derived_fresh.sh and prepush_regen.sh --check, then loads this file.
# Checks that passed there on this very commit are left out here. Only the hook of this folder can say so.
# Started on its own ('npm run qa:static'), this file runs everything, whatever the environment holds.
checked=''
if [ "${BASH_SOURCE[1]:-}" -ef .githooks/pre-push ]; then checked=${first_pass_commit:-}; fi
# The result counts only for the same bytes: the same commit, and nothing changed in the folder.
if [ -n "$checked" ]; then
  if [ "$(git rev-parse --verify HEAD)" != "$checked" ] ||
     ! changes=$(git status --porcelain --untracked-files=normal -- . ':!node_modules') || [ -n "$changes" ]; then
    step "the commit or the folder changed during the first checks, so every check runs again"
    checked=''
  fi
fi
# Four quick checks run in the first pass only in this folder, not on the checked commit. They always run again.
# once <command>: a check that the first pass runs too. test_prepush_once.py fails if it does not.
once() {
  if [ -n "$checked" ]; then printf 'left out, passed on %.12s: %s\n' "$checked" "$*"; else "$@"; fi
}

step "generated pages are in sync with src/pages"
once node scripts/build-pages.mjs --check
step "changed keyed English master digests"
python3 scripts/qa/check_master_digests.py
step "navigation and home.css are in sync"
once node scripts/sync-navigation.mjs --check
once node scripts/build-home-css.mjs --check
step "international build, i18n policy, same-page control"
once python3 scripts/build-international.py --check
once python3 scripts/qa/check_i18n_policy.py
once python3 scripts/build-same-page-control.py --check
python3 scripts/qa/check_runtime_labels.py
step "SEO, sitemap lastmod, specs"
python3 scripts/qa/check_seo.py
once python3 scripts/sitemap_lastmod.py --check
once python3 scripts/build-media-sitemaps.py --check
python3 scripts/qa/check_spec_paths.py
step "content API service tests and generated content seeds"
node services/content-api/server.test.mjs
node scripts/content-api/extract-news-from-homes.mjs --check
node scripts/content-api/extract-news-feed.mjs --check
node scripts/content-api/extract-saint-of-day.mjs --check
python3 scripts/qa/check_content_schemas.py
step "unit tests side by side (everything except the slow i18n suite)"
first_pass_tests=' test_generated_sitemap_dates.py test_locale_mirror_policy.py test_news_desk.py test_seo.py test_shard_manifest.py test_travel_authored_final_hashes.py '
tests=()
for t in scripts/qa/test_*.py; do
  case "$t" in *test_i18n.py) continue ;; esac
  if [ -n "$checked" ]; then
    case "$first_pass_tests" in *" ${t##*/} "*) once python3 "$t"; continue ;; esac
  fi
  tests+=("$t")
done
bash scripts/qa/run_test_files.sh "${tests[@]}"
step "dead code"
bash scripts/qa/dead_code_check.sh >/dev/null
printf '\n[prepush] all static gates passed\n'
