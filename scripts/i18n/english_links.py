"""A link that opens an English page says so.

The one table of translated pages decides (twin_routes in page_mirror.py). The builder leads every link to the
page of the reader's own language where one is published. What is left opens in English and gets a sign:

  one of many: a row of the library, a line of news, a link inside a sentence   two small letters, "EN"
  a button, a card, a link on a line of its own                                 the written note, "(Englisch)"

So a sign leaves with the first build after its page was published in the language. Whoever listens hears the
written note in both cases, never the two letters. hreflang="en" says the same to the browser. It is a note and
no choice of language: same-page-switcher.js remembers only links that carry lang as well.

mark() signs the homepages while they are rendered. sign() signs every other page as the last of its repairs
(page_repairs.py), and unsign() takes exactly these signs off again.

Words: locales/<language>/english-sign.json, and englishQualifier in encyclopedia-trail.json.
"""
import re
from urllib.parse import urljoin, urlsplit

from bs4 import BeautifulSoup, NavigableString

from i18n.catalog import read_json
from i18n.page_repairs import LANGUAGE, page_name

ROWS = '.doors-links a, .home-hero-quick a'
NEWS = 'a.home-news-row'
# The Chinese news titles and the link above them say "英文" in words of their own.
OWN_WORDS = {'zh-Hans': '英文'}


def catalog_of(root, lang):
    return root / f'locales/{lang}/english-sign.json'


def words_of(root, lang):
    """The two letters, the line that explains them, and the note that is read aloud."""
    words = read_json(catalog_of(root, lang))
    if set(words) != {'englishSign.letters', 'englishSign.legend', 'englishSign.stem'} or words['englishSign.legend'].count('{sign}') != 1:
        raise ValueError(f'English sign {lang}: the catalog needs the letters, one line with {{sign}} and the stem of the word')
    note = read_json(root / f'locales/{lang}/encyclopedia-trail.json')['englishQualifier']
    return words['englishSign.letters'], words['englishSign.legend'], note


def stems_of(root, lang):
    """What every form of the word "English" has in this language, in small letters. Two spellings stand on both sides of a line."""
    return read_json(catalog_of(root, lang))['englishSign.stem'].split('|')


def opens_english(root, registry, href):
    """Is this the address of an English page of this site? A file, another site or a translated page is none."""
    parts = urlsplit(href)
    if parts.scheme or parts.netloc or not parts.path.startswith('/'):
        return False
    if parts.path.split('/')[1] in set(registry['locales']) - {registry['defaultLocale']}:
        return False
    page = root / parts.path.strip('/')  # /miracles is a folder; the server adds the slash.
    return (page / 'index.html').is_file() or not parts.path.endswith('/') and page.with_name(page.name + '.html').is_file()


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
    words = a.select_one('.home-gallery-cta, .way-name') or a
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


# The pages beside the homepage. Most of them are sealed by hashes, so page_repairs.apply() puts their signs into the
# finished text, and page_repairs.restore() takes exactly these off again before a seal is compared.
#   behind the link    in a sentence and in a list: two small letters, as in a sentence of the homepage
#   inside the link    a tab or a step beside others: two small letters
#   the written note   a button, a card, a title, a link on a line of its own: class enc-note
TITLES = ('h2', 'h3', 'h4')
SIDE_BY_SIDE = ('video-links', 'annaya-tour-links')  # Their links stand side by side and take no letters between them.
SAID, SIGN, NOTE = '<span class="enc-said"> {}</span>', '<span aria-hidden="true" class="enc-sign">\u00a0{}</span>', ' <span class="enc-note">{}</span>'
TAG = re.compile(r'''<a\b(?:[^>"']|"[^"]*"|'[^']*')*>''')
ARROW = re.compile(r'\s*(?:<span aria-hidden="true">[^<]*</span>|[→←↗])\s*$')
SIGNED = re.compile(r'(<a\b[^>]*) hreflang="en">((?:(?!</a>)[\s\S])*)</a>(?:<span aria-hidden="true" class="enc-sign">[^<]*</span>)?')
PARTS = re.compile(r'<span aria-hidden="true" class="enc-sign">[^<]*</span>|<span class="enc-said">[^<]*</span>| <span class="enc-note">[^<]*</span>')
LINE = re.compile(r'<span class="enc-line">([^<]*)</span>')


