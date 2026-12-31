"""Small repairs on translated pages, made after the page is finished and before it is written.

Most translated pages and their catalogs are sealed by hashes. A word that is wrong there cannot simply be
changed in the catalog. The build repairs the finished page instead, and restore() takes exactly these repairs
off again before a seal is compared. Whatever is not recorded stays on the page and fails the seal.

Eight kinds, always in this order:
  names  A name that is spelled wrong all over a language gets its right spelling: "names" in page_repairs.json.
  menu   A word of the menu that is still English, or wrong, becomes the word that the homepage of the language
         uses: locales/<language>/home-copy.json and common.json.
  links  A link opens the page of the reader's own language wherever one is published: twin_routes, the one table.
  words  The messages of locales/<language>/page-repairs.json. What the sealed page says in their place stands
         under the same name in page_repairs.json, beside this file.
  data   What only machines read (structured data): the steps of the path lead to the reader's own pages, by the
         same table as the links, and a headline that is still English becomes the visible heading of the page.
  lines  Thai pages: words that a browser would cut in two stay whole. French pages: no line of a headline begins with
         a colon. See thai_lines.py and french_lines.py.
  signs  A link that still opens an English page says so. See english_links.py. The homepages have theirs already.
  picture  A page without a picture gets one in its head. See page_pictures.py.
  ways   The way to the library and to Praying with the Angels: in the menu, on the prayers, on the pages of prayers. See ways.py.

A sealed English page is built from its source, which has the words of today already: {{copy page-repairs ...}} takes
them from locales/en/page-repairs-copy.json, under <page>.<message>. Only restore() works on it: its sealed words stand
in page_repairs.json like all others, and keyed_master.py reads the page with them.

When a sealed page gets its next review, move its words into the catalog and delete them here.
"""
from collections import Counter
from functools import lru_cache
from html import escape, unescape
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[2]
MODULE = 'scripts/i18n/page_repairs.py'
RECORD = 'scripts/i18n/page_repairs.json'
WORDS = 'locales/{}/page-repairs.json'
ENGLISH = 'locales/en/page-repairs-copy.json'
INPUTS = (MODULE, RECORD, ENGLISH, *(WORDS.format(lang) for lang in ('ar', 'de', 'es', 'fr', 'hi', 'pl', 'pt', 'ru')), 'scripts/i18n/english_links.py',
          'scripts/i18n/thai_lines.py', 'locales/th/keep-together.json', 'scripts/i18n/page_pictures.py', 'locales/guide-pictures.json', 'scripts/i18n/french_lines.py', 'scripts/i18n/ways.py')  # Files that take part in every proof of a sealed page.
HEADER = re.compile(r'<header\b[\s\S]*?</header>')
MAIN = re.compile(r'<main\b[\s\S]*?</main>')
CANONICAL = re.compile(r'<link\b(?=[^>]*\brel="canonical")[^>]*\bhref="https://marsharbel\.com/([^"]*)"')
LANGUAGE = re.compile(r'<html\b[^>]*\blang="([^"]+)"')
LABEL = re.compile(r'(<a\b[^>]*>)(\s*)([^<]*[^<\s])')  # An opened link and the words that follow it directly.
ARIA = re.compile(r'( aria-label=")([^"]*)(")')
NAV = re.compile(r'(<nav\b[^>]*\baria-label=")([^"]*)(")')
SKIP = re.compile(r'(<a\b[^>]*\bclass="skip-link"[^>]*>)([^<]*)(</a>)')
LINK = re.compile(r'<a\b(?![^>]*\s(?:hreflang|lang)=)[^>]*>')  # A link that names a language leads there on purpose.
HREF = re.compile(r'(?<=\shref=")[^"]*(?=")')
DATA = re.compile(r'(<script\b[^>]*application/ld\+json[^>]*>)([\s\S]*?)(</script>)')
STEP = re.compile(r'("item":\s*"https://marsharbel\.com)([^"]*)(")')  # One step of the path from the homepage to a page.
HEADING = re.compile(r'<h1\b[^>]*>([\s\S]*?)</h1>')
# A link of the menu with the remark "in English". mark_english_nav_hrefs() in encyclopedia_nav.py writes hreflang and aria-label
# side by side; some Arabic pages that people wrote have aria-label first and hreflang last.
MARKED = re.compile(r'<a\b(?=[^>]*\shreflang="en")([^>]*)>((?:(?!</a>)[\s\S])*?) <span class="enc-language">[^<]*</span></a>')
REMARK = re.compile(r'\s+(?:hreflang="en"|aria-label="[^"]*")')
ANCHOR = re.compile(r'<a\b[^>]*>[\s\S]*?</a>')
SHARED = {'media', 'music', 'video', 'gallery'}  # These four stand in common.json; home_mirror.py takes them from there too.


