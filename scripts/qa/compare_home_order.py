#!/usr/bin/env python3
"""Is anything lost? Compares the twelve homepages with the pages of an older commit.

python3 scripts/qa/compare_home_order.py [commit] [language ...]

Links, addresses inside the page, pictures, headings, words, structured data and head tags are compared one by one.
Every difference is printed with its reason. A difference without a reason ends the run with an error.
The reasons below belong to the new order of December 25, 2026. The default commit is the last page in the old order.
"""
from collections import Counter
from datetime import date
import json
from pathlib import Path
import re
import subprocess
import sys

from bs4 import BeautifulSoup, Comment
from urllib.parse import urljoin, urlsplit

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.english_links import words_of  # noqa: E402
from i18n.home_order import SENTENCES  # noqa: E402
from i18n.last_change import MESSAGE, words as date_words  # noqa: E402
from i18n.prayer_need import link as need_link  # noqa: E402

BASE = '8b2d1450'
LANGS = ('en', 'ar', 'fr', 'es', 'pt', 'it', 'de', 'pl', 'ru', 'hi', 'th', 'zh-Hans')
# Parts of the old page that left it, with the approval of the owner.
LEFT = {
    '.hero-grid': '"At a Glance" left the page: it repeated "Meet him"',
    '.section:has(> .grid-2 > .explore-card)': '"What You Can Explore" left the page: five cards without a link',
    '[data-christmas-week-home]': 'the Christmas week card left the page: the week ended on December 24',
    '.home-gallery-photo': "the gallery card shows the owner's picture once, with its full caption, instead of twice",
}
KEYS = (  # Catalog messages whose words changed on purpose.
    ('home.home-cinematic-hero.saint-charbel-the-hermit', 'the title uses the name of the language'),
    ('home.home-cinematic-hero.prayers-miracles-his-story', 'the Arabic sentence is Arabic now'),
    ('home.start-here-who-was-saint.', 'still English: the wording is now that of the English page'),
    ('home.key-facts.december-24-1898', 'still English: the wording is now that of the English page'),
    ('home.latest-news.', 'the same words already had a translation on the page'),
    ('home.the-saint-charbel-medal.travel', 'the same word already had a translation in the menu'),
)
ARROWS = str.maketrans('→↗', '←↖')


def show(commit, path):
    return subprocess.run(['git', '-C', str(ROOT), 'show', f'{commit}:{path}'], capture_output=True, check=True).stdout.decode()


def name(lang):
    return 'index.html' if lang == 'en' else f'{lang}/index.html'


def norm(text):
    return ' '.join(str(text).split())


def href(value):
    return urljoin('/', value)


def spoken(node):
    """Every word of a part: text, and the labels that are read aloud."""
    found = Counter()
    for text in node.find_all(string=True):
        if not isinstance(text, Comment) and text.parent.name not in ('script', 'style') and norm(text):
            found[norm(text)] += 1
    for tag in [node, *node.find_all(True)]:
        for attribute in ('alt', 'aria-label', 'placeholder', 'title'):
            if norm(tag.get(attribute, '')):
                found[norm(tag[attribute])] += 1
    return found


def facts(page):
    soup = BeautifulSoup(page, 'html.parser')
    head = soup.head
    return soup, {
        'link': Counter(href(a['href']) for a in soup.select('a[href]')),
        'id': Counter(tag['id'] for tag in soup.select('body [id]')),
        'picture': Counter(href(i['src']) for i in soup.select('body img[src]')),
        'heading': Counter(norm(h.get_text(' ')) for h in soup.select('h1, h2, h3, h4')),
        'words': spoken(soup.body),
        'structured data': Counter(norm(s.string) for s in soup.select('script[type="application/ld+json"]')),
        'head': Counter([str(head.title)] + [str(t) for t in head.select('meta, link')]),
        'head script': Counter(s.get('src') or norm(s.string)[:60] for s in head.select('script:not([type="application/json"])')),
    }


def catalogs(lang, commit):
    path = f'locales/{lang}/home-copy.json'
    return json.loads(show(commit, path)), json.loads((ROOT / path).read_text(encoding='utf-8'))


def fragments(text):
    """The pieces of a message as they stand on the page: a named link cuts the sentence."""
    return [norm(part) for part in re.split(r'\{/?[a-z]+\}', text) if norm(part)]


