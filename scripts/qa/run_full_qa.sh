#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"

SHARD_K=""; SHARD_N=""; SKIP_I18N_TEST=""; LIST_ONLY=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --ci) export CI=1 ;;
    --shard) SHARD_K="${2%%/*}"; SHARD_N="${2##*/}"; shift ;;
    # CI only: i18n:test runs as its own parallel job (i18n-test in qa.yml).
    # Local/unsharded runs omit this flag and still run it exactly once.
    --skip-i18n-test) SKIP_I18N_TEST=1 ;;
    # Inventory mode: print "index<TAB>command" for every step the SAME code
    # path would run (or consume), then exit. Used by the shard-manifest
    # completeness check; never executes a step. Honors --skip-i18n-test.
    --list-steps) LIST_ONLY=1 ;;
    *) echo "unknown arg: $1" >&2; exit 2 ;;
  esac
  shift
done

cd "${ROOT}"

# PR runs: sitemap lastmod must equal the squash result. Pages byte-identical
# to the PR base keep their base date; only true deltas bump. The generator and
# checkers read SITEMAP_BASELINE (scripts/sitemap_lastmod.py).
if [[ "${CI:-}" == "1" || "${CI:-}" == "true" ]] && [[ -n "${GITHUB_BASE_REF:-}" ]]; then
  git fetch -q origin "+refs/heads/${GITHUB_BASE_REF}:refs/remotes/origin/${GITHUB_BASE_REF}" || true
  # dispatch-gate hands over the exact base commit it used. stage may move while QA runs, so that commit stays.
  if [[ "${SITEMAP_BASELINE:-}" =~ ^[0-9a-f]{40}$ ]] && git rev-parse --verify -q "${SITEMAP_BASELINE}^{commit}" >/dev/null; then
    :
  elif git rev-parse --verify -q "origin/${GITHUB_BASE_REF}" >/dev/null; then
    export SITEMAP_BASELINE="origin/${GITHUB_BASE_REF}"
  fi
fi

# Merge queue: GITHUB_BASE_REF is unset and github.event.pull_request is empty.
# The speculative commit still has the pull request history, so the same
# baseline rule applies: pages byte-identical to merge_group.base_sha keep
# that base date. Squash-base mode stays on the later stage/main push, whose
# squash rewrite drops those commits; using it here would skip new pages.
# --list-steps only prints the inventory; it must not fetch or fail closed.
if [[ "${LIST_ONLY:-}" != "1" ]] && [[ "${GITHUB_EVENT_NAME:-}" == "merge_group" ]]; then
  if [[ ! "${SITEMAP_BASELINE:-}" =~ ^[0-9a-f]{40}$ ]]; then
    echo "merge_group requires SITEMAP_BASELINE to be the merge group base SHA" >&2
    exit 1
  fi
  if ! git rev-parse --verify -q "${SITEMAP_BASELINE}^{commit}" >/dev/null; then
    git fetch -q origin "${SITEMAP_BASELINE}" || true
  fi
  if ! git rev-parse --verify -q "${SITEMAP_BASELINE}^{commit}" >/dev/null; then
    echo "merge_group base ${SITEMAP_BASELINE} is not in this checkout" >&2
    exit 1
  fi
fi

# Stage/main push runs: HEAD is a squash merge dated merge-day, but the
# committed sitemap can only carry PR-authored dates (the 2026-11-25 shard-5
# red series after #941). With no PR base ref, measure sitemap freshness as of
# the pre-merge HEAD^ instead; pages first added by the merge skip freshness
# here (the PR run verified them). The post-merge regeneration workflow then
# bumps lastmod to the true merge date.
if [[ -z "${SITEMAP_BASELINE:-}" ]] && [[ "${CI:-}" == "1" || "${CI:-}" == "true" ]] && [[ "${GITHUB_EVENT_NAME:-}" == "push" ]]; then
  if git rev-parse --verify -q 'HEAD^' >/dev/null; then
    export SITEMAP_SQUASH_BASE="HEAD^"
  fi
fi

