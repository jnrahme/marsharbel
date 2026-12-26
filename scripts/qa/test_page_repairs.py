"""Translated pages after their last repairs: menus without English words, links to the reader's own pages, whole Thai words."""
import json
from html import unescape
from pathlib import Path
import re
import sys
import unittest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n import page_repairs as repairs, thai_lines
from i18n.page_mirror import twin_routes

REGISTRY = json.loads((ROOT / 'locales/registry.json').read_text())
LANGUAGES = [code for code in REGISTRY['locales'] if code != REGISTRY['defaultLocale']]
PAGES = {path.relative_to(ROOT).as_posix(): path.read_text(encoding='utf-8') for code in LANGUAGES for path in sorted((ROOT / code).rglob('*.html'))}
KEPT = re.compile(r'<(thai-word(?:-wide)?)>([^<]*)</\1>')


class EveryLanguage(unittest.TestCase):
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


class ThaiWords(unittest.TestCase):
    def setUp(self):
        self.pages = {name: page for name, page in PAGES.items() if name.startswith('th/')}
        listed = json.loads((ROOT / thai_lines.LIST).read_text(encoding='utf-8'))
        self.words = listed['words'] + listed['wide']

    def test_listed_words_are_whole_in_every_heading(self):
        for name, page in self.pages.items():
            for heading in re.findall(r'<h[2-4]\b[^>]*>[\s\S]*?</h[2-4]>', page):
                rest = KEPT.sub('', heading)
                self.assertFalse([word for word in self.words if word in rest], f'{name}: {heading[:200]}')
        self.assertGreater(sum(len(KEPT.findall(page)) for page in self.pages.values()), 100)

    def test_the_text_stays_letter_by_letter_as_it_is(self):
        # Invisible characters would travel along with a copied name, and a <wbr> puts a space into the name for screen readers.
        for name, page in self.pages.items():
            self.assertFalse(re.search('[\u200b\u2060\ufeff]', page), name)
            for heading in re.findall(r'<h[1-4]\b[^>]*>[\s\S]*?</h[1-4]>', page):
                self.assertNotIn('<wbr', heading, name)
            self.assertEqual(set(word for _, word in KEPT.findall(page)) - set(self.words), set(), name)
            self.assertEqual(page.count('<thai-word'), len(KEPT.findall(page)), name)
            outside = KEPT.sub('', re.sub(r'<h[1-4]\b[^>]*>[\s\S]*?</h[1-4]>|(?<=</strong>)<span>[\s\S]*?</span>', '', page))
            self.assertNotIn('thai-word', outside, f'{name}: only headings and the words under the years are marked')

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


if __name__ == '__main__':
    unittest.main()