@lru_cache
def record(root):
    path = Path(root) / RECORD
    return json.loads(path.read_text(encoding='utf-8')) if path.exists() else {'pages': {}, 'wrongMenuWords': {}}


@lru_cache
def catalog(root, name):
    path = Path(root) / name
    return json.loads(path.read_text(encoding='utf-8')) if path.exists() else {}


@lru_cache
def name_table(root, lang):
    """{right spelling: its wrong spellings, the usual one first}"""
    table = {}
    for wrong, right in record(root).get('names', {}).get(lang, {}).items():
        table.setdefault(right, []).append(wrong)
    return table


def respell(spellings, name, text):
    return re.sub(rf'\b(?:{"|".join(map(re.escape, spellings))})\b', name, text)


def names(root, lang, text):
    for right, wrong in name_table(root, lang).items():
        text = respell(wrong, right, text)
    return text


def usual_names(root, lang, text):
    """Every name in its usual wrong spelling."""
    for right, wrong in name_table(root, lang).items():
        text = respell([right, *wrong], wrong[0], text)
    return text


def sealed_names(root, lang, others, text):
    """names() backwards. `others` are the phrases of the sealed page that do not have the usual wrong spelling."""
    text = usual_names(root, lang, text)
    for phrase in others:
        text = text.replace(usual_names(root, lang, phrase), phrase)
    return text


def other_names(root, lang, part):
    """These phrases of a sealed page: a name and a few letters on both sides, inside one text or one attribute."""
    phrases = {}
    for right, wrong in name_table(root, lang).items():
        around = rf'[^<>"]{{0,24}}\b(?:{"|".join(map(re.escape, [right, *wrong[1:]]))})\b[^<>"]{{0,12}}'
        phrases.update(dict.fromkeys(re.findall(around, part)))
    phrases = list(phrases)
    if sealed_names(root, lang, phrases, names(root, lang, part)) != part:
        raise ValueError(f'Page repairs: the spelling of the names on a {lang} page cannot be restored: {phrases}')
    return phrases


@lru_cache
def menu_table(root, lang):
    """{message of the menu: (English word, word of the language)}"""
    english, own = catalog(root, 'locales/en/home-copy.json'), catalog(root, f'locales/{lang}/home-copy.json')
    common = catalog(root, f'locales/{lang}/common.json')
    table = {}
    for key, word in english.items():
        name = key.removeprefix('home.')
        if key in own and (name.startswith('header.') or name in ('accessibility.primary', 'accessibility.skip-to-main-content')):
            shared = name.removeprefix('header.')
            table[name] = (word, common[f'navigation.{shared}'] if shared in SHARED else own[key])
    return table


@lru_cache
def menu_words(root, lang, name=''):
    """{a word that does not belong in this menu: the right one}, for a language and for one page of it"""
    table, wrong = menu_table(root, lang), record(root)['wrongMenuWords']
    words = {english: own for english, own in table.values() if english != own}
    words.update({word: table[key][1] for part in (lang, name) for word, key in wrong.get(part, {}).items()})
    return words


def page_name(text):
    """'pl/travel' for the page https://marsharbel.com/pl/travel, '' without an address."""
    found = CANONICAL.search(text)
    return found[1].strip('/') if found else ''


def within(pattern, text, change):
    """Change one part of a page, the menu or the main part, and leave the rest alone."""
    found = pattern.search(text)
    return text[:found.start()] + change(found[0]) + text[found.end():] if found else text