# --- sharding + timings (additive: with no flags this script behaves as before) ---
# --shard K/N  run only the steps the checked-in duration manifest
#   (scripts/qa/shard-manifest.tsv) assigns to shard K of N. Assignment is
#   duration-weighted (LPT from measured step times); the completeness of the
#   manifest against THIS script's runtime expansion is enforced by
#   scripts/qa/test_shard_manifest.py (a qa-gates CI step). Missing manifest,
#   unknown index, or N mismatch fails closed - a step is never silently dropped.
# --list-steps  print every step index+command this invocation would run or
#   consume, in order, without executing anything. Combined with --shard K/N it
#   prints exactly the steps shard K would run (same manifest lookup, same
#   fail-closed errors), which is how the completeness gate proves selection.
# With no flags the script runs every step in file order, as before.
#
# Every check is one `qa_step <command>` line. A check outside qa_step runs in
# all shards and in --list-steps. Do not join two checks with && or ||: the
# shell then ignores a failure of the first one, and the second one runs in all
# shards. test_shard_manifest.py refuses both. Add new steps at the end, so the
# step numbers in the manifest do not move.
STEP_INDEX=0
QA_TIMES="$(mktemp)"
SHARD_MANIFEST="scripts/qa/shard-manifest.tsv"
qa_step() {
  local idx=${STEP_INDEX}
  STEP_INDEX=$((STEP_INDEX + 1))
  local assigned=""
  if [[ -n "${SHARD_N}" ]]; then
    if [[ ! -f "${SHARD_MANIFEST}" ]]; then
      echo "shard manifest ${SHARD_MANIFEST} missing; refusing to run a partial suite" >&2
      exit 1
    fi
    assigned=$(awk -F'\t' -v i="${idx}" '$1 == i {print $2; found=1} END {if (!found) exit 1}' "${SHARD_MANIFEST}") || {
      echo "step index ${idx} not in ${SHARD_MANIFEST}; regenerate it (scripts/qa/build_shard_manifest.py)" >&2
      exit 1
    }
    local manifest_n
    manifest_n=$(awk -F'\t' '{print $2}' "${SHARD_MANIFEST}" | sort -n | tail -1)
    manifest_n=$((manifest_n + 1))
    if [[ "${SHARD_N}" -ne "${manifest_n}" ]]; then
      echo "shard count ${SHARD_N} does not match manifest (${manifest_n}); refusing partial run" >&2
      exit 1
    fi
  fi
  if [[ -n "${LIST_ONLY}" ]]; then
    if [[ -z "${SHARD_N}" || "${assigned}" -eq "${SHARD_K}" ]]; then
      printf '%s\t%s\n' "${idx}" "$*"
    fi
    return 0
  fi
  if [[ -n "${SHARD_N}" && "${assigned}" -ne "${SHARD_K}" ]]; then
    return 0
  fi
  local start end
  start=$(date +%s)
  "$@"
  end=$(date +%s)
  printf '%s\t%s\n' "$((end - start))" "[$idx] $*" >> "${QA_TIMES}"
}
qa_report() {
  if [[ -n "${LIST_ONLY}" ]]; then
    return 0
  fi
  echo "[qa] step timings (seconds, slowest first):"
  sort -rn "${QA_TIMES}" | sed 's/^/  /'
  if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
    { echo "### QA step timings (s)${SHARD_N:+ - shard ${SHARD_K}/${SHARD_N}}"; echo '```'; sort -rn "${QA_TIMES}"; echo '```'; } >> "${GITHUB_STEP_SUMMARY}"
  fi
  # Stable ignored path so CI can upload the timings as a run artifact
  # (step summaries are not retrievable via the Actions API).
  mkdir -p tmp
  cp "${QA_TIMES}" tmp/qa-step-timings.tsv
}
trap qa_report EXIT

