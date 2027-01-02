"""Translated pages after their last repairs: menus without English words, links to the reader's own pages, whole Thai words."""
from collections import Counter
import hashlib
import json
from html import unescape
from pathlib import Path
import re
import sys
import unittest
from urllib.parse import urlsplit
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n import english_links, page_repairs as repairs, thai_lines
from i18n.page_mirror import twin_routes

REGISTRY = json.loads((ROOT / 'locales/registry.json').read_text())
LANGUAGES = [code for code in REGISTRY['locales'] if code != REGISTRY['defaultLocale']]
PAGES = {path.relative_to(ROOT).as_posix(): path.read_text(encoding='utf-8') for code in LANGUAGES for path in sorted((ROOT / code).rglob('*.html'))}
KEPT = re.compile(r'<(thai-word(?:-wide)?)>([^<]*)</\1>')
VERSE = (r'(?:<p class="angel-verse">[\s\S]*?</p>(?:(?:</blockquote>)?\s*<p class="source-meta">[\s\S]*?</p>)?|<figcaption class="angel-glass"[^>]*>[\s\S]*?</figcaption>'
         r'|<section class="angel-glass angel-prayer"[^>]*>\s*<h2>[\s\S]*?</h2>\s*<p>[\s\S]*?</p>)')


def structured(page):
    """Every object in the structured data of a page."""
    found = []

    def look(value):
        if isinstance(value, dict):
            found.append(value)
            value = list(value.values())
        for part in value if isinstance(value, list) else ():
            look(part)
    for block in repairs.DATA.finditer(page):
        look(json.loads(block[2]))
    return found