def beside_menu(text, change):
    """Change a page, but not its menu: that has its words from its own table."""
    header = HEADER.search(text)
    if not header:
        return change(text)
    return change(text[:header.start()] + '\0' + text[header.end():]).replace('\0', header[0])


def rename(words, block):
    """Other words for the links of a menu, on the page and for screen readers."""
    def link(m):
        old = unescape(m[3])
        if old not in words:
            return m[0]
        new = words[old]
        tag = ARIA.sub(lambda a: a[1] + escape(new + unescape(a[2])[len(old):], quote=True) + a[3]
                       if unescape(a[2]).startswith(old) else a[0], m[1])
        return tag + m[2] + escape(new, quote=False)
    return LABEL.sub(link, block)


def menu(root, lang, text):
    words = menu_words(root, lang, page_name(text))
    if not words:
        return text
    label = lambda m: m[1] + escape(words.get(unescape(m[2]), unescape(m[2])), quote=True) + m[3] if unescape(m[2]) in words else m[0]
    text = SKIP.sub(label, text)
    return within(HEADER, text, lambda block: rename(words, NAV.sub(label, block)))


def own_address(twins, href):
    """The same address in the reader's language, or None."""
    parts = urlsplit(href)
    path = parts.path if parts.path == '/' else parts.path.rstrip('/')
    if parts.scheme or parts.netloc or path not in twins or 'lang=en' in parts.query or twins[path].rstrip('/') == path.rstrip('/'):
        return None
    return twins[path] + (f'?{parts.query}' if parts.query else '') + (f'#{parts.fragment}' if parts.fragment else '')


def readdress(change, block):
    """Another address for every link that change() knows. The rest of the tag keeps its bytes."""
    def link(m):
        return HREF.sub(lambda h: escape(change(unescape(h[0])) or unescape(h[0]), quote=True), m[0], count=1)
    return LINK.sub(link, block)


def back_to_english(sealed, block):
    """{own address: [English address, which of the links to this address had it]}, counted from 0 in reading order."""
    seen = Counter()

    def change(href):
        seen[href] += 1
        english, places = sealed.get(href, (None, ()))
        return english if seen[href] - 1 in places else None
    return readdress(change, block)


def unmark(twins, block):
    """A menu says "in English" only where that is true."""
    def link(m):
        plain = f'<a{REMARK.sub("", m[1])}>{m[2]}</a>'
        href = HREF.search(plain)
        own = href and own_address(twins, unescape(href[0]))
        return HREF.sub(lambda _: escape(own, quote=True), plain, count=1) if own else m[0]
    return MARKED.sub(link, block)


def links(twins, text):
    text = within(HEADER, text, lambda block: unmark(twins, block))
    for part in (HEADER, MAIN):
        text = within(part, text, lambda block: readdress(lambda href: own_address(twins, href), block))
    return text


def words_of_today(root, name):
    """{name of the message: repaired words}. An English address has no language in front."""
    if (Path(root) / 'locales' / name.split('/')[0]).is_dir():
        return catalog(root, WORDS.format(name.split('/')[0])).get(name, {})
    return {key.removeprefix(name + '.'): text for key, text in catalog(root, ENGLISH).get('copy', {}).items() if key.startswith(name + '.')}


def steps(change, text):
    """Another address for every step of the structured path that change() knows."""
    step = lambda m: m[1] + (change(m[2]) or m[2]) + m[3]
    return DATA.sub(lambda m: m[1] + STEP.sub(step, m[2]) + m[3] if 'BreadcrumbList' in m[2] else m[0], text)


def as_data(words):
    """Words as they stand between the quotes of structured data."""
    return json.dumps(words, ensure_ascii=False).replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')


def headline(text, sealed, back=False):
    """The English headline that a sealed page has in its structured data becomes its visible heading, or back."""
    if not sealed or not sealed.get('headline'):
        return text
    heading = ' '.join(unescape(re.sub(r'<[^>]+>', '', HEADING.search(text)[1])).split())
    before, after = as_data(sealed['headline']), as_data(heading)
    if back:
        before, after = after, before
    return DATA.sub(lambda m: m[1] + m[2].replace(f'"headline": {before}', f'"headline": {after}') + m[3], text)


