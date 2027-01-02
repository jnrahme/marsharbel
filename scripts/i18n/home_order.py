"""The order of the homepage, for all twelve languages.

The English page is written in today's order (src/pages/index.html). The other eleven are
rendered from an older English page. Its bytes are pinned, and it has the old order.

A plan is the markup of the page with a [[name]] wherever words, links or pictures stand.
Two plans use the same names, so the same pieces fit into either one:
  home_plans/before.txt   the old order
  home_plans/order.txt    the order of today
  home_plans/left.txt     English parts that left the page with the new order

restore() puts the English page back into the old order, byte for byte. Every older proof reads that page.
arrange() puts a translated page into the order of today.

To move a part, change order.txt and src/pages/index.html together. Neither function guesses:
a page that does not fit its plan is refused.
"""
from datetime import datetime
from functools import lru_cache
from html import escape
from pathlib import Path
import re

from bs4 import BeautifulSoup

from i18n import last_change, ways

PATH = 'index.html'
PLANS = Path(__file__).with_name('home_plans')
FILES = ('scripts/i18n/home_order.py', 'scripts/i18n/last_change.py', 'scripts/i18n/ways.py', 'scripts/i18n/film_card_recheck.py', *(f'scripts/i18n/home_plans/{name}.txt' for name in ('before', 'order', 'left')))
MARK = 'id="why-people-pray"'  # An address that only today's order has.
NAME = re.compile(r'\[\[([a-z0-9-]+)\]\]')
LEFT = re.compile(r'\[\[([a-z0-9-]+)\]\]\n(.*?)\n\[\[/\]\]\n', re.S)
THREE_LINES = re.compile(r'(?:<a class="home-news-row.*?</a>){3}', re.S)
STORY = re.compile(r'<a class="home-news-row.*?</a>', re.S)
NEWS_DATE = re.compile(r'<span class="home-news-meta">([^<]*)</span>')
TAG = re.compile(r'\{(/?)([a-z]+)\}')

# One catalog message per sentence. {name}words{/name} marks a link, so a translator sees the whole sentence.
SENTENCES = {
    'born-text': ('home.key-facts.born-text', {'place': './bekaa-kafra'}),
    'monastic-life-text': ('home.key-facts.monastic-life-text', {'history': './history'}),
    'hermitage-text': ('home.key-facts.hermitage-text', {'hermitage': './saint-charbel-hermitage'}),
    'died-text': ('home.key-facts.died-text', {'death': './how-did-saint-charbel-die'}),
    'feast-text': ('home.key-facts.feast-text', {'feast': './saint-charbel-feast-day'}),
    'life': ('home.his-life-in-brief.story', {'history': './history'}),
    'why-favors': ('home.why-people-pray-to-saint.favors', {'miracles': './saint-charbel-miracles-2026', 'register': './miracles/'}),
    'why-start': ('home.why-people-pray-to-saint.start', {
        'prayers': './saint-charbel-prayers', 'novena': './saint-charbel-novena', 'litany': './litany-of-saint-charbel',
        'chaplet': './saint-charbel-chaplet', 'oil': './saint-charbel-oil'}),
    'answer-3': ('home.frequently-asked-questio.buried', {'tomb': './saint-charbel-tomb', 'visit': './visit-annaya'}),
    'prepare-text': ('home.monthly-prayer.prepare-text', {'novena': './saint-charbel-novena'}),
}
NOVENA = ('href="./saint-charbel-novena"', 'href="./en/prayers"')  # The link in prepare-text, today and in the old order.
# The village: one spelling on the whole page today. The first card said it otherwise in the old order.
VILLAGE = {'who': ('Bekaa Kafra', 'Bkaakafra'), 'dates': ('Bekaa&nbsp;Kafra', 'Bkaakafra')}
OLDER = 'home.latest-news.older'
# Behind the living sky nobody sees the photograph of the opening. Only who sees it at once loads it in advance; the old page did so for everyone.
SEEN_AT_ONCE = ' and ((scripting:none) or (prefers-reduced-motion:reduce) or (forced-colors:active))'
HERO = re.compile(r'media="\((?:max-width:700|min-width:701)px\)(?=")')
FACE = {'face-alt': 'home.start-here-who-was-saint.face-alt', 'face-caption': 'home.start-here-who-was-saint.face-caption'}
# nav.js asks for the scenes. Asked for in advance, they stand in the first picture, and after a reload the reader sees his place and no other. The old page had no such lines.
SCENES = '''  <link rel="preload" href="/vigil.js?v=3" as="script" fetchpriority="low" />
  <link rel="preload" href="/vigil.css?v=2" as="style" fetchpriority="low" />
'''
STYLES = re.compile(r'<link [^<]*monthly-prayer\.css[^<]*>\n')

