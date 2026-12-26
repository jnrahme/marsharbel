"""The homepage order works in both directions, and the date at its foot is the date of the last change."""
import json
from pathlib import Path
import re
import sys
import unittest
from urllib.parse import urlsplit

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n import home_order, last_change, prayer_need
from i18n.home_order import PATH, arrange, cut, fill, plan, restore, sentence
from i18n.keyed_master import apply_keyed_master
from i18n.page_mirror import twin_routes

LOCALES = json.loads((ROOT / 'locales/registry.json').read_text())['homepageMirrors']['renderLocales']
copy_of = lambda lang: json.loads((ROOT / f'locales/{lang}/home-copy.json').read_text())
english_note = lambda lang: json.loads((ROOT / f'locales/{lang}/encyclopedia-trail.json').read_text())['englishQualifier']  # "(en anglais)"
FOLDS = ('key-facts', 'life-in-brief', 'questions', 'sources')


class SourceWords(unittest.TestCase):
    def test_the_builder_reads_the_words_of_the_homepage_catalog(self):
        # build-pages.mjs reads catalogs with a 'copy' level. GitHub builds every page with the builder of the live version
        # too, and both must agree. So the source page takes these sentences from a small ordinary catalog.
        words = json.loads((ROOT / 'locales/en/homepage-copy.json').read_text())['copy']
        home = json.loads((ROOT / 'locales/en/home-copy.json').read_text())
        self.assertEqual(words['face.alt'], home['home.start-here-who-was-saint.face-alt'])
        self.assertEqual(words['face.caption'], home['home.start-here-who-was-saint.face-caption'])
        self.assertEqual(words['last-change.before'] + '{date}' + words['last-change.after'], home['home.footer.last-change'])


class BothDirections(unittest.TestCase):
    def setUp(self):
        self.page = (ROOT / PATH).read_text()
        self.old = restore(PATH, self.page)

    def test_old_order_and_back(self):
        pieces = cut(plan('order'), self.page)
        new_only = {name: pieces[name] for name in ('top', 'dates', 'face-alt', 'face-caption', 'last-change', 'news-older', 'news-older-order', 'news-older-title', 'prepare-text', 'who')}
        self.assertNotEqual(self.old, self.page)
        self.assertEqual(fill(plan('order'), {**cut(plan('before'), self.old), **new_only}), self.page)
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
        order = ('home-cinematic-hero', 'id="start-here"', 'id="why-people-pray"', 'id="monthly-prayer"', 'class="home-travel"',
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
                self.assertFalse(set(english.values()) & set(labels.values()), 'the two labels of the saint card are translated')
                for label in page.select('[data-saint-review]'):
                    self.assertEqual(label.string, labels[label['data-saint-review']])
                    self.assertFalse(label.has_attr('lang') or label.has_attr('dir'))
                for shown in page.select('[data-saint-id]:has([data-saint-review="shownInEnglish"])'):
                    for key in ('calendar', 'name', 'story', 'provenance', 'infoCta', 'sourceLabel'):
                        text = shown.select_one(f'[data-saint-key="{key}"]')
                        self.assertEqual((text.get('lang'), text.get('dir')), ('en', 'ltr'), f'{key}: English text runs from left to right, on Arabic pages too')
                    # The card with a large letter: the letter is an ornament, and its date is in the language of the page.
                    for date in shown.select('[data-saint-key="dateShort"]'):
                        self.assertFalse(date.has_attr('lang') or date.has_attr('dir'))
                        self.assertNotRegex(date.string, r'\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)$')
                self.assertIn('52', card.get_text())

    def test_every_link_opens_the_page_of_its_own_language(self):
        registry = json.loads((ROOT / 'locales/registry.json').read_text())
        for lang in LOCALES:
            own = twin_routes(registry, lang)
            for link in BeautifulSoup((ROOT / lang / 'index.html').read_text(), 'html.parser').select('a[href]'):
                href = urlsplit(link['href'])
                path = href.path.rstrip('/')
                self.assertIsNone(own.get(path), f'{lang}: {path} opens English')
                if path.startswith(f'/{lang}/'):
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
