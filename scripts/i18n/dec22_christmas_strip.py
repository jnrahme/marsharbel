"""Invert only the exact English Christmas Week strip; all owning pins stay in force."""
from pathlib import Path

PATH = '22nd-of-the-month.html'
MODULE = 'scripts/i18n/dec22_christmas_strip.py'
CATALOG = 'locales/en/dec22-christmas-strip-copy.json'
MARKER = b'data-dec22-christmas-strip'
BEFORE = b'    </section>\n\n'
BLOCK = b'    <section class="section" data-dec22-christmas-strip>\n      <h2>Christmas week: Day 7 falls on the 22nd</h2>\n      <p>Saint Charbel fell ill during Mass on December 16, 1898, and died on the night of December 24 (Vatican City State). This year, Tuesday, December 22 is Day 7 of the nine days from December 16 to 24. If you pray his novena in Christmas week, <a href="/saint-charbel-christmas-week">here are the nine dates</a>. This is our suggestion for timing, not an official tradition.</p>\n    </section>\n\n'
AFTER = b'    <section class="section">\n      <h2>How to Prepare for the 22nd</h2>'


def strip(path, raw):
    if path != PATH:
        return raw
    # Every owner of this page's pin comes through here, so the later EN refresh is undone here too.
    from i18n.twenty_second_refresh import restore
    raw = restore(path, raw)
    is_bytes = isinstance(raw, bytes)
    data = raw if is_bytes else raw.encode('utf-8')
    if MARKER not in data:
        return raw
    expected = BEFORE + BLOCK + AFTER
    if data.count(MARKER) != 1 or data.count(expected) != 1:
        raise ValueError('Dec 22 Christmas strip: noncanonical copy, count, or placement')
    restored = data.replace(expected, BEFORE + AFTER, 1)
    return restored if is_bytes else restored.decode('utf-8')


def verify_native(root, head, committed, disk):
    if MARKER not in committed and MARKER not in disk:
        return
    from i18n.mb16_home_continuation import git
    from i18n.seo_continuations import require_regular_inputs
    root = Path(root)
    require_regular_inputs(root, [MODULE, CATALOG])
    for path in (MODULE, CATALOG):
        if (root / path).read_bytes() != git(root, 'show', head + ':' + path):
            raise ValueError('Dec 22 Christmas strip: proof input differs from native HEAD ' + path)
    if committed != disk:
        raise ValueError('Dec 22 Christmas strip: candidate differs from native HEAD')
