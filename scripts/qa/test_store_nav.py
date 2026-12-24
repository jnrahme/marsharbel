"""The Store nav inverse removes one exact line and nothing else."""
import sys
import unittest
from pathlib import Path

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.store_nav import strip, wording

LINE = '\n        <a href="./store">Store</a>'
PAGE = '<header><nav class="links" aria-label="Primary">\n        <a href="./">Home</a>{}\n        </nav></header><main>{}</main>'


class StoreNav(unittest.TestCase):
    def test_exact_inverse_for_text_and_bytes(self):
        for prefix in ('./', '../', '../../'):
            page = PAGE.format(LINE.replace('./', prefix), 'body')
            self.assertEqual(strip(page), PAGE.format('', 'body'))
            self.assertEqual(strip(page.encode()), PAGE.format('', 'body').encode())

    def test_every_other_byte_still_reaches_the_pin(self):
        for changed in (LINE.replace('Store<', 'Shop<'), LINE.replace('./store', './shop'),
                        LINE.replace('./store', 'https://example.invalid/store'),
                        LINE.replace('<a ', '<a rel="nofollow" '), LINE + '\n        <a href="./x">X</a>'):
            page = PAGE.format(changed, 'body')
            self.assertEqual(strip(page), page, changed)

    def test_body_link_is_never_removed(self):
        page = PAGE.format('', LINE + '\n        </nav>')
        self.assertEqual(strip(page), page)

    def test_only_one_line_is_removed(self):
        page = PAGE.format(LINE + LINE, 'body')
        self.assertEqual(strip(page), PAGE.format(LINE, 'body'))

    def test_wording_credit_needs_one_real_nav_link(self):
        soup = lambda *parts: BeautifulSoup(PAGE.format(*parts), 'html.parser')
        self.assertEqual(wording(ROOT, soup(LINE, '')), {'Store': 1})
        for page in (soup('', LINE), soup(LINE + LINE, ''), soup(LINE.replace('Store<', 'Buy now<'), '')):
            self.assertFalse(wording(ROOT, page))


if __name__ == '__main__':
    unittest.main()
