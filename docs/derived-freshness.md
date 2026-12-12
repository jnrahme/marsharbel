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
feeds, books, media sitemaps, BQ shard lists) and then runs the freshness
guards. `--fast` skips only the two slowest guards, `--check` verifies without
writing, `--regen-only` is the CI autosync mode. There is no other regen
command; do not hand-run individual generators before a push.

### Isolation and protected pins

Regeneration runs in a detached scratch worktree at HEAD, never in your
checkout; your staged and unstaged bytes are never read or written by the
wrapper, and there is no restore path because nothing is ever overwritten.
Outputs apply back ONLY when the run exits 0 AND every protected path came
out byte-identical to HEAD; otherwise nothing is applied.

Protected pins (verify-only under the wrapper):

- `locales/en/home-bindings.json`, `locales/*/home-copy.json`,
  `locales/en/saint-of-day-copy.json` (saint home bindings/copy)
- `scripts/qa/fixtures/travel-authored-heads-f6e0d947.json` and
  `scripts/qa/test_travel_authored_final_hashes.py` (authored travel fixture
  hashes)

`prepush_regen.sh` honors `PROTECTED_PINS_VERIFY_ONLY=1` (always set by the
wrapper) by running `refresh_saint_home_bindings.py --check` instead of the
writer, and by failing closed when the authored travel fixture is stale
instead of running `repin_authored_final_hashes.py --write`. A stale protected
pin is an owner action: run the writer by hand, review the diff, and commit it
yourself. The unit suite carries three isolation controls: a stub that writes
a protected path fails and leaves the user tree byte-identical, a failing
generator applies nothing, and a successful run applies only non-protected
outputs.

## The fast stale gate

`scripts/ci/check_derived_fresh.sh` fails stale derived files in seconds. It
refuses to run on a dirty worktree (the checks read bytes from disk, so a
dirty tree would validate bytes the push never ships) and fails closed on
missing inputs.

| Check | Detection time | Exactness |
| --- | --- | --- |
| home.css vs sources (`build-home-css.mjs --check`) | ~0.3s | exact |
| shared navigation (`sync-navigation.mjs --check`) | ~0.1s | exact |
| keyed EN master digests (`check_master_digests.py`) | ~0.4s | exact |
| sitemap lastmod (`sitemap_lastmod.py --check`) | ~10s | exact |
| same-page-copy.js vs catalog | <1s | exact |
| same-page-manifest screen | milliseconds | hash-exact per entry |
| search index (`build-search-index.mjs --check`) | <30s | exact |
| books API (`books/build-api.mjs --check`) | <30s | exact |
| feeds (`build_feeds.py --check`) | <30s | exact |
| media sitemaps (`build-media-sitemaps.py --check`) | <30s | exact |
| extract-news, extract-saint, content schemas | <30s each | exact |

Setup time (checkout, `npm ci`, `pip install -r scripts/qa/requirements.txt`)
is separate from detection time and is paid once per CI run; local hook runs
pay nothing.

### Declared slow coverage (not in the fast gate, still enforced)

These exact guards run in the full QA workflows on every stage PR and in
`npm run regen` (without `--fast`):

| Guard | Time | Where |
| --- | --- | --- |
| `build-pages.mjs --check` (pages fixed point) | ~9 min | qa.yml |
| `npm run i18n:check` (build-international fixpoint) | ~6-10 min | qa.yml |
| `build-same-page-control.py --check` (full manifest) | ~5 min | qa.yml |
| books pages/shelf regeneration | minutes | books checks |
| testimony baseline, travel fixture | minutes | qa.yml |

### The per-entry manifest screen

The full manifest check regenerates every page (~5 min). The screen uses
canonical manifest semantics only: for each served HTML the diff changes, it
validates the manifest entries whose `sourcePath` matches that page (including
variants), comparing only the canonical live-byte fields - `sourceSha256` and
variant `contentSha256` (pending entries mirror `sourceSha256` into
`contentSha256`, so both track the served bytes). Fresh means the page's own
entries carry its CURRENT bytes; stale means they carry its OLD bytes but not
the new (the #1219 failure mode). Global string matching is NOT used: a
manifest that carries the old digest on the changed route and the new digest
only on an unrelated route FAILS this screen (reviewer repro, Dec 12; covered
by `test_reviewer_control_old_on_changed_new_on_unrelated_fails`). Entries
whose hashes match neither the old nor the new bytes (pending metadata the
screen cannot interpret) are reported UNVERIFIED and fail - never called
fresh. Pages the manifest does not track (e.g. #1242's link additions) pass
clean. A changed `locales/same-page-manifest.pending.json` or
`locales/same-page-copy.json` without a manifest change fails.

## Wiring

- Pre-push hook (`.githooks/pre-push`, opt in once with `npm run
  hooks:install`): the fast gate runs BEFORE the 1-2 minute static suite, so
  stale derived files fail locally in seconds. `SKIP_PREPUSH=1` skips
  everything (use only for emergencies).
- First CI step: the gate is the FIRST step group of the existing `static-fast`
  job in `.github/workflows/static-fast.yml`, before the parse/lint steps, so
  admission to the existing required check row is fail-closed with no settings
  or branch-protection change.

### What Git cannot prevent

Client hooks are opt-in and bypassable (`SKIP_PREPUSH=1`, `git push
--no-verify`, or simply never running `npm run hooks:install`). Git cannot
force a client hook to run. The enforcement that actually makes stale derived
files impossible to merge is server-side: the static-fast job is a required
check on stage, and its first step is this gate, so a stale push fails CI
regardless of the pusher's local setup.

## End-to-end proof

PR #1246 (scratch proof record): the gate passed on a clean tree, failed in
seconds on a deliberately stale home.css naming the exact file and fix, and
passed again after `npm run build:home-css`. The scratch branch also carries
the v2 additions: the reviewer negative control, the dirty-tree refusal, and
the protected-pin guard test. See the PR body for run URLs and timings.

## Tests

`python3 scripts/qa/test_derived_fresh.py` (12 tests) covers: stale tracked
page fails, regenerated page passes, untracked page passes (#1242 mode),
locale page stale fails, pending-metadata entries are UNVERIFIED not fresh,
manifest-input change without manifest fails, source-only change passes, the
reviewer per-entry negative control, the dirty-tree refusal, and the three
wrapper isolation controls (protected write fails with user tree untouched,
generator failure applies nothing, success applies only non-protected
outputs).
