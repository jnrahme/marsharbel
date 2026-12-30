#!/usr/bin/env bash
# Capture the working-tree delta of regen_shared_derived.sh as an artifact.
# check_shared_derived.py then fails the job when the delta is not empty.
# The patch is against HEAD. apply_shared_derived.sh replays it unstaged, so
# drift from the committed bytes stays visible to `git status --porcelain`.
# sitemap_lastmod.py treats a dirty source as changed today; committing or
# staging the regen output would hide that and let a stale lastmod pass.
set -euo pipefail
dest="${1:?pack dest dir}"
cd "$(git rev-parse --show-toplevel)"
if ! git diff --cached --quiet; then
  echo "index has staged changes; refusing to pack shared derived files" >&2
  exit 1
fi
if [[ -n $(git status --porcelain --untracked-files=all -- node_modules) ]]; then
  echo "node_modules differs from HEAD; refusing to pack setup changes" >&2
  exit 1
fi
mkdir -p "$dest"
# A dest inside the work tree would be staged into the patch it is recording.
root="$(git rev-parse --show-toplevel)"
abs="$(cd "$dest" && pwd)"
case "$abs" in
  "$root"|"$root"/*)
    if ! git check-ignore -q "$abs"; then
      echo "pack dest is inside the repo and not gitignored: $abs" >&2
      exit 1
    fi
    ;;
esac
git rev-parse HEAD > "$dest/source-sha"
# Stage only to include untracked files in the patch, then put the index back.
# Ignored paths (node_modules, tmp) stay out.
git add -A
git diff --cached --binary --full-index --no-renames HEAD > "$dest/shared-derived.patch"
git reset -q
bytes="$(wc -c < "$dest/shared-derived.patch" | tr -d ' ')"
echo "shared derived pack: ${bytes} bytes, sha $(tr -d '[:space:]' < "$dest/source-sha")"