class EveryLanguage(unittest.TestCase):
    def test_daily_result_keeps_the_no_referrer_policy_with_the_fresh_script(self):
        page = (ROOT / 'daily-prayer-result.html').read_text(encoding='utf-8')
        protected = '<meta name="referrer" content="no-referrer" />\n  <script defer src="/analytics-init.js?v=20261228-1"></script>'
        self.assertEqual(page.count(protected), 1)
        original = page.replace(protected, '<script defer src="/analytics-init.js"></script>')
        self.assertLess(page.index('id="result-actions"'), page.index('data-page-picture'))
        original = original.replace('</p>\n      <article class="card form-card',
                                    '</p>\n    </section>\n\n    <section class="section">\n      <article class="card form-card')
        self.assertEqual(repairs.public_form_markup(page, 'daily-prayer-result', restore=True), original)
        self.assertEqual(repairs.public_form_markup(original, 'daily-prayer-result'), page)
        changed = page.replace('content="no-referrer"', 'content="origin"')
        self.assertNotEqual(repairs.public_form_markup(changed, 'daily-prayer-result', restore=True), original)
        changed = page.replace('id="result-actions"', 'id="other-actions"')
        self.assertNotEqual(repairs.public_form_markup(changed, 'daily-prayer-result', restore=True), original)

    def test_form_script_revisions_only_restore_the_reviewed_tags(self):
        for name in ('feedback', 'ar/feedback', 'daily-prayer'):
            with self.subTest(name=name):
                page = (ROOT / f'{name}.html').read_text(encoding='utf-8')
                self.assertIn('testimony-client.js?v=20261228-1"', page)
                if name.endswith('feedback'):
                    self.assertIn('feedback.js?v=20261228-1"', page)
                original = page.replace('testimony-client.js?v=20261228-1"', 'testimony-client.js?v=20260923-1"')
                original = original.replace('feedback.js?v=20261228-1"', 'feedback.js?v=20261007-1"')
                if name.endswith('feedback'):
                    self.assertIn('analytics-init.js?v=20261228-1"', page)
                    self.assertIn('name="referrer"', page)
                    original = original.replace('analytics-init.js?v=20261228-1"', 'analytics-init.js"')
                    original = original.replace('<meta content="origin" name="referrer"/>\n', '')
                    original = original.replace('<meta name="referrer" content="origin" />\n  ', '')
                self.assertEqual(repairs.public_form_markup(original, name), page)
                self.assertEqual(repairs.public_form_markup(page.encode(), name, restore=True), original.encode())
                other = page.replace('20261228-1"', '20261228-1&extra=1"')
                self.assertEqual(repairs.public_form_markup(other, name, restore=True), other)
                self.assertEqual(repairs.public_form_markup(page, 'account', restore=True), page)

    def test_the_pages_are_there(self):
        self.assertGreater(len(PAGES), 400)

    def test_links_open_the_page_of_the_reader(self):
        found = []
        for name, page in PAGES.items():
            twins = twin_routes(REGISTRY, name.split('/')[0])
            for part in (repairs.HEADER, repairs.MAIN):
                block = part.search(page)
                found += [(name, href) for href in repairs.addresses(repairs.LINK, block[0] if block else '') if repairs.own_address(twins, href)]
        self.assertEqual(found, [], 'these links are not marked as English, and the reader has a page of his own')

    def test_structured_data_leads_to_the_pages_of_the_reader(self):
        """The path in the structured data stays in the language, says every step once and ends with the page itself."""
        found, paths = [], 0
        for name, page in PAGES.items():
            twins = twin_routes(REGISTRY, name.split('/')[0])
            for data in structured(page):
                if data.get('@type') != 'BreadcrumbList':
                    continue
                paths += 1
                items = [step['item'].removeprefix('https://marsharbel.com') for step in data['itemListElement']]
                found += [(name, item) for item in items if repairs.own_address(twins, item)]
                found += [(name, items)] if len(set(items)) != len(items) or items[-1].strip('/') != repairs.page_name(page) else []
        self.assertGreater(paths, 400)
        self.assertEqual(found, [])

    def test_no_headline_is_left_in_english(self):
        """A translated page once told search engines "Saint Charbel Prayer Library" under a German heading."""
        found, headlines = [], 0
        for name, page in PAGES.items():
            address = re.search(r'<link\b(?=[^>]*\bhreflang="en")[^>]*\bhref="https://marsharbel\.com/([^"]*)"', page)
            english = [ROOT / f'{address[1]}.html', ROOT / address[1] / 'index.html'] if address else []
            english = next((file.read_text(encoding='utf-8') for file in english if file.is_file()), '')
            theirs = {data['headline'] for data in structured(english) if 'headline' in data}
            heading = repairs.HEADING.search(page)
            for data in structured(page):
                if 'headline' in data:
                    headlines += 1
                    if data['headline'] in theirs and heading and data['headline'] != ' '.join(unescape(re.sub(r'<[^>]+>', '', heading[1])).split()):
                        found.append((name, data['headline']))
        self.assertGreater(headlines, 200)
        self.assertEqual(found, [])

    def test_menus_have_the_words_of_the_language(self):
        found = []
        for name, page in PAGES.items():
            wrong = repairs.menu_words(ROOT, name.split('/')[0], repairs.page_name(page))
            header = repairs.HEADER.search(page)
            found += [(name, words) for words in (unescape(m[3]) for m in repairs.LABEL.finditer(header[0] if header else '')) if words in wrong]
        self.assertEqual(found, [])

    def test_repairs_change_nothing_on_a_second_run_and_can_be_taken_off(self):
        for name, page in PAGES.items():
            with self.subTest(name):
                self.assertEqual(repairs.apply(ROOT, REGISTRY, page), page)
                sealed = repairs.restore(page, ROOT)
                self.assertEqual(repairs.apply(ROOT, REGISTRY, sealed), page)
                self.assertEqual(repairs.restore(page.encode(), ROOT), sealed.encode())


