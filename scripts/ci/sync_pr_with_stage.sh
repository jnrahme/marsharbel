#!/usr/bin/env bash
# Bring the checked-out PR branch up to date with origin/stage so it is mergeable and CI
# runs on a correct tree. The caller pushes.
#  - merges origin/stage; on conflict, derived files take stage's copy, then the PR's OWN
#    sitemap lastmod changes are re-applied url by url (sitemap_lastmod.py is not
#    idempotent across merges, so it is only used as a --check);
#  - regenerates search index and books API; same-page-control only with SYNC_FULL=1
#    (slow, ~5 min; CI guards it);
#  - exit 0 ok, 2 non-derived conflict (stop, report), 1 error.
set -uo pipefail
cd "$(git rev-parse --show-toplevel)"
# CI runners have no git identity; the merge commit fails without one.
git config user.name >/dev/null 2>&1 || git config user.name "marsharbel-autosync"
git config user.email >/dev/null 2>&1 || git config user.email "autosync@users.noreply.github.com"
DERIVED='^(search-index/.*\.json|sitemap\.xml|same-page-manifest\.js|api/v1/.*\.json|sitemaps/.*\.xml|feed\.xml|locales/[a-zA-Z-]+/saint-of-the-day-master-bindings\.json)$'
git fetch -q origin stage || exit 1
PRHEAD=$(git rev-parse HEAD); BASE=$(git merge-base origin/stage HEAD)
if ! git merge --no-edit origin/stage >/tmp/sync-merge.log 2>&1; then
  bad=0
  for f in $(git diff --name-only --diff-filter=U); do
    if echo "$f" | grep -Eq "$DERIVED"; then git checkout --theirs "$f"; git add "$f"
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
python3 scripts/sitemap_lastmod.py --check || echo "WARN sitemap_lastmod --check failed; review" >&2
# On a CI runner (no local prepush ran), regenerate everything a PR author would: the same
# generators prepush_regen.sh runs, without its guards (CI runs the guards on the pushed head).
if [ "${CI:-}" = "true" ]; then
  # The runner has no node_modules (purgecss etc.) and may lack Pillow; install what the generators import.
  npm ci --ignore-scripts --no-audit --no-fund >/tmp/autosync-npm.log 2>&1 || { tail -5 /tmp/autosync-npm.log >&2; echo "npm ci failed" >&2; exit 1; }
  python3 -c "import PIL" 2>/dev/null || python3 -m pip install -q pillow || true
  bash "${AUTOSYNC_PREPUSH:-scripts/ci/prepush_regen.sh}" --regen-only || { echo "regen-only failed" >&2; exit 1; }
  git add -A
fi
for p in search-index sitemap.xml same-page-manifest.js api sitemaps; do [ -e "$p" ] && git add -A -- "$p"; done
git diff --cached --quiet || git commit -q -m "Regenerate derived files after merging stage"
echo "SYNC-OK $(git rev-parse --short HEAD)"
