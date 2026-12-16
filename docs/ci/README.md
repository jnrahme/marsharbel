# CI pipeline

Pull requests land on `stage`. A merge to `stage` is what publishes [marsharbel.com](https://marsharbel.com). This page is the map of that path: which workflow runs, which check can block a merge, and how to rerun a deploy without orphaning its evidence.

The durations are measurements from GitHub Actions runs created **1–15 December 2026 (UTC)**, 8,517 runs in that window. They are observations from that window, not a budget and not a live dashboard. A CI health report may land later as `docs/ci/metrics.md`. That file is not in the tree yet, so this page does not link to it.

Workflow duration in the tables is `updated_at` minus `run_started_at`. `updated_at` can move after a run finishes, which is why a few maxima in the source sample look inflated. Job times come from the jobs API and are the tighter numbers.

## From a pull request to the live site

```mermaid
flowchart TD
  pr["Pull request into stage"]
  checks["pull_request workflows"]
  gate{"qa, browser-quality, and dead-code green?"}
  merge["Squash auto-merge onto stage"]
  push["Push to stage"]
  suites["QA and Browser quality on the push SHA"]
  admit["Admission polls those push runs"]
  verify["verify-deployment reads Hostinger"]
  regen["Post-merge regeneration"]
  botpr["bot/post-merge-regen pull request"]
  autosync["Autosync open train PRs"]
  token["Push with GITHUB_TOKEN"]
  dispatch["workflow_dispatch qa.yml and quality.yml"]
  dedupe{"dispatch-gate"}
  skip["Skip the suite"]
  runbox["Run the suite on that head SHA"]
  dead["dead-code is not started"]
  promote["Update promote/stage-to-main"]

  pr --> checks --> gate
  gate -->|yes| merge --> push
  gate -->|no| checks
  push --> suites --> admit --> verify
  push --> regen --> botpr
  regen --> autosync --> token --> dispatch --> dedupe
  dedupe -->|covering pull_request run succeeded| skip
  dedupe -->|no usable pull_request run| runbox
  token --> dead
  push --> promote
```

1. You open a pull request into `stage`. `pull_request` starts the workflows in the table below. `qa.yml` and `quality.yml` have no path filter, so a docs-only change still runs the full required suites. `docs/ci/qa-pathskip.md` describes a patch that is not applied.
2. The required status checks are `qa`, `browser-quality`, and `dead-code`. Those names are the job names in the workflows. Routine work can arm squash auto-merge; the merge waits for those checks. See [Reviewed PR opening](../engineering/reviewed-pr-opening.md).
3. The merge onto `stage` is a new SHA. When that commit's tree matches the tree recorded by the pull request's successful QA and Browser quality runs, the stage push skips the heavy jobs and the required checks cite those run ids. Otherwise the push runs both suites. Deploy admission accepts only the **push** runs, on branch `stage`, for that SHA and tree. A skipped suite is admitted only when the record cites the reused run and that run's tested tree matches.
4. **Deploy to Hostinger** waits in the `qa` job until both push runs have succeeded, writes an admission record, then `verify-deployment` checks that Hostinger is serving that frontend.
5. **Post-merge regeneration** rebuilds deterministic derived files. If they drifted, it updates `bot/post-merge-regen` and opens or refreshes one auto-merge pull request.
6. The same workflow then runs autosync: merge `stage` into each open train pull request, regenerate derived files, and push. That push uses `GITHUB_TOKEN`, which does not start `pull_request` workflows. Autosync then dispatches `qa.yml` and `quality.yml`. It does not dispatch Dead Code Check.
7. `dispatch-gate` on a dispatched run looks for a `pull_request` run of the same workflow on the same head SHA. A successful one stands in for the suite. Otherwise the dispatch runs the suite.
8. **Auto PR stage → main** force-updates `promote/stage-to-main` so one promotion pull request tracks the stage tip. That pull request targets `main`. It is not the production deploy.

## Inside QA and Browser quality

On a `pull_request`, a push to `main`, or `merge_group`, `dispatch-gate` sets `mode=run`. On a push to `stage` it sets `mode=skip-success` only when the merged pull request's successful run of that workflow recorded the same tree. An API error, a missing artifact, a failed run, or a different tree sets `mode=run`. In `run` mode, QA runs the fast freshness script before the heavy jobs.

```mermaid
flowchart TD
  gate["dispatch-gate"]
  shared["qa-shared-derived"]
  i18n["i18n-test"]
  shards["qa-shard 0/8 through 7/8"]
  gates["qa-gates"]
  qa["job qa"]
  gate --> shared
  gate --> i18n
  shared --> shards
  shared --> gates
  shards --> qa
  gates --> qa
  i18n --> qa
  shared --> qa
  gate --> qa
```

`qa-shard` and `qa-gates` wait until `qa-shared-derived` has uploaded the `qa-shared-derived` artifact. `i18n-test` does not. It checks the untouched checkout. The aggregate job `qa` is the required check. It passes only when `dispatch-gate` succeeded and, in `run` mode, `qa-shard`, `qa-gates`, `i18n-test`, and `qa-shared-derived` all succeeded.

Browser quality is the same shape with fewer boxes: `dispatch-gate`, then eight `browser-quality-shard` jobs (1 through 8), then the aggregate job `browser-quality`.

## Workflows

Pull-request p50/p90 below are the last 50 completed `pull_request` runs with conclusion `success` or `failure`, except UI layout and CSS spacing, which had 35. Stage-push rows use every stage push in the same 1–15 December window.

| Workflow | File | When it runs | Role | Typical duration |
| --- | --- | --- | --- | --- |
| QA | [qa.yml](../../.github/workflows/qa.yml) | `pull_request`; push to `stage` and `main`; `merge_group`; `workflow_dispatch` | Required check `qa` | PR 2336s / 2925s (38m 56s / 48m 45s). Dispatch 1396s / 2220s. Stage push 1212s / 2420s, n=253, all success |
| Browser quality | [quality.yml](../../.github/workflows/quality.yml) | Same events as QA | Required check `browser-quality` | PR 1268s / 1846s (21m 8s / 30m 46s). Dispatch 911s / 1932s. Stage push 842s / 1512s, n=253, 252 success |
| Dead Code Check | [dead-code-check.yml](../../.github/workflows/dead-code-check.yml) | `pull_request`; `merge_group`; push to `stage` and `main`. No `workflow_dispatch` | Required check `dead-code` | PR 42s / 95s |
| Deploy to Hostinger | [deploy-stage.yml](../../.github/workflows/deploy-stage.yml) | Push to `stage` | Admission, then live verify | Stage push 1212s / 2098s (20m 12s / 34m 58s), n=253: 197 success, 53 cancelled, 3 failure |
| Post-merge regeneration | [post-merge-regen.yml](../../.github/workflows/post-merge-regen.yml) | Push to `stage` | Regen pull request, then autosync | Stage push 232s / 3499s (3m 52s / 58m 19s), n=254: 218 success, 35 cancelled |
| Fast gates | [fast-gates.yml](../../.github/workflows/fast-gates.yml) | `pull_request` (every base); `merge_group` into `stage`; push to `stage` and `main`; `workflow_dispatch` | One job. The secret guard and static fast fail the job. QA affected fails the job on a pull request into `stage`. Workflow hygiene and CSS spacing stay advisory. Not a required check | One runner. Step times from the 2026-12-15 jobs API are in the paragraph below |
| UI layout (advisory) | [ui-layout.yml](../../.github/workflows/ui-layout.yml) | `pull_request` into `stage`, path-filtered | Advisory. The job exits 0 | PR 97s / 162s, n=35 |
| UI visual diff (advisory) | [ui-visual.yml](../../.github/workflows/ui-visual.yml) | `pull_request` into `stage`, path-filtered | Advisory. The job exits 0 | Not in the duration sample |
| Hidden shop flag contract | [shop-link-contract.yml](../../.github/workflows/shop-link-contract.yml) | `pull_request` into `stage`; `merge_group` into `stage` | Not required. Job `disabled-byte-identity` fails when the flag-off build changes HTML | PR 546s / 820s (9m 6s / 13m 40s) |
| PR Preview Deploy | [pr-preview.yml](../../.github/workflows/pr-preview.yml) | `pull_request` opened, synchronize, reopened | Netlify preview | PR 36s / 86s |
| Cleanup Netlify Preview | [cleanup-preview.yml](../../.github/workflows/cleanup-preview.yml) | `pull_request` closed | Deletes the preview alias | Not in the duration sample |
| Auto PR stage → main | [auto-pr-to-main.yml](../../.github/workflows/auto-pr-to-main.yml) | Push to `stage` | Updates `promote/stage-to-main` into `main` | Not in the duration sample |
| Mutation testing | [mutation-nightly.yml](../../.github/workflows/mutation-nightly.yml) | Cron `0 8 * * *` (08:00 UTC); `workflow_dispatch` | Report. The mutmut step is `continue-on-error` | Not in the duration sample |

Failures in that pull-request sample: QA 11 of 50, Browser quality 3, shop contract 3, UI layout 3, CSS spacing 3, QA affected 3, Static fast 4, PR Preview 3, Deploy secret guard 3, Dead Code Check 2. Dispatched QA failed 16 of 50; dispatched Browser quality failed 0 of 50.

UI layout and UI visual diff stay path-filtered. A pull request that does not touch their paths does not run them. They are not required checks, so a skipped run does not sit pending. UI layout watches CSS, HTML, partials, templates, `nav.js`, `home-*.js`, `same-page-*.js`, `tests-ui/`, and its own config. Visual diff watches CSS, partials, templates, `nav.js`, `home-*.js`, and `tests-ui/visual*`. CSS spacing and workflow hygiene are steps inside Fast gates. They run on every pull request into `stage` and stay advisory.

Run-level queue time in the sample was about 0. The wait that matters is inside the run, at the job: over 405 sampled jobs, queue time was p50 3s and p90 461s.

### Where a pull-request run spends the time

Job figures are the 15 latest successful pull-request runs of that workflow in the same window.

**QA** critical path p50 2106s (35m 6s), max 2737s (45m 37s).

| Job | p50 | p90 |
| --- | --- | --- |
| dispatch-gate | 55s | |
| qa-shared-derived | 918s (15m 18s) | 1301s (21m 41s) |
| qa-shard | 600s (10m 0s); slowest of the eight, p50 862s | 830s (13m 50s) |
| qa-gates | 501s (8m 21s) | |
| i18n-test | 1017s (16m 57s) | 1338s (22m 18s) |

The long steps inside those jobs, by p50: "Run QA suite shard" 524s, "i18n unit tests" 424s, "Clean-checkout page build is in sync" 292s, "Generated pages freshness" 282s, "Regenerate shared derived files (merge ref)" 208s, "Same-page manifest freshness" 200s, "Eucharistic miracles freshness" 158s.

**Browser quality** critical path p50 1357s (22m 37s), max 1782s (29m 42s). The slowest shard **queued** for p50 473s (max 662s) before it started. Once running, that shard took p50 817s. The Playwright step inside a shard was p50 542s. Setup is small: container init about 27s, checkout about 15s, `npm ci` about 1s, because `node_modules` is a committed symlink and the image already has the browsers.

**Deploy to Hostinger.** The admission step "Admit existing exact-SHA QA and Browser quality" is p50 1897s (31m 37s), max 2894s. It holds a runner while it polls. `verify-deployment` is p50 62s. Post-merge `regen` is p50 215s. The autosync step "Sync open PRs with stage" is p50 3s and max 3609s.

A pull request into `stage` starts 29 jobs before the path filters: QA 13, Browser quality 10, and one each from Dead Code Check, Static fast, QA affected, the shop contract, the secret guard, and PR Preview. Each matching UI workflow adds a job, so all three make 32. On the sample SHA `1bc23584` the audit counted 30 jobs (those suites plus 7 single-job workflows). The account in that window was GitHub Pro, whose [Actions limit](https://docs.github.com/en/actions/reference/limits) is 40 concurrent standard jobs. The audit's reading of that budget: two overlapping pull-request pushes plus one merge already ask for more than 40 slots, which matches the 473s shard queue above.

Measured again from the jobs API on 2026-12-15, after `qa-freshness` existed. A stage pull-request push started 30 jobs before path filters: QA 14, Browser quality 10, and one each from Dead Code Check, Static fast, QA affected, the shop contract, the secret guard, and PR Preview. Workflow hygiene, CSS spacing, UI layout, and UI visual diff each added a job when their paths matched. Running time for the short jobs, p50 / p90 over the latest completed pull-request runs: secret guard 19s / 30s (n=12), static fast 28s / 43s (n=12), workflow hygiene 20s / 28s (n=8), CSS spacing 32s / 37s (n=12), QA affected 42s / 58s (n=12). The shop contract was p50 531s / p90 817s (n=12), so it stays its own job. `fast-gates.yml` replaces those five short workflows with one job. The same push is 28 jobs before the UI filters, and 30 when both UI layout and UI visual diff run. Browser-quality shard queue time in that sample was p50 398s / p90 1006s.

## Required checks

| Check name | Job | Passes when |
| --- | --- | --- |
| `qa` | aggregate job in `qa.yml` | `dispatch-gate` succeeded, and in `run` mode every suite job succeeded: `qa-shard`, `qa-gates`, `i18n-test`, `qa-shared-derived`, `qa-freshness` |
| `browser-quality` | aggregate job in `quality.yml` | `dispatch-gate` succeeded, and in `run` mode every `browser-quality-shard` succeeded |
| `dead-code` | the only job in `dead-code-check.yml` | `scripts/qa/dead_code_check.sh` exits 0 |

GitHub reports a job skipped by `if:` as a success. That would turn a skipped suite into a green required check. `scripts/ci/finish_dispatch_gate.sh` is the countermeasure. The aggregate always runs unless the run was cancelled.

- `mode=run` requires every named suite result to be `success`.
- `mode=skip-success` exits 0 only because a `pull_request` run of this same workflow already succeeded: for a dispatch, on this head SHA; for a stage push, on the same tree. The check cites that run id.
- `mode=skip-failure` exits 1 on purpose when that covering run failed.

`dead-code` has no aggregate and no skip mode. The script is the whole check.

Deploy admission, in `deploy-stage.yml`, waits for a fixed list on the **push** run. Every job in the list must succeed, or `dispatch-gate` and the aggregate must succeed while every other listed job is `skipped`. The skipped shape is admitted only when the run's `tested-tree` artifact cites a successful `pull_request` run of the same workflow whose own `tested-tree` is this commit's tree. The admission record stores that id as `reused_run_id`. A partial skip fails closed.

- QA: `dispatch-gate`, `qa-shared-derived`, `qa-shard (0/8)` through `qa-shard (7/8)`, `qa-gates`, `i18n-test`, `qa-freshness`, `qa`
- Browser quality: `dispatch-gate`, `browser-quality-shard (1)` through `browser-quality-shard (8)`, `browser-quality`

A new job in `qa.yml` or `quality.yml` is invisible to admission until that list includes it. Adding the name makes admission stricter.

Other workflows can still fail their own jobs. Static fast, the secret guard, and a narrow QA-affected run are steps in `fast-gates.yml`. The shop-flag contract remains its own job. They are not the three required names. Workflow hygiene and CSS spacing are advisory steps in that same job: `continue-on-error` is set on those steps only, and the summary step exits 0. The advisory UI jobs are written to exit 0 after they report, because a red check blocks merge automation even when the check is not required. That comment is in `fast-gates.yml`.

## Dispatch-gate

Autosync pushes with `GITHUB_TOKEN`. Those pushes do not start `pull_request` runs. Autosync then calls `gh workflow run` on `qa.yml` and `quality.yml`. Without a gate, a head SHA that already had a pull-request run would run the suite twice.

`scripts/ci/dispatch_duplicate_gate.py` classifies `pull_request` runs of that workflow for the SHA:

- Still queued or in progress: wait, then decide. It does not report success while the covering run is open.
- Latest finished run succeeded: `skip-success`.
- Latest finished run failed or timed out: `skip-failure`.
- No covering run, or the latest conclusion is `cancelled`, `startup_failure`, `action_required`, or `neutral`: `run`. Those conclusions are not a result auto-merge can trust. `action_required` runs have been seen with zero jobs.

`pull_request` and `merge_group` always take `mode=run`. A push to `main` does too. A push to `stage` may take `skip-success` when the trees match; otherwise it runs the suite. A `merge_group` SHA is the speculative merge commit, not the pull-request head, so a pull-request run is not coverage for it. On a manual dispatch with no pull-request payload, the fast freshness base is `origin/stage`.

Concurrency keeps the dispatch out of the pull-request group. Sharing that group deadlocks: the gate would wait on a pull-request run that cannot start until the dispatch releases the group. The group key is the pull-request number, or the SHA when there is no pull request. `cancel-in-progress` is true only for `pull_request`, so a dispatch cannot cancel the run auto-merge is waiting on, and a stage or `main` push is not cancelled. The same rule is in `fast-gates.yml`. The UI workflows and the shop contract use their own groups. Deploy uses `hostinger-stage` and does cancel an older in-flight deploy when a newer stage push arrives. Post-merge regen uses `post-merge-regen` and does not cancel.

`dispatch-gate` itself has no job-level `if:`. Admission counts the job and requires conclusion `success`, including on the stage push. On that push the gate either cites a reused run and skips the heavy jobs, or records `mode=run` and then runs fast freshness.

## Token pushes and bot pull requests

Two GitHub rules show up in this repo's runs.

**A `GITHUB_TOKEN` push does not start workflows.** `workflow_dispatch` and `repository_dispatch` are the exceptions ([changelog, 8 September 2022](https://github.blog/changelog/2022-09-08-github-actions-use-github_token-with-workflow_dispatch-and-repository_dispatch/)). The comments in `scripts/ci/autosync_open_prs.sh` and in `qa.yml` describe the workaround this repo uses: after the token push, dispatch `qa.yml` and `quality.yml` on the branch. `dispatch-gate` then dedupes. In the 1–15 December window, 50 of 53 autosync-dispatched heads had no successful `dead-code` run, because `dead-code-check.yml` has no `workflow_dispatch` trigger and autosync never calls it. The required check stays expected until a person pushes or approves a run.

Autosync only touches open, non-draft pull requests into `stage` that have auto-merge on or were updated in the last 14 days, with head repo `jnrahme/marsharbel`. It skips `main`, `stage`, forks, drafts, bot branches (`bot/` and `promote/`), and a fixed hold list (947, 939, 578, 579, 559, 806, 1018, 1155). It never merges, never force-pushes, and never pushes `main` or `stage`. A non-derived conflict stops that one pull request and is named in the run summary.

**A pull request opened by `github-actions[bot]` does not run workflows until a user with write access approves them** ([changelog, 11 June 2026](https://github.blog/changelog/2026-06-11-bot-created-pull-requests-can-run-workflows-if-approved/)). `post-merge-regen.yml` and `auto-pr-to-main.yml` create those pull requests with `secrets.GITHUB_TOKEN`. In the same window, about 1,197 `action_required` runs were on the promote pull request (#559) and 86 were on `bot/post-merge-regen`. All 20 regen pull requests in that stretch (#1172–#1227, 9–11 December) were closed without merging. The live `post-merge-regen.yml` does not dispatch `qa.yml` or `quality.yml` onto `bot/post-merge-regen`. Autosync skips `bot/` branches, so it does not dispatch them either. `docs/ci/pipeline-self-heal.md` describes a patch that would dispatch after the regen pull request is published. That dispatch step is not in the current workflow.

The repository owner is the user `jnrahme`. GitHub offers merge queues on public repositories owned by an organization ([merge queue](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue)). The workflows already accept `merge_group` with type `checks_requested`, and those events run the full suite rather than the dispatch dedupe.

## Rerun a failed deploy

On **Deploy to Hostinger**, rerun the failed jobs. Rerun all jobs only when the admission job itself failed.

The admission job uploads `stage-admission-<run_id>-<run_attempt>` and exports `admission_attempt` from `github.run_attempt`. Job outputs from a job that was not rerun stay at the attempt that produced them. `verify-deployment` downloads `stage-admission-<run_id>-<admission_attempt>`. It refuses the artifact when that attempt is greater than the current `github.run_attempt`, or when the record's `run_id` and `run_attempt` are not this run and that cited attempt. The upload name is unchanged. The publication artifact, written by the verify job, still uses the current attempt.

The admission poll is p50 1897s in the December job sample. There were 4 deploy reruns in the 15-day window, each a full rerun because the verify job could not see the previous attempt's upload. A newer push to `stage` cancels an in-flight deploy (`cancel-in-progress` on `hostinger-stage`). Rerun the run whose SHA is still the tip of `stage`.

## Derived files

Generators rewrite committed files. Three inventories overlap, and they are not the same list. [Derived-file freshness](../derived-freshness.md) is the contract for `npm run regen`.

**`npm run regen`** (`scripts/ci/regen_all.sh`) runs the generators in a disposable checkout and emits a review patch. It does not apply the patch. If any changed path is outside this allowlist, it emits nothing:

- `home.css`, `feed.xml`, `sitemap.xml`, `sitemap-images.xml`, `sitemap-video.xml`
- `same-page-copy.js`, `same-page-manifest.js`, `testimonies-copy.js`
- `search-index/{ar,de,en,es,fr,hi,it,pl,pt,ru,th,zh-Hans}.json`
- `scripts/ci/bq-shards/shard-1.txt` through `shard-8.txt`

`locales/en/saint-of-the-day-master-bindings.json` is a protected pin for this command. A change to it blocks the patch, even when other allowlisted files would have been repaired.

**CI shared regen** (`scripts/ci/regen_shared_derived.sh`) runs on the QA merge ref, on the post-merge job, and during autosync. It refreshes sitemap lastmod, the search indexes, saint home and archive bindings, and the same-page manifest. When the bindings body is unchanged it restores the committed `sourceRevision`, so a restamp does not keep opening regen pull requests. QA packs the working-tree delta as artifact `qa-shared-derived` and later jobs apply it unstaged, so a committed file that still disagrees with the regen stays visible to `git status`.

**The post-merge commit**, when the job finds drift, contains only:

`sitemap.xml`, `feed.xml`, `sitemap-images.xml`, `sitemap-video.xml`, `same-page-manifest.js`, `locales/en/saint-of-the-day-master-bindings.json`, and the twelve `search-index/*.json` files above. It does not commit `home.css`, `same-page-copy.js`, `testimonies-copy.js`, or the shard seed lists.

**Autosync conflict resolution** takes `stage`'s copy, then regenerates, only for paths matching:

`search-index/*.json`, `sitemap.xml`, `same-page-manifest.js`, `api/v1/*.json`, `sitemaps/*.xml`, `feed.xml`, and `locales/<lang>/saint-of-the-day-master-bindings.json`.

Any other conflict is left for a person.

Across 102 commits on `stage` from 8 December through the end of this sample, `sitemap.xml` changed in 46, `same-page-manifest.js` in 24, and `search-index/en.json` in 20. That churn is why sibling pull requests go red on derived files, and why autosync exists.

## Shards

**QA** uses eight shards, indexes 0 through 7. `scripts/qa/run_full_qa.sh --shard K/8` runs the steps `scripts/qa/shard-manifest.tsv` assigns to shard K. The manifest is a longest-processing-time packing of measured step times. A missing row, an unknown step index, or an N other than 8 fails the run. `scripts/qa/test_shard_manifest.py` (a `qa-gates` step) checks that the manifest still covers the script. CI passes `--skip-i18n-test`; the `i18n-test` job runs `npm run i18n:test` once. A local unsharded `npm run qa` still runs that step.

The December sample of eight QA timing artifacts was not perfectly even. Summed step time p50 by shard: 0: 484s, 1: 418s, 2: 432s, 3: 636s, 4: 444s, 5: 492s, 6: 581s, 7: 517s. Shard 3's largest step was `probe_partial_build.py` (p50 300s). Shard 0 is `npm run i18n:check` (p50 484s). Those commands also appear, against the incoming checkout, in `i18n-test` and in `qa-shared-derived`. Whether the copies are redundant is not proven by the timers alone.

**Browser quality** uses eight shards, indexes 1 through 8. Membership is computed at run time from the Playwright collection and `scripts/ci/bq-spec-timings.json`. The checked-in files `scripts/ci/bq-shards/shard-N.txt` are a seed, packed heaviest-first onto the lightest shard. A new or renamed test is placed by the same rule, with a deterministic fallback weight when it has no measurement. `scripts/ci/check_bq_shard_lists.mjs` fails if the plan is not a partition. In 25 runs from the sample, summed test time was about 9,006s per run and shard wall time was p50 514–549s.

The suite uses five projects in `playwright.config.cjs`: `small-phone`, `phone`, `tablet`, `laptop`, `wide-desktop`. In CI, `retries` is 1 and `workers` is 2. Locally, retries are 0. The jobs run in the Playwright `v1.63.0` image pinned by digest, and they refuse to start if the installed package is not 1.63.0.

## Ratchets

A ratchet records today's gaps and then only shrinks. A new violation fails. An entry whose page is now clean fails until someone removes it, so the allowance cannot grow back quietly.

**SEO structure ([#1240](https://github.com/jnrahme/marsharbel/pull/1240)).** `scripts/qa/check_seo.py` reads `scripts/qa/seo-structure-baseline.json`, seeded from `stage` on 11 December 2026. The check covers heading order, a single valid viewport meta, and extensionless redirect hygiene. It runs inside the required `qa` suite. `headingSkips` and `viewportDefects` are empty. `htmlRedirects` and `canonicalServes` hold the gaps that already existed. The same file also ratchets image weight (`scripts/qa/image-weight-baseline.json`) and the orphan-page allowance: a newly overweight image fails, an image now under the cap must leave the baseline, and a page that gains an inbound link must leave `ORPHAN_ALLOWANCE`.

**CSS spacing ([#1286](https://github.com/jnrahme/marsharbel/pull/1286)).** `scripts/qa/check_css_spacing.mjs` compares raw-px spacing counts and inline spacing counts with `scripts/qa/css-spacing-baseline.json`, seeded 14 December 2026. A higher count fails. A lower count fails until the baseline is lowered. `--update-baseline` rewrites the file only when every count stays the same or drops. `home.css` is skipped because `scripts/build-home-css.mjs` generates it from `styles.css`. The GitHub steps live in `fast-gates.yml` and stay advisory: the check step is `continue-on-error`, and a spacing finding does not fail that job.

**UI layout ([#1285](https://github.com/jnrahme/marsharbel/pull/1285), [#1289](https://github.com/jnrahme/marsharbel/pull/1289)).** `tests-ui/layout-invariants.spec.js` measures gutter, overflow, clipping, collisions, and tap targets at 360, 768, and 1280. Keys live in `tests-ui/layout-allowlist.json`. A new key fails the Playwright assertion. A key that no longer reproduces fails until it is removed. [#1285](https://github.com/jnrahme/marsharbel/pull/1285) seeded 136 keys. [#1289](https://github.com/jnrahme/marsharbel/pull/1289) fixed those layouts and emptied the list. The file on `stage` has `"violations": []`. The workflow still exits 0: the Playwright step is `continue-on-error`, and the job says so in the summary.

**Visual diff ([#1288](https://github.com/jnrahme/marsharbel/pull/1288)).** This one is not a seeded count. `ui-visual.yml` screenshots the pull-request base and the head in the same job, using `tests-ui/visual.spec.js` and `maxDiffPixelRatio` 0.002. It does not commit baseline images. Pixel movement is a warning. The job exits 0. The spec covers eight layouts from `tests-ui/pages.json` (`/`, `/saint-charbel`, `/saint-charbel-prayers`, `/peter-story`, `/qadisha-valley`, `/gallery`, `/de/`, `/ar/`). The 768 project is included for home, the saint page, prayers, and `/ar/`.

## Flakes

CI retries a Playwright test once (`retries: 1` when `CI` is set). Playwright marks the test flaky when the first try fails and the retry passes. Nothing in the workflows skips a test because it flaked. A green rerun does not retire the flake.

The standing log is [docs/backlog/flaky.md](../backlog/flaky.md):

- Log the flake the day it is seen, with the run URL and the shard or job.
- Keep resolved rows, including the fix pull request.
- A test that flakes twice gets a fix pull request, not a third rerun.

In 25 Browser quality runs from the December window (about 8,130 tests each, about 3,013 skipped), Playwright recorded **2** flaky tests and **0** hard failures:

- `tests/travel-equivalence.spec.js`, "pilgrimage-master de retains reviewed choices and refuses unlocalized HI/TH and switches to reviewed FR then EN", on `small-phone`
- `tests/lucy-story.spec.js`, "page eight Read Aloud plays the corrected v3 recording", on `wide-desktop`

There were 20 runs with `run_attempt` greater than 1 in the 15 days. Deploy to Hostinger accounted for 4, Dead Code Check for 3, and the other workflows for one or two each.

The `qa-shard` timeout is 45 minutes because shard 5/8 on stage run 38824388383 (15 October 2026) was cancelled at the old 30-minute limit and passed unchanged on the retry. That row is still in the ledger. The health report, when `docs/ci/metrics.md` exists, is the place those counts should stay current. Quarantine is a code change with a reason, not an automatic skip.

## Related

- [CONTRIBUTING.md](../../CONTRIBUTING.md) — hooks, `npm run regen`, one shard, pull-request shape
- [SECURITY.md](../../SECURITY.md) — reporting and credentials
- [Derived-file freshness](../derived-freshness.md)
- [Flaky test ledger](../backlog/flaky.md)
- [Credentials stay on the server](../security/credentials-stay-on-server.md)
- [Pipeline self-heal notes](pipeline-self-heal.md) — design notes; the bot-branch dispatch they describe is not in the current `post-merge-regen.yml`
