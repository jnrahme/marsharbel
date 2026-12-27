"""The words at the best-known portrait of the saint: black hood, eyes lowered, charbel-historic-photo.webp.

The pages called it "the historic photograph, taken before 1898". It is no photograph of him. No picture from
his lifetime is known, and the monastery at Annaya says that the portrait was made after his death and modeled
on a picture of May 8, 1950 (sources: docs/seo/photo-rights-registry.md). The words of today stand in
locales/<language>/portrait-copy.json, the same for every page.

The life of the saint (history-master) and the prayers (saint-charbel-prayers-master) are reviewed pages. Their
pins and records stay on the reviewed words:

  apply()  puts the words of today on a page that was rendered from the reviewed catalogs
  strip()  puts the reviewed words back, exactly, before a pin or a proof reads the page

Nothing is guessed: strip() knows the whole picture with its caption. A page where one of these words is missing
or changed keeps it, and fails its pin. So a new message goes on the pages first:

  1. change locales/<language>/portrait-copy.json, and the same words in home-copy.json (the test names the rest)
  2. python3 scripts/i18n/portrait.py --write
  3. commit, then build
"""
from functools import lru_cache
from html import escape
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[2]
MODULE = 'scripts/i18n/portrait.py'
FILE = 'charbel-historic-photo.webp'
COMMONS = 'https://commons.wikimedia.org/wiki/File:Charbel.jpg'
LINK = re.compile(r'\{commons\}(.+?)\{/commons\}')
# The picture with its caption. English pages are written by hand or by a template, the others by BeautifulSoup.
HISTORY = ('<img src="./media/annaya/' + FILE + '" alt="{alt}" width="419" height="595" loading="lazy" decoding="async" />'
           '<figcaption>{caption} <span class="history-credit">{credit}</span></figcaption>',
           '<img alt="{alt}" decoding="async" height="595" loading="lazy" src="/media/annaya/' + FILE + '" width="419"/>'
           '<figcaption>{caption} <span class="history-credit">{credit}</span></figcaption>')
PRAYERS = ('<img src="/media/annaya/' + FILE + '" alt="{alt}" width="419" height="595" loading="lazy" /><figcaption>{caption} {credit}</figcaption>',
           '<img alt="{alt}" height="595" loading="lazy" src="/media/annaya/' + FILE + '" width="419"/><figcaption>{caption} {credit}</figcaption>')
LIFE = 'history.section.'
HUB = 'saint-charbel-prayers.saint-charbel-prayer-lib.'
FAMILIES = {
    'history-master': {
        'languages': ('en', 'ar', 'fr', 'es', 'pt', 'it', 'de', 'pl', 'ru', 'hi', 'th'),
        'today': 'portrait.caption', 'markup': HISTORY, 'link': ' rel="noopener"',
        # The reviewed messages: description, caption, the words before the link, the link.
        'reviewed': ('history.accessibility.old-black-and-white-portrait-photograph-of-saint-charbel',
                     LIFE + 'the-best-known-photograph-of-saint-charbel-taken-before',
                     LIFE + 'photographer-unknown-public-domain-per', LIFE + 'wikimedia-commons')},
    'saint-charbel-prayers-master': {
        'languages': ('en', 'ar', 'de', 'fr', 'ru', 'pt', 'it', 'pl', 'es'),
        'today': 'portrait.caption-short', 'markup': PRAYERS, 'link': None,
        'reviewed': ('saint-charbel-prayers.accessibility.the-historic-photograph-of-saint-charbel-makhlouf-eyes-lower',
                     HUB + 'saint-charbel-makhlouf-the-historic-photograph-of-the-hermit', None, HUB + 'via-wikimedia-commons')},
}
LANGUAGES = ('en', 'ar', 'de', 'es', 'fr', 'hi', 'it', 'pl', 'pt', 'ru', 'th', 'zh-Hans')
MESSAGES = {'portrait.alt', 'portrait.caption', 'portrait.caption-short', 'portrait.credit'}
# Files that take part in every proof of a reviewed page.
INPUTS = (MODULE, *(f'locales/{lang}/portrait-copy.json' for lang in LANGUAGES))


@lru_cache
def words(lang):
    """The messages of today in one language."""
    copy = json.loads((ROOT / f'locales/{lang}/portrait-copy.json').read_text(encoding='utf-8'))['copy']
    if set(copy) != MESSAGES or not all(isinstance(text, str) and text.strip() for text in copy.values()):
        raise ValueError(f'Portrait: the messages of {lang} are not the four expected ones')
    if len(LINK.findall(copy['portrait.credit'])) != 1 or any('{' in copy[key] for key in MESSAGES - {'portrait.credit'}):
        raise ValueError(f'Portrait: only the credit of {lang} has a link, and exactly one')
    return copy


