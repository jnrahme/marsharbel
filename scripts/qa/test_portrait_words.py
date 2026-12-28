"""The best-known portrait of the saint is no photograph of him, and no page may say so again, in any language.

test_prayer_keyed_masters.py runs these checks in its own step.
"""
import json
from pathlib import Path
import re
import subprocess
import sys
import unittest

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n import portrait
from i18n.reviewed_history import digest

FILES = (portrait.FILE, 'charbel-portrait-before-1898.webp')  # Two copies of the same picture.
REGISTRY = json.loads((ROOT / 'locales/registry.json').read_text(encoding='utf-8'))
# What the pages said until December 26, 2026.
OLD = re.compile(r'''historic (photograph|image)|photograph kept|photograph of Saint Charbel.s face|(taken|dates to) before 1898|photographer unknown|crowd gathered around a monk
|الصورة التاريخية|قبل عام 1898\.|المصو[ّ]?ر مجهول|historische[ns]? Foto|vor 1898|Fotograf unbekannt|fotograf[ií]a hist[oó]rica|antes de 1898|fot[oó]grafo desconocido
|photographie historique|avant 1898|photographe inconnu|fotografia storica|prima del 1898|fotografo sconosciuto|historyczn\w+ (fotograf|zdj)|przed 1898|fotograf nieznany
|историческ\w+ фото|до 1898|фотограф неизвестен|ऐतिहासिक तस्वीर|1898 से पहले|छायाकार अज्ञात|ภาพถ่ายประวัติศาสตร์|ก่อนปี ค\.ศ\. 1898|ไม่ทราบชื่อช่างภาพ|历史照片|摄影者不详'''.replace('\n', ''), re.I)
words_of = lambda node: ' '.join(node.get_text().split())


def served():
    """{path: page} for every served page that shows the portrait or speaks of it."""
    names = subprocess.run(['git', '-C', str(ROOT), 'ls-files', '-z', '--', '*.html'], capture_output=True, text=True, check=True).stdout.split('\0')
    # Build fragments have no document language. Check the complete served pages that contain them.
    skip = ('docs/', 'drafts/', 'node_modules/', 'partials/', 'personal-docs/', 'source-pages/', 'src/', 'templates/', 'tests/')
    pages = {name: (ROOT / name).read_text(encoding='utf-8') for name in names if name and not name.startswith(skip) and (ROOT / name).is_file()}
    return {name: page for name, page in pages.items() if any(file in page for file in FILES)}


def page_of(family, lang):
    routes = REGISTRY['pageMirrors'][family]
    return (routes['english'] if lang == 'en' else routes['routes'][lang]).lstrip('/') + '.html'


class Portrait(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.pages = served()

    def test_every_language_has_its_words(self):
        for lang in portrait.LANGUAGES:
            copy = portrait.words(lang)
            for key, message in copy.items():
                self.assertNotRegex(message, OLD, f'{lang} {key}')
            self.assertIn('1950', copy['portrait.caption'], lang)
            plain = portrait.LINK.sub(r'\1', copy['portrait.credit'])
            if lang == 'ar':  # The build sets Latin names apart in Arabic. These sentences have none.
                self.assertNotRegex(' '.join([copy['portrait.alt'], copy['portrait.caption'], copy['portrait.caption-short'], plain]), r'[A-Za-z]')

    def test_the_first_card_of_every_homepage_has_the_same_words(self):
        for lang in portrait.LANGUAGES:
            copy, home = portrait.words(lang), json.loads((ROOT / f'locales/{lang}/home-copy.json').read_text(encoding='utf-8'))
            caption = copy['portrait.caption-short'] + ('' if lang == 'zh-Hans' else ' ') + portrait.LINK.sub(r'\1', copy['portrait.credit'])
            self.assertEqual(home['home.start-here-who-was-saint.face-alt'], copy['portrait.alt'], lang)
            self.assertEqual(home['home.start-here-who-was-saint.face-caption'], caption, lang)

    def test_every_picture_is_described_and_explained_in_these_words(self):
        seen = 0
        for name, page in self.pages.items():
            soup = BeautifulSoup(page, 'html.parser')
            copy = portrait.words(soup.html['lang'])
            captions = {' '.join((copy[key] + ' ' + portrait.LINK.sub(r'\1', copy['portrait.credit'])).split()) for key in ('portrait.caption', 'portrait.caption-short')}
            captions |= {caption.replace('。 ', '。') for caption in captions}
            for picture in soup.select('img[src]'):
                if not picture['src'].endswith(FILES) or not picture.get('alt'):
                    continue  # A small picture beside a news line has an empty alt text on purpose.
                self.assertEqual(picture['alt'], copy['portrait.alt'], name)
                figure = picture.find_parent('figure')
                if figure:
                    self.assertIn(words_of(figure.figcaption), captions, name)
                seen += 1
        self.assertGreaterEqual(seen, 36, 'the portrait left some pages')

    def test_no_page_calls_it_a_photograph_from_his_lifetime(self):
        for name, page in self.pages.items():
            soup = BeautifulSoup(page, 'html.parser')
            texts = [text for text in soup.find_all(string=True) if text.parent.name != 'style']
            texts += [node[attribute] for attribute in ('alt', 'title', 'content', 'aria-label') for node in soup.find_all(attrs={attribute: True})]
            for text in texts:
                self.assertNotRegex(' '.join(text.split()), OLD, name)

    def test_archive_distinguishes_the_portrait_from_the_annaya_group(self):
        page = BeautifulSoup(self.pages['art/lebanese-saints.html'], 'html.parser')
        face = page.select_one('[data-picture="saint-charbel"]')
        group = page.select_one('[data-picture="annaya-1950"]')
        self.assertEqual(face.img['alt'], portrait.words('en')['portrait.alt'])
        self.assertNotIn('photos', face['data-subjects'].split())
        self.assertIn('photos', group['data-subjects'].split())
        self.assertIn('1950', words_of(group))
        self.assertNotEqual(face.img['src'], group.img['src'])

    def test_the_reviewed_words_come_back_exactly_before_a_pin_is_read(self):
        for family, data in portrait.FAMILIES.items():
            for lang in data['languages']:
                name = page_of(family, lang)
                page = (ROOT / name).read_text(encoding='utf-8')
                reviewed, today = portrait.pair(family, lang)
                sealed = portrait.strip(page)
                self.assertEqual((page.count(today), sealed.count(reviewed), sealed.count(today)), (1, 1, 0), name)
                self.assertEqual(portrait.apply(family, lang, sealed), page, name)
                self.assertEqual(portrait.strip(page.encode()), sealed.encode(), name)
                self.assertEqual(digest(page), digest(sealed), name)
                changed = page.replace('1950', '1951') if '1950' in today else page.replace(f'alt="{portrait.words(lang)["portrait.alt"]}', 'alt="x')
                self.assertNotEqual(changed, page, name)
                self.assertNotEqual(digest(changed), digest(sealed), f'{name}: another word must fail the pin')

    def test_the_source_of_the_life_page_names_the_messages(self):
        page = (ROOT / 'src/pages/history.html').read_text(encoding='utf-8')
        reviewed, today = portrait.source()
        self.assertEqual((page.count(today), portrait.strip(page).count(reviewed)), (1, 1))

    def test_module_and_messages_take_part_in_the_citation_proof(self):
        from i18n.citation_amendment import _TOOL_FILES
        self.assertLessEqual(set(portrait.INPUTS), set(_TOOL_FILES))


if __name__ == '__main__':
    unittest.main()
