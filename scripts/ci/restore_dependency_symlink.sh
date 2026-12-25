#!/usr/bin/env bash
# Undo only the known npm ci setup change before packing generated outputs.
set -euo pipefail
# "|| exit 1": bash 3.2, the one macOS ships, does not stop on a failed [[ ]] under set -e.
cd "$(git rev-parse --show-toplevel)"
[[ $(git ls-tree HEAD -- node_modules | cut -d ' ' -f1) == 120000 ]] || exit 1
[[ $(git status --porcelain --untracked-files=all -- node_modules) == ' D node_modules' ]] || exit 1
[[ -d node_modules && ! -L node_modules && -f node_modules/.package-lock.json && ! -L node_modules/.package-lock.json ]] || exit 1
# Keep the installed tree away from the worktree and restore only from HEAD.
# The scratch runner owns this dependency directory; never follow symlinks.
tmp=$(mktemp -d -- ./.git-deps-park.XXXXXXXX)
trap 'rmdir -- "$tmp" 2>/dev/null || true' EXIT
mv -- node_modules "$tmp/node_modules"
if ! git restore --source=HEAD --worktree -- node_modules; then
  printf 'Dependency restore failed; preserved installed tree at %s/node_modules\n' "$tmp" >&2
  exit 1
fi
[[ -L node_modules ]] || exit 1
[[ $(git hash-object --stdin < <(readlink -n -- node_modules)) == $(git rev-parse HEAD:node_modules) ]] || exit 1
[[ -z $(git status --porcelain --untracked-files=all -- node_modules) ]] || exit 1
rm -rf -- "$tmp/node_modules"
