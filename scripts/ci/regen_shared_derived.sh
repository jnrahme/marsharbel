#!/usr/bin/env bash
# Regenerate only the shared derived files that every one-page PR used to rewrite
# (and therefore conflict on). QA runs it beside the test shards, which use the
# committed files. A pull request must commit these files: scripts/ci/check_shared_derived.py
# fails QA when a fresh regeneration differs.
# Also used by post-merge regen (stage bytes) and by autosync (conflict resolution).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
# Match prepush_regen.sh and the CI checks: UTC dates, C collation.
export TZ=UTC
export LC_ALL=C.UTF-8
export LANG=C.UTF-8
python3 scripts/sitemap_lastmod.py
node scripts/build-search-index.mjs
python3 scripts/i18n/refresh_saint_home_bindings.py
python3 scripts/i18n/refresh_saint_archive_bindings.py
# sourceRevision is git HEAD, not page content. Restamping it on an untouched
# archive makes every PR conflict on locales/en/saint-of-the-day-master-bindings.json
# and never terminates post-merge regen. Keep the committed revision when the
# rest of the contract is unchanged; a real content change keeps the new revision.
python3 - <<'PY'
import json, subprocess, sys
from pathlib import Path
p = Path('locales/en/saint-of-the-day-master-bindings.json')
new = json.loads(p.read_text())
show = subprocess.run(['git', 'show', f'HEAD:{p.as_posix()}'], capture_output=True, text=True)
if show.returncode != 0:
    sys.exit(0)
old = json.loads(show.stdout)
body = lambda d: {k: v for k, v in d.items() if k != 'sourceRevision'}
if body(old) == body(new):
    subprocess.check_call(['git', 'checkout', 'HEAD', '--', p.as_posix()])
    print('saint bindings: sourceRevision preserved')
else:
    print('saint bindings: content changed; keeping regenerated sourceRevision')
PY
python3 scripts/build-same-page-control.py