def reasons(lang, before, commit, spoken_now):
    """kind -> {value: reason} for what may go and what may come."""
    gone, new = {}, {}
    old, now = catalogs(lang, commit)
    for selector, reason in LEFT.items():
        for part in before.select(selector):
            gone.update({text: reason for text in spoken(part)})
            gone.update({norm(h.get_text(' ')): reason for h in part.select('h2, h3')})
    band = before.select_one('.home-intro-band')
    gone[band['aria-label']] = 'the part is named by its own heading now'
    gone[band.select_one('.home-portrait img')['alt']] = gone.get(band.select_one('.home-portrait img')['alt'], '')
    portrait = before.select_one('.home-portrait a')
    # The footer: one sentence, now with the real date.
    closing = next(k for k in old if k.startswith('home.footer.last-updated-'))
    gone[old[closing]] = 'the fixed old date'
    for text in now[MESSAGE].split('{date}'):
        new[norm(text)] = 'the sentence around the real date'
    new['date'] = 'the real date of the last change'
    for key, value in old.items():
        if now.get(key, value) == value:
            continue
        reason = next((why for start, why in KEYS if key.startswith(start)), None)
        if lang == 'ar' and value.translate(ARROWS) == now[key]:
            reason = 'the arrow points in the direction of reading'
        if reason:
            gone[norm(value)] = new[norm(now[key])] = reason
    # Every changed message still stands on the page. Its old words may go only because its new words are there.
    english, english_now = catalogs('en', commit)
    sentences = {key for key, _ in SENTENCES.values()}
    for key, text in now.items():
        parts = fragments(text)
        if text == old.get(key) or not all(part in spoken_now for part in parts):
            continue
        was_english = old.get(key) == english.get(key) or key in sentences
        reason = 'was English, is translated now' if was_english else 'the same message in better words'
        new.update({part: new.get(part) or reason for part in parts})
        if key in old:
            gone.setdefault(norm(old[key]), reason)
    # Sentences with links were many messages; each is one message now, and all of them stand on the page.
    whole = all(part in spoken_now for key in sentences for part in fragments(now[key]))
    for key, text in old.items():
        if whole and key not in now and key.startswith(('home.key-facts.', 'home.his-life-in-brief.', 'home.why-people-pray-to-saint.', 'home.frequently-asked-questio.')):
            gone.setdefault(norm(text), 'the sentence is one message now, in the words of the language')
    died = 'home.key-facts.december-24-1898-he-was-struck-ill-while-celebrating-mass-on'
    if lang not in ('en', 'zh-Hans'):
        gone[norm(old[died])] = 'still English: the wording is now that of the English page'
        new[norm(now['home.key-facts.died-text'].split('{')[0])] = 'still English: the wording is now that of the English page'
    for key in ('face-alt', 'face-caption'):
        new[norm(now['home.start-here-who-was-saint.' + key])] = 'the best-known portrait with its words, the same on every page'
    need = now['home.monthly-prayer.find-a-prayer-for-what-you-re-carrying']
    new[need] = 'the second button of the opening, in words the page already has'
    if lang in ('ar', 'de'):  # The texts of the day are shown in English there; the name of the part is translated.
        gone['Saint of the Day'] = new[now['home.footer.saint-of-the-day']] = 'the name of the part in the language of the page'
    if lang == 'ar':
        gone['→'] = new['←'] = 'the arrow points in the direction of reading'
        gone['↗'] = new['↖'] = 'the arrow points in the direction of reading'
    else:
        gone['→'] = 'an arrow of a part that left or moved'
    return gone, new, portrait


IDS = {
    'why-people-pray': 'a new address', 'today': 'a new address', 'watch-and-listen': 'a new address', 'letters': 'a new address',
    'library': 'a new address', 'key-facts': 'a new address', 'life-in-brief': 'a new address', 'questions': 'a new address',
    'sources': 'a new address',
}


def link_reason(lang, value, lost):
    path = urlsplit(value).path
    if lost:
        if path == '/saint-charbel-christmas-week':
            return LEFT['[data-christmas-week-home]'] + '; the page keeps its address and its links from the prayer pages'
        if path == '/prayer-library' and need_link(lang):
            return "the reader's own prayers page takes its place; the header still opens the English finder"
        if path == '/annaya-tour' and (ROOT / lang / 'annaya-tour.html').exists():
            return 'the tour in the language of the page takes its place'
        if lang == 'ru' and path in ('/saint-charbel-prayers', '/saint-charbel-novena', '/en/prayers'):
            return 'the Russian page takes its place'
        if path == '/en/prayers':
            return 'this link is called "novena" and opened the prayers; it opens the novena now'
        return None
    if value.endswith('#day-1'):
        return 'the gold button opens the prayer of the first day'
    if value == need_link(lang) or value.endswith('/prayer-library#find-a-prayer'):
        return 'the quiet button opens the best place of the language'
    if path == f'/{lang}/annaya-tour':
        return 'the tour in the language of the page takes the place of the English one'
    if lang == 'ru' and path in ('/ru/molitvy', '/ru/novena'):
        return 'the Russian page takes the place of the English one'
    if path.endswith(('novena', 'novene', 'neuvaine', 'nowenna')):
        return 'the link called "novena" opens the novena now'
    return None


