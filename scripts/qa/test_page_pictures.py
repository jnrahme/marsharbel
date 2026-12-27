"""A picture on every page (rule of the owner), and the ones that come after the seals."""
import html
import json
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n import page_pictures, page_repairs  # noqa: E402

SITE = 'https://marsharbel.com'
# Texts of the law, and the two pages about the film, whose head holds the dates and the trailer.
WITHOUT = {'/privacy-policy', '/terms-of-service', '/accessibility', '/saint-charbel-movie', '/ar/saint-charbel-movie'}


class PagePictures(unittest.TestCase):
    def test_every_page_of_the_sitemap_shows_a_picture(self):
        without = set()
        for address in re.findall(r'<loc>([^<]+)</loc>', (ROOT / 'sitemap.xml').read_text(encoding='utf-8')):
            route = address.removeprefix(SITE)
            name = route.strip('/')
            path = ROOT / (f'{name}/index.html' if route.endswith('/') and name else f'{name}.html' if name else 'index.html')
            body = re.sub(r'<(header|footer|script|template)\b[\s\S]*?</\1>', '', path.read_text(encoding='utf-8'))
            if not re.search(r'<(?:img|video|iframe|picture|canvas)\b', body):
                without.add(route)
        self.assertEqual(without - WITHOUT, set(), 'give these pages a picture: locales/guide-pictures.json')

    def test_the_picture_comes_off_byte_for_byte(self):
        registry = json.loads((ROOT / 'locales/registry.json').read_text(encoding='utf-8'))
        pages = json.loads((ROOT / page_pictures.RECORD).read_text(encoding='utf-8'))['pages']
        self.assertGreater(len(pages), 20)
        for name in pages:
            with self.subTest(name):
                page = (ROOT / f'{name}.html').read_text(encoding='utf-8')
                self.assertEqual(page.count('data-page-picture'), 1)
                bare = page_pictures.take(page)
                self.assertNotIn('data-page-picture', bare)
                self.assertEqual(page_pictures.add(ROOT, name.split('/')[0], name, bare), page)
                self.assertEqual(page_repairs.apply(ROOT, registry, page), page)
                self.assertEqual(page_repairs.restore(page, ROOT), page_repairs.restore(bare, ROOT))
                self.assertEqual(page_pictures.take(page.encode()), bare.encode())

    def test_the_mark_stands_only_where_the_records_put_it(self):
        # take() removes every figure with this mark before a seal is compared, so nobody else may use the mark.
        listed = {f'{name}.html' for name in json.loads((ROOT / page_pictures.RECORD).read_text(encoding='utf-8'))['pages']}
        english = json.loads((ROOT / 'locales/en/page-pictures-copy.json').read_text(encoding='utf-8'))
        for path in [page for depth in ('*.html', '*/*.html', '*/*/*.html', '*/*/*/*.html') for page in ROOT.glob(depth)]:
            name = path.relative_to(ROOT).as_posix()
            if name.split('/')[0] in {'node_modules', 'src', 'docs', 'tests', 'output'}:
                continue
            page = path.read_text(encoding='utf-8')
            marks = page.count('data-page-picture')
            self.assertLessEqual(marks, 1, name)
            if marks and name not in listed:
                self.assertIn(name, english['pages'], name)
                words = page_pictures.FIGURE.search(page)[0]
                source = page_pictures.FIGURE.search((ROOT / 'src/pages' / name).read_text(encoding='utf-8'))[0]
                for key in english['pages'][name]:
                    source = source.replace('{{copy page-pictures ' + key + '}}', html.escape(english['copy'][key], quote=True).replace('&#x27;', "'"))
                self.assertEqual(re.sub(r' class="is-(?:portrait|square-ish)"', '', words), source, name)  # The builder adds the shape.
                for key in english['pages'][name]:
                    self.assertIn(html.escape(english['copy'][key], quote=True).replace('&#x27;', "'"), words, name)

    def test_its_words_are_published_in_the_language_of_the_page(self):
        record = json.loads((ROOT / page_pictures.RECORD).read_text(encoding='utf-8'))
        for name, key in record['pages'].items():
            for part in ('alt', 'caption'):
                words = page_pictures.say(ROOT, name.split('/')[0], record['pictures'][key][part])
                self.assertTrue(words.strip(), f'{name}: {part}')
            self.assertTrue((ROOT / record['pictures'][key]['src'].lstrip('/')).exists(), key)


if __name__ == '__main__':
    unittest.main()
