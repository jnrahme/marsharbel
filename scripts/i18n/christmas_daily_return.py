"""Finite English Christmas link outside daily-prayer's protected main."""
PATH = 'daily-prayer.html'
MARKER = b'christmas-week-daily-link'
BEFORE = b'\n\n'
AFTER = b'  <main id="main-content"'
INSERT = b'  <nav class="site-shell cta-row" aria-labelledby="christmas-week-daily-link">\n    <a class="btn subtle" id="christmas-week-daily-link" href="/saint-charbel-christmas-week">Saint Charbel\'s Christmas Week guide</a>\n  </nav>\n\n'


def strip(path, raw):
    if path != PATH or MARKER not in raw:
        return raw
    exact = BEFORE + INSERT + AFTER
    if raw.count(MARKER) != 2 or raw.count(exact) != 1:
        raise ValueError('Christmas daily: invalid landmark, link or placement')
    return raw.replace(exact, BEFORE + AFTER, 1)