def pairs(root, name):
    """[(name of the message, sealed words, repaired words)] as they stand in the page."""
    new = words_of_today(root, name)
    old = record(root)['pages'].get(name, {}).get('words', {})
    if set(new) != set(old):
        raise ValueError(f'Page repairs: {name} has other names in {RECORD} than in its language: {sorted(set(new) ^ set(old))}')
    def token(key, value):
        text = escape(value, quote=False)
        # A visible filename also occurs in the link to the full picture.
        # Limit the repair and its inverse to the credit, never the URL.
        return f'<code>{text}</code>' if key.startswith('code.') else text

    return [(key, token(key, old[key]), token(key, new[key])) for key in old]


def notes(root, name):
    """Links of the main part that lose the remark "in English", because they now open the reader's own page.

    They hold markup and no new words. A verse that waits for a native reader gives way to a comment in the same way:
    docs/arabic-library-sources.md.
    """
    return [(f'note {i}', before, after) for i, (before, after) in enumerate(record(root)['pages'].get(name, {}).get('notes', []), 1)]


def exchange(name, changes, text):
    """A message that is neither there nor repaired yet stops the build, and so does one that could not be restored."""
    for key, before, after in changes:
        if before in text:
            if after in text.replace(before, ''):
                raise ValueError(f'Page repairs: {name} says "{after[:60]}" twice, so it could not be restored ({key})')
            text = text.replace(before, after)
        elif after not in text:
            raise ValueError(f'Page repairs: {name} no longer says "{before[:60]}" ({key})')
    return text


def words(root, name, text):
    lang = name.split('/')[0]
    changes = [(key, names(root, lang, before), after) for key, before, after in pairs(root, name)]
    text = within(MAIN, text, lambda block: exchange(name, notes(root, name), block))
    return beside_menu(text, lambda rest: exchange(name, changes, rest))


def sealed_words(root, name, text):
    """words() backwards."""
    for _, before, after in pairs(root, name):
        text = beside_menu(text, lambda rest: rest.replace(after, before))
    for _, before, after in notes(root, name):
        text = within(MAIN, text, lambda block: block.replace(after, before))
    return text


@lru_cache
def seals(root):
    """{page: 'main' or 'page'}: what a hash covers, the main part or every byte."""
    found, load = {}, lambda name: catalog(root, name)
    for name in ('history', 'travel', 'prayer', 'veronica', 'rosary-guide', 'eucharistic'):
        data = load(f'locales/{name}-equivalence.json')
        for group in ({'variants': data.get('variants', {})}, *data.get('groups', {}).values()):
            for variant in group['variants'].values():
                found[variant['file']] = 'page' if group.get('evidenceSchema') else 'main'
    for family in load('locales/secret-prayer-technical-pairing.json').get('families', {}).values():
        found.update({variant['file']: 'main' for variant in family['variants'].values()})
    for slug, book in load('locales/rosary-books-pairing.json').get('books', {}).items():
        found.update({f'{code}/{slug}.html': 'main' for code in book['variants']})
    if load('locales/movie-equivalence.json'):
        found['ar/saint-charbel-movie.html'] = 'main'
    from i18n.seo_continuations import ALLOWED_PATHS
    whole = {*ALLOWED_PATHS, *load('scripts/qa/fixtures/travel-authored-heads-f6e0d947.json').get('files', {})}
    found.update({name: 'page' for name in whole})
    return {name.removesuffix('.html').removesuffix('/index'): kind for name, kind in found.items() if '/' in name}