def text(message):
    return escape(message, quote=False)


def credit(lang, attributes):
    """The one sentence about the file, with its link."""
    return LINK.sub(lambda link: f'<a href="{COMMONS}"{attributes}>{link[1]}</a>', text(words(lang)['portrait.credit']))


def link_attributes(family, lang):
    return FAMILIES[family]['link'] or (' target="_blank" rel="noopener"' if lang == 'en' else ' rel="noopener" target="_blank"')


@lru_cache
def pair(family, lang):
    """(the picture with the reviewed words, the picture with the words of today)"""
    data, today = FAMILIES[family], words(lang)
    reviewed = json.loads((ROOT / f'locales/{lang}/{family}-copy.json').read_text(encoding='utf-8'))
    description, caption, lead, link = (reviewed[key] if key else '' for key in data['reviewed'])
    english, attributes = lang == 'en', link_attributes(family, lang)
    markup = data['markup'][0 if english else 1]
    alt = lambda message: escape(message) if english else text(message)
    old_credit = f'{text(lead)} <a href="{COMMONS}"{attributes}>{text(link)}</a>.'.lstrip()
    return (markup.format(alt=alt(description), caption=text(caption), credit=old_credit),
            markup.format(alt=alt(today['portrait.alt']), caption=text(today[data['today']]), credit=credit(lang, attributes)))


def source():
    """The same for src/pages/history.html, where two messages stand as names."""
    reviewed, today = pair('history-master', 'en')
    for key in ('portrait.alt', 'portrait.caption'):
        today = today.replace(escape(words('en')[key]) if key == 'portrait.alt' else text(words('en')[key]), '{{copy portrait ' + key + '}}')
    return reviewed, today


@lru_cache
def every_pair():
    return (*(pair(family, lang) for family, data in FAMILIES.items() for lang in data['languages']), source())


def swap(page, old, new):
    if page.count(old) != 1:
        raise ValueError(f'Portrait: expected exactly one picture with its caption, "{old[:90]}"')
    return page.replace(old, new)


def apply(family, lang, page):
    """A page of a reviewed family with the words of today. Every other page passes unchanged."""
    if lang not in FAMILIES.get(family, {'languages': ()})['languages']:
        return page
    return swap(page, *pair(family, lang))


def strip(raw):
    """The same page with the reviewed words. Every other page, and a page that still has them, passes unchanged."""
    binary = isinstance(raw, (bytes, bytearray))
    if (FILE.encode() if binary else FILE) not in raw:
        return raw
    page = raw.decode('utf-8') if binary else raw
    for reviewed, today in every_pair():
        if today in page:
            page = swap(page, today, reviewed)
            return page.encode('utf-8') if binary else page
    return raw


def verify_native(root, head, *pages):
    """Where a page has the words of today, this module and its messages have to be the committed ones."""
    if all(strip(page) == page for page in pages):
        return
    from i18n.mb16_home_continuation import git
    from i18n.seo_continuations import require_regular_inputs
    require_regular_inputs(root, INPUTS)
    for name in INPUTS:
        if (Path(root) / name).read_bytes() != git(root, 'show', f'{head}:{name}'):
            raise ValueError('Portrait: proof input differs from native HEAD ' + name)


def pages(family, lang):
    """The files of one reviewed page. English prayers have two addresses, and the life page has a source."""
    routes = json.loads((ROOT / 'locales/registry.json').read_text(encoding='utf-8'))['pageMirrors'][family]
    names = [(routes['english'] if lang == 'en' else routes['routes'][lang]).lstrip('/') + '.html']
    if lang == 'en':
        names.append('src/pages/history.html' if family == 'history-master' else 'en/prayers.html')
    return [ROOT / name for name in names]


def write():
    """Put changed messages on the pages. Only the portrait with its caption is touched, whatever it said before."""
    for family, data in FAMILIES.items():
        for lang in data['languages']:
            before, between, _ = re.split(r'\{alt\}|\{caption\}', data['markup'][0 if lang == 'en' else 1])
            picture = re.compile(re.escape(before) + r'[^"]*' + re.escape(between) + r'(?:(?!</figcaption>).)*</figcaption>', re.S)
            for path in pages(family, lang):
                today = (source() if path.parent.name == 'pages' else pair(family, lang))[1]
                page = path.read_text(encoding='utf-8')
                if len(picture.findall(page)) != 1:
                    raise ValueError(f'Portrait: {path.relative_to(ROOT)} has no picture of its own kind, or two')
                changed = picture.sub(lambda _: today, page)
                if changed != page:
                    path.write_text(changed, encoding='utf-8')
                    print('written', path.relative_to(ROOT))


if __name__ == '__main__':
    import sys
    if sys.argv[1:] != ['--write']:
        raise SystemExit(__doc__)
    write()
