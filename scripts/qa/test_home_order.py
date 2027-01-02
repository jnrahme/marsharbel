"""The homepage order works in both directions, and the date at its foot is the date of the last change."""
import json
from pathlib import Path
import re
import sys
import os
import unittest
from unittest import mock
from urllib.parse import urljoin, urlsplit

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n import english_links, home_order, last_change, prayer_need
from i18n.home_order import PATH, arrange, cut, fill, plan, restore, sentence
from i18n.keyed_master import apply_keyed_master
from i18n.page_mirror import twin_routes

LOCALES = json.loads((ROOT / 'locales/registry.json').read_text())['homepageMirrors']['renderLocales']
copy_of = lambda lang: json.loads((ROOT / f'locales/{lang}/home-copy.json').read_text())
english_note = lambda lang: json.loads((ROOT / f'locales/{lang}/encyclopedia-trail.json').read_text())['englishQualifier']  # "(en anglais)"
FOLDS = ('key-facts', 'life-in-brief', 'questions', 'sources')


def own_page(link, lang):
    """A link of this site, relative or absolute, to a page under this language."""
    href = urlsplit(link)
    return href.netloc in ('', 'marsharbel.com', 'www.marsharbel.com') and href.path.rstrip('/').startswith(f'/{lang}/')


class SourceWords(unittest.TestCase):
    def test_the_builder_reads_the_words_of_the_homepage_catalog(self):
        # build-pages.mjs reads catalogs with a 'copy' level. GitHub builds every page with the builder of the live version
        # too, and both must agree. So the source page takes these sentences from a small ordinary catalog.
        words = json.loads((ROOT / 'locales/en/homepage-copy.json').read_text())['copy']
        home = json.loads((ROOT / 'locales/en/home-copy.json').read_text())
        self.assertEqual(words['face.alt'], home['home.start-here-who-was-saint.face-alt'])
        self.assertEqual(words['letter.storageError'], home['home.runtime.letter.storageError'])
        self.assertEqual(words['face.caption'], home['home.start-here-who-was-saint.face-caption'])
        self.assertEqual(words['last-change.before'] + '{date}' + words['last-change.after'], home['home.footer.last-change'])


