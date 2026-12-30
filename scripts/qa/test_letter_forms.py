"""Protect existing Letters before any service script runs."""
import hashlib
from pathlib import Path
import sys
import unittest

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n import page_repairs
from i18n.catalog import read_json
from i18n.keyed_master import apply_keyed_master


class LetterForms(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.registry = read_json(ROOT / 'locales/registry.json')
        cls.family = cls.registry['pageMirrors']['submit-testimony-master']
        cls.routes = {'en': cls.family['english'], **cls.family['routes']}

    def test_rendered_privacy_settings(self):
        for lang in self.registry['locales']:
            with self.subTest(home=lang):
                home = BeautifulSoup((ROOT / self.registry['locales'][lang]['home'].lstrip('/') / 'index.html').read_text(), 'html.parser')
                self.assertEqual(home.select_one('#home-letter-form')['autocomplete'], 'off')
                warning = read_json(ROOT / f'locales/{lang}/home-copy.json')['home.runtime.letter.storageError']
                self.assertEqual(home.select_one('script[src="/letter-draft.js"]')['data-storage-error'], warning)
                self.assertEqual(home.select_one('#home-letter-draft')['autocomplete'], 'off')
                self.assertTrue(home.select_one('#home-letter-draft').has_attr('readonly'))
                self.assertEqual(len(home.select('script[src="/letter-draft.js"]')), 1)
                self.assertLess(str(home).index('/letter-draft.js'), str(home).index('home-letter.js'))
                self.assertEqual(len(home.select('script[src$="home-letter.js?v=20261228-1"]')), 1)
        for lang, route in self.routes.items():
            with self.subTest(form=lang):
                page = BeautifulSoup((ROOT / (route[1:] + '.html')).read_text(), 'html.parser')
                self.assertEqual(page.html['lang'], lang)
                self.assertIn('noindex', page.select_one('meta[name=robots]')['content'].split(','))
                self.assertEqual(len(page.select('figure[data-page-picture] img[alt]')), 1)
                pilgrimage = read_json(ROOT / f'locales/{lang}/pilgrimage-master-copy.json')
                picture = read_json(ROOT / 'locales/guide-pictures.json')['pictures']['monastery']
                self.assertEqual(page.select_one('figure[data-page-picture] img')['alt'], pilgrimage[picture['alt'][1]])
                self.assertEqual(page.select_one('figure[data-page-picture] figcaption').get_text(strip=True),
                                 pilgrimage[picture['caption'][1]])
                self.assertEqual(len(page.select('#testimony-form')), 1)
                self.assertEqual(page.select_one('#testimony-form')['autocomplete'], 'off')
                warning = read_json(ROOT / f'locales/{lang}/home-copy.json')['home.runtime.letter.storageError']
                self.assertEqual(page.select_one('script[src="/letter-draft.js"]')['data-storage-error'], warning)
                self.assertEqual(page.select_one('#testimony-form [name=display_name]')['autocomplete'], 'off')
                self.assertTrue(page.select_one('[name=language]').has_attr('disabled'))
                self.assertTrue(page.select_one('[name=story]').has_attr('readonly'))
                self.assertTrue(page.select_one('#testimony-form').has_attr('inert'))
                self.assertEqual(len(page.select('script[src="/letter-draft.js"]')), 1)
                self.assertLess(str(page).index('/letter-draft.js'), str(page).index('testimony-config.js'))
                for script in ('testimony-client', 'submit-testimony'):
                    self.assertEqual(len(page.select(f'script[src$="{script}.js?v=20261228-1"]')), 1)
                self.assertEqual([option['value'] for option in page.select('select[name=language] option')], ['en', 'ar', 'fr'])
                self.assertEqual({node['name'] for node in page.select('input[type=checkbox][required]')},
                                 {'age_confirmed', 'consent_publish', 'ai_consent'})
                self.assertTrue(page.select_one('#submit-testimony-btn').has_attr('disabled'))

    def test_english_binding_preserves_all_unrelated_bytes(self):
        contract = read_json(ROOT / 'locales/en/submit-testimony-master-bindings.json')
        page = (ROOT / contract['master']).read_bytes()

        def restore(html):
            return page_repairs.sealed_english(ROOT, contract['master'], html)

        # The full binding check also restores earlier navigation and SEO changes.
        bound, _, _ = apply_keyed_master(ROOT, 'submit-testimony-master', 'en')
        self.assertEqual(hashlib.sha256(bound).hexdigest(), contract['masterSha256'])
        before = restore(page)
        for script in (b'testimony-client', b'submit-testimony'):
            tag = b'src="' + script + b'.js?v=20261228-1"'
            for invalid in (b'', tag + tag, tag.replace(b'-1"', b'-0"')):
                with self.assertRaisesRegex(ValueError, 'history protection'):
                    restore(page.replace(tag, invalid))
        self.assertIn(b'consent_publish', before)
        self.assertEqual(restore(page.replace(b'consent_publish', b'changed', 1)),
                         before.replace(b'consent_publish', b'changed', 1))
        with self.assertRaisesRegex(ValueError, 'history protection'):
            restore(page.replace(b'autocomplete="off" aria-describedby="name-help', b'autocomplete="on" aria-describedby="name-help', 1))


if __name__ == '__main__':
    unittest.main()