# English only: the direct answer to "Mar Charbel" (owner queue, Dec 26). The other eleven pages
# and every pin read the page without it, until reviewed translations exist.
ANSWER_SUB = (
    '<p class="home-hero-sub reveal">The hermit of Annaya. His life, miracles, prayers and story, free and in one place. Start with nine days.</p>',
    '<p class="home-hero-sub reveal">Mar Charbel is Saint Charbel Makhlouf (1828-1898), the Maronite hermit of Annaya, Lebanon. His life, miracles and prayers are here, free. Start with nine days.</p>',
)
ANSWER_AFTER = '        <p>Yes. Charbel and Sharbel are two spellings of the same name, from Arabic.</p>\n'
ANSWER_FAQ = (
    '        <h3>What does "Mar" mean in Mar Charbel?</h3>\n'
    '        <p>Mar is a Syriac word that means "my lord". It is used as a title for saints and bishops, so Mar Charbel means Saint Charbel.</p>\n'
)


def with_answer(page):
    """The inverse of without_answer, for a page rebuilt from its plan."""
    old, new = ANSWER_SUB
    if page.count(old) != 1 or page.count(ANSWER_AFTER) != 1:
        raise ValueError('Home order: no place for the Mar answer')
    return page.replace(old, new).replace(ANSWER_AFTER, ANSWER_AFTER + ANSWER_FAQ)


def without_answer(page):
    """The English page without the Mar answer line and FAQ. Both or neither, exactly once."""
    old, new = ANSWER_SUB
    if new not in page and ANSWER_FAQ not in page:
        return page
    if page.count(new) != 1 or page.count(ANSWER_FAQ) != 1 or page.count(ANSWER_AFTER + ANSWER_FAQ) != 1:
        raise ValueError('Home order: changed or incomplete Mar answer')
    return page.replace(new, old).replace(ANSWER_FAQ, '')


@lru_cache
def plan(name):
    """[markup, name, markup, name, ..., markup] as written, for the English page."""
    return tuple(NAME.split((PLANS / f'{name}.txt').read_text(encoding='utf-8').rstrip('\n')))


@lru_cache
def rendered_plan(name):
    """The same plan as BeautifulSoup writes it, for the translated pages."""
    text = (PLANS / f'{name}.txt').read_text(encoding='utf-8').rstrip('\n')
    from i18n.daily_prayer_link import strip_doors  # The pinned English page has a plain list where the picture doors are.
    text = str(BeautifulSoup(strip_doors(PATH, text), 'html.parser'))
    # BeautifulSoup shortens the space between two tags to one line break. Beside a name it cannot know that, so it is done here.
    text = re.sub(r'\n\s*(?=\[\[)', '\n', text)
    return tuple(NAME.split(re.sub(r'(?<=\]\])(?:\s{2,}|\n)(?=<)', '', text)))


def cut(plan, page):
    """The pieces of a page. Everything between them must be the markup of the plan, exactly."""
    page = without_answer(page)
    if not page.startswith(plan[0]):
        raise ValueError('Home order: the page does not begin like its plan')
    pieces, at = {}, len(plan[0])
    for name, markup in zip(plan[1::2], plan[2::2]):
        if name == 'news-lines':
            lines = THREE_LINES.match(page, at)
            end = lines.end() if lines else -1
        else:
            end = page.find(markup, at) if markup else len(page)
        if end < 0 or not page.startswith(markup, end):
            raise ValueError(f'Home order: the markup after [[{name}]] is not the markup of the plan')
        if pieces.setdefault(name, page[at:end]) != page[at:end]:
            raise ValueError(f'Home order: [[{name}]] stands twice, with different words')
        at = end + len(markup)
    if at != len(page):
        raise ValueError('Home order: the page goes on after its plan')
    return pieces


