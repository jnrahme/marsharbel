"""One EN Christmas link outside the exact reviewed prayer-library main."""
from pathlib import Path

PATH = 'saint-charbel-prayers.html'
MODULE = 'scripts/i18n/christmas_prayers_continuation.py'
CATALOG = 'locales/en/christmas-prayers-copy.json'
MARKER = b'data-christmas-week-prayers'
BEFORE = b'</main>\n\n'
AFTER = b'  <footer class="footer">'
INSERT = b'<nav class="site-shell" aria-labelledby="christmas-week-prayers-link">\n<p data-christmas-week-prayers><a id="christmas-week-prayers-link" style="text-decoration: underline" href="/saint-charbel-christmas-week">Pray with Saint Charbel during Christmas Week</a></p>\n</nav>\n\n'


def strip(path, raw):
    if path != PATH or MARKER not in raw:
        return raw
    fixed = BEFORE + INSERT + AFTER
    if raw.count(MARKER) != 1 or raw.count(fixed) != 1:
        raise ValueError('Christmas Prayers: noncanonical landmark, occurrence or placement')
    return raw.replace(fixed, BEFORE + AFTER, 1)


def verify_native(root, head, committed, disk):
    if MARKER not in committed and MARKER not in disk:
        return
    from i18n.mb16_home_continuation import git
    from i18n.seo_continuations import require_regular_inputs
    root = Path(root)
    require_regular_inputs(root, [MODULE, CATALOG])
    for rel in (MODULE, CATALOG):
        if (root / rel).read_bytes() != git(root, 'show', head + ':' + rel):
            raise ValueError('Christmas Prayers: proof input differs from native HEAD ' + rel)
    if committed != disk:
        raise ValueError('Christmas Prayers: candidate differs from native HEAD')