def _is_homepage(text):
    """The homepages have their signs from mark(). Their address has one step: /de/."""
    name = page_name(text)
    return bool(name) and '/' not in name


def unsign(text):
    """sign() backwards. A remark that the page itself has written stays."""
    if 'class="enc-' not in text or _is_homepage(text):
        return text

    def plain(m):
        words = PARTS.sub('', m[2])
        return f'{m[1]}>{LINE.sub(chr(92) + "1", words)}</a>' if words != m[2] else m[0]
    return SIGNED.sub(plain, text)


def _says_so(a, stems):
    """The page says it already: in the link, in its name, or right behind it."""
    behind = ''
    for node in a.next_siblings:
        if getattr(node, 'name', None) == 'a' or len(behind) > 40:
            break
        behind += node.get_text() if hasattr(node, 'get_text') else str(node)
    said = f'{a.get_text()} {a.get("aria-label", "")} {behind[:40]}'.lower()
    return any(stem in said for stem in stems)


def _signed(a, words, letters, note):
    """The inside of a link and what follows it, in the form that its place asks for."""
    said, sign, written = SAID.format(note), SIGN.format(letters), NOTE.format(note)
    parent, classes = a.parent, a.get('class', [])
    alone = parent.get_text(strip=True) == a.get_text(strip=True)
    inside = [node for node in a.contents if str(node).strip()]
    title = a.find(TITLES) or (inside[0] if len(inside) > 1 and [node.name for node in inside][:2] == ['strong', 'span'] else None)
    if title:  # A card: the note belongs to its title.
        end = words.index(f'</{title.name}>')
        return words[:end] + written + words[end:], ''
    # A button or a tab puts its pieces side by side, so words and sign stand in one.
    line = lambda head, end: f'<span class="enc-line">{head}{end}</span>' if '<' not in head and parent.name not in TITLES else head + end
    if parent.name == 'nav' or any(name in SIDE_BY_SIDE for name in parent.get('class', [])):
        return line(words, sign) + said, ''
    if 'btn' in classes or parent.name in TITLES or alone and parent.name in ('p', 'div'):
        arrow = ARROW.search(words)
        head, tail = (words[:arrow.start()], arrow[0]) if arrow else (words, '')
        return line(head, written) + tail, ''
    return words + said, sign


def sign(root, registry, text):
    """A finished page with its signs. Its links already lead to every translated page (page_repairs.links)."""
    lang = LANGUAGE.search(text)
    text = unsign(text)
    if not lang or lang[1] == registry['defaultLocale'] or lang[1] not in registry['locales'] or _is_homepage(text):
        return text
    if not catalog_of(root, lang[1]).exists():
        return text  # A language that is only being prepared. EnglishPages asks every published one for its words.
    soup = BeautifulSoup(text, 'html.parser')
    if soup.main is None:
        return text
    letters, _, note = words_of(root, lang[1])
    stems, address = stems_of(root, lang[1]), f'{registry["site"]}/{page_name(text) or lang[1] + "/"}'
    starts = [0] + [m.end() for m in re.finditer('\n', text)]
    pieces, last = [], 0
    for a in soup.select('main a[href]'):
        if a.has_attr('lang') or a.has_attr('hreflang') or not a.get_text(strip=True) or 'testimony-admin-link' in a.get('class', []):
            continue  # It names its language already, is a picture, or is the door of those who look after the letters.
        if not opens_english(root, registry, urljoin(address, a['href']).removeprefix(registry['site'])) or _says_so(a, stems):
            continue
        tag = TAG.match(text, starts[a.sourceline - 1] + a.sourcepos)
        end = text.index('</a>', tag.end())
        words, behind = _signed(a, text[tag.end():end], letters, note)
        pieces += [text[last:tag.end() - 1], ' hreflang="en">', words, '</a>', behind]
        last = end + len('</a>')
    signed = ''.join(pieces) + text[last:]
    if unsign(signed) != text:
        raise ValueError(f'English sign: the signs of {page_name(text) or lang[1]} could not be taken off again')
    return signed
