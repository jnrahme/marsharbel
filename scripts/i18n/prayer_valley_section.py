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
BASE_STYLE = re.compile(rb'  <style id="pv-base">.*?</style>\n', re.S)
BASE_SHA = '11d344c938eba6d5bed27ed8b8911352eb19af016e3931c15704f10fdefd4cf0'
# The words of the English prayers follow named Catholic and Maronite sources since 31 December 2026. The Arabic library
# keeps the words before them until a native reader has read the new ones: every changed line and its reviewed message.
FACT = rb'<dt>%s</dt><dd>'
SOURCED = rb'Source &amp; tradition'
LINES = (
    ('', rb'<h2>How This Library Is Sourced and Labeled</h2>\s*<div class="card story">\s*<p>', 'main-main-content-every-prayer-here-is-either-a'),
    ('', rb'<h2>How This Library Is Sourced and Labeled</h2>\s*<div class="card story">\s*<p>[^<]*</p>\s*<p>', 'main-main-content-every-entry-also-carries-an-honest'),
    ('p-trisagion', rb'</h3>\s*<p>[^<]*</p>\s*<p>', 'main-p-trisagion-in-syriac-tradition-qadeeshat-aloho-qadeeshat'),
    ('p-trisagion', FACT % SOURCED, 'main-p-trisagion-ancient-trisagion-hymn-of-the-syriac'),
    ('p-st-ephrem', rb'</h3>\s*<p>', 'main-p-st-ephrem-o-lord-and-master-of-my'),
    ('p-st-ephrem', FACT % SOURCED, 'main-p-st-ephrem-attributed-to-saint-ephrem-the-syrian'),
    ('p-ephrem-hymn', rb'</h3>\s*<p>', 'main-p-ephrem-hymn-there-came-out-from-him-water'),
    ('p-ephrem-hymn', FACT % rb'Purpose', 'main-p-ephrem-hymn-meditation-on-the-cross-and-on'),
    ('p-ephrem-hymn', FACT % rb'How to pray', 'main-p-ephrem-hymn-read-it-slowly-as-lectio-divina'),
    ('p-ephrem-hymn', FACT % rb'When &amp; how long', 'main-p-ephrem-hymn-fitting-in-lent-holy-week-and'),
    ('p-ephrem-hymn', FACT % SOURCED, 'main-p-ephrem-hymn-saint-ephrem-the-syrian-nisibene-hymns'),
    ('p-ephrem-hymn', FACT % rb'Spiritual fruit', 'main-p-ephrem-hymn-gratitude-for-baptism-and-hope-in'),
    ('p-morning-offering', rb'<h3>', 'main-p-morning-offering-maronite-morning-offering-traditional'),
    ('p-morning-offering', rb'</h3>\s*<p>', 'main-p-morning-offering-i-offer-you-o-lord-this'),
    ('p-morning-offering', FACT % rb'Purpose', 'main-p-morning-offering-to-consecrate-the-whole-day-including'),
    ('p-morning-offering', FACT % rb'How to pray', 'main-p-morning-offering-on-waking-before-the-phone-and'),
    ('p-morning-offering', FACT % rb'When &amp; how long', 'main-p-morning-offering-every-morning-about-a-minute'),
    ('p-morning-offering', FACT % SOURCED, 'main-p-morning-offering-traditional-morning-offering-as-prayed-in'),
    ('p-morning-offering', FACT % rb'Spiritual fruit', 'main-p-morning-offering-intention-the-day-is-handed-over'),
    ('p-our-father', FACT % SOURCED, 'main-p-our-father-matthew-6-9-13-also-luke'),
    ('p-hail-mary', FACT % SOURCED, 'main-p-hail-mary-luke-1-28-and-1-42'),
    ('p-glory-be', FACT % SOURCED, 'main-p-glory-be-traditional-doxology-the-gloria-patri-of'),
    ('p-memorare', FACT % SOURCED, 'main-p-memorare-traditional-its-popular-form-is-credited'),
    ('p-anima-christi', rb'</h3>\s*<p>', 'main-p-anima-christi-soul-of-christ-sanctify-me-body'),
    ('p-anima-christi', FACT % SOURCED, 'main-p-anima-christi-traditional-a-14th-century-prayer-long'),
    ('p-contrition', rb'</h3>\s*<p>', 'main-p-contrition-o-my-god-i-am-heartily'),
    ('p-contrition', FACT % SOURCED, 'main-p-contrition-traditional-form-on-contrition-itself-see'),
    ('p-holy-spirit', rb'</h3>\s*<p>', 'main-p-holy-spirit-come-holy-spirit-fill-the-hearts'),
    ('p-holy-spirit', FACT % SOURCED, 'main-p-holy-spirit-traditional-invocation-from-the-pentecost-liturgy'),
    ('p-st-michael', rb'</h3>\s*<p>', 'main-p-st-michael-saint-michael-the-archangel-defend-us'),
    ('p-st-michael', FACT % SOURCED, 'main-p-st-michael-composed-by-pope-leo-xiii-in'),
    ('p-healing', rb'</h3>\s*<p>', 'main-p-healing-lord-jesus-you-healed-the-sick'),
    ('p-healing', FACT % rb'Purpose', 'main-p-healing-intercession-for-the-sick-strength-for'),
    ('p-healing', FACT % SOURCED, 'main-p-healing-traditional-intercessory-form'),
    ('p-grief', rb'</h3>\s*<p>', 'main-p-grief-the-lord-is-nigh-unto-them'),
    ('p-grief', FACT % rb'Purpose', 'main-p-grief-to-grieve-with-god-entrusting-the'),
    ('p-grief', FACT % SOURCED, 'main-p-grief-scripture-public-domain-douay-rheims-bible-2'),
    ('p-gratitude', rb'</h3>\s*<p>', 'main-p-gratitude-give-praise-to-the-lord-for'),
    ('p-gratitude', FACT % rb'How to pray', 'main-p-gratitude-read-the-verse-then-name-three'),
    ('p-gratitude', FACT % rb'When &amp; how long', 'main-p-gratitude-morning-or-evening-daily-a-minute'),
    ('p-gratitude', FACT % SOURCED, 'main-p-gratitude-scripture-public-domain-douay-rheims-bible-3'),
    ('p-advent', rb'</h3>\s*<p>', 'main-p-advent-come-lord-jesus-prepare-our-hearts'),
    ('p-advent', FACT % rb'Purpose', 'main-p-advent-to-learn-waiting-preparing-for-christmas'),
    ('p-advent', FACT % SOURCED, 'main-p-advent-traditional-advent-aspiration-cf-revelation-22'),
    ('p-lent', FACT % SOURCED, 'main-p-lent-st-ephrem-prayer-traditional-psalm-50'),
    ('p-before-communion', rb'</h3>\s*<p>', 'main-p-before-communion-lord-i-am-not-worthy-that'),
    ('p-before-communion', FACT % SOURCED, 'main-p-before-communion-the-liturgy-of-the-mass-from'),
    ('p-after-communion', FACT % SOURCED, 'main-p-after-communion-traditional-14th-century'),
    ('p-psalm-22', rb'</h3>\s*<p>', 'main-p-psalm-22-the-lord-ruleth-me-and-i'),
    ('p-beatitudes', FACT % rb'Spiritual fruit', 'main-p-beatitudes-the-promises-named-are-christ-s'),
    ('', rb'<footer class="footer">\s*<div class="site-shell">', 'footer-div-prayer-library-compiled-from-traditional-and'),
)
LINES_SHA = 'f59de28dca921136ca71d883fb400dbf06ce00440a7518de4617f2574a548666'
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


