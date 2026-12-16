# Workflow hygiene

Advisory supply-chain ratchet for `.github/workflows`. It does not block a merge. Merge automation counts every check, so the hygiene steps in `.github/workflows/fast-gates.yml` turn a ratchet failure into `::warning` annotations and a step-summary table, then that step exits 0. `scripts/ci/check_workflow_hygiene.py` itself exits 1 when the counts do not match.

Those steps run on every pull request into `stage`. They share the fast-gates runner, so they no longer take a runner of their own, and they are not limited to a path filter. `continue-on-error` is set on the hygiene steps only. A push to `stage` or `main` does not run them.

## What is counted

| Finding | Rule |
| --- | --- |
| Unpinned action | A third-party `uses:` is not a 40-character commit SHA. `docker://` counts unless it pins a `sha256` digest. A `./` action is local and is not counted. |
| Missing timeout | A job has no `timeout-minutes`. |
| Missing permissions | The workflow has no top-level `permissions`. Job-level permissions do not satisfy this. |
| Missing concurrency | A `pull_request` or `pull_request_target` workflow has no top-level `concurrency`. |
| Required path filter | `paths` or `paths-ignore` on `pull_request`, `pull_request_target`, or `merge_group` in a workflow whose job check name is `qa`, `browser-quality`, or `dead-code`. A skipped required check stays pending. Advisory workflows may filter on paths. |
| `pull_request_target` | The workflow uses that event. |
| actionlint | actionlint 1.7.12 with shellcheck 0.9.0, counted per file and rule. |
| zizmor | zizmor 1.33.1, offline, regular persona, `--no-ignores`, counted per file and audit id. |

Both linters are downloaded as pinned release binaries and checked with sha256 before they run. Their findings use the same baseline as the structural counts.

## Ratchet

`scripts/ci/workflow-hygiene-baseline.json` is the allowance. A higher count is a new finding. A lower count fails until someone lowers the baseline. The file only shrinks.

```bash
python3 scripts/ci/check_workflow_hygiene.py \
  --actionlint-json "$RUNNER_TEMP/actionlint.json" \
  --zizmor-json "$RUNNER_TEMP/zizmor.json" \
  --update-baseline
```

`--update-baseline` refuses when any measured count rose. Omit the linter JSON only when you intend to leave those allowances untouched. Do not use the flag to accept a new finding.

```bash
python3 -m unittest scripts.qa.test_workflow_hygiene
```

## Dependabot

`.github/dependabot.yml` opens one grouped `github-actions` pull request each week and one grouped npm devDependency pull request each month. Both target `stage`. `open-pull-requests-limit` is 2.

Dependabot cannot be scoped to a single workflow with `ignore` (that key matches dependency names, not files). `exclude-paths` does match files, so version updates ignore `.github/workflows/post-merge-regen.yml`. Security updates do not honor `exclude-paths`. Any Dependabot pull request that edits `.github/workflows/post-merge-regen.yml` needs Joey before it merges. Nothing in this check rewrites that file.
