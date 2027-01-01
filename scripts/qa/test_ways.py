"""The library and Praying with the Angels: one name, one address and one picture in every language, and an exact inverse for the seals."""
import json
from pathlib import Path
import re
import sys
import unittest

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n import store_nav, ways  # noqa: E402

REGISTRY = json.loads((ROOT / 'locales/registry.json').read_text())
LANGUAGES = [lang for lang in REGISTRY['locales'] if lang in REGISTRY['homePublicationLocales']]
soup = lambda path: BeautifulSoup((ROOT / path).read_text(), 'html.parser')
file_of = lambda address: ROOT / (address.strip('/') + '.html')
home_of = lambda lang: 'index.html' if lang == 'en' else f'{lang}/index.html'
words_in = lambda node: ' '.join(node.get_text(' ', strip=True).split())
clean = lambda text: text.replace('\u00a0', ' ')  # The spaces that hold words together.


OLDER_MENUS = {'hi/travel', 'zh-Hans/saint-charbel-places-lebanon'}  # Two pages with a header of their own. One says "in English" in another way, the other one never did.


def translated():
    return sorted(path for lang in LANGUAGES if lang != 'en' for path in (ROOT / lang).rglob('*.html'))


def prayers_in_menu(page):
    """The list of the menu that has the search for a prayer in it."""
    found = page.select_one('header a[href$="#find-a-prayer"]')
    return found.find_parent(class_='nav-sub').select('a') if found else []


class Names(unittest.TestCase):
    def test_every_language_has_both_places_and_they_are_published(self):
        self.assertEqual(len(LANGUAGES), 12)
        for lang in LANGUAGES:
            say = ways.words(ROOT, lang)
            for place in ('to-library', 'to-angels'):
                self.assertTrue(file_of(say[place]).is_file(), (lang, say[place]))
            page = soup(file_of(say['to-angels']).relative_to(ROOT))
            self.assertEqual(clean(words_in(page.h1)), clean(say['angels']), 'the name is the title of the page itself')
            self.assertEqual(page.html['lang'], 'en' if say['angels in English'] else lang)

    def test_a_language_that_gets_its_page_needs_no_new_word_here(self):
        waiting = {lang for lang in LANGUAGES if ways.words(ROOT, lang)['angels in English']}
        self.assertEqual(waiting, set(LANGUAGES) - {'en', *REGISTRY['pageMirrors'][ways.FAMILY]['renderLocales']})

    def test_the_english_homepage_takes_the_same_words_from_its_own_small_catalog(self):
        copy, say = json.loads((ROOT / 'locales/en/homepage-copy.json').read_text())['copy'], ways.words(ROOT, 'en')
        self.assertEqual((copy['ways.prayer'], copy['ways.library']), (say['prayer'], say['library']))

    def test_the_twelve_prayers_are_the_caves_of_the_mountain(self):
        self.assertEqual({a['href'].removeprefix('./') for a in soup('prayer-library.html').select('.pv-cave')}, set(ways.CAVES))


