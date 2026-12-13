"""Exact English movie follow-on link. The keyed master still validates old bytes."""
from pathlib import Path

PATH = 'saint-charbel-movie.html'
MODULE = 'scripts/i18n/christmas_movie_continuation.py'
CATALOG = 'locales/en/movie-status-copy.json'
MARKER = b'data-christmas-week-movie'
BEFORE = b'</main>\n\n'
AFTER = b'  <footer class="footer">'
INSERT = (
    '  <nav class="site-shell cta-row" data-christmas-week-movie aria-labelledby="christmas-week-movie-link">\n'
    '    <a class="btn subtle" id="christmas-week-movie-link" href="/saint-charbel-christmas-week">Read Saint Charbel’s Christmas Week guide</a>\n'
    '  </nav>\n\n'
).encode('utf-8')


def preimage(root, original, current):
    if MARKER not in original and MARKER not in current:
        return original, current
    from i18n.mb16_home_continuation import git
    from i18n.seo_continuations import require_regular_inputs

    root = Path(root)
    require_regular_inputs(root, [MODULE, CATALOG, PATH])
    for rel in (MODULE, CATALOG, PATH):
        if (root / rel).read_bytes() != git(root, 'show', 'HEAD:' + rel):
            raise ValueError('Christmas Movie: input differs from native HEAD ' + rel)
    if original != current:
        raise ValueError('Christmas Movie: prior preimage differs from current master')
    fixed = BEFORE + INSERT + AFTER
    if current.count(MARKER) != 1 or current.count(fixed) != 1:
        raise ValueError('Christmas Movie: noncanonical landmark, occurrence or placement')
    restored = current.replace(fixed, BEFORE + AFTER, 1)
    return restored, restored