class BothDirections(unittest.TestCase):
    def setUp(self):
        self.page = (ROOT / PATH).read_text()
        self.old = restore(PATH, self.page)

    def test_english_only_answer_is_all_or_nothing(self):
        old, new = home_order.ANSWER_SUB
        self.assertIn(new, self.page)
        self.assertIn(home_order.ANSWER_FAQ, self.page)
        self.assertNotIn(new, self.old)
        self.assertNotIn(home_order.ANSWER_FAQ, self.old)
        for broken in (self.page.replace(new, old), self.page.replace(home_order.ANSWER_FAQ, ''), self.page + home_order.ANSWER_FAQ):
            with self.assertRaisesRegex(ValueError, 'Mar answer'):
                home_order.without_answer(broken)

    def test_english_only_question_is_pinned_after_the_sharbel_answer(self):
        bare = self.page.replace(home_order.ANSWER_FAQ, '')
        for moved in (home_order.ANSWER_FAQ + bare,
                      bare.replace('</body>', home_order.ANSWER_FAQ + '</body>')):
            self.assertEqual(moved.count(home_order.ANSWER_FAQ), 1)
            with self.assertRaisesRegex(ValueError, 'Mar answer'):
                home_order.without_answer(moved)

    def test_old_order_and_back(self):
        pieces = cut(plan('order'), self.page)
        new_only = {name: pieces[name] for name in ('sponsor-summary', 'sponsor-visit', 'sponsor-logo', 'sponsor-role', 'sponsor-heading', 'sponsor-footer', 'sponsor-route', 'top', 'dates', 'life', 'face-alt', 'face-caption', 'last-change', 'news-older', 'news-older-order', 'news-older-title', 'prepare-text', 'who', 'ways-prayer', 'ways-library', 'ways-angels')}
        self.assertNotEqual(self.old, self.page)
        old_pieces = cut(plan('before'), self.old)
        self.assertNotIn('autocomplete="off"', old_pieces['letter-form'])
        from html import escape
        warning = escape(copy_of('en')['home.runtime.letter.storageError'])
        protected = old_pieces['letter-form'].replace(
            '<form id="home-letter-form"', '<form id="home-letter-form" autocomplete="off"', 1).replace(
            '<textarea id="home-letter-draft"', '<textarea id="home-letter-draft" autocomplete="off" readonly', 1).replace(
            '</textarea>', f'</textarea>\n        <script src="/letter-draft.js" data-storage-error="{warning}" defer></script>', 1)
        self.assertEqual(pieces['letter-form'], protected)
        old = '<script src="./home-letter.js?v=20260925-1" defer></script>'
        new = '<script src="./home-letter.js?v=20261228-1" defer></script>'
        self.assertEqual(old_pieces['end'].count(old), 1)
        old_pieces['end'] = old_pieces['end'].replace(old, new)
        for invalid in ('', new + new, old):
            with self.assertRaisesRegex(ValueError, 'letter script'):
                restore(PATH, self.page.replace(new, invalid))
        self.assertEqual(fill(plan('order'), {**old_pieces, **new_only, 'letter-form': protected}),
                         home_order.without_answer(self.page))
        self.assertEqual(restore(PATH, self.old), self.old, 'a page in the old order stays as it is')
        self.assertEqual(restore(PATH, self.page.encode()), self.old.encode())
        self.assertEqual(restore('ar/index.html', self.page), self.page, 'only the English homepage has plans')

    def test_old_order_is_the_pinned_page(self):
        # apply_keyed_master compares the restored bytes with the pin that is older than the new order.
        raw, _, _ = apply_keyed_master(ROOT, 'home', 'en')
        self.assertFalse(home_order.in_order(raw))
        order = ('data-christmas-week-home', 'id="latest-news"', 'id="monthly-prayer"', 'class="home-travel"', 'class="hero-grid section"')
        places = [self.old.index(mark) for mark in order]
        self.assertEqual(places, sorted(places))

    def test_the_photograph_of_the_opening_is_loaded_in_advance_only_for_who_sees_it_at_once(self):
        # Behind the living sky nobody sees it. The stylesheet hides it exactly there, and shows it when the sky cannot run.
        hidden = re.search(r'@media screen and (.*?) \{ html:not\(\[data-vg-still\]\) [^{]*\.cinematic-backdrop \{ background-image: none', (ROOT / 'styles.css').read_text())[1]
        self.assertEqual(hidden, '(scripting: enabled) and (prefers-reduced-motion: no-preference) and (forced-colors: none)')
        self.assertEqual(home_order.SEEN_AT_ONCE, ' and ((scripting:none) or (prefers-reduced-motion:reduce) or (forced-colors:active))')
        for lang in ('en', *LOCALES):
            page = BeautifulSoup((ROOT / (PATH if lang == 'en' else f'{lang}/index.html')).read_text(), 'html.parser')
            found = [link['media'] for link in page.select('link[rel="preload"][href*="annaya-home-hero"]')]
            self.assertEqual(found, ['(max-width:700px)' + home_order.SEEN_AT_ONCE, '(min-width:701px)' + home_order.SEEN_AT_ONCE], lang)

    def test_new_order(self):
        order = ('home-cinematic-hero', 'id="places-of-prayer"', 'id="start-here"', 'id="why-people-pray"', 'id="monthly-prayer"', 'class="home-travel"',
                 'id="today"', 'id="watch-and-listen"', 'data-charbel-files-latest-episode', 'id="letters"', 'id="library"',
                 'class="home-gallery"', 'class="home-medal"', 'id="latest-news"', 'id="key-facts"', 'id="life-in-brief"',
                 'id="questions"', 'id="sources"', 'class="home-independent"', 'id="prayers-in-your-language"', 'id="follow-us"', '<footer')
        places = [self.page.index(mark, self.page.index('<main')) for mark in order]
        self.assertEqual(places, sorted(places))
        prayer, preparation = (self.page.index(mark) for mark in ('class="monthly-prayer-text"', 'class="monthly-prayer-steps"'))
        self.assertLess(prayer, preparation, 'inside the candle the prayer comes first')

    def test_every_homepage_asks_for_the_scenes_in_advance_and_no_other_page_does(self):
        # The same addresses as in nav.js and vigil.js, or both files would be loaded twice. An early style sheet instead of a preload would keep Safari from showing anything.
        asked = [f"/{name}?v={number}" for name, number in re.findall(r"= '/(vigil\.(?:js|css))\?v=(\d+)';", (ROOT / 'nav.js').read_text().split('/* Vigil: decorative light.')[1])]
        self.assertEqual([name.split('?')[0] for name in asked], ['/vigil.js', '/vigil.css'])
        self.assertIn(f"sheet.href = '{asked[1]}';", (ROOT / 'vigil.js').read_text())
        homes = {PATH, *(f'{lang}/index.html' for lang in LOCALES)}
        for path in homes:
            head = BeautifulSoup((ROOT / path).read_text(), 'html.parser').head
            found = [(link['rel'], link['as'], link['fetchpriority'], link['href']) for link in head.select('link[href*="vigil"]')]
            self.assertEqual(found, [(['preload'], 'script', 'low', asked[0]), (['preload'], 'style', 'low', asked[1])], path)
            styles = [link['href'] for link in head.select('link[rel="stylesheet"],link[href*="vigil"]')]
            self.assertIn('monthly-prayer.css', styles[styles.index(asked[0]) - 1], f'{path}: the styles of the page come first')
        others = [str(path.relative_to(ROOT)) for path in ROOT.glob('*.html') if str(path.relative_to(ROOT)) not in homes and re.search(r'<link[^>]*/vigil\.', path.read_text())]
        self.assertEqual(others, [], 'elsewhere nobody waits for them')

    def test_a_change_beside_the_plan_is_refused(self):
        for wrong in (self.page.replace('id="letters"', 'id="letter"', 1),
                      self.page.replace('<div class="home-first-links">', '<div class="home-links">', 1),
                      self.page.replace('id="today"', 'id="today" hidden', 1), 'x' + self.page.split('</main>')[0]):
            with self.assertRaisesRegex(ValueError, 'Home order'):
                restore(PATH, wrong)

    def test_older_news(self):
        row = '<a class="home-news-row" href="#{0}"><span class="home-news-meta">{0}</span></a>'.format
        desk = ''.join(map(row, ('October 23, 2026', 'October 28, 2026', 'August 1, 2026')))
        fold = home_order.older_news(desk, desk, {home_order.OLDER: 'Earlier & more: {first} – {last}'})
        self.assertEqual(fold['news-older-order'], '2 1 3')
        self.assertEqual(fold['news-older-title'], 'Earlier &amp; more: August 1, 2026 – October 28, 2026')
        self.assertEqual(fold['news-older'], ''.join(map(row, ('October 28, 2026', 'October 23, 2026', 'August 1, 2026'))))
        self.assertEqual(home_order.desk_order(fold), desk)
        for wrong in ('2 1', '1 1 3', ''):
            with self.assertRaisesRegex(ValueError, 'Home order'):
                home_order.desk_order({**fold, 'news-older-order': wrong})

    def test_a_change_of_words_reaches_the_pin(self):
        changed = self.page.replace('Pilgrims ask his intercession', 'Pilgrims ask his help', 1)
        self.assertIn('Pilgrims ask his help', restore(PATH, changed))