def fill(plan, pieces):
    missing = sorted(set(plan[1::2]) - set(pieces))
    if missing:
        raise ValueError(f'Home order: no piece for {missing}')
    return plan[0] + ''.join(pieces[name] + markup for name, markup in zip(plan[1::2], plan[2::2]))


def left():
    """The English parts that are no longer on the page."""
    from i18n.christmas_home_continuation import INSERT
    pieces = dict(LEFT.findall((PLANS / 'left.txt').read_text(encoding='utf-8')))
    return {**pieces, 'christmas-week': INSERT.decode()}


def in_order(raw):
    return (MARK.encode() if isinstance(raw, (bytes, bytearray)) else MARK) in raw


def restore(path, raw):
    """The English homepage in the old order. Any other page, and a page still in the old order, passes unchanged."""
    if path != PATH or not in_order(raw):
        return raw
    binary = isinstance(raw, (bytes, bytearray))
    pieces = cut(plan('order'), raw.decode() if binary else raw)
    pieces['top'] = pieces['top'].replace(SEEN_AT_ONCE, '')
    # The pinned draft editor predates the browser history privacy setting.
    from i18n.letter_form import storage_attribute
    if '/letter-draft.js' in pieces['letter-form']:
        current = '<script src="./home-letter.js?v=20261228-1" defer></script>'
        if pieces['end'].count(current) != 1:
            raise ValueError('Home order: missing or changed letter script')
        pieces['end'] = pieces['end'].replace(current, '<script src="./home-letter.js?v=20260925-1" defer></script>')
    pieces['letter-form'] = pieces['letter-form'].replace(
        '<form id="home-letter-form" autocomplete="off"', '<form id="home-letter-form"', 1).replace(
        '<textarea id="home-letter-draft" autocomplete="off" readonly', '<textarea id="home-letter-draft"', 1).replace(
        '        <script src="/letter-draft.js"' + storage_attribute() + ' defer></script>\n', '', 1)
    page = fill(plan('before'), {**left(), **pieces, 'news-older': desk_order(pieces), 'prepare-text': pieces['prepare-text'].replace(*NOVENA),
                                 **{name: pieces[name].replace(*spellings) for name, spellings in VILLAGE.items()}})
    # Keep the exact pairs used by historical English inputs. Leave duplicates and unknown URLs alone.
    older = SCENES.replace('vigil.css?v=2', 'vigil.css?v=1')
    for tag in (SCENES, older.replace('vigil.js?v=3', 'vigil.js?v=2'), older.replace('vigil.js?v=3', 'vigil.js?v=1')):
        if tag in page:
            page = page.replace(tag, '', 1)
            break
    return page.encode() if binary else page


def without_film(root, raw):
    """The English homepage without its latest film, which the other languages do not have. Same order, same rest."""
    from i18n.charbel_files_latest_home import preimage
    if not in_order(raw):
        return preimage(PATH, raw.encode(), root).decode()
    preimage(PATH, restore(PATH, raw).encode(), root)  # The film has to be the reviewed one, in its place.
    page = fill(plan('order'), {**cut(plan('order'), raw), 'film': ''})
    return with_answer(page) if ANSWER_FAQ in raw else page


def shared(raw):
    """The English homepage without the parts that only English has: the shape of the other eleven."""
    page = raw.decode() if isinstance(raw, (bytes, bytearray)) else raw
    return fill(plan('order'), {**cut(plan('order'), page), 'film': '', 'sourcing-note': ''})


def verify_native(root, head):
    """The plans take part in every proof of the homepage, so they must be the committed ones."""
    from i18n.mb16_home_continuation import git
    from i18n.seo_continuations import require_regular_inputs
    require_regular_inputs(root, FILES)
    for name in FILES:
        if (Path(root) / name).read_bytes() != git(root, 'show', f'{head}:{name}'):
            raise ValueError('Home order: proof input differs from native HEAD ' + name)