def public_form_markup(raw, name, *, restore=False):
    """Restore only the reviewed tags and the position of the subscription actions."""
    if name not in ('feedback', 'ar/feedback', 'daily-prayer', 'daily-prayer-result'):
        return raw
    binary = isinstance(raw, (bytes, bytearray))
    text = raw.decode('utf-8') if binary else raw
    prefix = '/' if name == 'ar/feedback' else ''
    defer = ' defer' if name == 'daily-prayer' else ''
    versions = [] if name == 'daily-prayer-result' else [('testimony-client.js', '20260923-1')]
    if name == 'daily-prayer-result':
        actions = '      <article class="card form-card dp-rise dp-d3">\n        <div id="result-actions" class="cta-row">'
        before = '</p>\n    </section>\n\n    <section class="section">\n' + actions
        after = '</p>\n' + actions
        text = text.replace(after, before) if restore else text.replace(before, after)
    if name != 'daily-prayer':
        # A feedback source or subscription token must not travel to the next page.
        if name == 'ar/feedback':
            policy = '<meta content="origin" name="referrer"/>\n'
            before = '<script defer="" src="/analytics-init.js"></script>'
        else:
            referrer = 'no-referrer' if name == 'daily-prayer-result' else 'origin'
            policy = f'<meta name="referrer" content="{referrer}" />\n  '
            before = '<script defer src="/analytics-init.js"></script>'
        after = policy + before.replace('analytics-init.js"', 'analytics-init.js?v=20261228-1"')
        text = text.replace(after, before) if restore else text.replace(before, after)
        if name.endswith('feedback'):
            versions.append(('feedback.js', '20261007-1'))
    for file, original in versions:
        tag = f'<script{defer} src="{prefix}{file}?v={{}}"></script>'
        before, after = tag.format(original), tag.format('20261228-1')
        text = text.replace(after, before) if restore else text.replace(before, after)
    return text.encode('utf-8') if binary else text


def apply(root, registry, text):
    """One finished page with its repairs. English pages and pages without an address pass unchanged, except for their ways."""
    from i18n import english_links, french_lines, page_pictures, thai_lines, ways
    from i18n.page_mirror import twin_routes
    lang = LANGUAGE.search(text)
    if not lang or lang[1] == registry['defaultLocale'] or lang[1] not in registry['locales']:
        return ways.finish(root, text)
    text = ways.strip(text, root)
    root, name, text = Path(root), page_name(text), english_links.unsign(page_pictures.take(text))  # A page from the disk has the signs and the picture of the last build.
    text = french_lines.plain(text) if lang[1] == 'fr' else text
    prepared = menu(root, lang[1], names(root, lang[1], text))
    sealed = record(root)['pages'].get(name) if name else None
    # Shelf notes and the Hindi travel header restore a sealed /stories link.
    # Twin routing would rewrite that href first and leave the English qualifier,
    # so those exact pairs have to land before links().
    if name and notes(root, name):
        prepared = within(MAIN, prepared, lambda block: exchange(name, notes(root, name), block))
    if sealed and sealed.get('shelfHeader'):
        before, after = sealed['shelfHeader']
        if before in prepared:
            prepared = prepared.replace(before, after, 1)
        elif after not in prepared:
            raise ValueError(f'Page repairs: {name} lost its recorded stories shelf header')
    done = links(twin_routes(registry, lang[1]), prepared)
    done = words(root, name, done) if name else done
    done = headline(steps(lambda address: own_address(twin_routes(registry, lang[1]), address), done), sealed)
    if lang[1] == 'th':
        done = thai_lines.mark(root, done)
    if lang[1] == 'fr':
        done = french_lines.mark(done)
    done = english_links.sign(root, registry, done)  # Every other link leads to a page of the language by now.
    done = page_pictures.add(root, lang[1], name, done)
    done = public_form_markup(done, name)
    done = ways.finish(root, done)
    kind = seals(root).get(name) if done != text else None
    if kind:
        part = (lambda page: MAIN.search(page)[0]) if kind == 'main' else (lambda page: page)
        # A page comes as it was sealed, except for words that its catalog has already, or repaired from the disk.
        sealed_view = sealed_words(root, name, text)
        allowed = {part(sealed_view), part(restore(text, root))}
        # Travel pages can arrive already routed to the locale shelf. restore()
        # then puts the reviewed /stories English mark back, so the seal also
        # accepts that same finite menuLinks inverse of the sealed words.
        if sealed and sealed.get('menuLinks'):
            allowed.add(part(restore_menu_links(sealed_view, root, lang[1], sealed)))
        if part(restore(done, root)) not in allowed:
            raise ValueError(f'Page repairs: {name} is sealed and changed in a way that {RECORD} does not know. '
                             f'If the change is right, run python3 {MODULE} --record')
    return done