class GalleryCredits(unittest.TestCase):
    def test_sources_name_the_full_size_pictures_in_gallery_order(self):
        for name in ('gallery.html', 'ar/gallery.html'):
            with self.subTest(page=name):
                raw = (ROOT / name).read_text(encoding='utf-8')
                page = BeautifulSoup(raw, 'html.parser')
                files = [Path(urlsplit(link['href']).path).name for link in page.select('main a.gallery-item')]
                credits = [code.get_text(strip=True).strip('\u2066\u2068\u2069') for code in page.select('main li code')]
                self.assertEqual(len(files), 9)
                self.assertEqual(credits, files)
                # The old filename belongs only in the earlier credit. A broad
                # substitution would also undo the real portrait address.
                sealed = BeautifulSoup(repairs.restore(raw, ROOT), 'html.parser')
                self.assertEqual([a['href'] for a in page.select('a.gallery-item')],
                                 [a['href'] for a in sealed.select('a.gallery-item')])
                self.assertIn('user-link-3.jpg', sealed.select('main li code')[1].get_text())


class EnglishPages(unittest.TestCase):
    """A sealed English page is built with the words of today. The record leads back to the sealed ones."""
    def records(self):
        return [name for name in repairs.record(ROOT)['pages'] if not (ROOT / 'locales' / name.split('/')[0]).is_dir()]

    def test_the_words_of_today_are_on_the_page_and_the_sealed_ones_come_back(self):
        names = self.records()
        self.assertLessEqual({'lebanese-mountain-prayers', 'saint-charbel-chaplet'}, set(names))
        for name in names:
            page = (ROOT / f'{name}.html').read_text(encoding='utf-8')
            sealed = repairs.restore(page, ROOT)
            changes = [*repairs.pairs(ROOT, name), *repairs.notes(ROOT, name)]
            self.assertTrue(changes, name)
            for key, before, after in changes:
                with self.subTest(f'{name}: {key}'):
                    self.assertNotIn(before, page)
                    self.assertGreater(page.count(after), 0)
                    self.assertEqual(sealed.count(before), page.count(after))
            self.assertEqual(repairs.restore(page.encode(), ROOT), sealed.encode())
            self.assertEqual(repairs.apply(ROOT, REGISTRY, page), page)

    def test_every_message_belongs_to_a_record_and_other_pages_pass_untouched(self):
        copy = json.loads((ROOT / repairs.ENGLISH).read_text(encoding='utf-8'))['copy']
        self.assertEqual(set(copy), {f'{name}.{key}' for name in self.records() for key, _, _ in repairs.pairs(ROOT, name)})
        raw = (ROOT / 'history.html').read_bytes()
        self.assertIs(repairs.sealed_english(ROOT, 'history.html', raw), raw)


TRAVEL_SHELF_PAGES = ('ar/travel.html', 'fr/travel.html', 'es/travel.html', 'pt/travel.html', 'it/travel.html', 'pl/travel.html')


def _travel_pin_view(file, data):
    """Same historical view the authored travel hashes compare, without rewriting those hashes."""
    from i18n.keyed_master import strip_generated_locale_nav
    from i18n.qadisha_kadisha_meta import preimage_text as kadisha_preimage
    from i18n.annaya_mass_dated import strip as am_strip
    from i18n.store_nav import strip as store_strip
    restored = repairs.restore(data).decode('utf-8')
    return strip_generated_locale_nav(am_strip(file, store_strip(kadisha_preimage(ROOT, file, restored).encode('utf-8'))))


