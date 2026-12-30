# Contributing

Changes land as pull requests into `stage`. `stage` is production: a merge publishes marsharbel.com. Cut the branch from `stage`. Do not push `stage` or `main`.

The pipeline, the required checks (`qa`, `browser-quality`, `dead-code`), and how to rerun a deploy are in [docs/ci/README.md](docs/ci/README.md). Engineering rules for this site are in [AGENTS.md](AGENTS.md).

## Once per clone

CI freshness checks run on Node 20. Install dependencies, then point Git at the repo hooks:

```bash
npm ci
npm run hooks:install
```

`npm run hooks:install` sets `core.hooksPath` to `.githooks`. On every branch push, `.githooks/pre-push` checks the exact commit you are pushing. It runs fast derived-file freshness, then `npm run regen -- --check`. A stale file, a validator failure, or an unexpected write blocks the push. The hook does not apply or commit a repair.

The hook then runs the static suite, `scripts/qa/prepush.sh`. Checks that have just passed on the same commit are left out and printed by name. They run again if the commit or the folder changed, or if you set another comparison base. `npm run qa:static` always runs the whole suite.

`SKIP_PREPUSH=1` skips only the extra static suite in `scripts/qa/prepush.sh`. It does not skip either freshness check. Hooks are local. The required `qa` check on the pull request is the gate that cannot be skipped.

## Pushing a branch

```bash
npm run push
```

It refuses to push if the deploy-secret guard or the fast derived-file freshness check fails, including where Git hooks are disabled (some agent and CI-like shells force `core.hooksPath` elsewhere, so `.githooks/pre-push` never runs there). With the repo hooks installed it simply pushes and the hook does the checking. If it reports stale files, run `npm run regen`, apply and commit the patch, and push again. It never pushes `stage` or `main`.

When the branch changes CSS, pages, partials, templates, root scripts or a spec, `npm run push` also runs the affected browser-quality specs (`scripts/ci/ui_affected_specs.py` picks them) on every project CI runs (small phone, phone, tablet, laptop, wide desktop; install chromium and webkit). The pre-push hook runs the same gate, and `npm ci` sets the hook up. Projects, and refuses the push if one fails or Playwright is not installed. CI still runs the full suite. On a slow machine or under a command time limit, `PUSH_UI_SHARDS=12 npm run push` runs it in parts and resumes after the last part that passed for that commit.

## Regenerating derived files

```bash
npm run regen
```

That runs the generators in a disposable checkout and writes a review patch. It does not modify your worktree. Read the patch, then commit the files you intend to keep. The allowlist, and the files it will refuse to emit, are in [docs/derived-freshness.md](docs/derived-freshness.md) and [docs/ci/README.md](docs/ci/README.md#derived-files).

```bash
npm run regen -- --check
```

That is the verify-only form the pre-push hook runs. It fails when repairable output is stale.

If you change a page, a catalog, or a generator input, commit the derived files that change with it. A pull request that leaves `sitemap.xml`, the search index, or the same-page manifest stale fails `qa`.

## Run one QA shard

Shards are 0 through 7, and the count is 8. List the steps without running them:

```bash
bash scripts/qa/run_full_qa.sh --list-steps --shard 3/8
```

Run the shard the way CI does. `--skip-i18n-test` matches the CI shards; the `i18n-test` job runs that suite once.

```bash
bash scripts/qa/run_full_qa.sh --ci --shard 3/8 --skip-i18n-test
```

A missing `scripts/qa/shard-manifest.tsv`, an unknown step, or a count other than 8 fails closed. `npm run qa` with no shard flag runs the whole suite, including the i18n unit tests.

The affected-test helper maps a diff to suite steps. Anything ambiguous selects the full suite.

```bash
git fetch origin stage
python3 scripts/qa/affected_tests.py origin/stage HEAD
python3 scripts/qa/run_affected_fast.py origin/stage HEAD
```

`run_affected_fast.py` is the advisory pull-request job. A broad diff prints a deferral line and exits 0. It does not replace `qa`.

Dead code, locally:

```bash
npm run qa:dead-code
```

## Run one browser-quality shard

Shards are 1 through 8. The command writes the live assignment, then Playwright runs that list:

```bash
node scripts/ci/check_bq_shard_lists.mjs --shard 1 --out tmp/bq-shard.txt
npx playwright test --config playwright.config.cjs --test-list=tmp/bq-shard.txt
```

CI retries once and uses 2 workers. A local run retries 0 times unless `CI` is set.

## Pull request shape

One pull request, one change, describable in a sentence. Leave unrelated edits for another pull request.

Use the pull request template:

- Say what changed.
- Say whether derived files were regenerated, and include them when they were.
- For a UI change, add desktop and phone screenshots. The rule for this site is a rendered look at both viewports before the work counts as done. CI going green is not that review.

A docs-only pull request still runs the full `qa` and `browser-quality` suites. Those workflows have no docs path filter.

Routine pull requests can arm squash auto-merge. Held work (a site-wide redesign, a story film, or anything that needs owner review) stays open without auto-merge. The agent convention for that is [docs/engineering/reviewed-pr-opening.md](docs/engineering/reviewed-pr-opening.md).

[.github/CODEOWNERS](.github/CODEOWNERS) requests a review from @jnrahme. It does not change branch protection.
