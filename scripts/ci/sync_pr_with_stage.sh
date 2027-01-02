#!/usr/bin/env bash
# Bring the checked-out PR branch up to date with origin/stage so it is mergeable and CI
# runs on a correct tree. The caller pushes.
#  - merges origin/stage; on conflict, derived files take stage's copy so the merge can
#    finish, then regen_shared_derived.sh rewrites them from the merged tree (a conflict
#    in search-index, sitemap.xml, same-page-manifest.js or saint-of-the-day bindings
#    is resolved by regenerating, not by failing the sync);
#  - regenerates search index and books API; same-page-control only with SYNC_FULL=1
#    (slow, ~5 min; CI guards it) and again via regen_shared_derived.sh;
#  - exit 0 ok, 2 non-derived conflict (stop, report), 4 owner-action blocker
#    (reviewed English master digest changed; a human must refresh the
#    reviewed catalog - never the bot), 1 error.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
BASE_BRANCH="${AUTOSYNC_BASE:-stage}"
export TZ=UTC
export LC_ALL=C.UTF-8
export LANG=C.UTF-8
# CI runners have no git identity; the merge commit fails without one.
git config user.name >/dev/null 2>&1 || git config user.name "marsharbel-autosync"
git config user.email >/dev/null 2>&1 || git config user.email "autosync@users.noreply.github.com"

# stage tracks node_modules as a symlink. On CI, npm ci replaces that symlink
# with a real directory, and an unscoped `git add -A` then stages the deletion.
# The regen commit ("Regenerate derived files after merging stage") used to
# drop it; the next `git checkout -f` of that tip has no symlink, and
# test_no_node_modules_in_diff fails. Pin origin/stage's symlink into the
# index only, after the generators have used the real install.
preserve_node_modules_symlink() {
  local mode blob
  mode=$(git ls-tree "origin/$BASE_BRANCH" -- node_modules | awk '{print $1}')
  [ "$mode" = "120000" ] || return 0
  blob=$(git rev-parse --verify "origin/$BASE_BRANCH:node_modules") || return 0
  git rm -r -q --cached -f --ignore-unmatch -- node_modules
  git update-index --add --cacheinfo "120000,${blob},node_modules"
}

# Unit-test entry: repair the index and stop. No fetch, merge, or regen.
if [ "${AUTOSYNC_PRESERVE_NODE_MODULES_ONLY:-}" = "1" ]; then
  preserve_node_modules_symlink
  exit 0
fi

DERIVED='^(search-index/.*\.json|sitemap\.xml|same-page-manifest\.js|api/v1/.*\.json|sitemaps/.*\.xml|feed\.xml|locales/[a-zA-Z-]+/saint-of-the-day-master-bindings\.json)$'
git fetch -q origin "$BASE_BRANCH" || exit 1
PRHEAD=$(git rev-parse HEAD); BASE=$(git merge-base "origin/$BASE_BRANCH" HEAD)
if ! git merge --no-edit "origin/$BASE_BRANCH" >/tmp/sync-merge.log 2>&1; then
  bad=0
  for f in $(git diff --name-only --diff-filter=U); do
    if echo "$f" | grep -Eq "$DERIVED"; then git checkout --theirs "$f" && git add "$f" || exit 1
    else echo "NON-DERIVED CONFLICT: $f" >&2; bad=1; fi
  done
  [ "$bad" = 0 ] || { git merge --abort; exit 2; }
  git commit -q --no-edit || exit 1
fi
# Re-apply the PR's own sitemap url changes onto stage's sitemap.
python3 - "$BASE" "$PRHEAD" <<'PY' || exit 1
import re,subprocess,sys
base,pr=sys.argv[1:3]
sh=lambda *a: subprocess.run(['git']+list(a),capture_output=True,text=True).stdout
rx=re.compile(r'<url>.*?</url>',re.S)
m=lambda s:{re.search(r'<loc>(.*?)</loc>',u).group(1):u for u in rx.findall(s)}
b=m(sh('show',f'{base}:sitemap.xml')); p=m(sh('show',f'{pr}:sitemap.xml'))
cur=open('sitemap.xml').read(); c=m(cur)
chg=set(sh('diff','--name-only',base,pr).split())
owns=lambda loc: any(f.endswith(loc.split('marsharbel.com/')[1].rstrip('/')+'.html') or f==loc.split('marsharbel.com/')[1]+'.html' for f in chg) if loc.count('/')>2 else False
for loc,u in p.items():
    if b.get(loc)!=u and loc in c and c[loc]!=u and owns(loc) and re.search(r'<lastmod>(.*?)<',u).group(1)>re.search(r'<lastmod>(.*?)<',c[loc]).group(1):
        # only lastmod edits the PR made itself
        cur=cur.replace(c[loc],u,1); print('sitemap apply',loc)