class Menu(unittest.TestCase):
    def test_library_angels_and_search_begin_the_list_on_every_page(self):
        pages = [path for path in translated() if 'class="nav-sub"' in path.read_text()]
        self.assertGreater(len(pages), 460)
        english = [path for path in [*ROOT.glob('*.html'), *ROOT.glob('en/*.html'), *ROOT.glob('miracles/**/*.html'), *ROOT.glob('store/*.html')] if 'class="nav-sub"' in path.read_text()]
        self.assertGreater(len(english), 150)
        for path in pages + english:
            page = BeautifulSoup(path.read_text(), 'html.parser')
            lang, name = page.html['lang'], path.relative_to(ROOT).as_posix().removesuffix('.html')
            say, links = ways.words(ROOT, lang), prayers_in_menu(page)
            self.assertGreater(len(links), 3, name)
            at = lambda a: re.sub(r'^(?:(?:\.\./)+|\./)', '/', a['href'])
            self.assertEqual([at(a) for a in links[:2]], [say['to-library'], say['to-angels']], name)
            self.assertTrue(at(links[2]).endswith('#find-a-prayer'), name)
            self.assertTrue(clean(words_in(links[0])).startswith(clean(say['library'])), f'{name}: one place, one name')
            self.assertTrue(clean(words_in(links[1])).startswith(clean(say['angels'])), name)
            english = lang != 'en' and say['to-library'] == ways.LIBRARY
            if name in OLDER_MENUS:
                self.assertTrue(english and not links[0].has_attr('hreflang'), f'{name} can leave the list of the older menus')
            else:
                self.assertEqual([a.get('hreflang') for a in links[:2]], ['en' if english else None, 'en' if say['angels in English'] else None], name)
                self.assertEqual(words_in(links[0]), f'{say["library"]} {say["note"]}' if english else say['library'], f'{name}: whoever presses knows the language')
            if say['angels in English']:
                self.assertEqual(links[1]['aria-label'], f'{say["angels"]} {say["note"]}', name)
                self.assertEqual((links[1].span['lang'], links[1].has_attr('lang')), ('en', False), 'the words are English, the link is no choice of language')

    def test_the_page_itself_is_marked_in_its_own_menu(self):
        for lang in LANGUAGES:
            say = ways.words(ROOT, lang)
            if not say['angels in English']:
                link = prayers_in_menu(soup(file_of(say['to-angels']).relative_to(ROOT)))[1]
                self.assertEqual((link.get('aria-current'), 'active' in link.get('class', [])), ('page', True), lang)
                self.assertIn('active', link.find_parent(class_='nav-group').select_one('.nav-parent')['class'], lang)

    def test_the_address_of_every_page_names_its_language(self):
        """nav.js takes the words of the menu, and translate.js those of the stop button, by the address of the page, because whoever translates it writes another language into it."""
        rules = [re.search(r'var folder = (/.+/\.exec\(.+?\.href\))', (ROOT / name).read_text())[1] for name in ('nav.js', 'translate.js')]
        self.assertEqual(*rules, 'one rule in both scripts')
        rule, count = re.compile(re.match(r'/(.+)/\.exec\(', rules[0])[1]), 0
        for path in [*ROOT.glob('*.html'), *(p for folder in (*LANGUAGES, 'miracles', 'store') for p in (ROOT / folder).rglob('*.html'))]:
            text = path.read_text()
            if 'nav.js' in text:
                name = ways.CANONICAL.search(text)
                found = rule.search('https://marsharbel.com/' + (name[1] if name else path.relative_to(ROOT).as_posix().removesuffix('.html')))
                self.assertEqual(found[1] if found else 'en', ways.about(text)[0], path)
                count += 1
        self.assertGreater(count, 650)

    def test_the_library_of_the_reader_says_nothing_about_english(self):
        for lang in LANGUAGES:
            say = ways.words(ROOT, lang)
            if say['page of prayers']:
                group = prayers_in_menu(soup(home_of(lang)))[0].find_parent(class_='nav-group')
                for link in (group.select_one('.nav-parent'), group.select('.nav-sub a')[0]):
                    self.assertEqual((link['href'], link.get('hreflang'), link.select('.enc-language')), (say['to-library'], None, []), lang)


