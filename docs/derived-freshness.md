# Derived-file freshness

`npm run regen` runs the existing generators in a disposable checkout of the
current commit, with separately installed dependencies. It never applies
outputs. If the run succeeds and every change is allowed, review the emitted
patch and path inventory before applying anything yourself.

## Repairable output inventory

The wrapper currently allows these exact files only:

- `home.css`, `feed.xml`, `sitemap.xml`, `sitemap-images.xml`, `sitemap-video.xml`
- `same-page-copy.js`, `same-page-manifest.js`, `testimonies-copy.js`
- `search-index/{ar,de,en,es,fr,hi,it,pl,pt,ru,th,zh-Hans}.json`
- `scripts/ci/bq-shards/shard-1.txt` through `shard-8.txt`

A run that changes anything else emits nothing, even if it also repairs a file
in the list. All HTML, catalogs, registries, home bindings, authored fixtures,
search labels, book projections, and Content API seed data are outside this
repair inventory. This deliberately does not promise to repair every stale
family. The Content API extractors compare the current seeds; the news extractor
calls its write form a one-time bridge, so the wrapper does not replay it over
potentially authored seeds. Investigate the specific reported path instead.

## Proof before QA writes

The existing `dispatch-gate` job runs the fast checks in run mode, after pinned
Node/Python setup, and before dependent QA jobs. These cover home CSS, navigation,
changed keyed English master digests, sitemap dates, same-page copy, search
index, books API, feeds, media sitemaps, Content API news and saint extracts, and
content schemas. Some checks validate structure or normalized output rather than
raw byte equality. Install the repository's pre-push hook once per checkout with `npm run hooks:install`.
For branch updates, it checks the exact checked-out commit: fast freshness first,
then `npm run regen -- --check` in a disposable checkout. Stale files, validator
failure, or unexpected writes block the push. The hook never applies or commits
repairs. If repairable output is stale, run `npm run regen`, review its patch,
and commit the intended files before retrying. Full verification can take several
minutes and requires the pinned Python QA dependencies and Node 20.
After both freshness checks, the hook runs the static suite and leaves out what
has just passed on the same commit in a clean folder.
`SKIP_PREPUSH=1` only skips the additional static suite; it does not skip either
freshness check. Client hooks still require installation and can be bypassed
with Git; required `qa` remains the server-side gate.

The `qa-freshness` job checks its incoming event checkout, in parallel with
shared regeneration and on the same untouched tree those checks used when
they ran before regen: generated pages, canonical same-page output,
saint home bindings, daily saint and archive, news desk and thumbnails, Nader
context, Eucharistic miracles, testimony baseline, books and runtime labels.
The three long ones (generated pages, same-page output, Eucharistic miracles)
run side by side with `scripts/ci/parallel_checks.sh`.
The existing `i18n-test` job runs the canonical localization build, i18n policy
and authored travel fixture before its original unit tests in a separate
untouched checkout. It runs in parallel after the fast dispatch prerequisite.
The shards and `qa-gates` test the same committed files and wait only for
`dispatch-gate`. Failure of `qa-freshness` or of `qa-shared-derived` blocks the
required `qa` result. The required status name stays `qa`. `qa-freshness` is an extra
job that aggregate and stage admission both require. No branch setting change
is involved. The BQ partition check proves runtime
coverage, not exact checked-in seed bytes. The canonical checks use no path
filter. Browser quality and dead-code jobs still start independently.

No QA job applies regenerated files. `qa-shared-derived` regenerates in its own
checkout, and `scripts/ci/check_shared_derived.py` fails that job when a
committed file changed. The only accepted change is newer `<lastmod>` dates in
`sitemap.xml` on a push to `stage`: the squash commit is dated on merge day, and
`post-merge-regen.yml` commits those dates. To repair a stale file, merge the
latest `stage` into your branch and run
`SITEMAP_BASELINE=origin/stage bash scripts/ci/regen_shared_derived.sh`, then
review and commit the listed files. PR/merge-group checks use the recorded event base; a manual
run without a qualifying prior PR result resolves the current stage ref.
A same-SHA covered manual run keeps the existing skip-success / skip-failure
contract. On stage push, sitemap dates use the pre-push commit as the squash
baseline, not the rewritten merge date.

## Timing and release proof

Prior local observations: about 16 seconds for the fast suite, excluding setup;
27:52 for the canonical same-page check on one two-CPU runner. Neither estimates
hosted performance of the combined workflow. End-to-end scratch proof for this
revision, exact timing and clearance against the existing 55-minute deploy
admission deadline are pending. Earlier scratch stale-CSS receipts only prove
the older revision. Do not promote on the basis of those receipts.
