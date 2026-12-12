# Derived-file freshness: canonical regen and the fast stale gate

Joey, Dec 12 2026: make stale generated files impossible to push (repeat
failure: stale `same-page-manifest.js` in #1219, stale `home.css` three times
in #1238).

## The one canonical regen command

```bash
npm run regen        # = scripts/ci/regen_all.sh -> scripts/ci/prepush_regen.sh
```

Rebuilds every derived artifact (generated pages, i18n outputs, home.css,
navigation, same-page control + manifest, search index, sitemap lastmod,
feeds, books, saint bindings, media sitemaps, BQ shard lists) and then runs
the freshness guards. `--fast` skips only the two slowest guards, `--check`
verifies without writing, `--regen-only` is the CI autosync mode. There is no
other regen command; do not hand-run individual generators before a push.

## The fast stale gate

`scripts/ci/check_derived_fresh.sh` fails stale derived files in seconds:

| Check | Cost | Exactness |
| --- | --- | --- |
| home.css vs sources (`build-home-css.mjs --check`) | ~0.5s | exact |
| shared navigation (`sync-navigation.mjs --check`) | ~0.1s | exact |
| keyed EN master digests (`check_master_digests.py`) | ~0.4s | exact |
| sitemap lastmod (`sitemap_lastmod.py --check`) | ~10s | exact |
| same-page-copy.js vs catalog | <1s | exact |
| same-page-manifest screen | milliseconds | hash-exact for tracked pages |

The manifest screen: the full manifest check regenerates every page (~5 min),
but the manifest records sha256 of served bytes for proof-chained pages. For
each served HTML a diff changes, if the manifest references the file's OLD
sha256 but not its NEW one, the manifest is stale (the #1219 failure mode).
Pages no manifest hash tracks (e.g. #1242's link additions) pass clean, and a
changed `locales/same-page-manifest.pending.json` or
`locales/same-page-copy.json` without a manifest change fails. CI still runs
the full regeneration check on every PR.

## Wiring

- Pre-push hook (`.githooks/pre-push`, opt in once with `npm run
  hooks:install`): the fast gate runs BEFORE the 1-2 minute static suite, so
  stale derived files fail in seconds. `SKIP_PREPUSH=1` skips everything (use
  only for emergencies).
- First CI step: the `derived-fresh` job in `.github/workflows/static-fast.yml`
  runs the same script on every stage PR, in parallel with the ~1-minute
  parse/lint job.

## End-to-end proof

PR #1246 (scratch, closed after proof): the gate passed on a clean tree,
failed in seconds on a deliberately stale home.css naming the exact file and
fix, and passed again after `npm run build:home-css`. See the PR body for the
run URLs and timings.
