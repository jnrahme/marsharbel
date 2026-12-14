"""An exact English-only navigation continuation for the protected novena hub."""
PATH = 'saint-charbel-novena.html'
MARKER = b'data-novena-day-pages'
BEFORE = b'</main>\n'
AFTER = b'<nav class="site-shell cta-row" aria-label="Daily prayer">'
BLOCK = (
    b'<nav class="site-shell" aria-labelledby="novena-day-pages-heading" data-novena-day-pages>\n'
    b'<h2 id="novena-day-pages-heading">Open a novena day page</h2>\n'
    b'<div class="cta-row">\n'
    b'<a class="btn subtle" href="/saint-charbel-novena-day-1">Open Day 1</a>\n'
    b'<a class="btn subtle" href="/saint-charbel-novena-day-2">Open Day 2</a>\n'
    b'<a class="btn subtle" href="/saint-charbel-novena-day-3">Open Day 3</a>\n'
    b'<a class="btn subtle" href="/saint-charbel-novena-day-4">Open Day 4</a>\n'
    b'<a class="btn subtle" href="/saint-charbel-novena-day-5">Open Day 5</a>\n'
    b'<a class="btn subtle" href="/saint-charbel-novena-day-6">Open Day 6</a>\n'
    b'<a class="btn subtle" href="/saint-charbel-novena-day-7">Open Day 7</a>\n'
    b'<a class="btn subtle" href="/saint-charbel-novena-day-8">Open Day 8</a>\n'
    b'<a class="btn subtle" href="/saint-charbel-novena-day-9">Open Day 9</a>\n'
    b'</div>\n'
    b'</nav>\n'
)


def strip(path, raw):
    if path != PATH or MARKER not in raw:
        return raw
    exact = BEFORE + BLOCK + AFTER
    if raw.count(MARKER) != 1 or raw.count(exact) != 1:
        raise ValueError('Novena day pages: noncanonical navigation, occurrence or placement')
    return raw.replace(exact, BEFORE + AFTER, 1)
