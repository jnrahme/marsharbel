#!/usr/bin/env python3
"""Pick the browser-quality specs a branch can break, for npm run push.

Prints one tests/*.spec.js path per line, nothing when the branch has no UI or
layout change. The full suite stays in CI (quality.yml); this is the local
subset for the failures that have reached the pull request before.
"""
import re
import subprocess
import sys
from pathlib import Path

# Run when shared styling, chrome or scripts change: overlap, zoom and menu layout.
CORE = ('accessibility-gate', 'element-collision', 'floating-menu', 'header-text-scale',
        'home-text-zoom-overflow', 'navigation-consistency', 'site-quality', 'vigil',
        # The store wears the shared chrome and its specs measure it (the menu seal and the tote).
        'store', 'store-light')
# Run when any page changes.
PAGE = ('accessibility-gate', 'site-quality')
# This many changed pages is a sitewide template change.
SITEWIDE_PAGES = 20
SHARED = re.compile(r'^(?:(?:assets/(?:.*/)?)?[^/]+\.(?:css|js)|partials/.*|templates/.*|playwright\.config\.cjs)$')
# The store's own styling and script also run the store specs.
STORE = re.compile(r'^(?:assets/(?:.*/)?)?store[^/]*\.(?:css|js)$')
SPEC = re.compile(r'^tests/[^/]+\.spec\.js$')


def git(*args):
    return subprocess.run(['git', *args], capture_output=True, text=True)


def changed_files():
    base = git('merge-base', 'origin/stage', 'HEAD')
    if base.returncode:
        raise SystemExit('[push] Refused: cannot compare with origin/stage; run git fetch origin stage.')
    out = git('diff', '--name-only', '--no-renames', base.stdout.strip(), 'HEAD')
    if out.returncode:
        raise SystemExit('[push] Refused: cannot list the changed files.')
    return out.stdout.splitlines()


def route(path):
    """The public route a page file serves, as specs write it."""
    name = path.removeprefix('src/pages/').removesuffix('.html')
    if name == 'index' or name.endswith('/index'):
        name = name.removesuffix('index')
    return '/' + name.rstrip('/') if name.rstrip('/') else '/'


def select(files, specs):
    """files: changed paths. specs: {spec path: source text} present in the tree."""
    pages = [f for f in files if f.endswith('.html') and not f.startswith(('partials/', 'templates/', 'tests/', 'docs/'))]
    shared = [f for f in files if SHARED.match(f)]
    chosen = {f for f in files if SPEC.match(f)}
    if shared or len(pages) >= SITEWIDE_PAGES:
        chosen.update(f'tests/{name}.spec.js' for name in CORE)
    if any(STORE.match(f) for f in files):
        chosen.update(('tests/store.spec.js', 'tests/store-light.spec.js'))
    if pages:
        chosen.update(f'tests/{name}.spec.js' for name in PAGE)
        for page in pages:
            # "/" appears in nearly every spec, so the home page relies on CORE.
            path = route(page)
            if path == '/':
                chosen.update(f'tests/{name}.spec.js' for name in CORE)
                continue
            quoted = re.compile(r'''['"`]''' + re.escape(path) + r'''(?:\.html)?/?(?:[?#][^'"`]*)?['"`]''')
            chosen.update(spec for spec, text in specs.items() if quoted.search(text))
    return sorted(chosen & set(specs))


def main():
    specs = {p.as_posix(): p.read_text(encoding='utf-8') for p in Path('tests').glob('*.spec.js')}
    if specs:
        print('\n'.join(select(changed_files(), specs)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
