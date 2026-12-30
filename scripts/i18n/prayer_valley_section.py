"""The English mountain waits for a native reader before it can enter the Arabic library.

Undo only the reviewed English changes before validating and rendering the Arabic master.
The shared heading and introduction come from the current page. All other changes must
still pass the ordinary whole-master pin. Revert the release hold as one commit.
"""
from hashlib import sha256
from html import escape
import json
import re

PATH = 'prayer-library.html'
VALLEY = re.compile(rb'    <section class="prayer-valley"[^>]*>.*?</section>\n\n', re.S)
HERO = re.compile(rb'    <section class="hero">\n(.*?)    </section>\n\n', re.S)
KEYWORDS = re.compile(rb'          <span hidden>[^<]+</span>\n')
MICHAEL = re.compile(rb'<a href="https://archivum\.pecsiegyhazmegye\.hu/[^>]+>[^<]+</a>')
SOURCE = 'prayer-library.main-p-st-michael-composed-by-pope-leo-xiii-in'
BASE_STYLE = re.compile(rb'  <style id="pv-base">.*?</style>\n', re.S)
BASE_SHA = '11d344c938eba6d5bed27ed8b8911352eb19af016e3931c15704f10fdefd4cf0'
EDITS = (
    (b'  <noscript><style media="screen">.pv-stage:not([data-well]) .pv-verse { display: block !important; }</style></noscript>\n', b''),
    (b'  <link rel="preload" as="image" href="/media/prayer/valley-first-tall.avif" type="image/avif" media="(max-width: 480px), (max-width: 1087px) and (orientation: portrait)" fetchpriority="low" />\n', b''),
    (b'  <link rel="stylesheet" href="./styles.css?v=20261230-10" />\n', b''),
    (b'  <link rel="stylesheet" href="/prayer-valley.css?v=20261230-13" />\n',
     b'  <link rel="preload" href="./media/fonts/cormorant-garamond-latin-v1.woff2" as="font" type="font/woff2" crossorigin />\n'
     b'  <link rel="preload" href="./media/fonts/manrope-latin-v1.woff2" as="font" type="font/woff2" crossorigin />\n'
     b'  <link rel="stylesheet" href="./styles.css?v=20261002-share-2" />\n'),
    (b'src="prayer-finder.js?v=20261229-4', b'src="prayer-finder.js?v=20260925-1'),
    (b'href="/prayer-library-print.css?v=20261230-11"', b'href="/prayer-library-print.css"'),
    (b'  <script defer src="/prayer-well.js?v=20261230-13"></script>\n', b''),
    (b'  <script defer src="/prayer-scene.js?v=20261230-13"></script>\n', b''),
    (b'src="share.js?v=20261230-13', b'src="share.js?v=20261002-share-2'),
)


def strip(root, path, raw):
    if path != PATH:
        return raw
    pieces = [VALLEY.findall(raw), HERO.findall(raw), KEYWORDS.findall(raw), MICHAEL.findall(raw)]
    if not pieces[0] and not any(new in raw for new, _ in EDITS) and not pieces[2] and not pieces[3]:
        return raw
    if list(map(len, pieces)) != [1, 1, 5, 1]:
        raise ValueError('Prayer library: incomplete or duplicated English sections')
    (valley,), (intro,), keywords, (link,) = pieces
    styles = BASE_STYLE.findall(raw)
    if len(styles) != 1 or sha256(styles[0]).hexdigest() != BASE_SHA:
        raise ValueError('Prayer library: missing, duplicated or changed fallback layout')
    raw = raw.replace(styles[0], b'')
    if sha256(valley + b''.join(keywords) + link).hexdigest() != 'f9ae714a2a45427d380f839d303389f29e05198225ab57462eb8f638f8c4cdc5':
        raise ValueError('Prayer library: unreviewed change inside the English-only sections')
    kicker = re.search(rb'<span class="kicker">[^<]+</span>', valley)[0]
    title = re.search(rb'<h1 id="prayer-valley-title">([^<]+)</h1>', valley)[1]
    hero = (b'    <section class="hero">\n      ' + kicker + b'\n      <h1>' + title +
            b'</h1>\n' + intro + b'    </section>\n\n\n')
    raw = HERO.sub(b'', raw).replace(valley, hero)
    for key in (b'sick', b'students', b'miracle', b'intercession', b'rosary'):
        attr = b' data-search="' + key + b'"'
        if raw.count(attr) != 1:
            raise ValueError('Prayer library: missing or duplicate search key')
        raw = raw.replace(attr, b'')
    raw = KEYWORDS.sub(b'', raw)
    reviewed = json.loads((root / 'locales/en/prayer-library-master-copy.json').read_text())
    raw = raw.replace(link, escape(reviewed[SOURCE], quote=False).encode())
    for new, old in EDITS:
        if raw.count(new) != 1:
            raise ValueError('Prayer library: missing or duplicate English stylesheet, preload or script')
        raw = raw.replace(new, old)
    if any(mark in raw for mark in (b'prayer-valley', b'valley-', b'data-search=', b'prayer-well.', b'prayer-scene.')):
        raise ValueError('Prayer library: another English-only change remains')
    return raw
