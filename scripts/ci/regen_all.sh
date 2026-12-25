#!/usr/bin/env bash
# Emit a review patch from canonical generators in a disposable checkout.
# Only explicitly inventoried repairable files are eligible. Any other
# changed path aborts emission. The caller's worktree and index are not used
# as inputs or targets. Protected pins are verify-only, never repaired here.
# See docs/derived-freshness.md for scope and current limits.

# --- scrub any inherited Git environment (index/work-tree/object-store pins) -
for v in $(env | sed -n 's/^\(GIT_[A-Z_]*\)=.*/\1/p'); do unset "$v"; done
set -euo pipefail
ROOT="$(git rev-parse --show-toplevel)"
ORIGINAL_HEAD="$(git -C "$ROOT" rev-parse --verify HEAD)"
HEADSHA="${ORIGINAL_HEAD:0:10}"
CHECKED_COMMIT_FILE="${REGEN_CHECKED_COMMIT_FILE:-}"
unset REGEN_CHECKED_COMMIT_FILE

PROTECTED_PATHS=(
  index.html
  src/pages/index.html
  locales/en/home-bindings.json
  locales/en/saint-of-day-copy.json
  locales/en/saint-of-the-day-master-bindings.json
  locales/registry.json
  rosary-factory/packs/registry.json
  locales/same-page-copy.json
  locales/same-page-manifest.pending.json
  scripts/qa/fixtures/travel-authored-heads-f6e0d947.json
  scripts/qa/test_travel_authored_final_hashes.py
)
while IFS= read -r f; do PROTECTED_PATHS+=("$f"); done < <(git -C "$ROOT" ls-files 'locales/*/home-copy.json')

# Exact finite output inventory for this local design. No HTML, source
# catalogs, translations, or broad directory matches. Extra outputs block.
ALLOWLIST=(
  home.css feed.xml sitemap.xml sitemap-images.xml sitemap-video.xml
  same-page-copy.js same-page-manifest.js testimonies-copy.js
)
for locale in ar de en es fr hi it pl pt ru th zh-Hans; do
  ALLOWLIST+=("search-index/$locale.json")
done
for shard in 1 2 3 4 5 6 7 8; do
  ALLOWLIST+=("scripts/ci/bq-shards/shard-$shard.txt")
done

