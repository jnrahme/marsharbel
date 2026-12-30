# QA path-skip patch (apply with the workflow-scope token)

`docs/ci/qa-pathskip.patch` adds a `changes` job to `.github/workflows/qa.yml`. For pull requests whose changed files are all under `docs/` or `*.md`, the heavy jobs (qa-shard, qa-gates, i18n-test) are skipped. The required `qa` check still runs and passes in that case. Pushes to stage and main always run everything.

Apply: `git apply docs/ci/qa-pathskip.patch` (needs a token with workflow scope; the lane PAT lacks it).

Not included: raising the shard count above 8. That needs scripts/ci/bq-shards and the shard manifest rebuilt together, and the browser-quality shard (about 13.7 min) is the critical path, so it is a separate change.
