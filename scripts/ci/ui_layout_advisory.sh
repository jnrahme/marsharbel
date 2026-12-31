#!/usr/bin/env bash
# Run the UI layout advisory checks inside the pinned Playwright image.
# Called only after ui_changed_files.py marks the diff relevant, so a docs-only
# pull request does not pull the image. The image is the one for the Playwright
# version in package-lock.json; any other is refused.
set -euo pipefail

expected="$(python3 "$(dirname "$0")/playwright_image.py")"
image="${UI_PLAYWRIGHT_IMAGE:-}"
if [ "$image" != "$expected" ]; then
  echo "ui-layout: refusing an unpinned Playwright image" >&2
  exit 1
fi
root="${GITHUB_WORKSPACE:?}"

exec docker run --rm --ipc=host --init \
  -v "${root}:${root}" \
  -w "${root}" \
  -e CI=1 \
  -e GIT_CONFIG_COUNT=1 \
  -e GIT_CONFIG_KEY_0=safe.directory \
  -e GIT_CONFIG_VALUE_0='*' \
  -e UI_ROOT="${root}" \
  "$image" \
  bash "${root}/scripts/ci/ui_layout_in_image.sh"
