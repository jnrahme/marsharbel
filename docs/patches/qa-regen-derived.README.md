# qa.yml patch: regenerate shared derived files in CI

Apply as a normal PR into stage: `git apply docs/patches/qa-regen-derived.patch`.
Needs workflow scope, so the SEO technical lane could not push it (Joey, 7:35 AM Dec 7, msg wamid.HBgLMTQwNDQzNzUzNzMVAgASGBYzRUIwNkY1QzI0RjlBOEYwMjQwQTIxAA==).

What it does: adds scripts/ci/regen_shared_derived.sh and runs it before the QA shards and qa-gates. It regenerates sitemap lastmod, search-index, same-page manifest and the saint-of-the-day bindings revision on the PR merge ref.

Why: one-page PRs rewrite those four files, so siblings conflict. After this lands, feature PRs can leave those files untouched (revert them to stage's version) and merge without conflicts.

Tradeoff to accept explicitly: for those four files the `--check` gates then verify "regeneration works", not "the PR committed the right bytes". post-merge-regen.yml should regenerate the same files on stage after each merge so stage keeps correct bytes (that workflow is not in this patch).

Revert: drop the commit.
