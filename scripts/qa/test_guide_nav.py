"""Standalone translated guides reuse the shared site header."""
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
GUIDES = (
    'ar/rosary-guide.html',
    'de/rosenkranz.html',
    'en/annaya.html',
    'en/biography.html',
    'en/novena.html',
    'en/rosary.html',
    'es/fiesta.html',
    'es/rosario.html',
    'fr/chapelet.html',
    'it/rosario.html',
    'pl/rozaniec.html',
    'pt/festa.html',
    'pt/rosario.html',
)
FILM = (
    'ar/charbel-film-premiere.html',
    'de/charbel-film-premiere.html',
)


class GuideSharedNavTests(unittest.TestCase):
    def test_translated_nav_labels_stay_plain_text(self):
        from i18n.guide_nav import _translate_nav
        self.assertEqual(_translate_nav('<a>Home</a>', {'Home': 'A & B <C>'}),
                         '<a>A &amp; B &lt;C&gt;</a>')

    def test_guides_carry_shared_header_in_page_language(self):
        for rel in GUIDES:
            text = (ROOT / rel).read_text()
            lang = 'en' if rel.startswith('en/') else rel.split('/', 1)[0]
            self.assertIn('class="topbar"', text, rel)
            self.assertIn('nav class="links"', text.replace("'", '"'), rel)
            self.assertIn('/styles.css', text, rel)
            self.assertIn('nav.js', text, rel)
            self.assertIn('translate.js', text, rel)
            self.assertEqual(text.count('class="locale-nav"'), 1, rel)
            self.assertNotIn('class="shell masthead"', text, rel)
            self.assertEqual(text.count('id="sc-language-select"'), 0, rel)
            if lang != 'en':
                self.assertIn(f'href="/{lang}/stories"', text, rel)
                self.assertNotIn('href="/store"', text, rel)
                self.assertNotIn('>Store</a>', text, rel)
            home = '/' if lang == 'en' else f'/{lang}/'
            self.assertIn(f'class="brand" href="{home}"', text, rel)

    def test_film_premiere_keeps_its_own_header(self):
        for rel in FILM:
            text = (ROOT / rel).read_text()
            self.assertIn('class="shell masthead"', text, rel)
            self.assertNotIn('class="topbar"', text, rel)

    def test_builder_emits_shared_nav_and_keeps_film_header(self):
        import importlib.util
        spec = importlib.util.spec_from_file_location('international_builder', ROOT / 'scripts/build-international.py')
        builder = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(builder)
        rendered = builder.outputs(ROOT)
        rosary = rendered[ROOT / 'ar/rosary-guide.html']
        self.assertIn('class="topbar"', rosary)
        self.assertIn('القائمة الرئيسية', rosary)
        self.assertIn('class="locale-nav"', rosary)
        film = rendered[ROOT / 'ar/charbel-film-premiere.html']
        self.assertIn('class="shell masthead"', film)
        self.assertNotIn('class="topbar"', film)


if __name__ == '__main__':
    unittest.main()