class TravelShelfHistoricalView(unittest.TestCase):
    def frozen(self):
        return json.loads((ROOT / 'scripts/qa/fixtures/travel-authored-heads-f6e0d947.json').read_text())['files']

    def test_live_travel_headers_keep_the_local_shelf(self):
        for file in TRAVEL_SHELF_PAGES:
            lang = file.split('/')[0]
            page = (ROOT / file).read_text(encoding='utf-8')
            header = repairs.HEADER.search(page)[0]
            self.assertIn(f'href="/{lang}/stories"', header, file)
            self.assertNotIn('href="/stories"', header, file)
            self.assertNotRegex(header, r'href="/' + lang + r'/stories"[^>]*hreflang="en"', file)

    def test_restore_puts_back_only_the_reviewed_english_stories_link(self):
        files = self.frozen()
        for file in TRAVEL_SHELF_PAGES:
            with self.subTest(file):
                raw = (ROOT / file).read_bytes()
                viewed = _travel_pin_view(file, raw)
                self.assertEqual(hashlib.sha256(viewed).hexdigest(), files[file]['fileSha256'])
                header = repairs.HEADER.search(viewed.decode())[0]
                self.assertIn('href="/stories"', header)
                self.assertIn('hreflang="en"', header)
                self.assertNotIn(f'href="/{file.split("/")[0]}/stories"', header)

    def test_authored_drift_outside_the_shelf_link_still_fails(self):
        files = self.frozen()
        for file in TRAVEL_SHELF_PAGES:
            with self.subTest(file):
                original = (ROOT / file).read_bytes()
                self.assertIn(b'<title>', original)
                title_start = original.index(b'<title>') + 7
                drift = original[:title_start] + bytes([original[title_start] ^ 1]) + original[title_start + 1:]
                self.assertNotEqual(hashlib.sha256(_travel_pin_view(file, drift)).hexdigest(), files[file]['fileSha256'])
                wrong = original.replace(f'href="/{file.split("/")[0]}/stories"'.encode(), f'href="/{file.split("/")[0]}/story"'.encode(), 1)
                self.assertNotEqual(wrong, original)
                self.assertNotEqual(hashlib.sha256(_travel_pin_view(file, wrong)).hexdigest(), files[file]['fileSha256'])
                marked = original.replace(
                    f'href="/{file.split("/")[0]}/stories"'.encode(),
                    f'hreflang="en" href="/{file.split("/")[0]}/stories"'.encode(),
                    1)
                self.assertNotEqual(marked, original)
                self.assertNotEqual(hashlib.sha256(_travel_pin_view(file, marked)).hexdigest(), files[file]['fileSha256'])

    def test_missing_stories_menu_link_record_does_not_recover_the_frozen_hash(self):
        files = self.frozen()
        data = json.loads((ROOT / repairs.RECORD).read_text(encoding='utf-8'))
        for file in TRAVEL_SHELF_PAGES:
            lang = file.split('/')[0]
            data['pages'][f'{lang}/travel']['menuLinks'].pop(f'/{lang}/stories')
        original_record = repairs.record
        try:
            repairs.record = lambda root: data
            for file in TRAVEL_SHELF_PAGES:
                with self.subTest(file):
                    viewed = _travel_pin_view(file, (ROOT / file).read_bytes())
                    self.assertNotEqual(hashlib.sha256(viewed).hexdigest(), files[file]['fileSha256'])
        finally:
            repairs.record = original_record
            repairs.record.cache_clear()

    def test_apply_rebuilds_the_live_travel_page_from_the_historical_header(self):
        page = (ROOT / 'fr/travel.html').read_text(encoding='utf-8')
        sealed = repairs.restore(page, ROOT)
        self.assertIn('href="/stories"', repairs.HEADER.search(sealed)[0])
        self.assertEqual(repairs.apply(ROOT, REGISTRY, sealed), page)
        drifted = sealed.replace('<main', '<main data-unreviewed="true"', 1)
        rebuilt = repairs.apply(ROOT, REGISTRY, drifted)
        self.assertIn('data-unreviewed="true"', rebuilt)
        self.assertNotEqual(hashlib.sha256(_travel_pin_view('fr/travel.html', rebuilt.encode())).hexdigest(), self.frozen()['fr/travel.html']['fileSha256'])


