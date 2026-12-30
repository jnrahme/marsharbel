"""Finite English Christmas link outside saint-of-the-day's protected main."""
PATH = 'saint-of-the-day.html'
MARKER = b'christmas-week-saint-link'
BEFORE = b'  </main>\n\n'
AFTER = b'  <footer class="footer">\n'
INSERT = b'  <nav class="site-shell cta-row" aria-labelledby="christmas-week-saint-link">\n    <a class="btn subtle" id="christmas-week-saint-link" href="/saint-charbel-christmas-week">Follow Saint Charbel\xe2\x80\x99s Christmas Week</a>\n  </nav>\n\n'


def strip(path, raw):
    if path != PATH or MARKER not in raw:
        return raw
    exact = BEFORE + INSERT + AFTER
    if raw.count(MARKER) != 2 or raw.count(exact) != 1:
        raise ValueError('Christmas saint: invalid landmark, link or placement')
    return raw.replace(exact, BEFORE + AFTER, 1)
