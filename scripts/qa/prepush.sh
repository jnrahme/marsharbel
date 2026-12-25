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

step "generated pages are in sync with src/pages"
node scripts/build-pages.mjs --check
step "changed keyed English master digests"
python3 scripts/qa/check_master_digests.py
step "navigation and home.css are in sync"
node scripts/sync-navigation.mjs --check
node scripts/build-home-css.mjs --check
step "international build, i18n policy, same-page control"
python3 scripts/build-international.py --check
python3 scripts/qa/check_i18n_policy.py
python3 scripts/build-same-page-control.py --check
python3 scripts/qa/check_runtime_labels.py
step "SEO, sitemap lastmod, specs"
python3 scripts/qa/check_seo.py
python3 scripts/sitemap_lastmod.py --check
python3 scripts/build-media-sitemaps.py --check
python3 scripts/qa/check_spec_paths.py
step "content API service tests and generated content seeds"
node services/content-api/server.test.mjs
node scripts/content-api/extract-news-from-homes.mjs --check
node scripts/content-api/extract-saint-of-day.mjs --check
python3 scripts/qa/check_content_schemas.py
step "unit tests side by side (everything except the slow i18n suite)"
tests=()
for t in scripts/qa/test_*.py; do
  case "$t" in *test_i18n.py) continue ;; esac
  tests+=("$t")
done
bash scripts/qa/run_test_files.sh "${tests[@]}"
step "dead code"
bash scripts/qa/dead_code_check.sh >/dev/null
printf '\n[prepush] all static gates passed\n'