qa_step python3 -m unittest discover -s scripts/qa -p 'test_new_page_locales.py'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_private_preview_gate.py'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_rosary_book_joyful_catalog.py'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_dead_code_private_preview.py'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_partial_locale.py'
qa_step python3 scripts/qa/probe_partial_build.py
qa_step python3 scripts/qa/check_citation_amendment.py
qa_step python3 -m unittest discover -s scripts/qa -p test_travel_metadata.py
qa_step python3 scripts/qa/test_travel_release.py
qa_step python3 -m unittest discover -s scripts/qa -p test_media_nav_repin.py
qa_step python3 -m unittest discover -s scripts/qa -p test_history_nav_repin.py
qa_step python3 -m unittest discover -s scripts/qa -p test_ru_travel_repin.py
qa_step python3 -m unittest discover -s scripts/qa -p test_travel_scoped_delta.py
qa_step python3 -m unittest discover -s scripts/qa -p test_travel_parallel_repin.py
qa_step python3 -m unittest discover -s scripts/qa -p test_travel_metadata_attribute_order.py
qa_step python3 -m unittest discover -s scripts/qa -p test_provenance_stage_reachable.py
qa_step python3 -m unittest discover -s scripts/qa -p test_travel_metadata_splice.py
qa_step python3 -m unittest discover -s scripts/qa -p test_travel_authored_final_hashes.py
qa_step python3 -m unittest discover -s scripts/qa -p test_page_mirror_ru_whitespace.py
qa_step python3 -m unittest discover -s scripts/qa -p test_travel_variant_evidence.py
qa_step python3 scripts/qa/test_header_marking_delta.py
qa_step python3 -m unittest discover -s scripts/qa -p test_travel_generated_availability.py
qa_step python3 -m unittest discover -s scripts/qa -p test_generated_sitemap_dates.py
qa_step python3 -m unittest discover -s scripts/qa -p test_manifest_provenance_policy.py
qa_step node scripts/tests/scoped_travel_resolver.cjs
qa_step python3 -m unittest discover -s scripts/qa -p test_ru_nav_alignment_repin.py
qa_step python3 -m unittest discover -s scripts/qa -p test_ru_travel_chrome.py
qa_step python3 -m unittest discover -s scripts/qa -p test_travel_media_bindings_prepare.py
qa_step python3 -m unittest discover -s scripts/qa -p test_retired_novena_nav_repin.py
qa_step python3 -m unittest discover -s scripts/qa -p test_fr_header_marking.py
qa_step python3 -m unittest discover -s scripts/qa -p test_es_header_marking.py
qa_step python3 -m unittest discover -s scripts/qa -p test_it_header_marking.py
qa_step python3 -m unittest discover -s scripts/qa -p test_pl_header_marking.py
qa_step python3 -m unittest discover -s scripts/qa -p test_pt_header_marking.py
qa_step python3 -m unittest discover -s scripts/qa -p test_hi_header_marking.py
qa_step python3 -m unittest discover -s scripts/qa -p test_th_header_marking.py

qa_step npx playwright test tests/element-collision.spec.js --project=laptop --workers=2
qa_step python3 scripts/qa/test_travel_equivalence.py
qa_step node scripts/tests/travel_equivalence.cjs
qa_step node scripts/tests/travel_release_proof.cjs
qa_step npx playwright test tests/travel-equivalence.spec.js --project=phone --project=laptop --workers=2
qa_step npx playwright test tests/miracles-english-escape.spec.js --project=phone --project=laptop --workers=2
qa_step python3 scripts/qa/test_prayer_keyed_masters.py
qa_step python3 scripts/qa/test_prayer_equivalence.py
qa_step npx playwright test tests/prayer-equivalence.spec.js --project=phone --project=laptop --workers=2
qa_step npx playwright test tests/prayer-share-runtime.spec.js --project=phone --project=laptop --workers=2
qa_step npx playwright test tests/prayer-keyed-masters.spec.js --project=laptop --workers=2
qa_step python3 -m unittest discover -s scripts/qa -p test_source_safeguards.py
qa_step python3 scripts/qa/test_new_master_english_escape.py
qa_step python3 scripts/qa/test_exact_source_inputs.py
qa_step python3 scripts/qa/test_limited_launch.py
mkdir -p tmp
qa_step bash -o pipefail -c 'npx playwright test tests/limited-launch.spec.js tests/hindi-travel-hub.spec.js --project=phone --project=laptop --workers=2 2>&1 | tee tmp/shard7-playwright.txt'
qa_step python3 scripts/qa/test_source_copy_keys.py
qa_step python3 scripts/qa/check_travel_routes.py
qa_step python3 scripts/qa/test_travel.py
qa_step npx playwright test tests/travel-routing.spec.js tests/travel-hub.spec.js --project=phone --project=laptop --workers=4
qa_step node scripts/tests/video-fallback.mjs
qa_step npx playwright test tests/video-playback.spec.js --project=phone --project=laptop --workers=2
qa_step bash -c 'node scripts/qa/test_analytics_hostname.cjs && node --test scripts/tests/growth_events.test.mjs scripts/tests/legal_pages.test.mjs && npx playwright test tests/growth-events.spec.js tests/growth-published-smoke.spec.js --project=phone --project=laptop --workers=2'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_security_headers.py'

