"""A link that opens an English page says so.

The one table of translated pages decides (twin_routes in page_mirror.py). The builder leads every link to the
page of the reader's own language where one is published. What is left opens in English and gets a sign:

  one of many: a row of the library, a line of news, a link inside a sentence   two small letters, "EN"
  a button, a card, a link on a line of its own                                 the written note, "(Englisch)"

So a sign leaves with the first build after its page was published in the language. Whoever listens hears the
written note in both cases, never the two letters. hreflang="en" says the same to the browser. It is a note and
no choice of language: same-page-switcher.js remembers only links that carry lang as well.

Words: locales/<language>/english-sign.json, and englishQualifier in encyclopedia-trail.json.
"""
from urllib.parse import urlsplit

from bs4 import NavigableString

from i18n.catalog import read_json

ROWS = '.doors-links a, .home-hero-quick a'
NEWS = 'a.home-news-row'
# The Chinese news titles and the link above them say "英文" in words of their own.
OWN_WORDS = {'zh-Hans': '英文'}


def words_of(root, lang):
    """The two letters, the line that explains them, and the note that is read aloud."""
    words = read_json(root / f'locales/{lang}/english-sign.json')
    if set(words) != {'englishSign.letters', 'englishSign.legend'} or words['englishSign.legend'].count('{sign}') != 1:
        raise ValueError(f'English sign {lang}: the catalog needs the letters and one line with {{sign}}')
    note = read_json(root / f'locales/{lang}/encyclopedia-trail.json')['englishQualifier']
    return words['englishSign.letters'], words['englishSign.legend'], note


def opens_english(root, registry, href):
    """Is this the address of an English page of this site? A file, another site or a translated page is none."""
    parts = urlsplit(href)
    if parts.scheme or parts.netloc or not parts.path.startswith('/'):
        return False
    if parts.path.split('/')[1] in set(registry['locales']) - {registry['defaultLocale']}:
        return False
    page = root / parts.path.strip('/')
    return (page / 'index.html' if parts.path.endswith('/') else page.with_name(page.name + '.html')).is_file()


def in_a_sentence(a):
    """Other words stand beside the link in its paragraph or line."""
    return a.parent.name in ('p', 'li') and a.parent.get_text(strip=True) != a.get_text(strip=True)


def _span(soup, name, text, hidden=False):
    span = soup.new_tag('span', attrs={'class': name, **({'aria-hidden': 'true'} if hidden else {})})
    span.string = text
    return span


def _wrap(soup, name, parts):
    """The words of a link in one piece, ready for their sign. A row or a button puts its pieces side by side."""
    line = soup.new_tag('span', attrs={'class': name})
    parts[0].insert_before(line)
    line.extend([part.extract() for part in parts])
    if isinstance(parts[-1], NavigableString):
        parts[-1].replace_with(parts[-1].rstrip())
    return line


def _write_note(soup, a, note):
    """The note stands behind the words and before their arrow."""
    words = a.select_one('.home-gallery-cta') or a
    arrow = words.find('span', attrs={'aria-hidden': 'true'}, recursive=False)
    if arrow:
        words = _wrap(soup, 'enc-line', list(arrow.previous_siblings)[::-1])
        words.insert_after(' ')
    words.extend([' ', _span(soup, 'launch-english-qualifier', note)])


def mark(soup, root, registry, lang, regions='main, footer'):
    """Set the signs of a finished page. Its links already lead to every translated page."""
    letters, legend, note = words_of(root, lang)
    sign = lambda: _span(soup, 'enc-sign', '\u00a0' + letters, hidden=True)  # The space holds it to the last word.
    said = lambda: _span(soup, 'enc-said', ' ' + note)
    rows, news = ({id(a) for a in soup.select(places)} for places in (ROWS, NEWS))
    for a in [a for region in soup.select(regions) for a in region.select('a[href]')]:
        if a.has_attr('lang') or not opens_english(root, registry, a['href']):
            continue  # A link with lang belongs to the list of languages and names itself.
        a['hreflang'] = 'en'
        says_so = any(words in a.get_text() for words in (note, OWN_WORDS.get(lang, note)))
        if id(a) in rows:
            if says_so:
                raise ValueError(f'English sign {lang}: the builder sets it, so the words of {a["href"]} must not say it too')
            _wrap(soup, 'enc-words', list(a.contents)).extend([sign(), said()])
        elif says_so:
            continue
        elif id(a) in news:
            _wrap(soup, 'enc-words', [a.select_one('.home-news-meta')]).extend([sign(), said()])
        elif not a.get_text(strip=True):  # A picture that is a link: only its name can say it.
            a['aria-label'] = f'{a["aria-label"].removesuffix(note).rstrip()} {note}'
        elif in_a_sentence(a):
            a.append(said())
            a.insert_after(sign())  # Behind the link, so that its line does not run on under the letters.
        else:
            _write_note(soup, a, note)
    for card in soup.select('.doors-card'):
        if card.select_one('.enc-sign'):
            before, after = legend.split('{sign}')
            line = soup.new_tag('p', attrs={'class': 'enc-legend', 'aria-hidden': 'true'})  # Who listens never meets the letters.
            line.extend([part for part in (before, _span(soup, 'enc-sign', letters, hidden=True), after) if part])
            card.append(line)


def strip(soup):
    """Take the signs off again to compare the page with the English one. Any other shape is refused."""
    def refuse(node, why):
        raise ValueError(f'English sign: {why}: {str(node)[:120]}')

    def is_text(node, **attributes):
        """A span with exactly these attributes and nothing but text in it."""
        return (getattr(node, 'name', None) == 'span' and node.attrs == attributes
                and len(node.contents) == 1 and isinstance(node.contents[0], NavigableString) and bool(node.string.strip()))

    for line in soup.select('.enc-legend'):
        if line.name != 'p' or 'doors-card' not in line.parent.get('class', []) or not line.parent.select_one('a .enc-sign') or len(line.find_all(True)) != 1:
            refuse(line, 'the line that explains the letters belongs under a list that has them')
        line.decompose()
    for sign in soup.select('.enc-sign'):
        around = sign.find_parent('a')
        link = around or sign.previous_sibling  # In a sentence the letters stand behind the link.
        said = sign.next_sibling if around else link.contents[-1] if getattr(link, 'name', None) == 'a' else None
        if (not is_text(sign, **{'class': ['enc-sign'], 'aria-hidden': 'true'}) or not is_text(said, **{'class': ['enc-said']})
                or link.get('hreflang') != 'en' or link.has_attr('lang')):
            refuse(sign.parent, 'the letters need a link into English and the words for those who listen')
        sign.decompose()
        said.decompose()
    for left in soup.select('.enc-said'):
        refuse(left.parent, 'words for those who listen without the letters')
    for hint in soup.select('main a[hreflang="en"] .launch-english-qualifier, footer a[hreflang="en"] .launch-english-qualifier'):
        if not is_text(hint, **{'class': ['launch-english-qualifier']}):
            refuse(hint.parent, 'a written note is one text')
        hint.decompose()
    for piece in soup.select('.enc-words, .enc-line'):
        if piece.name != 'span' or list(piece.attrs) != ['class'] or len(piece['class']) != 1 or piece.find_parent('a', hreflang='en') is None:
            refuse(piece, 'words and sign stand in one piece inside a link into English')
        piece.unwrap()
    return soup