class Translations(unittest.TestCase):
    def test_every_language_has_the_order_and_its_words(self):
        for lang in LOCALES:
            with self.subTest(lang=lang):
                page = BeautifulSoup((ROOT / lang / 'index.html').read_text(), 'html.parser')
                raw, soup, copy = apply_keyed_master(ROOT, 'home', lang)
                before = {' '.join(t.split()) for t in soup.main.find_all(string=True) if t.strip()}
                main = arrange(raw, soup, copy).main
                self.assertEqual([t.get('id') for t in main.find_all(True) if t.get('id')],
                                 [t.get('id') for t in page.main.find_all(True) if t.get('id') and t['id'] != 'launch-availability-heading'])
                for fold in FOLDS:
                    self.assertEqual(page.find(id=fold).name, 'details')
                    self.assertFalse(page.find(id=fold).has_attr('open'))
                self.assertGreater(len(before), 150)
                self.assertEqual(page.select_one('.home-face figcaption').get_text(), copy['home.start-here-who-was-saint.face-caption'])

    def test_own_pages_and_honest_notes(self):
        registry = json.loads((ROOT / 'locales/registry.json').read_text())['pageMirrors']
        for lang in LOCALES:
            with self.subTest(lang=lang):
                page = BeautifulSoup((ROOT / lang / 'index.html').read_text(), 'html.parser')
                tour = f'/{lang}/annaya-tour' if (ROOT / lang / 'annaya-tour.html').exists() else '/annaya-tour'
                card = page.select_one('.home-travel-card')
                self.assertEqual(card['href'], tour)
                self.assertEqual(tour == '/annaya-tour', english_note(lang) in card.get_text(), lang)
                form = f'/{lang}/submit-testimony' if lang in registry['submit-testimony-master']['renderLocales'] else '/submit-testimony'
                self.assertEqual(page.select_one('#home-letter-form')['action'], form)
                button = page.select_one('#home-letter-form button')
                self.assertEqual([note.get_text() for note in button.select('.enc-language')], [english_note(lang)] if form == '/submit-testimony' else [])
                self.assertEqual(button.get_text().count(english_note(lang)), int(form == '/submit-testimony'), lang)
                for heading in page.select('[data-saint-key="heading"]'):
                    self.assertNotIn(''.join(heading.find_all(string=True)), ('', 'Saint of the Day'))  # get_text() would be empty: this is a template.
                    self.assertFalse(heading.has_attr('lang'))
                english, labels = (json.loads((ROOT / f'locales/{code}/saint-review-labels.json').read_text()) for code in ('en', lang))
                self.assertEqual(set(english), set(labels))
                if lang in ('ar', 'de'):  # No native reviewer yet: the two labels stay English.
                    self.assertEqual(english, labels)
                else:
                    self.assertFalse(set(english.values()) & set(labels.values()), 'the two labels of the saint card are translated')
                for label in page.select('[data-saint-review]'):
                    self.assertEqual(label.string, labels[label['data-saint-review']])
                    self.assertEqual((label.get('lang'), label.get('dir')), ('en', 'ltr') if lang in ('ar', 'de') else (None, None))
                for shown in page.select('[data-saint-id]:has([data-saint-review="shownInEnglish"])'):
                    for key in ('calendar', 'name', 'story', 'provenance', 'infoCta', 'sourceLabel'):
                        text = shown.select_one(f'[data-saint-key="{key}"]')
                        self.assertEqual((text.get('lang'), text.get('dir')), ('en', 'ltr'), f'{key}: English text runs from left to right, on Arabic pages too')
                    # The card with a large letter: the letter is an ornament, and its date is in the language of the page.
                    for date in shown.select('[data-saint-key="dateShort"]'):
                        self.assertFalse(date.has_attr('lang') or date.has_attr('dir'))
                        self.assertNotRegex(date.string, r'\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)$')
                self.assertIn('52', card.get_text())

    def test_only_this_sites_links_are_looked_for_as_files(self):
        for link in ('/it/no-such-page', 'https://marsharbel.com/it/no-such-page', 'https://www.marsharbel.com/it/no-such-page'):
            self.assertTrue(own_page(link, 'it'), link)
            path = urlsplit(link).path
            self.assertFalse((ROOT / f'{path[1:]}.html').is_file() or (ROOT / path[1:] / 'index.html').is_file(), link)
        # Another site may have /it/ in its own address.
        self.assertFalse(own_page('https://www.causesanti.va/it/santi-e-beati/elizabeth-ann-bayley-seton.html', 'it'))

    def test_every_link_opens_the_page_of_its_own_language(self):
        registry = json.loads((ROOT / 'locales/registry.json').read_text())
        for lang in LOCALES:
            own = twin_routes(registry, lang)
            for link in BeautifulSoup((ROOT / lang / 'index.html').read_text(), 'html.parser').select('a[href]'):
                href = urlsplit(link['href'])
                path = href.path.rstrip('/')
                self.assertIsNone(own.get(path), f'{lang}: {path} opens English')
                if own_page(link['href'], lang):
                    self.assertTrue((ROOT / f'{path[1:]}.html').is_file() or (ROOT / path[1:] / 'index.html').is_file(), link['href'])
                    if href.fragment != 'pray-along':  # The page is the reader's own, the films on it are English.
                        for note in (english_note(lang), '英文报道'):  # The Chinese news rows have a note of their own.
                            self.assertNotIn(note, link.get_text(), link['href'])

    def test_the_two_buttons_open_a_prayer(self):
        for lang in ('en', *LOCALES):
            with self.subTest(lang=lang):
                page = BeautifulSoup((ROOT / ('' if lang == 'en' else lang) / 'index.html').read_text(), 'html.parser')
                buttons = page.select('.home-hero-v2 .cinematic-content a')
                self.assertEqual(len(buttons), 2)
                for button in buttons:
                    path, anchor = button['href'].removeprefix('.').split('#')
                    target = BeautifulSoup((ROOT / (path.strip('/') + '.html')).read_text(), 'html.parser')
                    self.assertIsNotNone(target.find(id=anchor), button['href'])
                    own = path.startswith(f'/{lang}/')
                    self.assertEqual(own, lang not in ('en', 'hi', 'th', 'zh-Hans'), button['href'])

    def test_the_sentence_of_the_novena_is_one_message(self):
        registry = json.loads((ROOT / 'locales/registry.json').read_text())
        for lang in LOCALES:
            text = copy_of(lang)['home.monthly-prayer.prepare-text']
            page = BeautifulSoup((ROOT / lang / 'index.html').read_text(), 'html.parser')
            step = page.select_one('.monthly-prayer-steps li p')
            self.assertEqual(step.get_text(), re.sub(r'\{/?novena\}', '', text), lang)
            self.assertEqual([a['href'] for a in step.select('a')], [twin_routes(registry, lang).get('/saint-charbel-novena', '/saint-charbel-novena')])
        # The words before the link ask for a case. In pieces the link always had the first one.
        self.assertIn('skorzystaj z {novena}nowenny ', copy_of('pl')['home.monthly-prayer.prepare-text'])
        self.assertIn('следуйте {novena}новене ', copy_of('ru')['home.monthly-prayer.prepare-text'])

    def test_sentences(self):
        links = {'one': './a', 'two': './b'}
        self.assertEqual(sentence('{two}B{/two} & {one}A{/one}.', links), '<a href="./b">B</a> &amp; <a href="./a">A</a>.')
        for wrong in ('{one}A{/one}', '{one}A{two}B{/two}{/one}', '{one}A{/one}{one}A{/one}{two}B{/two}', '{one}A{/one}{two}B', '{x}A{/x}'):
            with self.assertRaisesRegex(ValueError, 'Home order'):
                sentence(wrong, links)

    def test_english_sentences_are_the_words_of_the_page(self):
        pieces = cut(plan('order'), (ROOT / PATH).read_text())
        copy = copy_of('en')
        for name, (key, links) in home_order.SENTENCES.items():
            self.assertEqual(sentence(copy[key], links), pieces[name].replace('&#x27;', "'"))


