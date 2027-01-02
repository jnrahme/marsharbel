"""Every prayer and every Bible verse comes from a Catholic or Maronite source: the owner's rule of 31 December 2026.

A verse stands as a Catholic Bible prints it. A text by a Catholic translator is not enough: the Bible Society printed
Figueiredo in London in 1866 and Wujek in Warsaw in 1923, both without the seven books that Protestant Bibles leave out.
"""
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n import arabic_library_sources as arabic  # noqa: E402
from i18n.catalog import public_html_files  # noqa: E402

# Bibles and prayer books that are not Catholic prints, by the names that pages of each language use for them.
# RSV-CE and NRSV-CE are Catholic editions.
LATIN = '|'.join((
    r'N?KJV|King James|NIV|New International Version|ESV|English Standard Version|NRSV(?!-?CE)|NASB|New American Standard|ASV',
    r'World English Bible|Book of Common Prayer|Cranmer|Pusey|Nicene and Post-Nicene|Bible Society',
    r'Louis Segond|Segond ?(?:19|21)\d*|Ostervald|Darby',
    r'Reina[- ]Valera|Nueva Versión Internacional',
    r'Ferreira de Almeida|Almeida (?:Revista|Corrigida|Atualizada)|Nova Versão Internacional|Figueiredo[^<\n]{0,20}(?:1866|Lond(?:on|res))',
    r'Diodati|Riveduta',
    r'Lutherbibel|Luther ?(?:19|20)\d\d|Elberfelder|Schlachter',
    r'Bibli[ai] Gdańsk(?:a|iej)|Bibli[ai] Warszawsk(?:a|iej)|Wuj(?:ek|ka)[^<\n]{0,20}1923'))
OTHER = r'فان ?د[اي]ي?ك|ڤان|Синодальн|和合本|พระคริสตธรรม|ฉบับมาตรฐาน|भारतीय बाइब'
PROTESTANT = re.compile(rf'(?<![^\W\d_])(?:{LATIN})(?![^\W\d_])|{OTHER}')

# Three pages that stood on Anglican prints, and the Catholic pages that their prayers are taken from now.
REPAIRED = {
    'massabki-brothers-prayer.html': [
        'https://www.vatican.va/archive/compendium_ccc/documents/archive_2005_compendium-ccc_en.html',
        'https://www.drbo.org/chapter/21026.htm'],
    'st-augustine-of-hippo-prayer.html': [
        'https://www.vatican.va/content/catechism/en/part_one/section_one/chapter_one/i_the_desire_for_god.html',
        'https://www.vatican.va/content/benedict-xvi/en/audiences/2008/documents/hf_ben-xvi_aud_20080130.html'],
    'st-john-chrysostom-prayer.html': [
        'https://ukrcatholic.org/fileadmin/user_upload/PDFs/Our_Faith/The_Divine_Liturgy_of_St._John_Chrysostom.pdf#page=2',
        'https://ukrcatholic.org/our-faith/our-spirituality/liturgy-and-prayer/the-divine-liturgy-of-st-john-chrysostom'],
}

# Two English pages had a verse inside a text without the name of a Bible, one of them in the words of a Protestant one.
VERSES = {
    'all-saints-and-all-souls.html': '“a great multitude, which no man could number, of all nations and tribes and peoples '
                                     'and tongues, standing before the throne” (Revelation 7:9, Douay-Rheims)',
    'st-augustine-of-hippo.html': '“put ye on the Lord Jesus Christ: and make not provision for the flesh in its '
                                  'concupiscences” (Romans 13:14, Douay-Rheims)',
}

# The English Bible named on a translated page: the verse there is a translation of ours, and it waits for the words of the
# Catholic Bible of that language. No page may be added. The first two only give the older number of a psalm.
ENGLISH_BIBLE = re.compile(r'Douay|Дуэ-|دواي|الدووي|杜埃')
THROUGH_ENGLISH = {'pl/pielgrzymka.html', 'pt/peregrinacao.html',
                   *(f'{lang}/index.html' for lang in ('ar', 'de', 'es', 'fr', 'hi', 'it', 'pl', 'pt', 'ru', 'th', 'zh-Hans')),
                   'ar/testimonies.html', 'ru/palomnichestvo.html', 'zh-Hans/saint-charbel-hermitage.html'}