def compare(lang, commit=BASE):
    before, old = facts(show(commit, name(lang)))
    after, new = facts((ROOT / name(lang)).read_text(encoding='utf-8'))
    may_go, may_come, portrait = reasons(lang, before, commit, new['words'])
    # A link into English carries a sign or a note behind its words. The words decide.
    letters, legend, note = words_of(ROOT, lang) if lang != 'en' else ('', '', '')
    plain = lambda value: norm(value.removesuffix(note)) if note else value
    signs = {norm(part) for part in (letters, note, *legend.split('{sign}')) if part}
    names = ' '.join(tag['aria-label'] for tag in after.select('[aria-label]'))
    said = ''.join((after.body.get_text() + names).replace(note, '').split()) if note else ''
    stamp = after.select_one('time[data-last-change]')
    report = []

    def add(kind, sign, value, reason):
        report.append((kind, sign, value, reason))

    for kind in ('structured data', 'head', 'head script'):
        for sign, values in (('-', old[kind] - new[kind]), ('+', new[kind] - old[kind])):
            for value in values:
                add(kind, sign, value, None)
    for value in sorted(set(old['link']) - set(new['link'])):
        add('link', '-', value, link_reason(lang, value, True))
    for value in sorted(set(new['link']) - set(old['link'])):
        add('link', '+', value, link_reason(lang, value, False))
    for value in sorted(set(old['id']) - set(new['id'])):
        add('id', '-', value, LEFT['[data-christmas-week-home]'] if value.startswith('christmas-week') else None)
    for value in sorted(set(new['id']) - set(old['id'])):
        add('id', '+', value, IDS.get(value))
    for value, count in new['id'].items():
        if count > max(1, old['id'][value]):
            add('id', '+', value, None)
    for value in sorted(set(old['picture']) - set(new['picture'])):
        add('picture', '-', value, None)
    for value in sorted(set(new['picture']) - set(old['picture'])):
        add('picture', '+', value, 'the best-known portrait is the face' if 'charbel-historic-photo' in value else None)
    for kind in ('heading', 'words'):
        for value, count in (old[kind] - new[kind]).items():
            still = new[kind][value]
            reason = may_go.get(value) or may_go.get(plain(value)) or None
            if reason is None and still and value in may_go:
                reason = "the owner's picture and its words stand once"
            if reason is None and still and len(value) < 4:
                reason = 'a sign of a part that left'
            if reason is None and still and value == norm(portrait.get('aria-label', '')):
                reason = "the owner's picture and its words stand once"
            if reason is None and note and ''.join(value.replace(note, '').split()) in said:
                reason = 'the words stand on the page, and the builder sets the sign for an English page'
            add(kind, '-', value, reason)
        for value in new[kind] - old[kind]:
            reason = may_come.get(value) or may_come.get(plain(value)) or ('a sign for an English page' if value in signs else None)
            if reason is None and note and value.endswith(note) and plain(value) in old['words']:
                reason = 'the name of a picture says that its page is English'
            if stamp and value == norm(stamp.get_text()):
                reason = may_come['date']
            if re.search(r'\d.* – .*\d', value):
                reason = 'the dates of the older stories, as the title of their fold'
            add(kind, '+', value, reason)
    label = date_words(json.loads((ROOT / f'locales/{lang}/home-copy.json').read_text()), date.fromisoformat(stamp['datetime'] or '2026-01-01'))
    if stamp.get_text() != label:
        add('words', '+', stamp.get_text(), None)
    return report


def main():
    names = sys.argv[1:]
    commit = names.pop(0) if names and names[0] not in LANGS else BASE
    bad = 0
    for lang in names or LANGS:
        rows = compare(lang, commit)
        print(f'\n== {lang}: {len(rows)} differences')
        for kind, sign, value, reason in rows:
            bad += reason is None
            print(f'  {kind:15} {sign} {value[:110]}  [{reason or "NOT EXPLAINED"}]')
    if bad:
        raise SystemExit(f'\n{bad} differences are not explained.')
    print('\nEvery difference has a reason. No link, address, picture or word was lost without one.')


if __name__ == '__main__':
    main()