class EnglishPages(unittest.TestCase):
    """Every link of every homepage is compared with the one table of translated pages."""
    registry = json.loads((ROOT / 'locales/registry.json').read_text())
    page = staticmethod(lambda lang: BeautifulSoup((ROOT / lang / 'index.html').read_text(), 'html.parser'))

    @staticmethod
    def language(path):
        """What the page behind an address says about itself. None: a file, not a page."""
        file = ROOT / path.strip('/')
        folder = file / 'index.html'  # /miracles is a folder; the server adds the slash.
        file = folder if path.endswith('/') or folder.is_file() else file.with_name(file.name + '.html')
        return re.search(r'<html[^>]*\blang="([^"]+)"', file.read_text())[1] if file.is_file() else None

    def faults(self, page, lang):
        table, note, found = twin_routes(self.registry, lang), english_note(lang), []
        for link in page.select('a[href]'):
            href = urlsplit(link['href'])
            if href.scheme or not href.path or link.has_attr('lang'):
                continue  # Another site, a place on this page, or one of the languages that name themselves.
            opens, words = self.language(href.path), link.get_text()
            behind = link.next_sibling if getattr(link.next_sibling, 'name', None) else None
            letters = link.select('.enc-sign') + [sign for sign in [behind] if sign and sign.get('class') == ['enc-sign']]
            unseen = ''.join(part.get_text() for part in link.select('.enc-said'))
            own_words = lang == 'zh-Hans' and '英文' in words  # The Chinese news rows and the link above them.
            heard = own_words or note in words + (link.get('aria-label') or '')
            seen = own_words or letters or note in words.replace(unseen, '') or not words.strip()  # A picture has only a name.
            if opens == 'en':
                if table.get(href.path.rstrip('/') or '/'):
                    found.append(f'{link["href"]} opens English, but the table has a page of the language')
                if not (seen and heard) or link.get('hreflang') != 'en' or words.count(note) > 1 or len(letters) > 1:
                    found.append(f'{link["href"]} opens English and does not say so once')
            elif opens == lang:
                if letters or link.has_attr('hreflang') or heard and href.fragment != 'pray-along':  # The films there are English.
                    found.append(f'{link["href"]} is a page of the language and has a sign for English')
            else:
                found.append(f'{link["href"]} opens {opens}')
        return found

    def test_every_link_says_what_it_opens(self):
        for lang in LOCALES:
            page = self.page(lang)
            self.assertEqual(self.faults(page, lang), [], lang)
            self.assertGreater(len(page.select('main a[hreflang="en"]')), 30, lang)
            letters, legend, _ = english_links.words_of(ROOT, lang)
            for card in page.select('.doors-card'):
                self.assertEqual([line.get_text() for line in card.select('.enc-legend')], [legend.replace('{sign}', letters)] * bool(card.select('li .enc-sign')), lang)
            for sign in page.select('.enc-sign'):
                self.assertEqual((sign['aria-hidden'], sign.get_text().strip()), ('true', letters), 'nobody hears two letters')

    def test_the_comparison_finds_every_kind_of_fault(self):
        litany = '.doors-links a[href="/litany-of-saint-charbel"]'
        def without(selector):
            return lambda page: page.select_one(selector).decompose()
        def unmarked(page):
            del page.select_one(litany)['hreflang']
        def on_an_own_page(page):
            page.select_one('.doors-links a[href="/de/novene"]').append(page.select_one(litany + ' .enc-sign').extract())
        def new_link(page):
            page.main.append(BeautifulSoup('<a href="/maronite-history">Geschichte</a>', 'html.parser').a)
        def translated(page):
            page.select_one(litany)['href'] = '/saint-charbel-novena'
        for change, faults in ((without(litany + ' .enc-sign'), 1), (without(litany + ' .enc-said'), 1), (unmarked, 1), (on_an_own_page, 2), (new_link, 1), (translated, 1),
                               (without('#why-people-pray a[hreflang="en"] + .enc-sign'), 1), (without('.home-letters-read .launch-english-qualifier'), 1)):
            page = self.page('de')
            change(page)
            self.assertEqual(len(self.faults(page, 'de')), faults, self.faults(page, 'de'))

    def test_a_sign_leaves_with_the_translation(self):
        from i18n.home_mirror import render_home
        registry = json.loads(json.dumps(self.registry))
        registry['pageMirrors']['test-litany'] = {'english': '/litany-of-saint-charbel', 'routes': {'de': '/de/litanei'}, 'renderLocales': ['de']}
        page = BeautifulSoup(render_home(ROOT, registry, 'de'), 'html.parser')
        self.assertEqual(page.select('a[href="/litany-of-saint-charbel"]'), [])
        links = page.select('main a[href="/de/litanei"]')
        self.assertEqual([(link.get_text(), link.get('hreflang')) for link in links], [('Litanei', None)] * 2)
        self.assertFalse([link for link in links if getattr(link.next_sibling, 'name', None)], 'no letters are left behind the link')

    def test_only_these_signs_may_differ_from_the_english_page(self):
        good = {'row': '<li><a href="/x" hreflang="en"><span class="enc-words">A<span aria-hidden="true" class="enc-sign">\u00a0EN</span><span class="enc-said"> (e)</span></span></a></li>',
                'sentence': '<p>A <a href="/x" hreflang="en">b<span class="enc-said"> (e)</span></a><span aria-hidden="true" class="enc-sign">\u00a0EN</span>.</p>',
                'button': '<a class="btn" href="/x" hreflang="en"><span class="enc-line">A <span class="launch-english-qualifier">(e)</span></span> <span aria-hidden="true">→</span></a>'}
        plain = {'row': '<li><a href="/x" hreflang="en">A</a></li>', 'sentence': '<p>A <a href="/x" hreflang="en">b</a>.</p>', 'button': '<a class="btn" href="/x" hreflang="en">A  <span aria-hidden="true">→</span></a>'}
        soup = lambda text: BeautifulSoup(f'<main>{text}</main>', 'html.parser')
        for name, text in good.items():
            self.assertEqual(str(english_links.strip(soup(text))), str(soup(plain[name])), name)
        for wrong in (good['row'].replace(' hreflang="en"', ''), good['sentence'].replace(' hreflang="en"', ''), good['row'].replace(' aria-hidden="true"', ''),
                      good['row'].replace('<span class="enc-said"> (e)</span>', ''), good['sentence'].replace('<span class="enc-said"> (e)</span>', ''),
                      good['sentence'].replace('EN', '<b>EN</b>'), good['sentence'].replace('</a><span', '</a> and <span'), good['row'].replace('"enc-words"', '"enc-words big"'),
                      '<p class="enc-legend" aria-hidden="true"><span class="enc-sign" aria-hidden="true">EN</span> = x</p>', '<p><span class="enc-said">x</span></p>'):
            with self.assertRaisesRegex(ValueError, 'English sign', msg=wrong):
                english_links.strip(soup(wrong))

    @staticmethod
    def other_pages():
        """(language, text) of every translated page beside the homepages."""
        for lang in LOCALES:
            for file in sorted((ROOT / lang).rglob('*.html')):
                if file != ROOT / lang / 'index.html':
                    yield file.relative_to(ROOT).as_posix(), lang, file.read_text()

    def faults_beside(self, page, lang, name):
        """The same comparison for a page that is not a homepage. There a sentence may say it in its own words, too."""
        table, stems, found = twin_routes(self.registry, lang), english_links.stems_of(ROOT, lang), []
        for link in page.select('main a[href]:not([href^="#"])'):
            href = urlsplit(urljoin(f'{self.registry["site"]}/{name}', link['href']).removeprefix(self.registry['site']))
            if href.scheme or not href.path or link.has_attr('lang') or link.get_text(strip=True) == 'English':
                continue  # Another site, a place on this page, or the English version of this page under its own name.
            behind = link.next_sibling if getattr(link.next_sibling, 'name', None) == 'span' and link.next_sibling.get('class') == ['enc-sign'] else None
            letters, heard = link.select('.enc-sign') + [sign for sign in [behind] if sign], link.select('.enc-said')
            signs = len(link.select('.enc-note')) + (len(letters) + len(heard)) / 2
            opens = self.language(href.path)
            if opens == 'en':
                more_books = href.path == '/stories' and name == f'{lang}/stories.html'  # A shelf leads on to the books that are English only.
                if 'lang=en' not in href.query and table.get(href.path.rstrip('/') or '/') and not more_books:
                    found.append(f'{link["href"]} opens English, but the table has a page of the language')
                if signs != (0 if not signs and english_links._says_so(link, stems) else 1) or signs and (link.get('hreflang') != 'en' or len(letters) != len(heard)):
                    found.append(f'{link["href"]} opens English and does not say so once')
            elif signs or link.get('hreflang') == 'en':
                found.append(f'{link["href"]} opens {opens or "a file"} and has a sign for English')
        return found

    def test_every_other_page_says_it_too(self):
        signed = 0
        for name, lang, text in self.other_pages():
            page = BeautifulSoup(text, 'html.parser')
            if page.main is None:
                continue
            self.assertEqual(self.faults_beside(page, lang, name), [], name)
            self.assertEqual(english_links.sign(ROOT, self.registry, text), text, f'{name} has the signs that the builder sets')
            signed += text != english_links.unsign(text)
        self.assertGreater(signed, 100)

    def test_the_other_comparison_finds_every_kind_of_fault(self):
        text = (ROOT / 'de/gebete.html').read_text()
        quotes, library, novena = ('a[href="/saint-charbel-quotes"]', '.btn[href="/prayer-library"]', 'main a[href="/de/novene"]')
        def without(selector):
            return lambda page: page.select_one(selector).decompose()
        def unmarked(page):
            del page.select_one(quotes)['hreflang']
        def on_an_own_page(page):
            page.select_one(novena).append(page.select_one(library + ' .enc-note').extract())
        def translated(page):
            page.select_one(quotes)['href'] = '/history'
        for change, count in ((without(quotes + ' + .enc-sign'), 1), (without(quotes + ' .enc-said'), 1), (without(library + ' .enc-note'), 1), (unmarked, 1), (on_an_own_page, 2), (translated, 1)):
            page = BeautifulSoup(text, 'html.parser')
            change(page)
            found = self.faults_beside(page, 'de', 'de/gebete.html')
            self.assertEqual(len(found), count, found)
        shelf = BeautifulSoup((ROOT / 'de/stories.html').read_text(), 'html.parser')
        self.assertEqual(self.faults_beside(shelf, 'de', 'de/stories.html'), [])
        self.assertEqual(len(self.faults_beside(shelf, 'de', 'de/gebete.html')), 1, 'only the shelf itself may lead to the English shelf')
        del shelf.select_one('main a[href="/stories"]')['hreflang']
        shelf.select_one('main a[href="/stories"] span').string = 'Alle Geschichten'
        self.assertEqual(len(self.faults_beside(shelf, 'de', 'de/stories.html')), 1, 'and it has to say so')

    def test_a_signed_page_gives_back_every_byte(self):
        """Most of these pages are sealed. The seal is compared with the page without its signs, and the signs hide nothing else."""
        body = lambda inside, name='de/probe': f'<html lang="de"><head><link rel="canonical" href="https://marsharbel.com/{name}" /></head><body><main>{inside}</main></body></html>'
        sign = lambda text: english_links.sign(ROOT, self.registry, text)
        letters, _, note = english_links.words_of(ROOT, 'de')
        two, said, written = f'<span aria-hidden="true" class="enc-sign">\u00a0{letters}</span>', f'<span class="enc-said"> {note}</span>', f' <span class="enc-note">{note}</span>'
        for plain, signed in (
                ('<p>Zum <a href="/saint-charbel-tomb">Grab</a>.</p>', f'<p>Zum <a href="/saint-charbel-tomb" hreflang="en">Grab{said}</a>{two}.</p>'),
                ('<ul><li><a href="/st-rafqa"><em>Rafqa</em></a></li></ul>', f'<ul><li><a href="/st-rafqa" hreflang="en"><em>Rafqa</em>{said}</a>{two}</li></ul>'),
                ('<nav><a href="/gallery">Galerie</a></nav>', f'<nav><a href="/gallery" hreflang="en"><span class="enc-line">Galerie{two}</span>{said}</a></nav>'),
                ('<div><a class="btn" href="/gallery">Galerie <span aria-hidden="true">→</span></a> <a class="btn" href="/de/novene">Novene</a></div>',
                 f'<div><a class="btn" href="/gallery" hreflang="en"><span class="enc-line">Galerie{written}</span> <span aria-hidden="true">→</span></a> <a class="btn" href="/de/novene">Novene</a></div>'),
                ('<div><a class="travel-place" href="/bekaa-tour"><h3>Bekaa</h3></a></div>', f'<div><a class="travel-place" href="/bekaa-tour" hreflang="en"><h3>Bekaa{written}</h3></a></div>'),
                ('<ul><li><a href="/st-rafqa"><strong>Rafqa</strong><span>Ordensfrau</span></a></li></ul>', f'<ul><li><a href="/st-rafqa" hreflang="en"><strong>Rafqa{written}</strong><span>Ordensfrau</span></a></li></ul>'),
                ('<p>Zum <a href="/st-rafqa"><strong>Grab</strong> der Rafqa</a>.</p>', f'<p>Zum <a href="/st-rafqa" hreflang="en"><strong>Grab</strong> der Rafqa{said}</a>{two}.</p>'),
                ('<h3><a href="/bekaa-tour">Bekaa</a></h3>', f'<h3><a href="/bekaa-tour" hreflang="en">Bekaa{written}</a></h3>')):
            self.assertEqual(sign(body(plain)), body(signed))
            self.assertEqual(english_links.unsign(body(signed)), body(plain))
            self.assertEqual(sign(body(signed)), body(signed), 'a second build changes nothing')
        for untouched in ('<p>Zum <a href="/saint-charbel-tomb">Grab</a> (Englisch).</p>', '<p><a href="/de/gebete">Gebete</a> <a href="/saint-charbel.jpg">Bild</a> <a href="https://example.org/x">x</a></p>',
                          '<p><a href="/history" hreflang="en" lang="en">English</a></p>', '<p><a hreflang="en" href="/gallery">Galerie</a> <span class="enc-language">(Englisch)</span></p>'):
            self.assertEqual(sign(body(untouched)), body(untouched))
            self.assertEqual(english_links.unsign(body(untouched)), body(untouched))
        self.assertEqual(sign(body('<p>Zum <a href="/saint-charbel-tomb">Grab</a>.</p>', 'de/')), body('<p>Zum <a href="/saint-charbel-tomb">Grab</a>.</p>', 'de/'), 'mark() signs the homepages')
        coming = {**self.registry, 'locales': {**self.registry['locales'], 'zz': self.registry['locales']['de']}}
        page = body('<p>Zum <a href="/saint-charbel-tomb">Grab</a>.</p>').replace('lang="de"', 'lang="zz"')
        self.assertEqual(english_links.sign(ROOT, coming, page), page, 'a language that is only being prepared has no words for the sign yet')
        # A changed word stays a changed word when the signs are off, so the seal of the page still finds it.
        from i18n.reviewed_history import digest
        page = (ROOT / 'de/gebete.html').read_text()
        self.assertEqual(digest(page), digest(english_links.unsign(page)))
        self.assertNotEqual(digest(page), digest(page.replace('Zitate des heiligen Charbel', 'Worte des heiligen Charbel', 1)))
        self.assertNotEqual(digest(page), digest(page.replace('href="/saint-charbel-quotes" hreflang="en"', 'href="/gallery" hreflang="en"', 1)))
        self.assertNotEqual(digest(page), digest(page.replace(two, two + ' neu', 1)))