open('sitemap.xml','w').write(cur)
PY
# A PR open for more than a day carries an old lastmod; stamp today on its own pages so
# the squash-merge date stays within the one-day skew and the post-merge regen finds nothing.
python3 scripts/sitemap_lastmod.py --restamp "$BASE" "$PRHEAD" || exit 1
node scripts/build-search-index.mjs          || exit 1
node scripts/books/build-api.mjs             || exit 1
[ "${SYNC_FULL:-0}" = 1 ] && { python3 scripts/build-same-page-control.py || exit 1; }
# On a CI runner (no local prepush ran), regenerate everything a PR author would: the same
# generators prepush_regen.sh runs, without its guards (CI runs the guards on the pushed head).
if [ "${CI:-}" = "true" ]; then
  # The runner has no node_modules (purgecss etc.) and may lack Pillow; install what the generators import.
  npm ci --ignore-scripts --no-audit --no-fund >/tmp/autosync-npm.log 2>&1 || { tail -5 /tmp/autosync-npm.log >&2; echo "npm ci failed" >&2; exit 1; }
  python3 -c "import PIL" 2>/dev/null || python3 -m pip install -q pillow || true
  # tee keeps the live stream in the workflow log AND captures it; pipefail
  # propagates the regen status so a failure can be classified: a
  # reviewed-digest blocker is owner action (exit 4), anything else a
  # generic error (exit 1).
  REGEN_LOG=$(mktemp)
  if ! bash "${AUTOSYNC_PREPUSH:-scripts/ci/prepush_regen.sh}" --regen-only 2>&1 | tee "$REGEN_LOG"; then
    read -r CLASS REASON DETAIL <<<"$(bash "${AUTOSYNC_CLASSIFY:-scripts/ci/classify_sync_failure.sh}" "$REGEN_LOG")"
    tail -25 "$REGEN_LOG" >&2
    if [ "$CLASS" = "4" ]; then
      echo "regen blocked: reviewed digest refresh needed (${DETAIL:-unknown}); owner action" >&2
      exit 4
    fi
    echo "regen-only failed" >&2
    exit 1
  fi
else
  # No full prepush on a laptop sync. Still rebuild source pages so the commit
  # matches build-pages --check; regen_shared_derived does not.
  node scripts/build-pages.mjs || exit 1
fi
# Last, so a prepush sourceRevision restamp cannot be what we commit, and a
# derived-file conflict taken from stage above is rewritten from the merged pages.
# AUTOSYNC_REGEN points at the temp copy made before this PR was checked out;
# an older PR branch does not have the script yet.
bash "${AUTOSYNC_REGEN:-scripts/ci/regen_shared_derived.sh}" || { echo "shared derived regen failed" >&2; exit 1; }
# Validate the final composed result, not the intermediate sitemap. A broken
# lastmod is a preparation failure; do not commit and push it to dispatch-gate.
python3 scripts/sitemap_lastmod.py --check --baseline "origin/$BASE_BRANCH" || exit 1
# Stage after the last writer. An add before regen_shared kept a restamped
# bindings file and dropped the manifest rebuilt from the preserved bytes.
# Exclude node_modules. npm ci turned the tracked symlink into a directory;
# staging that path records the deletion the guard rejects.
if [ "${CI:-}" = "true" ]; then
  git add -A -- . ':!node_modules'
else
  git add -u -- search-index sitemap.xml same-page-manifest.js api sitemaps feed.xml sitemap-images.xml sitemap-video.xml locales/en/saint-of-the-day-master-bindings.json ':(glob)**/*.html' ':(glob)locales/**/saint-of-the-day-master-copy.json'
fi
preserve_node_modules_symlink
git diff --cached --quiet || git commit -q -m "Regenerate derived files after merging stage"
echo "SYNC-OK $(git rev-parse --short HEAD)"