class CatholicSources(unittest.TestCase):
    def test_augustine_heading_quotes(self):
        from bs4 import BeautifulSoup
        page = BeautifulSoup((ROOT/'st-augustine-of-hippo-prayer.html').read_text(), 'html.parser')
        self.assertEqual([h.get_text() for h in page.select('.prayer-card h3')],
                         ['"Our Heart Is Restless"', '"Late Have I Loved You"'])

    def test_no_page_in_any_language_names_a_protestant_bible_or_prayer_book(self):
        # The candle pages are not in public_html_files. Scripts carry verses too: the books, the verse of the day.
        served = [*public_html_files(ROOT), *ROOT.glob('light/*.html'), *ROOT.glob('*.js')]
        self.assertGreater(len(served), 700)
        named = {}
        for file in served:
            found = set(PROTESTANT.findall(file.read_text(encoding='utf-8')))
            if found:
                named[file.relative_to(ROOT).as_posix()] = found
        self.assertEqual(named, {})

    def test_the_names_are_known_and_catholic_editions_are_not_taken_for_them(self):
        for text in ('Psalm 27:4 (NIV)', 'John 3:16, NKJV', 'the 1662 Book of Common Prayer', 'Louis Segond 1910', 'Segond 21',
                     'Reina-Valera 1960', 'Almeida Corrigida', 'Figueiredo, Londres 1866', 'Diodati', 'Luther 1912',
                     'Biblii Gdańskiej', 'Biblia Wujka 1923', 'Biblia Jakuba Wujka, wyd. 1923', 'Figueiredo, London 1866',
                     'António Pereira de Figueiredo, 1866, ortografia atualizada', 'ترجمة فان دايك', 'Синодальный перевод', '和合本', 'พระคริสตธรรมคัมภีร์'):
            with self.subTest(other=text):
                self.assertRegex(text, PROTESTANT)
        for text in ('Douay-Rheims', 'RSV-CE', 'NRSV-CE', 'NRSVCE', 'NABRE', 'Bible Glaire', 'Torres Amat', 'Bibbia Martini, 1835',
                     'António Pereira de Figueiredo, São Paulo, 1950', 'Biblia Jakuba Wujka, Warszawa 1886', 'Allioli-Arndt, 1914',
                     'الترجمة اليسوعية', '«Жизнь с Богом»', '《思高圣经》', 'พระคัมภีร์คาทอลิก', 'Estambul', 'motivation'):
            with self.subTest(catholic=text):
                self.assertNotRegex(text, PROTESTANT)

    def test_the_repaired_pages_link_the_page_their_prayer_is_taken_from(self):
        for page, sources in REPAIRED.items():
            html = (ROOT / page).read_text()
            for source in sources:
                with self.subTest(page=page, source=source):
                    self.assertEqual(html.count(f'<li><a href="{source}" '), 1)

    def test_a_verse_inside_a_text_has_the_words_and_the_name_of_a_catholic_bible(self):
        for page, verse in VERSES.items():
            with self.subTest(page=page):
                self.assertEqual((ROOT / page).read_text().count(verse), 1)

    def test_no_further_page_translates_a_verse_from_the_english_bible(self):
        found = set()
        for file in public_html_files(ROOT):
            page = file.relative_to(ROOT).as_posix()
            lang = page.split('/')[0]
            if '/' in page and lang != 'en' and (ROOT / 'locales' / lang).is_dir() and ENGLISH_BIBLE.search(file.read_text()):
                found.add(page)
        self.assertEqual(found, THROUGH_ENGLISH)

    def test_the_russian_hermitage_quotes_the_bible_that_it_names(self):
        words = json.loads((ROOT / 'locales/ru/page-repairs.json').read_text())['ru/saint-charbel-hermitage']
        self.assertIn('Брюссель, 1973', words['quoteCite'])
        html = (ROOT / 'ru/saint-charbel-hermitage.html').read_text()
        for name, text in words.items():
            with self.subTest(message=name):
                self.assertEqual(html.count(text), 1)