class LastChange(unittest.TestCase):
    def test_which_day(self):
        page = lambda day, words: f'<p>{words}</p><time data-last-change datetime="{day}">{day}</time>'
        new = page('', 'new')
        day = last_change.day_of
        self.assertEqual(day(new, page('2026-12-25', 'new'), page('2026-12-25', 'new'), '2027-01-09'), '2026-12-25')
        self.assertEqual(day(new, page('2026-12-25', 'old'), page('2026-12-25', 'old'), '2027-01-09'), '2027-01-09')
        self.assertEqual(day(new, page('2026-12-25', 'old'), page('2026-12-25', 'new'), '2027-01-09'), '2027-01-09')
        self.assertEqual(day(new, page('2026-12-25', 'old'), page('2027-01-08', 'new'), '2027-01-09'), '2027-01-08')
        self.assertEqual(day(new, None, None, '2027-01-09'), '2027-01-09')

    def test_a_build_on_the_other_side_of_utc_midnight_is_the_same(self):
        """A copy without git, built a day later, once dated every changed homepage anew (stage red, Dec 27 UTC)."""
        stamped = lambda day, words: f'<p>{words}</p><time data-last-change datetime="{day}">{day}</time>'
        new, copied = stamped('', 'new'), stamped('2026-12-26', 'old')
        for today in ('2026-12-26', '2026-12-27'):
            self.assertEqual(last_change.day_of(new, None, copied, today), '2026-12-26')
        before, after = 1798329599, 1798329601  # 2026-12-26 23:59:59 and 2026-12-27 00:00:01 UTC
        for epoch, day in ((before, '2026-12-26'), (after, '2026-12-27')):
            with mock.patch.dict(os.environ, {'SOURCE_DATE_EPOCH': str(epoch)}):
                self.assertEqual(last_change.build_day(), day)

    def test_a_language_without_a_homepage_has_no_date(self):
        self.assertEqual(last_change.settle(ROOT, {'locales': {'zz': {}}}, {}), {})

    def test_every_foot_has_a_real_date(self):
        from datetime import date
        for lang in ('en', *LOCALES):
            foot = BeautifulSoup((ROOT / ('' if lang == 'en' else lang) / 'index.html').read_text(), 'html.parser').footer
            stamp = foot.select_one('time[data-last-change]')
            self.assertGreaterEqual(stamp['datetime'], '2026-12-25', lang)
            self.assertEqual(stamp.get_text(), last_change.words(copy_of(lang), date.fromisoformat(stamp['datetime'])), lang)

    def test_a_date_in_words(self):
        from datetime import date
        day = date(2027, 1, 1)
        self.assertEqual([last_change.words(copy_of(lang), day) for lang in ('en', 'fr', 'de', 'zh-Hans')],
                         ['January 1, 2027', '1er janvier 2027', '1. Januar 2027', '2027年1月1日'])


class PrayerInNeed(unittest.TestCase):
    def test_one_address_on_each_page(self):
        for lang, path in prayer_need.PAGES.items():
            text = (ROOT / path).read_text()
            self.assertEqual(text.count(f'id="{prayer_need.ID}"'), 1, path)
            plain = prayer_need.strip(text)
            self.assertNotIn(prayer_need.ID, plain)
            self.assertEqual(prayer_need.apply(path, plain), text)
            self.assertEqual(prayer_need.strip(text.encode()), plain.encode())
            moved = plain.replace(prayer_need.CARD, prayer_need.NAMED, 1)
            self.assertEqual(prayer_need.strip(moved), moved, 'an address in another place is not taken off')


if __name__ == '__main__':
    unittest.main()