def restore_menu_links(text, root, lang, sealed):
    """Put recorded header destinations back, each with the remark "in English" that it had.

    Only these links get a remark. One that another link has lost must stay lost, or the seal could not see it.
    """
    from i18n.encyclopedia_nav import mark_english_nav_hrefs, nav_frozen
    back, frozen = sealed['menuLinks'], nav_frozen(text, lang)

    def link(m):
        tag = LINK.match(m[0])
        href = tag and HREF.search(tag[0])
        if not href or unescape(href[0]) not in back:
            return m[0]
        whole = HREF.sub(lambda _: escape(back[unescape(href[0])], quote=True), m[0], count=1)
        return whole if frozen else mark_english_nav_hrefs(f'<header>{whole}</header>', Path(root), lang)[len('<header>'):-len('</header>')]
    return within(HEADER, text, lambda block: ANCHOR.sub(link, block))


def restore(raw, root=ROOT):
    """The page as it was sealed: apply() backwards. Pages without a record only lose their ways, their signs and the marks of thai_lines.py."""
    from i18n import english_links, french_lines, page_pictures, thai_lines, ways
    binary = isinstance(raw, (bytes, bytearray))
    text = thai_lines.plain(english_links.unsign(page_pictures.take(ways.strip(raw.decode('utf-8') if binary else raw, root))))
    lang = LANGUAGE.search(text)
    text = french_lines.plain(text) if lang and lang[1] == 'fr' else text
    name = page_name(text)
    text = public_form_markup(text, name, restore=True)
    sealed = record(root)['pages'].get(name)
    if not sealed:
        return text.encode('utf-8') if binary else text
    lang = name.split('/')[0]
    text = headline(text, sealed, back=True)  # First, while the heading still has its repaired words.
    if sealed.get('steps'):
        text = steps(sealed['steps'].get, text)
    text = sealed_words(root, name, text)
    if sealed.get('links'):
        text = within(MAIN, text, lambda block: back_to_english(sealed['links'], block))
    if sealed.get('menuLinks'):
        text = restore_menu_links(text, root, lang, sealed)
    if sealed.get('menu'):
        table = menu_table(root, lang)
        text = within(HEADER, text, lambda block: rename({table[key][1]: old for key, old in sealed['menu'].items()}, block))
    if 'names' in sealed:
        text = sealed_names(root, lang, sealed['names'], text)
    if sealed.get('shelfHeader'):
        before, after = sealed['shelfHeader']
        if after in text:
            text = text.replace(after, before, 1)
        elif before not in text:
            raise ValueError('Page repairs: stories shelf header cannot be restored on ' + name)
    return text.encode('utf-8') if binary else text


def sealed_english(root, file, raw):
    """An English page with its sealed words. Every page without a record passes unchanged, byte for byte."""
    from i18n import page_pictures
    raw = page_pictures.take(raw)
    raw = public_form_markup(raw, file.removesuffix('.html'), restore=True)
    if file == 'submit-testimony.html':
        from i18n.letter_form import restore_english
        raw = restore_english(root, raw)
    return restore(raw, root) if file.removesuffix('.html') in record(root)['pages'] else raw


def difference(root, registry, text):
    """What restore() has to know about a sealed page: its older menu words, the English addresses it had, its names."""
    from i18n.page_mirror import twin_routes
    lang = LANGUAGE.search(text)[1]
    table, twins, found = menu_words(root, lang, page_name(text)), twin_routes(registry, lang), {}
    keys = {own: key for key, (_, own) in menu_table(root, lang).items()}
    name = page_name(text)
    if seals(root)[name] == 'page':
        header = HEADER.search(text)[0]
        found['menu'] = {keys[table[old]]: old for old in (unescape(m[3]) for m in LABEL.finditer(header)) if old in table}
        found['menuLinks'] = {own_address(twins, href): href for href in addresses(MARKED, header) if own_address(twins, href)}
    # The builder leads to the shelf of the language before a page comes here. Every sealed page still said /stories.
    shelf, header = twins.get('/stories'), HEADER.search(text)
    if shelf and header and shelf in addresses(LINK, header[0]):
        found.setdefault('menuLinks', {})[shelf] = '/stories'
    seen, found['links'] = Counter(), {}
    for href in addresses(LINK, MAIN.search(text)[0]):
        href = '/stories' if href == shelf else href
        own = own_address(twins, href) or href
        if own != href:
            found['links'].setdefault(own, [href, []])[1].append(seen[own])
        seen[own] += 1
    found['steps'] = english_steps(twins, text)
    found = {kind: values for kind, values in found.items() if values}
    part = MAIN.search(text)[0] if seals(root)[name] == 'main' else text
    if usual_names(root, lang, part) != names(root, lang, part):
        found['names'] = other_names(root, lang, part)
    return found