class ArabicPages(unittest.TestCase):
    """New Arabic words wait for a native reader. Until then, what has no Catholic source in Arabic is not on the page."""

    @classmethod
    def setUpClass(cls):
        cls.page = (ROOT / 'ar/prayer-library.html').read_text()

    def test_the_entries_without_a_catholic_source_are_off_and_no_other(self):
        def cards(html):
            return re.findall(r'<article class="card prayer-card" id="([^"]+)"', html)
        english = cards((ROOT / 'prayer-library.html').read_text())
        self.assertLess(set(arabic.CARDS), set(english))
        self.assertEqual(cards(self.page), [card for card in english if card not in arabic.CARDS])
        for gone in ('class="scripture-quote"', 'دواي', arabic.POINTER, *arabic.CARDS):
            self.assertNotIn(gone, self.page)
        self.assertLessEqual(set(re.findall(r'href="#([^"]+)"', self.page)), set(re.findall(r'\bid="([^"]+)"', self.page)))

    def test_three_pages_wait_for_their_verse(self):
        waiting = {'ar/gallery.html', 'ar/miracles/index.html', 'ar/saints.html'}
        with_verse = {'ar/index.html', 'ar/pilgrimage.html', 'ar/testimonies.html'}
        for file in ROOT.glob('ar/**/*.html'):
            page, html = file.relative_to(ROOT).as_posix(), file.read_text()
            with self.subTest(page=page):
                self.assertEqual(html.count('<figure class="scripture-quote">'), page in with_verse)
                self.assertEqual(html.count('<!-- The verse waits for a native reader: docs/arabic-library-sources.md -->'), page in waiting)

    def test_a_part_that_is_missing_or_there_twice_stops_the_build(self):
        with self.assertRaises(ValueError):
            arabic.take_out(arabic.FAMILY, arabic.LANG, self.page)  # Everything is taken out already.
        self.assertEqual(arabic.once('b', 'abc', 'b'), 'ac')
        for text in ('ac', 'abbc'):
            with self.assertRaises(ValueError):
                arabic.once('b', text, 'b')

    def test_other_pages_and_languages_stay_as_they_are(self):
        for family, lang in ((arabic.FAMILY, 'en'), ('angel-prayers-master', arabic.LANG)):
            self.assertIs(arabic.take_out(family, lang, self.page), self.page)


# Cards "Saint of the Day" that name or link an Orthodox site. Each still needs its Catholic source; none may be added.
ORTHODOX = re.compile(r'oca\.org|johnsanidopoulos\.com|goarch\.org|antiochian\.org|\bOCA\b|Orthodox Church')
STILL_ORTHODOX = 75
REPAIRED_CARDS = {'2027-01-07', '2027-01-08', '2027-01-09', '2027-01-11', '2027-01-13', '2027-01-14', '2027-02-09'}


class SaintCards(unittest.TestCase):
    def setUp(self):
        self.entries = json.loads((ROOT / 'locales/saint-day-archive.json').read_text())['entries']
        self.found = set()
        for item in self.entries:
            words = [item['entry'].get('infoUrl') or ''] if 'entry' in item else [item.get('reviewedHtml') or '']
            if ORTHODOX.search(' '.join(words + [text.get('provenance') or '' for text in item.get('copy', {}).values()])):
                self.found.add(item['date'])

    def test_no_further_card_leans_on_an_orthodox_site(self):
        self.assertLessEqual(len(self.found), STILL_ORTHODOX)

    def test_repaired_cards_stay_repaired_on_every_page_in_every_language(self):
        self.assertFalse(self.found & REPAIRED_CARDS)
        source = {item['date']: item['entry']['infoUrl'] for item in self.entries if item['date'] in REPAIRED_CARDS}
        calendar = {item['date']: item['entry']['sources'][0] for item in self.entries if item['date'] in REPAIRED_CARDS}
        self.assertEqual(set(source), REPAIRED_CARDS)
        for lang in ('', 'ar/', 'de/', 'es/', 'fr/', 'hi/', 'it/', 'pl/', 'pt/', 'ru/', 'th/', 'zh-Hans/'):
            archive = (ROOT / f'{lang}saint-of-the-day.html').read_text()
            cards = [(day, re.search(rf'<article[^>]* id="saint-day-{day}"[^>]*>[\s\S]*?</article>', archive)[0]) for day in sorted(REPAIRED_CARDS)]
            # The cards of a homepage are those of the next days only.
            cards += [(m[1], m[0]) for m in re.finditer(r'<template data-saint-date="([\d-]+)">[\s\S]*?</template>', (ROOT / f'{lang}index.html').read_text()) if m[1] in REPAIRED_CARDS]
            for day, card in cards:
                with self.subTest(page=lang or 'en/', day=day):
                    self.assertFalse(ORTHODOX.search(card))
                    self.assertIn(source[day], card)
                    self.assertIn(f'href="{calendar[day]}"', card, 'the calendar that has the day')


if __name__ == '__main__':
    unittest.main()
