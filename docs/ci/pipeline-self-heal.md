# Pipeline self-heal (apply once)

`pipeline-self-heal.patch` is the complete workflow half of the merge-pipeline
self-heal. The script half already lives in `scripts/ci/` (this PR):

- `autosync_open_prs.sh` — after each stage merge, brings every open train PR
  (auto-merge on, or active in the last 14 days) up to stage: derived-file
  conflicts resolve from stage's copy, derived files regenerate, the branch is
  pushed, and checks are dispatched. Non-derived conflicts are left untouched
  and named. Held PRs (#947 #939 #578 #579 #559 #806 #1018 #1155), bot branches and
  drafts are never touched. Supports `AUTOSYNC_DRY_RUN=1`.
- `sync_pr_with_stage.sh` — DERIVED set now covers
  `locales/*/saint-of-the-day-master-bindings.json` and `feed.xml` (the gap that
  stopped a sync by hand on 2026-12-03).

## Apply (one step)

```
git apply docs/ci/pipeline-self-heal.patch
git add .github/workflows && git commit -m "CI: pipeline self-heal - checks on bot regen PRs + post-merge PR autosync" && git push origin stage
```

## What the patch does

1. `qa.yml`, `quality.yml`: add `workflow_dispatch:` so automation can attach a
   full QA/Browser-quality run to any branch head SHA.
2. `post-merge-regen.yml`:
   - After the regen PR is published, the workflow dispatches QA + Browser
     quality on the bot branch. Pushes made with GITHUB_TOKEN never trigger CI
     on their own, which is why every bot regen PR sat at zero checks with
     auto-merge armed; dispatched runs attach to the same head SHA, so the PR's
     checks run and auto-merge fires on green.
   - New `autosync` job: runs `scripts/ci/autosync_open_prs.sh` after every
     stage push, so a sibling merge never leaves an open PR conflicted or red
     on stale derived files.

The patch also adds `actions: write` to the `post-merge-regen.yml` permissions block. `gh workflow run` (the QA and Browser quality dispatch) needs it on the built-in GITHUB_TOKEN; without it the dispatch step fails with 403.

## Duplicate workflow_dispatch

A push that triggers `pull_request` and an autosync `workflow_dispatch` on the same head SHA used to run QA and Browser quality twice. `dispatch-gate` in `qa.yml` and `quality.yml` lists `pull_request` runs of that same workflow for the SHA:

- Succeeded, or still queued or in progress: the dispatch does not start the suite. It waits until the pull_request run finishes. Success leaves the required check green. Failure fails `qa` / `browser-quality` on purpose, because a skipped job counts as success and would clear a real failure.
- No covering pull_request run (the GITHUB_TOKEN push that never triggered CI, or a cancelled / startup-failed / action_required run with no jobs): the dispatch runs the full suite so `qa` and `browser-quality` still exist for auto-merge.

The dispatch stays in the head-SHA concurrency group. Sharing the pull_request group deadlocks: the gate would wait on a run that cannot start until the dispatch releases the group. Only `pull_request` sets `cancel-in-progress`, so a dispatch cannot cancel the run auto-merge is waiting on. Stage deploy admission counts the `dispatch-gate` job and requires conclusion `success` on the stage push run; the job has no job-level `if:`.

No secrets are added; everything runs on the built-in GITHUB_TOKEN.
