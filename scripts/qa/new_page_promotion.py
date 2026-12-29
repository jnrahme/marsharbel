"""The single main comparison that predates the October 7 catalog rule."""
import subprocess

MAIN = '93de999b94da6f89c25cbe38dba123e1ae2deb80'
RULE = '74863ddf0280bcd9dd71ad173c49d1a117f5acd8'
REVIEWED = '3334e9075babcaeb65cda95a0be33a5ea779e892'
ENCYCLOPEDIA = 'saint-charbel-encyclopedia.html'
FAMILY = 'saint-charbel-encyclopedia-master'
ARABIC = {
    'master': ENCYCLOPEDIA,
    'english': '/saint-charbel-encyclopedia',
    'routes': {'ar': '/ar/encyclopedia'},
    'renderLocales': ['ar'],
}

# Owner-approved on December 29. History must independently reproduce this set.
PAGES = frozenset({
    'abouna-yaacoub-prayer.html',
    'augustine-story.html',
    'bekaa-tour.html',
    'marina-story.html',
    'maroun-story.html',
    'massabki-brothers-prayer.html',
    ENCYCLOPEDIA,
    'saint-marina-qadisha-prayer.html',
    'sergius-bacchus-story.html',
    'st-anthony-of-padua-prayer.html',
    'st-augustine-of-hippo-prayer.html',
    'st-francis-of-assisi-prayer.html',
    'st-john-chrysostom-prayer.html',
    'st-john-paul-ii-prayer.html',
    'st-sarkis-bakhos.html',
    'st-teresa-of-calcutta-prayer.html',
})


def inputs(page):
    yield page
    yield 'src/pages/' + page
    if page.endswith('-story.html'):
        yield page.removesuffix('.html') + '-data.js'
    if page == ENCYCLOPEDIA:
        yield 'ar/encyclopedia.html'
        yield f'locales/en/{FAMILY}-bindings.json'
        for language in ('en', 'ar'):
            yield f'locales/{language}/{FAMILY}-copy.json'


def unchanged(root, base, added, registry):
    """Changed pages return to the ordinary catalog check, one page at a time."""
    if base != MAIN:
        return set()

    def git(*args):
        return subprocess.check_output(['git', *args], cwd=root)

    def names(*args):
        return set(git(*args).decode().strip('\0').split('\0')) - {''}

    for left, right in ((MAIN, RULE + '^'), (RULE, REVIEWED), (REVIEWED, 'HEAD')):
        git('merge-base', '--is-ancestor', left, right)
    historical = names('diff', '--no-renames', '--diff-filter=A', '--name-only', '-z',
                       MAIN, RULE + '^', '--', ':(top,glob)*.html')
    if historical != PAGES or not PAGES.issubset(added):
        raise ValueError('promotion does not contain exactly the approved pre-rule URLs')

    paths = sorted(path for page in PAGES for path in inputs(page))
    deleted = names('log', '-m', '--full-history', '--no-renames', '--diff-filter=D',
                    '--format=', '--name-only', '-z', RULE + '^..HEAD', '--', *sorted(PAGES))
    changed = names('diff', '--no-renames', '--name-only', '-z', REVIEWED, 'HEAD', '--', *paths)

    def same(path):
        file = root / path
        return (path not in changed and file.is_file() and not file.is_symlink()
                and file.resolve().is_relative_to(root.resolve())
                and file.read_bytes() == git('show', REVIEWED + ':' + path))

    result = set()
    mirrors = registry.get('pageMirrors', {})
    for page in sorted(PAGES - deleted):
        owners = {k: v for k, v in mirrors.items() if v.get('master') == page}
        expected = {FAMILY: ARABIC} if page == ENCYCLOPEDIA else {}
        if owners == expected and all(same(path) for path in inputs(page)):
            result.add(page)
    return result
