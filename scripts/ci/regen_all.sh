#!/usr/bin/env bash
# The canonical regenerate-everything command (Joey Dec 12: one regen-all).
#
# Rebuilds EVERY derived artifact a PR can carry - generated pages, i18n
# outputs, home.css, navigation, same-page control + manifest, search index,
# sitemap lastmod, feeds, books API/pages/shelf, saint bindings, media
# sitemaps, BQ shard lists - then runs the freshness guards. This is the
# single entry point; it delegates to prepush_regen.sh so there is one
# implementation and no drift.
#
#   npm run regen                 # full regenerate + verify (slow, complete)
#   npm run regen -- --fast       # regenerate + verify, skipping the two
#                                 #   slowest guards (pages --check ~9 min,
#                                 #   i18n --check ~6 min); CI still runs both
#   npm run regen -- --check      # verify only, no writes
#   npm run regen -- --regen-only # regenerate only (CI autosync)
#
# Before pushing, the fast gate (scripts/ci/check_derived_fresh.sh, wired into
# the pre-push hook and the static-fast CI workflow) catches stale derived
# files in seconds; run this command when it fails.
set -euo pipefail
exec "$(git rev-parse --show-toplevel)/scripts/ci/prepush_regen.sh" "$@"