SCRATCH="$(mktemp -d /tmp/regen-all.XXXXXXXX)"
case "$(realpath "$SCRATCH")" in
  "$(realpath "$ROOT")"/*) echo "regen-all: scratch resolved inside the checkout; refusing" >&2; exit 1;;
esac
PATCH_OUT="$SCRATCH/regen-all-${HEADSHA}.patch"
INVENTORY_OUT="$SCRATCH/regen-all-${HEADSHA}.inventory"

mkdir -m 700 -- "$SCRATCH/tmp" "$SCRATCH/npm-cache"
export TMPDIR="$SCRATCH/tmp" TMP="$SCRATCH/tmp" TEMP="$SCRATCH/tmp"
export npm_config_cache="$SCRATCH/npm-cache" NPM_CONFIG_CACHE="$SCRATCH/npm-cache"
TREE="$SCRATCH/tree"
cleanup() {
  git -C "$ROOT" worktree remove --force "$TREE" >/dev/null 2>&1 || rm -rf -- "$TREE"
  rm -rf -- "$SCRATCH/tmp" "$SCRATCH/npm-cache"
}
trap cleanup EXIT

git -C "$ROOT" worktree add --detach --quiet "$TREE" "$ORIGINAL_HEAD"
# Hard isolation: install dependencies INSIDE the scratch tree. Never link or
# share the caller's node_modules - a shared dependency tree is a writable
# path back into the caller's checkout.
rm -f "$TREE/node_modules" 2>/dev/null || true
if [ -f "$TREE/package.json" ]; then
  (cd "$TREE" && npm ci --ignore-scripts --no-audit --no-fund)
fi

set +e
# Run INSIDE the scratch worktree: generators resolve paths from the cwd's
# repo root, so anything they write lands in the isolated tree, never here.
(cd "$TREE" && PROTECTED_PINS_VERIFY_ONLY=1 bash scripts/ci/prepush_regen.sh "$@")
rc=$?
set -e
if [ "$rc" -ne 0 ]; then
  echo "regen-all: regen failed in the isolated tree (rc=$rc); nothing emitted, your checkout is untouched" >&2
  exit "$rc"
fi

is_protected() { # is_protected <path>
  local f="$1" p
  for p in "${PROTECTED_PATHS[@]}"; do [ "$f" = "$p" ] && return 0; done
  return 1
}

is_allowed() {
  local f="$1" p
  for p in "${ALLOWLIST[@]}"; do [ "$f" = "$p" ] && return 0; done
  return 1
}

# Read paths with NUL framing; rename inference may hide a protected deletion.
if [[ $(git -C "$TREE" rev-parse --verify HEAD) != "$ORIGINAL_HEAD" ]]; then
  echo 'regen-all: generator moved scratch HEAD; nothing emitted' >&2
  exit 1
fi
CHANGED="$SCRATCH/changed.tmp"
UNTRACKED="$SCRATCH/untracked.tmp"
git -C "$TREE" diff -z --no-renames --name-only "$ORIGINAL_HEAD" -- . ':(exclude)node_modules' > "$CHANGED"
git -C "$TREE" ls-files -z --others --exclude-standard -- . ':(exclude)node_modules' > "$UNTRACKED"
cat "$UNTRACKED" >> "$CHANGED"
sort -zu -o "$CHANGED" "$CHANGED"

blocked=0
while IFS= read -r -d '' f; do
  if is_protected "$f"; then
    printf 'regen-all: protected pin %q changed; nothing emitted\n' "$f" >&2
    blocked=1
  elif ! is_allowed "$f"; then
    printf 'regen-all: %q is outside the declared derived-output allowlist; nothing emitted\n' "$f" >&2
    blocked=1
  elif [[ ! -f "$TREE/$f" || -L "$TREE/$f" ]]; then
    printf 'regen-all: %q is not a regular output file; nothing emitted\n' "$f" >&2
    blocked=1
  fi
done < "$CHANGED"
[[ "$blocked" == 0 ]] || exit 1

if [[ "${1:-}" == "--check" && -s "$CHANGED" ]]; then
  # Verify-only must not turn an unexpected write into a successful check.
  echo 'regen-all: verify-only run changed derived outputs; nothing emitted' >&2
  while IFS= read -r -d '' f; do printf '  %q\n' "$f" >&2; done < "$CHANGED"
  exit 1
fi

if [[ -s "$UNTRACKED" ]]; then
  xargs -0 git -C "$TREE" add -N -- < "$UNTRACKED"
fi

git -C "$TREE" diff --binary --no-renames --no-ext-diff "$ORIGINAL_HEAD" -- . ':(exclude)node_modules' > "$PATCH_OUT"
tr '\0' '\n' < "$CHANGED" > "$INVENTORY_OUT"
rm -f -- "$CHANGED" "$UNTRACKED"

if [[ ! -s "$PATCH_OUT" ]]; then
  echo 'regen-all: everything already fresh; empty patch not emitted'
  rm -f -- "$PATCH_OUT" "$INVENTORY_OUT"
  # The pre-push hook asks for proof of the commit that was really checked. It is written here, at the very end, and only by --check.
  if [[ "${1:-}" == "--check" && -n "$CHECKED_COMMIT_FILE" ]]; then printf '%s\n' "$ORIGINAL_HEAD" > "$CHECKED_COMMIT_FILE"; fi
  exit 0
fi

echo "regen-all: verified outputs emitted (your checkout was NOT modified):"
echo "  patch:     $PATCH_OUT"
echo "  inventory: $INVENTORY_OUT"
echo "Review, then apply yourself with: git apply '$PATCH_OUT'"
