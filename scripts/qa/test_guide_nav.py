"""Standalone translated guides reuse the shared site header."""
import re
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
FILM = tuple(f'{lang}/charbel-film-premiere.html' for lang in ('ar', 'de', 'es', 'fr', 'hi', 'it', 'pl', 'pt', 'ru', 'th', 'zh-Hans'))


class GuideSharedNavTests(unittest.TestCase):
    def test_translated_nav_labels_stay_plain_text(self):
        from i18n.guide_nav import _translate_nav
        self.assertEqual(_translate_nav('<a>Home</a>', {'Home': 'A & B <C>'}),
                         '<a>A &amp; B &lt;C&gt;</a>')

    def test_each_guide_has_a_picture_with_words_of_its_own_language(self):
        """The words come from pages that are published in this language: nothing is translated for a guide."""
        import html
        import json
        import re
        record = json.loads((ROOT / 'locales/guide-pictures.json').read_text())
        self.assertEqual({f'/{rel.removesuffix(".html")}' for rel in GUIDES}, set(record['guides']))
        for rel in GUIDES:
            text, lang = (ROOT / rel).read_text(), rel.split('/')[0]
            picture = record['pictures'][record['guides'][f'/{rel.removesuffix(".html")}']]
            found = re.findall(r'<section class="guide-picture" aria-labelledby="guide-picture-words"><figure><img src="([^"]+)" alt="([^"]+)"[^>]*>'
                               r'<figcaption id="guide-picture-words">([^<]+)(.*?)</figcaption></figure></section>', text)
            self.assertEqual(len(found), 1, rel)
            source = ''
            if picture.get('credit') == 'portrait':
                from i18n import portrait
                source = ' ' + portrait.credit(lang, ' target="_blank" rel="noopener"')
            words = found[0][2] + found[0][3]
            self.assertTrue(words.endswith(source), f'{rel}: the source of the picture')
            found = [(*found[0][:2], words[:len(words) - len(source)])]
            self.assertTrue(text.index('</header>') < text.index('guide-picture') < text.index('<main'), f'{rel}: the main part is sealed')
            self.assertEqual(found[0][0], picture['src'], rel)
            self.assertTrue((ROOT / picture['src'].lstrip('/')).is_file(), picture['src'])
            for shown, (name, message) in zip(found[0][1:], (picture['alt'], picture['caption'])):
                catalog = json.loads((ROOT / f'locales/{lang}/{name}').read_text())
                self.assertEqual(html.unescape(shown), catalog.get('copy', catalog)[message], rel)
            self.assertLess(text.index('/international.css'), text.index('/guides.css'), rel)

    def test_the_film_pages_lose_their_header_byte_for_byte(self):
        """Their shell is pinned as it was before they had the menu of the site."""
        import re
        from i18n.guide_nav import LIGHT, NAV_JS, without_film_nav
        for rel in FILM:
            text = (ROOT / rel).read_text()
            before = without_film_nav(text)
            self.assertEqual(text.count('<header'), 1, rel)
            languages = re.search(r'<div class="site-shell guide-languages">([\s\S]*?)</div>', text)[1]
            self.assertIn('href="/charbel-film-premiere"', languages, f'{rel}: the English page in the list of languages')
            self.assertIn('class="topbar"', text, rel)
            self.assertNotIn('class="topbar"', before, rel)
            self.assertRegex(before, r'<header><div class="shell masthead"><a class="brand" href="/[^"]+/">[^<]+</a><nav [^>]*class="locale-nav"[^>]*>', rel)
            self.assertEqual(before, without_film_nav(before), rel)
            for part in (LIGHT, NAV_JS):
                self.assertNotIn(part, before, rel)
                with self.assertRaises(ValueError, msg=f'{rel}: a missing part must not pass'):
                    without_film_nav(text.replace(part, ''))
            self.assertEqual(re.sub(r'<header[\s\S]*?</header>', '', before), re.sub(r'<header[\s\S]*?</header>', '', text).replace('\n' + LIGHT, '').replace(NAV_JS + '\n', ''), rel)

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

    def test_builder_gives_every_guide_the_shared_header(self):
        """The builder's own page still has the older header. npm run i18n:check compares the finished files."""
        import importlib.util
        from string import Template
        from i18n.catalog import load_catalog, locale_topics, page_url
        from i18n.tour_nav import tour_nav
        spec = importlib.util.spec_from_file_location('international_builder', ROOT / 'scripts/build-international.py')
        builder = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(builder)
        registry, catalogs = load_catalog(ROOT)
        template = Template((ROOT / 'templates/international/page.html').read_text())
        topics = {page_url(registry, code, topic).strip('/') + '.html': (code, topic)
                  for code in registry['locales'] for topic in locale_topics(registry, code)}
        for name in GUIDES:
            code, topic = topics[name]
            page = builder.render(registry, catalogs[code], code, template, topic)
            self.assertIn('class="shell masthead"', page, (code, topic))
            built = tour_nav(page, ROOT, code)
            self.assertIn('class="topbar"', built, (code, topic))
            self.assertNotIn('class="shell masthead"', built, (code, topic))
            self.assertEqual(built.count('class="locale-nav"'), 1, (code, topic))
            self.assertEqual(tour_nav(built, ROOT, code), built, (code, topic))
        # The pages about the film have a builder of their own, which also marks the places of the menu that are in English.
        from i18n.guide_nav import apply_guide_nav_html
        for code in ('ar', 'de', 'zh-Hans'):
            film = (ROOT / code / 'charbel-film-premiere.html').read_text()
            self.assertEqual(apply_guide_nav_html(film, ROOT, code), film)
            self.assertIn('hreflang="en" aria-label=', re.search(r'<header\b[\s\S]*?</header>', film)[0], code)


if __name__ == '__main__':
    unittest.main()
