#!/usr/bin/env bash
# Fast derived-file freshness gate: reject stale generated files at push time,
# with the detection itself in seconds, before the slow suites run.
#
#   bash scripts/ci/check_derived_fresh.sh        # full fast gate
#   DERIVED_FRESH_BASE=origin/stage (default; three-dot diff base)
#   DERIVED_FRESH_ONLY=screen  # seam for tests: only the manifest screen
#
# Coverage (every derived family is either checked fast here or explicitly
# declared below with CI as the enforcing authority):
#   FAST, exact: home.css, shared navigation, keyed EN master digests, sitemap
#     lastmod, same-page-copy.js, search index, books API, feeds, media
#     sitemaps, content-api news/saint extracts, content schemas.
#   FAST, hash-exact screen: same-page-manifest.js (per-entry; see below).
#   DECLARED SLOW (CI enforces; too slow for this gate): build-pages --check
#     (~9 min), build-international --check + i18n policy (~6-10 min),
#     build-same-page-control --check (~5 min; the hash screen is the fast
#     partial cover for proof-chained pages), books pages/shelf --check,
#     testimony baseline, travel authored fixture.
#
# The manifest screen is per-entry and hash-exact: for each served HTML file
# the diff changes, collect the manifest entries tracking THAT page
# (sourcePath match). If the page's OLD sha256 appears in its own entries but
# its NEW sha256 does not, the manifest is stale. A new digest on an
# UNRELATED route cannot pass, and pages no entry tracks (e.g. #1242) pass
# clean. A changed manifest input (pending json or copy catalog) without a
# manifest change also fails.
#
# Binding to pushed bytes: refuses a dirty worktree (staged, unstaged or
# untracked changes) so the checked bytes are exactly the HEAD/pushed commit.
# The pre-push hook wrapper already enforces pushed ref == HEAD.
#
# Client-side hooks cannot make stale pushes impossible (SKIP_PREPUSH,
# --no-verify, hook not installed). The enforcing layer is the server-side
# derived-fresh steps inside the required static-fast CI job. See
# docs/derived-freshness.md.
#
# Exit 0 fresh; exit 1 with the failing item and the canonical fix command.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
REGEN="npm run regen (scripts/ci/regen_all.sh)"
FAILS=()

fail() { FAILS+=("$1"); printf '[derived-fresh] STALE: %s\n' "$1" >&2; }

if [ "${DERIVED_FRESH_ONLY:-}" != "screen" ]; then
  # Bind to immutable committed bytes: a dirty tree means the check could pass
  # on content that is not what gets pushed.
  if [ -n "$(git status --porcelain --untracked-files=normal -- . ':!node_modules')" ]; then
    echo '[derived-fresh] worktree differs from HEAD; commit, stash or revert before pushing (checked bytes must equal the pushed commit)' >&2
    exit 1
  fi
fi

# fail closed when the worktree carries uncommitted changes: the checks below
# read bytes from disk, so a dirty tree would validate bytes the push never ships.
if [ -n "$(git status --porcelain -- . ':!node_modules' 2>/dev/null)" ]; then
  echo '[derived-fresh] worktree differs from HEAD; commit, stash or revert before pushing (checked bytes must equal the pushed commit)' >&2
  exit 1
fi

python3 - "${DERIVED_FRESH_BASE:-origin/stage}" <<'PY' || fail "same-page-manifest screen failed (see above)"
import json, re, subprocess, sys, hashlib
base = sys.argv[1]
def git(*a):
    return subprocess.run(['git'] + list(a), capture_output=True, text=True)
if git('rev-parse', '--verify', '-q', base).returncode != 0:
    sys.exit(0)  # no base ref: screen not applicable (CI fetches it)
diff = git('diff', '--name-only', f'{base}...HEAD')
if diff.returncode != 0:
    sys.exit(0)
changed = diff.stdout.splitlines()
text = open('same-page-manifest.js').read()
manifest = json.loads(text.split('=', 1)[1].rstrip().rstrip(';'))
pages_map = manifest.get('pages')
if not isinstance(pages_map, dict):
    print('[derived-fresh] same-page-manifest.js has no pages map; screen cannot prove freshness', file=sys.stderr)
    sys.exit(1)

def entries_for(page):
    out = []
    for item in pages_map.values():
        if not isinstance(item, dict):
            continue
        if item.get('sourcePath') == page:
            out.append(item)
        for variant in item.get('variants', {}).values():
            if isinstance(variant, dict) and variant.get('sourcePath') == page:
                out.append(variant)
    return out