def english_steps(twins, text):
    """{own address: the English one that a step of the structured path had}"""
    found = {}
    steps(lambda address: found.update({own_address(twins, address): address}) if own_address(twins, address) else None, text)
    return found


def addresses(pattern, block):
    found = (HREF.search(m[0]) for m in pattern.finditer(block))
    return [unescape(href[0]) for href in found if href]


WRITTEN = {'words', 'notes', 'shelfHeader', 'headline'}  # What people have written into the record. The rest is found by looking at the pages.


def write_record(root):
    """Render every page, look at the sealed ones and write page_repairs.json anew. Words, notes and a shelf header stay as they are."""
    import importlib.util
    import sys
    sys.path.insert(0, str(root / 'scripts'))
    from i18n import generated_postprocess
    spec = importlib.util.spec_from_file_location('build_international', root / 'scripts/build-international.py')
    builder = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(builder)
    pages = {}

    class Rendered(Exception):
        """The pages are there. Their seals are not looked at."""

    def keep(_, registry, __, result):
        pages.update(result)
        pages[None] = registry
        raise Rendered

    generated_postprocess.postprocess_outputs = keep
    try:
        builder.outputs(root)
    except Rendered:
        pass
    registry, data = pages.pop(None), record(root)
    new = entries(root, registry, data, pages)
    data = {**data, 'pages': {**{name: entry for name, entry in data['pages'].items() if name not in new and set(entry) <= WRITTEN}, **new}}
    (root / RECORD).write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
    print(f'{RECORD}: {len(data["pages"])} sealed pages with repairs')


def entries(root, registry, data, pages):
    """{sealed page: what the record has to know about it}, for pages as the builder gives them."""
    from i18n.english_links import unsign
    from i18n.page_mirror import twin_routes
    new = {}
    for path, text in sorted(pages.items()):
        name, text = page_name(text) if path.suffix == '.html' else '', unsign(text)  # Some pages come from the disk, signs and all.
        if name in seals(root):
            known = {kind: values for kind, values in data['pages'].get(name, {}).items() if kind in WRITTEN}
            entry = {**known, **difference(root, registry, text)}
            # citation_amendment.py restores older versions of a page as well. A phrase that only they have stays.
            phrases = dict.fromkeys([*data['pages'].get(name, {}).get('names', []), *entry.get('names', [])])
            if phrases:
                entry['names'] = list(phrases)
            if 'shelfHeader' in known:  # This pair already holds the whole link to the shelf (hi/travel).
                entry.get('menuLinks', {}).pop(own_address(twin_routes(registry, name.split('/')[0]), '/stories'), None)
                entry = {kind: values for kind, values in entry.items() if values}
            if entry:
                new[name] = entry
        elif name and LANGUAGE.search(text)[1] in registry['locales'] and LANGUAGE.search(text)[1] != registry['defaultLocale']:
            # No seal, but other proofs look at whole pages. They get the older path back too.
            found = english_steps(twin_routes(registry, LANGUAGE.search(text)[1]), text)
            if found:
                new[name] = {**{kind: values for kind, values in data['pages'].get(name, {}).items() if kind in WRITTEN}, 'steps': found}
    return new


if __name__ == '__main__':
    import sys
    if sys.argv[1:] != ['--record']:
        raise SystemExit(__doc__ + '\nUsage: python3 ' + MODULE + ' --record')
    sys.path.insert(0, str(ROOT / 'scripts'))
    write_record(ROOT)