class Doors(unittest.TestCase):
    def test_two_doors_directly_under_the_opening_of_every_homepage(self):
        for lang in LANGUAGES:
            page, say = soup(home_of(lang)), ways.words(ROOT, lang)
            doors = page.select_one('main > .home-ways')
            self.assertIn('home-cinematic-hero', doors.find_previous_sibling().get('class'), lang)
            self.assertEqual(doors.find_next_sibling()['id'], 'start-here', lang)
            self.assertEqual(doors['aria-label'], say['prayer'], lang)
            links = doors.select('a')
            self.assertEqual([a['href'].removeprefix('.') for a in links], [say['to-library'], say['to-angels']], lang)
            self.assertEqual([clean(a.h2.get_text(strip=True)) for a in links], [say['library'], clean(say['angels'])], lang)
            foot = [a['href'] for a in page.select('footer a')]
            self.assertTrue({say['to-library'], say['to-angels']} <= set(foot), lang)
            for link, english in zip(links, (say['to-library'] == ways.LIBRARY and lang != 'en', say['angels in English'])):
                self.assertEqual(link.get('hreflang'), 'en' if english else None, lang)
                self.assertEqual(words_in(link).count(say['note']) if say['note'] else 0, 1 if english else 0, lang)
                self.assertEqual((link.img['loading'], link.img['alt']), ('lazy', ''), lang)

    def test_the_angel_stands_under_the_mountain_and_under_the_entrance_of_the_other_pages(self):
        library = soup('prayer-library.html').select_one('main > .way-near')
        self.assertEqual((library.find_previous_sibling()['id'], library.find_next_sibling()['id']), ('prayer-valley', 'find-a-prayer'))
        for name in ways.ENTRANCES:
            page = soup(f'{name}.html')
            door = page.select('main > .way-near')
            self.assertEqual(len(door), 1, name)
            self.assertIn('hero', door[0].find_previous_sibling()['class'], name)
            say, links = ways.words(ROOT, page.html['lang']), door[0].select('a')
            self.assertEqual(links[-1]['href'], say['to-angels'], name)
            self.assertEqual(clean(links[-1].h2.get_text(strip=True)), clean(say['angels']), name)
            # The door of the homepage shows the mountain. Where the library of the language has none, the English one can be entered here.
            library = f'/{name}' == say['to-library']
            self.assertEqual(len(links), 2 if library else 1, name)
            if library:
                english = '?lang=en' if name == 'ar/prayer-library' else ''  # The only one of these pages that is a translation of the page it leads to.
                self.assertEqual((links[0]['href'], links[0]['hreflang'], links[0].h2.get_text(strip=True)), (ways.LIBRARY + english, 'en', say['library']), name)
                self.assertEqual(words_in(links[0]).count(say['note']), 1, name)
        self.assertEqual({page.removesuffix('.html') for page in ways_pages()} - set(ways.ENTRANCES), set(), 'every page of prayers has the door')
        own = {ways.words(ROOT, lang)['to-library'] for lang in LANGUAGES} - {ways.LIBRARY}
        self.assertEqual(own - {f'/{name}' for name in ways.ENTRANCES}, set(), 'every library of a language has it')
        self.assertEqual(len(own), 8)
        self.assertEqual([a['href'] for a in soup('daily-prayer.html').select('main > .way-both > a')], ['/prayer-library', '/angel-prayers'])

    def test_every_prayer_of_the_mountain_leads_back(self):
        count = 0
        for lang in LANGUAGES:
            say = ways.words(ROOT, lang)
            for name in ways.caves(ROOT, lang):
                back = soup(f'{name}.html').select('main > .hero > .way-back')
                self.assertEqual([(a['href'].removeprefix('.'), a.get_text(strip=True)) for a in back], [(say['to-library'], say['library'])], name)
                self.assertEqual(back[0].find_previous_sibling().name, 'h1', name)
                count += 1
        self.assertGreaterEqual(count, 31)


def ways_pages():
    from i18n.prayer_need import PAGES
    return PAGES.values()