def reviewed_words(root, raw):
    """Put back, line by line, the words that the Arabic library was translated from."""
    copy = json.loads((root / 'locales/en/prayer-library-master-copy.json').read_text())
    lines = []
    for entry, before, key in LINES:
        card = rb'<article class="card prayer-card" id="%s">(?:(?!</article>).)*?' % entry.encode() if entry else b''
        line = re.compile(b'(' + card + before + rb')((?:(?!</(?:h3|p|dd|div)>).)*)', re.S)
        found = line.findall(raw)
        if len(found) != 1:
            raise ValueError('Prayer library: missing or duplicate line of a prayer: ' + key)
        lines.append(found[0][1])
        raw = line.sub(lambda match: match[1] + escape(copy['prayer-library.' + key], quote=False).encode(), raw)
    if sha256(b'\n'.join(lines)).hexdigest() != LINES_SHA:
        raise ValueError('Prayer library: unreviewed change in the words or sources of the prayers')
    return raw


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
    raw = reviewed_words(root, raw)  # The source of the prayer to Saint Michael is one of these lines.
    for new, old in EDITS:
        if raw.count(new) != 1:
            raise ValueError('Prayer library: missing or duplicate English stylesheet, preload or script')
        raw = raw.replace(new, old)
    if any(mark in raw for mark in (b'prayer-valley', b'valley-', b'data-search=', b'prayer-well.', b'prayer-scene.')):
        raise ValueError('Prayer library: another English-only change remains')
    return raw