qa_step node scripts/build-home-css.mjs --check
qa_step node services/content-api/server.test.mjs
qa_step node scripts/content-api/extract-news-from-homes.mjs --check
qa_step node scripts/content-api/extract-saint-of-day.mjs --check
qa_step npm run i18n:check
qa_step python3 scripts/build-eucharistic-miracles.py --check
# The step index is still consumed when skipped, so shard assignment of every other step is unchanged.
if [[ -n "${SKIP_I18N_TEST}" ]]; then STEP_INDEX=$((STEP_INDEX + 1)); else qa_step npm run i18n:test; fi
qa_step npx playwright test tests/language-persistence.spec.js tests/locale-preference-routing.spec.js --project=phone --project=laptop --workers=2

echo "[qa] Refactor, mirror and locale contract tests"
for t in annaya_tier3_check chaplet_mirror de_exact_catalogs encyclopedia_trail error_document exact_master exact_wiring feast_mirror footer_navigation head_fragments jsonld_serializer litany_mirror locale_foundation locale_home_navigation prayer_mirror saint_pillars tour_nav; do
  if [[ "$t" == "litany_mirror" ]]; then
    echo "[qa-diagnostic] git status --porcelain before litany step:"
    git status --porcelain
    mkdir -p tmp
    qa_step bash -o pipefail -c 'python3 -m unittest -v scripts.qa.test_litany_mirror 2>&1 | tee tmp/litany.txt'
  else
    qa_step python3 "scripts/qa/test_${t}.py"
  fi
done

echo "[qa] Checking specs for absolute machine paths"
qa_step python3 scripts/qa/check_spec_paths.py
qa_step python3 -m unittest discover -s scripts/qa -p 'test_spec_paths.py'

echo "[qa] Checking SEO metadata and sitemap coverage"
qa_step python3 scripts/qa/check_seo.py
qa_step python3 -m unittest discover -s scripts/qa -p 'test_seo.py'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_answer_faq_parity.py'

echo "[qa] Checking RSS feeds against their source pages"
qa_step python3 scripts/build_news_desk.py --check
qa_step python3 -m unittest discover -s scripts/qa -p test_news_desk.py
qa_step python3 scripts/build_feeds.py --check
qa_step python3 scripts/build_news_thumbs.py --check
qa_step python3 -m unittest discover -s scripts/qa -p 'test_feeds.py'

echo "[qa] Checking indexable testimony baseline"
qa_step node scripts/build-testimony-baseline.mjs --check
qa_step node scripts/tests/testimony_static.mjs

echo "[qa] Running testimony security tests"
qa_step npm run test:testimony-security

echo "[qa] Running site smoke tests"
qa_step npm run test:site-smoke
echo "[qa] Eucharistic collection browser checks"
qa_step env PORT=4189 bash scripts/tests/run_eucharistic_collection.sh

qa_step python3 -m unittest discover -s scripts/qa -p 'test_rosary_bead_copy.py'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_mystery_art.py'
qa_step python3 scripts/qa/test_private_directories.py
qa_step npx playwright test tests/rosary-bead-teacher.spec.js --project=small-phone --project=phone --project=laptop --workers=2

echo "[qa] Running rosary regression tests"
qa_step npm run test:rosary-smoke
qa_step npm run test:rosary-menu
qa_step npm run test:rosary-end-rules
qa_step npm run test:rosary-prayer-behavior
qa_step npm run test:rosary-intro-cta
qa_step npm run test:rosary-ui-regression
qa_step npm run test:story-floating-player
qa_step npm run test:checklist

echo "[qa] Eucharistic authored locale mirrors"
qa_step python3 -m unittest discover -s scripts/qa -p 'test_eucharistic_locale.py'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_home_mirror.py'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_mirror_structure.py'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_shared_nav_references.py'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_locale_mirror_policy.py'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_film_master_family.py'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_film_freshness_nov11.py'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_localized_source_links.py'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_history_master_mirror.py'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_travel_page_mirrors.py'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_annaya_hero_evidence.py'
qa_step python3 -m unittest discover -s scripts/qa -p 'test_annaya_tour_hero_prepare.py'
qa_step node scripts/tests/history_equivalence.cjs
qa_step npx playwright test tests/history-master.spec.js --project=phone --project=laptop --workers=2
qa_step npx playwright test tests/travel-master.spec.js --project=phone --project=laptop --workers=2
qa_step env PORT=4197 bash scripts/tests/run_eucharistic_locales.sh
qa_step env PORT=4198 bash scripts/tests/run_hero_figure_crop.sh

echo "[qa] Books content API: feed, shelf parity and round trip"
qa_step npm run books:check

echo "[qa] Content layer: schema validation"
qa_step python3 scripts/qa/check_content_schemas.py
qa_step python3 -m unittest discover -s scripts/qa -p 'test_content_schemas.py'