class Inverse(unittest.TestCase):
    def test_a_page_with_its_ways_and_back(self):
        for path in translated():
            page = path.read_text()
            bare = ways.strip(page)
            self.assertEqual(ways.finish(ROOT, bare), page, path)
            self.assertEqual(ways.finish(ROOT, page), page, path)
            self.assertEqual(ways.strip(bare), bare, path)
            self.assertEqual(ways.strip(page.encode()), bare.encode(), path)
            self.assertNotRegex(bare, 'class="way-(?:back|near)')  # The doors of the homepage belong to its own order.

    def test_an_english_page_loses_line_door_and_way_back_and_nothing_else(self):
        for name in ('prayer-library', 'saint-charbel-prayer-for-anxiety', 'angel-prayers', 'daily-prayer', 'miracles/index', 'saint-charbel-prayers', 'store'):
            page = (ROOT / f'{name}.html').read_text()
            bare = ways.strip(page)
            self.assertNotIn('angel-prayers"', re.search(r'<header[\s\S]*?</header>', bare)[0], name)
            self.assertNotIn('way-', ''.join(re.findall(r'class="way-[a-z]+', bare)), name)
            self.assertEqual(store_nav.strip(page), store_nav.strip(bare), name)
        self.assertNotIn('active', re.search(r'<nav class="links"[\s\S]*?</nav>', ways.strip((ROOT / 'angel-prayers.html').read_text()))[0])

    def test_the_source_of_a_sealed_page_loses_its_way_back_too(self):
        source = (ROOT / 'src/pages/saint-charbel-chaplet.html').read_text()
        self.assertEqual(ways.strip(source), source.replace(ways.way_back({**ways.words(ROOT, 'en'), **ways.IN_SOURCE}, 'en'), ''))
        self.assertIn('class="way-back"', source)

    def test_whatever_differs_stays_and_fails_the_seal(self):
        page = (ROOT / 'ar/saint-charbel-prayer-for-anxiety.html').read_text()
        say = ways.words(ROOT, 'ar')
        line, back = ways.menu_line(say, 'ar'), ways.way_back(say, 'ar')
        for part in (line, back):
            self.assertEqual(page.count(part), 1)
            for wrong in (part + part, part.replace('href="/', 'href="//', 1), part.replace('<a ', '<a rel="nofollow" ', 1)):
                self.assertIn(wrong, ways.strip(page.replace(part, wrong)))
        moved = page.replace(back, '').replace('</main>', back + '</main>')
        self.assertIn(back, ways.strip(moved))
        self.assertIn(line, ways.strip(page.replace(line, '').replace('</main>', line + '</main>')))

    def test_a_door_belongs_to_its_page_and_to_its_place(self):
        for name in ('saint-charbel-chaplet', 'news', 'angel-prayers', 'ar/saint-charbel-prayer-for-anxiety', 'fr/neuvaine', 'th/angel-prayers'):
            page = (ROOT / f'{name}.html').read_text()
            say, bare = ways.words(ROOT, ways.about(page)[0]), ways.strip(page)
            entrance = ways.HERO.search(page)
            for doors in (ways.door(say), ways.both(say), ways.pair(say)):
                for at in [page.index('</main>')] + ([entrance.end()] if entrance else []):
                    self.assertEqual(ways.strip(page[:at] + doors + page[at:]).replace(doors, ''), bare, name)
                    self.assertIn(doors, ways.strip(page[:at] + doors + page[at:]), f'{name} has no door')
        for name in ('prayer-library', 'daily-prayer', *ways.ENTRANCES):
            page = (ROOT / f'{name}.html').read_text()
            lang = ways.about(page)[0]
            doors = ways.near(ways.words(ROOT, lang), lang, name)[0]
            self.assertEqual(page.count(doors), 1, name)
            self.assertNotIn(doors, ways.strip(page), name)
            without = page.replace(doors, '')
            for moved in (without.replace('</main>', doors + '</main>'), without.replace('<section', doors + '<section', 1), page.replace(doors, doors + doors), page.replace(doors, '<p>x</p>' + doors)):
                self.assertIn(doors, ways.strip(moved), name)
        # The other kind of door is no door of this page either.
        page, say = (ROOT / 'daily-prayer.html').read_text(), ways.words(ROOT, 'en')
        self.assertIn(ways.door(say), ways.strip(page.replace(ways.both(say), ways.door(say))))

    def test_only_the_page_itself_is_marked_in_its_menu(self):
        for name, prefix in (('news', './'), ('saint-charbel-chaplet', './'), ('fr/neuvaine', '/')):
            page = (ROOT / f'{name}.html').read_text()
            lang = ways.about(page)[0]
            say = ways.words(ROOT, lang)
            line, marked = ways.menu_line(say, lang, False, prefix), ways.menu_line(say, lang, True, prefix)
            self.assertEqual(page.count(line), 1, name)
            self.assertIn(marked, ways.strip(page.replace(line, marked)), name)

    def test_wording_counts_only_what_is_really_there(self):
        self.assertEqual(ways.wording(ROOT, soup('saint-charbel-prayer-for-anxiety.html')), {'Praying with the Angels': 1, 'Prayer Library': 1})
        self.assertEqual(ways.wording(ROOT, soup('prayer-library.html')), {'Praying with the Angels': 2, '\u2192': 1})
        self.assertEqual(ways.wording(ROOT, soup('index.html')), {'Praying with the Angels': 3, 'Prayer Library': 2, 'Prayer': 1, '\u2192': 2, '\u00b7': 2})
        self.assertFalse(ways.wording(ROOT, BeautifulSoup('<main><a href="/angel-prayers">Praying with the Angels</a></main>', 'html.parser')))


if __name__ == '__main__':
    unittest.main()