def canonical_hashes(entry):
    # Canonical live-byte fields only: sourceSha256 (sha of the sourcePath
    # file bytes) and variant contentSha256 that mirrors it. Pending entries
    # copy sourceSha256 into contentSha256, so both track the served bytes.
    hs = set()
    v = entry.get('sourceSha256')
    if isinstance(v, str) and re.fullmatch(r'[0-9a-f]{64}', v):
        hs.add(v)
    v = entry.get('contentSha256')
    if isinstance(v, str) and re.fullmatch(r'[0-9a-f]{64}', v):
        hs.add(v)
    return hs

served = [f for f in changed if subprocess.run(['bash','-c',
    'case "$1" in src/*|templates/*|docs/*|node_modules/*) exit 1;; *.html) exit 0;; *) exit 1;; esac', '_', f]).returncode == 0]
stale, unverified = [], []
for page in served:
    old = subprocess.run(['git', 'show', f'{base}:{page}'], capture_output=True)
    if old.returncode != 0:
        continue  # new page: no old bytes to compare
    new_sha = hashlib.sha256(open(page, 'rb').read()).hexdigest()
    old_sha = hashlib.sha256(old.stdout).hexdigest()
    ents = entries_for(page)
    if not ents:
        continue  # manifest does not track this page (#1242 mode: nothing to prove stale)
    tracked = set()
    for e in ents:
        tracked |= canonical_hashes(e)
    if new_sha in tracked:
        continue  # fresh: the page's own entry carries its current bytes
    if old_sha in tracked:
        stale.append(page)
        print(f'same-page-manifest.js is stale for {page}: entry carries old bytes, not the new sha256 (regen: scripts/ci/regen_all.sh)', file=sys.stderr)
    else:
        unverified.append(page)
        print(f'same-page-manifest.js UNVERIFIED for {page}: entry hashes match neither old nor new bytes (pending metadata?); cannot prove fresh - regen or investigate', file=sys.stderr)
if 'same-page-manifest.js' not in changed and (
        'locales/same-page-manifest.pending.json' in changed or 'locales/same-page-copy.json' in changed):
    stale.append('(inputs)')
    print('[derived-fresh] same-page-manifest.js missing from a diff that changes its inputs', file=sys.stderr)
sys.exit(1 if (stale or unverified) else 0)
PY

if [ "${DERIVED_FRESH_ONLY:-}" != "screen" ]; then
  run_check() { # run_check <label> <cmd...> - on failure, show the check's own reason.
    local label="$1"; shift
    local out
    if ! out=$("$@" 2>&1); then
      printf '%s\n' "$out" | tail -5 >&2
      fail "$label (fix, or regenerate with $REGEN)"
    fi
  }

  run_check "home.css is stale (edit styles.css, then regen)" node scripts/build-home-css.mjs --check
  run_check "shared navigation is stale" node scripts/sync-navigation.mjs --check
  run_check "keyed English master digest check failed" python3 scripts/qa/check_master_digests.py
  run_check "sitemap.xml lastmod is stale" python3 scripts/sitemap_lastmod.py --check
  run_check "same-page-copy.js differs from locales/same-page-copy.json" python3 -c "import json,sys; expected='window.SC_SAME_PAGE_COPY = '+json.dumps(json.load(open('locales/same-page-copy.json')),ensure_ascii=False,separators=(',',':'))+';\n'; sys.exit(0 if open('same-page-copy.js').read()==expected else 1)"
  run_check "search index is stale" node scripts/build-search-index.mjs --check
  run_check "books API is stale" node scripts/books/build-api.mjs --check
  run_check "feeds are stale" python3 scripts/build_feeds.py --check
  run_check "media sitemaps are stale" python3 scripts/build-media-sitemaps.py --check
  run_check "content-api news extract is stale" node scripts/content-api/extract-news-from-homes.mjs --check
  run_check "content-api saint extract is stale" node scripts/content-api/extract-saint-of-day.mjs --check
  run_check "content schema check failed" python3 scripts/qa/check_content_schemas.py
fi

if [ "${#FAILS[@]}" -gt 0 ]; then
  printf '[derived-fresh] %d stale item(s); regenerate before pushing.\n' "${#FAILS[@]}" >&2
  exit 1
fi
echo '[derived-fresh] all fast derived checks fresh'
