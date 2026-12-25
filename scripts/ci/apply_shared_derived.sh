#!/usr/bin/env bash
# Replay a pack_shared_derived.sh artifact onto a clean checkout of the same SHA.
# For a person who inspects a failed qa-shared-derived job. No QA job applies it.
# Leaves the index at HEAD on purpose: unstaged drift is what the sitemap
# freshness check observes. Staging the files would make `git diff` empty
# while `git status --porcelain` still reports them, which is not how
# regen_shared_derived.sh leaves the tree.
set -euo pipefail
src="${1:?artifact dir}"
cd "$(git rev-parse --show-toplevel)"
# download-artifact keeps the uploaded directory name for some path shapes.
if [[ ! -f "$src/source-sha" ]]; then
  nested=$(find "$src" -mindepth 2 -maxdepth 3 -name source-sha -print -quit || true)
  if [[ -n "$nested" ]]; then
    src=$(dirname "$nested")
  fi
fi
sha_file="$src/source-sha"
patch="$src/shared-derived.patch"
if [[ ! -f "$sha_file" || ! -f "$patch" ]]; then
  echo "shared derived artifact is missing source-sha or shared-derived.patch" >&2
  exit 1
fi
want="$(tr -d '[:space:]' < "$sha_file")"
have="$(git rev-parse HEAD)"
if [[ ! "$want" =~ ^[0-9a-f]{40}$ ]]; then
  echo "shared derived source-sha is not a commit id" >&2
  exit 1
fi
if [[ "$want" != "$have" ]]; then
  echo "shared derived patch was built from ${want}, this checkout is ${have}" >&2
  exit 1
fi
# npm ci replaces the tracked node_modules symlink with a real directory, which
# git reports as " D node_modules". regen_shared_derived.sh used to run after
# that, so the deletion is not derived drift. Any other dirt is foreign and
# would make the applied tree differ from a regen on a clean checkout.
unexpected=$(git status --porcelain | grep -v -x ' D node_modules' || true)
if [[ -n "${unexpected}" ]]; then
  echo "working tree is not clean; refusing to apply shared derived files" >&2
  printf '%s\n' "${unexpected}" >&2
  exit 1
fi
if [[ ! -s "$patch" ]]; then
  echo "shared derived: regenerated output matches the committed files"
  exit 0
fi
git apply --check --binary --whitespace=nowarn "$patch"
git apply --binary --whitespace=nowarn "$patch"
# Index must still match HEAD. A staged apply would not match a local regen.
if ! git diff --cached --quiet; then
  echo "apply staged changes; shared derived drift would no longer match a local regen" >&2
  exit 1
fi
count="$(git status --porcelain | wc -l | tr -d ' ')"
echo "shared derived: applied, ${count} porcelain entries (unstaged)"
# head closes the pipe early when the list is long; that SIGPIPE is not a failed apply.
git status --porcelain | head -n 40 || true