def sentence(text, links):
    """One catalog message as HTML. Only the named links become markup; every other character is text."""
    out, at, inside, done = [], 0, None, set()
    for tag in TAG.finditer(text):
        out.append(escape(text[at:tag.start()], quote=False))
        at = tag.end()
        closing, name = tag.groups()
        if closing and inside == name:
            out.append('</a>')
            inside = None
        elif not closing and not inside and name in links and name not in done:
            out.append(f'<a href="{links[name]}">')
            inside = name
            done.add(name)
        else:
            raise ValueError(f'Home order: unexpected {tag[0]} in "{text[:60]}"')
    if inside or done != set(links):
        raise ValueError(f'Home order: links differ in "{text[:60]}"')
    return ''.join(out) + escape(text[at:], quote=False)


def older_news(english, rows, copy):
    """The fold of the older stories: newest first, its title with the first and the last day.

    The pinned page has these stories in the order of the news desk. The page keeps that order as numbers,
    so restore() can put them back.
    """
    days = [datetime.strptime(day, '%B %d, %Y') for day in NEWS_DATE.findall(english)]
    words, stories = NEWS_DATE.findall(rows), STORY.findall(rows)
    if not days or not len(days) == len(words) == len(stories) or ''.join(stories) != rows.strip():
        raise ValueError('Home order: a folded story has no date')
    order = sorted(range(len(days)), key=lambda i: days[i], reverse=True)
    values = {'first': words[order[-1]], 'last': words[order[0]]}
    return {'news-older': ''.join(stories[i] for i in order), 'news-older-order': ' '.join(str(i + 1) for i in order),
            'news-older-title': re.sub(r'\{(first|last)\}', lambda m: values[m[1]], escape(copy[OLDER], quote=False))}


def desk_order(pieces):
    """The older stories in the order of the news desk."""
    stories, numbers = STORY.findall(pieces['news-older']), pieces['news-older-order'].split()
    if sorted(numbers) != sorted(str(i + 1) for i in range(len(stories))) or ''.join(stories) != pieces['news-older']:
        raise ValueError('Home order: the older stories do not fit their numbers')
    return ''.join(story for _, story in sorted(zip(map(int, numbers), stories)))


def arrange(raw, soup, copy, lang="en", root=PLANS.parents[2]):
    """A page that was rendered from the pinned English page, in the order of today.

    raw is that English page, soup the same page with the words of one language, and copy the catalog
    of the language.
    """
    before = rendered_plan('before')
    english = cut(before, str(BeautifulSoup(raw, 'html.parser')))
    pieces = cut(before, str(soup))
    for name, (key, links) in SENTENCES.items():
        pieces[name] = sentence(copy[key], links)
    for name, key in FACE.items():
        pieces[name] = escape(copy[key])
    pieces['top'] = STYLES.sub(lambda m: m[0] + str(BeautifulSoup(SCENES, 'html.parser')).strip() + '\n', pieces['top'])
    pieces.update(older_news(english['news-older'], pieces['news-older'], copy))
    from i18n.catalog import read_json
    sponsor = read_json(root / f'locales/{lang}/sponsors-copy.json')['copy']
    for key in ('role', 'heading', 'footer'):
        pieces['sponsor-' + key] = escape(sponsor[key])
    pieces['sponsor-summary'] = escape(sponsor['aiswarm.summary'])
    pieces['sponsor-visit'] = escape(sponsor['aiswarm.visit'])
    pieces['sponsor-logo'] = escape(sponsor['logoAlt'])
    pieces['sponsor-route'] = read_json(root / 'locales/registry.json')['sponsorRoutes'][lang]
    pieces['last-change'] = last_change.sentence(copy)
    names = ways.words(root, lang)  # The two doors under the opening have the names that both places have everywhere.
    pieces.update({f'ways-{piece}': escape(names[piece], quote=False) for piece in ('prayer', 'library', 'angels')})
    pieces['top'] = HERO.sub(lambda m: m[0] + SEEN_AT_ONCE, pieces['top'])
    page = BeautifulSoup(fill(rendered_plan('order'), pieces), 'html.parser')
    page.select_one('#home-letter-form')['autocomplete'] = 'off'
    editor = page.select_one('#home-letter-draft')
    editor['autocomplete'] = 'off'
    editor['readonly'] = ''
    script = page.new_tag('script', src='/letter-draft.js', defer='')
    script['data-storage-error'] = copy['home.runtime.letter.storageError']
    editor.insert_after(script)
    page.select_one('script[src$="home-letter.js?v=20260925-1"]')['src'] = '/home-letter.js?v=20261228-1'
    return page