class MenuRemarks(unittest.TestCase):
    """The menus of 330 sealed pages lead to the shelf of their language. Their seals still see every other link."""
    MARKED = re.compile(r'<a hreflang="en" aria-label="[^"]*"([^>]*)>((?:(?!</a>)[\s\S])*?) <span class="enc-language">[^<]*</span></a>')

    def pages(self):
        for name, entry in repairs.record(ROOT)['pages'].items():
            if any(address.endswith('/stories') for address in entry.get('menuLinks', {})):
                file = ROOT / f'{name}.html'
                yield name, entry, (file if file.exists() else ROOT / name / 'index.html').read_text(encoding='utf-8')

    def test_a_remark_that_another_link_has_lost_is_not_put_back(self):
        seen = Counter()
        for name, _, page in self.pages():
            header = repairs.HEADER.search(page)[0]
            marked = self.MARKED.search(header)
            if not marked:
                continue  # Every place of this menu is translated, or its language writes the remark in another form.
            broken = page.replace(marked[0], f'<a{marked[1]}>{marked[2]}</a>', 1)
            self.assertNotEqual(broken, page, name)
            self.assertNotEqual(repairs.restore(broken, ROOT), repairs.restore(page, ROOT), f'{name}: {marked[0][:120]}')
            seen[name.split('/')[0]] += 1
        self.assertGreater(sum(seen.values()), 200, seen)
        self.assertLessEqual({'ar', 'de', 'ru'}, set(seen))

    def test_a_remark_goes_with_its_english_address_in_either_order(self):
        twins, words = {'/stories': '/ar/stories'}, 'Books <span class="enc-language">(in English)</span></a>'
        for tag in ('class="x" href="/stories?q=a&amp;r=b" hreflang="en" aria-label="Books (in English)"',
                    'aria-label="Books (in English)" class="x" href="/stories?q=a&amp;r=b" hreflang="en"'):
            self.assertEqual(repairs.unmark(twins, f'<a {tag}>{words}'), '<a class="x" href="/ar/stories?q=a&amp;r=b">Books</a>')
        for kept in ('<a href="/shop" hreflang="en">' + words, '<a href="/stories" hreflang="fr">' + words, '<a href="/stories">' + words):
            self.assertEqual(repairs.unmark(twins, kept), kept)

    def test_the_record_can_be_written_again(self):
        """python3 scripts/i18n/page_repairs.py --record finds the shelf in pages that lead there already."""
        books = 0
        for name, entry, page in self.pages():
            shelf = f'/{name.split("/")[0]}/stories'
            found = repairs.difference(ROOT, REGISTRY, english_links.unsign(page))
            self.assertEqual(found['menuLinks'].get(shelf), '/stories', name)
            self.assertEqual(found.get('links', {}).get(shelf), entry.get('links', {}).get(shelf), name)
            books += shelf in entry.get('links', {})
        self.assertGreater(books, 100)
        self.assertIn('shelfHeader', repairs.WRITTEN)
        self.assertIn('shelfHeader', repairs.record(ROOT)['pages']['hi/travel'])

    def test_a_phrase_that_only_an_older_version_of_a_page_has_stays_in_the_record(self):
        """citation_amendment.py restores the Polish prayers page as it was before. Its picture had another caption."""
        path = ROOT / 'pl/modlitwy.html'
        sealed, known = repairs.restore(path.read_text(encoding='utf-8'), ROOT), repairs.record(ROOT)
        phrases = known['pages']['pl/modlitwy']['names']
        self.assertTrue(any(phrase not in sealed for phrase in phrases))
        self.assertEqual(repairs.entries(ROOT, REGISTRY, known, {path: sealed})['pl/modlitwy']['names'], phrases)


