"""One English-only seasonal navigation landmark. MB16 still checks every other byte."""
from pathlib import Path

PATH = 'saint-charbel-novena.html'
MODULE = 'scripts/i18n/christmas_novena_continuation.py'
CATALOG = 'locales/en/christmas-novena-copy.json'
MARKER = b'data-christmas-week-novena'
INSERT = (
    b'<nav class="site-shell" aria-labelledby="christmas-week-novena-link">\n'
    b'<p data-christmas-week-novena><a id="christmas-week-novena-link" style="text-decoration: underline" href="/saint-charbel-christmas-week">'
    b'Pray the Saint Charbel novena from December 16 to 24</a> with our Christmas Week guide. '
    b"These dates are a suggested way to remember Saint Charbel's final days.</p>\n</nav>\n"
)
BEFORE = b'<nav class="site-shell cta-row" aria-label="Daily prayer"><a class="btn subtle" href="daily-prayer">Daily prayer</a></nav>\n'
AFTER = b'<footer'



def strip(path, raw):
    if path != PATH or MARKER not in raw:
        return raw
    fixed = BEFORE + INSERT + AFTER
    if raw.count(MARKER) != 1 or raw.count(fixed) != 1:
        raise ValueError('Christmas Novena: noncanonical landmark, occurrence or placement')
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
            raise ValueError('Christmas Novena: proof input differs from native HEAD ' + rel)
    if committed != disk:
        raise ValueError('Christmas Novena: candidate differs from native HEAD')
