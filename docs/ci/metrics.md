# CI health metrics

`CI health` (`.github/workflows/ci-health.yml`) is a read-only hourly report.
It is the measuring stick for pipeline changes. It is not a required check
and it does not run on pull requests, so it never shows up as a PR status.

The job uses the workflow `GITHUB_TOKEN` with `actions: read`, `contents: read`,
and `pull-requests: read`. It does not rerun workflows, dispatch them, or push.
Markdown goes to the job summary. `ci-health-report/report.json` is uploaded
as the `ci-health-report` artifact.

Run it by hand with `workflow_dispatch` on a branch that contains this file.
The schedule is minute 17 of every hour so it does not land on top of the
nightly mutation run.

## What a number means

Times in the duration and queue tables are seconds. Day buckets use
`America/New_York`. A full day is a calendar day before today; today is
labeled partial and is left out of the mean and median. Days with no merges
or no deploys count as zero.

| Metric | Formula |
| --- | --- |
| Workflow duration | `updated_at - run_started_at` on completed runs whose conclusion is success or failure. Cancelled runs are left out. This is the same duration the 2026-12-15 audit used (Browser quality run `49573413827` and the runs around it). |
| Job queue | `started_at - created_at` for each sampled job. |
| Slowest-shard queue | For each sampled run, the max queue among jobs whose name contains `shard`, then the p50/p90/max of those per-run maxima. |
| Merges/day | Pull requests merged into `stage`, counted on the ET date of `merged_at`. |
| Opened → merged | `merged_at - created_at` for non-bot PRs merged in the last 7 days. Bot authors (`type` Bot or a `[bot]` login) and `bot/` / `promote/` head branches are excluded. |
| Last sync → merged | `merged_at` minus the latest `pull_request` workflow run `created_at` on that PR's head SHA. The audit used this as the stand-in for the last push. Computed for the newest non-bot merges in the 7-day window, capped at 8, so the hourly job does not call the API once per PR. |
| Deploy frequency | Successful `Deploy to Hostinger` runs per full ET day. The day is the stage commit timestamp. |
| Lead time | `verify-deployment` `completed_at` minus that commit timestamp, for sampled successful deploys whose verify job also succeeded. |
| Change-failure proxy | Failed deploy runs divided by successful plus failed deploy runs in the ET window. Failure includes `failure`, `timed_out`, and `startup_failure`. Cancelled runs are counted separately and are not in the rate. |
| QA step regression | On the latest successful sampled QA run, a step whose duration is at least 1.5× the median of the same step on the other successful QA runs in the last 7 days, and at least 60 seconds slower, with at least 3 baseline samples. Repeated shard steps use the slowest copy in that run. |
| action_required | Newest runs with that conclusion, capped at 200, classified by head branch: `promote/` (the stage-to-main PR), `bot/` (post-merge regen), otherwise feature. |

p50 and p90 are linear percentiles: the rank is `(n - 1) * p`, and the value
is interpolated between the two surrounding points.

## Sample caps

The account token allows 1,000 Actions API requests per hour. The hourly job
stops at 160 requests or 420 seconds, whichever comes first, and still writes
the report. A stopped report is marked partial.

| Sample | Default | Hard cap |
| --- | ---: | ---: |
| Completed runs kept for duration, per workflow | 30 | 50 |
| Job-level runs for QA, Browser quality, and Deploy | 6 | 15 |
| Job-level runs for every other workflow | 1 | 3 |
| Browser quality runs whose `pw-spec-timings-*` artifacts are downloaded | 4 | 15 |
| Deploy run pages (100 per page, from the start of the ET window) | 4 | 4 |
| Closed stage PR pages | 4 | 4 |
| action_required pages | 2 | 2 |

Duration is collected only for workflow files in this checkout. Actions keeps
a record of one-off workflows after the file is gone; measuring those would
spend the request budget before flakes and lead time. Deploy is the
exception on paging: frequency and the change-failure proxy need every
finished deploy in the window, so that workflow is paged. Other workflows
are one page.

Last sync skips a merged pull request that has no `pull_request` run (an
autosync dispatch is `workflow_dispatch`) and keeps looking, up to 24
lookups, until it has a sample.

The hourly schedule and `workflow_dispatch` run only once this file is on
the repository default branch. That branch is `main`. Merging to `stage`
does not start the schedule.

Flake artifacts are downloaded last. If the budget runs out, durations, merge
rate, and deploy numbers are already in the report.

## Flaky tests

Playwright JSON (`pw-results.json` inside each `pw-spec-timings-*` artifact)
marks a test `flaky` when it failed and then passed on retry. The report
counts a test once per run, including nested suites. Any other status,
including `unexpected` and `expected`, is not a flake.

**Flaky tests are reported, never auto-skipped.** This workflow does not edit
Playwright config, does not add `test.skip`, and does not quarantine a test
by itself. A red line is a signal, not a pass to disable the test.

Quarantine happens only through an explicit pull request that links an issue
and names an expiry. When the expiry passes, the quarantine comes out in
another pull request. There is no silent extension.

The standing threshold is a red line when a test is flaky in **3 or more of
the last 50** Browser quality runs. The hourly job scans a capped number of
recent runs (default 4) so the artifact downloads stay inside the rate limit.
The red-line count stays 3. The summary states how many runs were scanned.
Three flakes inside that smaller window are also three of the last 50, so
the line is not a false alarm. A test that is flaky three times only further
back than the cap can wait for a later sample; the report does not pretend
the cap was 50.

## Files

- `scripts/ci/ci_health.py` — collection and rendering. Standard library only.
- `.github/workflows/ci-health.yml` — schedule and `workflow_dispatch`.
- `scripts/qa/test_ci_health.py` — recorded fixtures under `scripts/qa/fixtures/ci_health/`. The workflow runs this file before it calls the API.