class ThaiWords(unittest.TestCase):
    def setUp(self):
        self.pages = {name: page for name, page in PAGES.items() if name.startswith('th/')}
        listed = json.loads((ROOT / thai_lines.LIST).read_text(encoding='utf-8'))
        self.words = listed['words'] + listed['wide']
        self.verses = self.words + listed['verses'] + listed['versesWide']  # In the large verses of the angel prayers, in the line with their source, in the card under their picture and in the last card.

    def test_listed_words_are_whole_in_every_heading(self):
        for name, page in self.pages.items():
            for heading in re.findall(r'<h[2-4]\b[^>]*>[\s\S]*?</h[2-4]>', page):
                rest = KEPT.sub('', heading)
                self.assertFalse([word for word in self.words if word in rest], f'{name}: {heading[:200]}')
        self.assertGreater(sum(len(KEPT.findall(page)) for page in self.pages.values()), 100)
        verses = re.findall(VERSE, self.pages['th/angel-prayers.html'])
        self.assertEqual(len(verses), 10)
        for verse in verses:
            self.assertFalse([word for word in self.verses if word in KEPT.sub('', verse)], verse)

    def test_the_text_stays_letter_by_letter_as_it_is(self):
        # Invisible characters would travel along with a copied name, and a <wbr> puts a space into the name for screen readers.
        for name, page in self.pages.items():
            self.assertFalse(re.search('[\u200b\u2060\ufeff]', page), name)
            for heading in re.findall(r'<h[1-4]\b[^>]*>[\s\S]*?</h[1-4]>', page):
                self.assertNotIn('<wbr', heading, name)
            self.assertEqual(set(word for _, word in KEPT.findall(re.sub(VERSE, '', page))) - set(self.words), set(), name)
            self.assertEqual(page.count('<thai-word'), len(KEPT.findall(page)), name)
            outside = KEPT.sub('', re.sub(r'<h[1-4]\b[^>]*>[\s\S]*?</h[1-4]>|(?<=</strong>)<span>[\s\S]*?</span>|' + VERSE, '', page))
            self.assertNotIn('thai-word', outside, f'{name}: only headings, large verses and the words under the years are marked')

    def test_the_look_and_the_search_know_the_element(self):
        for sheet in ('styles.css', 'home.css'):
            css = re.sub(r'\s+', '', (ROOT / sheet).read_text(encoding='utf-8'))
            self.assertIn(':lang(th)thai-word,:lang(th).cinematic-factsthai-word-wide{white-space:nowrap', css, sheet)
        index = (ROOT / 'search-index/th.json').read_text(encoding='utf-8')
        self.assertFalse('thai-word' in index)
        for heading in ('เหตุใดผู้คนจึงภาวนาต่อนักบุญชาร์เบล', 'นักบุญเกรกอรีผู้กระทำอัศจรรย์'):  # Of the homepage and of the archive.
            self.assertTrue(heading in index, f'{heading}: no space may come into a name')

    def test_code_and_attributes_stay_alone(self):
        page = '<h2 title="นักบุญ">ของนักบุญชาร์เบล</h2><script>"<h2>นักบุญ</h2>"</script><p>นักบุญ</p><h1 class="reveal">นักบุญ</h1>'
        marked = thai_lines.mark(ROOT, page)
        self.assertEqual(marked, page.replace('ของนักบุญ', 'ของ<thai-word>นักบุญ</thai-word>'))
        self.assertEqual(thai_lines.plain(marked), page)

    def test_french_headlines_keep_the_space_before_a_colon(self):
        from i18n import french_lines
        plain = '<h1>La Nativit\u00e9 : troisi\u00e8me myst\u00e8re</h1><p>Un texte : rien ne change.</p><h2 title="a : b">\u00ab Charbel \u00bb ; <em>quand ?</em></h2>'
        marked = french_lines.mark(plain)
        self.assertEqual(marked.count('\u00a0'), 5)
        self.assertIn('<p>Un texte : rien ne change.</p>', marked)
        self.assertIn('title="a : b"', marked)
        self.assertEqual(french_lines.mark(marked), marked)
        self.assertEqual(french_lines.plain(marked), plain)
        # plain() may only take off what mark() has set: no headline has such a space from its catalog.
        own = [words for path in (ROOT / 'locales/fr').glob('*.json')
               for words in re.findall('"((?:[^"\\\\]|\\\\.)*(?:\u00a0[;:!?\u00bb]|\u00ab\u00a0)(?:[^"\\\\]|\\\\.)*)"', path.read_text(encoding='utf-8'))]
        for path in (ROOT / 'fr').rglob('*.html'):
            page = path.read_text(encoding='utf-8')
            self.assertEqual(french_lines.mark(page), page, path.name)
            headlines = ' '.join(heading[0] for heading in french_lines.HEADING.finditer(page))
            self.assertEqual([words for words in own if words in headlines], [], path.name)


if __name__ == '__main__':
    unittest.main()