echo "[qa] Same-page language switcher resolver (pure node, was never run in CI)"
qa_step python3 -m unittest discover -s scripts/qa -p test_rosary_books_pairing.py
qa_step node scripts/tests/same_page_rosary_books.cjs
qa_step node scripts/tests/same_page_resolver.cjs
qa_step node scripts/tests/nav_legacy_combined.cjs
qa_step node scripts/tests/same_page_enabled_navigation.cjs

echo "[qa] Same-page contract, previews, switcher, locale identity (orphan steps wired: ticket-01M4NVXW37FW3VKFSAV5NMR0T7)"
qa_step node scripts/tests/same_page_contract.cjs
qa_step node scripts/tests/same_page_static_verified.cjs
qa_step node scripts/tests/same_page_ar2_pairing.cjs
qa_step node scripts/tests/locale_identity.mjs
qa_step node scripts/tests/same_page_integrated_visual.cjs
qa_step node scripts/tests/same_page_real_preview.cjs
qa_step node scripts/tests/same_page_switcher.cjs
qa_step node scripts/tests/same_page_exhaustive_preview.cjs


echo "[qa] QA suite finished"

qa_step python3 -m unittest discover -s scripts/qa -p 'test_saint_of_day.py'
qa_step node scripts/qa/test_saint_day_runtime.cjs
qa_step python3 -m unittest discover -s scripts/qa -p test_saint_monogram.py
qa_step npx playwright test tests/saint-of-day.spec.js --project=phone --project=laptop --workers=2
qa_step npm run test:search

qa_step python3 scripts/qa/test_search_source_contract.py
qa_step npx playwright test tests/search-keyboard.spec.js tests/search-css-fallback.spec.js --project=phone --project=laptop --workers=2

# Local shelf search must preserve non-Latin letters and vowel marks.
qa_step node scripts/tests/stories_shelf_unicode.cjs

# Stories-only keyed search data copy, with both-side hostile controls.
qa_step python3 -m unittest discover -s scripts/qa -p test_stories_keyed_data.py
qa_step python3 -m unittest discover -s scripts/qa -p test_stories_zh_header.py
# Quotes provenance: exact catalog, FAQ/metadata and attribution negative controls
qa_step python3 -m unittest discover -s scripts/qa -p 'test_quotes_attribution.py'

# Existing Nader context: keyed projection, translations and hostile controls.
qa_step python3 scripts/build_nader_context.py --check
qa_step python3 -m unittest discover -s scripts/qa -p test_nader_context.py

qa_step python3 scripts/build_saint_day_archive.py --check
qa_step python3 -m unittest discover -s scripts/qa -p test_saint_archive_history.py

qa_step python3 scripts/qa/test_shared_reader_artifact_continuation.py
qa_step python3 scripts/qa/test_shared_lucy_reader.py
qa_step python3 scripts/qa/test_lucy_reader_artifact_continuation.py
qa_step python3 -m unittest discover -s scripts/qa -p test_movie_family_continuation.py
qa_step node scripts/tests/movie-model-routing.cjs
qa_step python3 -m unittest discover -s scripts/qa -p test_movie_equivalence.py
qa_step python3 scripts/qa/test_no_node_modules_in_diff.py

# Prayer release and discovery tests.
qa_step python3 scripts/qa/test_arabic_prayer_discovery_composition.py
qa_step python3 scripts/qa/test_arabic_prayer_registry_continuation.py
qa_step python3 scripts/qa/test_secret_prayers_en_release.py
qa_step python3 scripts/qa/test_secret_prayers_ar_fr_release.py
qa_step python3 scripts/qa/test_secret_prayer_pairing.py
qa_step python3 scripts/qa/test_secret_creator_bidi.py

# News feed seed. The other news seed check is next to the content API tests.
qa_step node scripts/content-api/extract-news-feed.mjs --check

# The story shelves, the shared header of the guides, the readers and the repairs on sealed pages.
qa_step python3 -m unittest discover -s scripts/qa -p test_page_repairs.py
qa_step python3 -m unittest discover -s scripts/qa -p test_stories_discoverability.py
qa_step python3 -m unittest discover -s scripts/qa -p test_guide_nav.py
qa_step python3 -m unittest discover -s scripts/qa -p test_resume_prompt_reader_artifact_continuation.py
qa_step python3 -m unittest discover -s scripts/qa -p test_stories_shelf_reader_artifact_continuation.py
qa_step python3 -m unittest discover -s scripts/qa -p test_reader_repairs_artifact_continuation.py
