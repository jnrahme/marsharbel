"""Finite delta: the one reviewed /daily-prayer link added below <main> on two pinned pages.

Pins stay on the original bytes. strip() removes only the exact reviewed line,
so every old pin verifies through its unchanged preimage.
"""
LINE = '<nav class="site-shell cta-row" aria-label="Daily prayer"><a class="btn subtle" href="daily-prayer">Daily prayer</a></nav>\n'
PATHS = {'saint-charbel-novena.html': '</main>\n', 'saint-of-the-day.html': '  </footer>\n'}

_MIRACLES_HUB = {
    'index.html': (
        ('href="./miracles/">Explore Miracles', 'href="./miracles">Explore Miracles'),
    ),
    'saint-charbel-prayer-for-a-miracle.html': (
        ("href='miracles/'", "href='miracles'"),
        ('href="miracles/"', 'href="miracles"'),
    ),
    'saint-charbel-prayer-for-the-sick.html': (
        ("href='miracles/'", "href='miracles'"),
        ('href="miracles/"', 'href="miracles"'),
    ),
}

def strip_miracles_hub(path, data):
    """Invert published directory hrefs so historical pins keep their old bytes."""
    pairs = _MIRACLES_HUB.get(path)
    if not pairs:
        return data
    binary = isinstance(data, (bytes, bytearray))
    text = data.decode() if binary else data
    for published, previous in pairs:
        if text.count(published) != 1:
            return data
        text = text.replace(published, previous, 1)
    return text.encode() if binary else text

def strip(path, data):
    from i18n.christmas_saint_return import strip as _christmas_saint_strip
    binary = isinstance(data, bytes)
    data = _christmas_saint_strip(path, data if binary else data.encode())
    if not binary:
        data = data.decode()
    data = strip_miracles_hub(path, data)
    data = strip_doors(path, data)
    if path not in PATHS:
        return data
    text = data.decode() if isinstance(data, bytes) else data
    marker = PATHS[path] + ('' if path == 'saint-of-the-day.html' else '') + LINE
    if path == 'saint-of-the-day.html':
        marker = PATHS[path] + '  ' + LINE
    if text.count(marker) != 1:
        return data
    text = text.replace(marker, PATHS[path])
    return text.encode() if isinstance(data, bytes) else text


# Finite delta 2: Home "Everything on This Site" index shown as Doors of Annaya cards (Option B).
# Pins stay on the original h3/ul markup; strip_doors() inverts the card markup exactly.
import re as _re

_DOORS = _re.compile(
    r'    <section class="section sc-doors" aria-labelledby="sc-doors-title">\n'
    r'      <h2 id="sc-doors-title">(?P<h2>[^<]*)</h2>\n'
    r'      <div class="doors-grid">\n'
    r'(?P<cards>(?:      <section class="doors-card">\n'
    r'        <div class="doors-photo">\n'
    r'          <img src="[^"]*" alt="" loading="lazy" style="object-position:[^"]*">\n'
    r'          <h3>[^<]*</h3>\n'
    r'        </div>\n'
    r'        <ul class="doors-links">(?:(?!</ul>).)*</ul>\n'
    r'      </section>\n){5})'
    r'      </div>\n'
    r'    </section>', _re.S)
_CARD = _re.compile(r'          <h3>(?P<h3>[^<]*)</h3>\n        </div>\n        <ul class="doors-links">(?P<ul>(?:(?!</ul>).)*)</ul>\n', _re.S)


def strip_doors(path, data):
    if path != 'index.html':
        return data
    text = data.decode() if isinstance(data, bytes) else data
    hits = list(_DOORS.finditer(text))
    if len(hits) != 1:
        return data
    m = hits[0]
    body = ''.join('        <h3>%s</h3>\n        <ul>%s</ul>\n' % (c.group('h3'), c.group('ul')) for c in _CARD.finditer(m.group('cards')))
    orig = ('    <section class="section">\n      <h2>%s</h2>\n      <div class="card story">\n' % m.group('h2')
            + body + '      </div>\n    </section>')
    text = text[:m.start()] + orig + text[m.end():]
    return text.encode() if isinstance(data, bytes) else text


_DOOR_IMGS = (('./media/annaya/annaya-church-dusk-entrance.webp', 'center 60%'),
              ('./media/optimized/saint-charbel-v1.webp', 'center 30%'),
              ('./gallery/charbel-rendition-01-faithful.webp', 'center 18%'),
              ('./media/tour/annaya-night-aerial.webp', 'center 45%'),
              ('./media/annaya/harissa-basilica.webp', 'center 62%'))


def apply_doors_soup(soup):
    """Forward form of strip_doors for the mirrored non-EN homes: same five h3/ul groups, no text added."""
    for card in soup.select('main section.section > .card.story'):
        kids = [c for c in card.find_all(recursive=False)]
        if [c.name for c in kids] != ['h3', 'ul'] * 5:
            continue
        sec = card.parent
        h2 = sec.find('h2', recursive=False)
        if h2 is None or sec.find_all(recursive=False) != [h2, card]:
            continue
        h2['id'] = 'sc-doors-title'
        sec['class'] = ['section', 'sc-doors']
        sec['aria-labelledby'] = 'sc-doors-title'
        grid = soup.new_tag('div', attrs={'class': 'doors-grid'})
        for i in range(5):
            h3, ul = kids[2 * i], kids[2 * i + 1]
            c = soup.new_tag('section', attrs={'class': 'doors-card'})
            ph = soup.new_tag('div', attrs={'class': 'doors-photo'})
            src, pos = _DOOR_IMGS[i]
            ph.append(soup.new_tag('img', src=src, alt='', loading='lazy', style='object-position:' + pos))
            ph.append(h3.extract())
            ul['class'] = ['doors-links']
            c.append(ph)
            c.append(ul.extract())
            grid.append(c)
        card.replace_with(grid)
        return True
    return False
