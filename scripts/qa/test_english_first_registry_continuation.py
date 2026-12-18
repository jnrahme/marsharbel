import copy
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.english_first_registry_continuation import expected_family, remove_english_first_families  # noqa: E402


class EnglishFirstRegistryContinuation(unittest.TestCase):
    def mirrors(self, **extra):
        out = {'st-lucy-master': expected_family('st-lucy.html')}
        out.update(extra)
        return out

    def test_listed_exact_family_is_removed(self):
        m = self.mirrors()
        remove_english_first_families(ROOT, m)
        self.assertEqual(m, {})

    def test_unlisted_slug_is_rejected(self):
        m = {'st-not-approved-master': expected_family('st-not-approved.html')}
        before = copy.deepcopy(m)
        remove_english_first_families(ROOT, m)
        self.assertEqual(m, before)

    def test_listed_slug_with_routes_or_render_locales_is_kept(self):
        for key, value in (('routes', {'ar': '/ar/st-lucy'}), ('renderLocales', ['ar'])):
            fam = expected_family('st-lucy.html')
            fam[key] = value
            m = {'st-lucy-master': fam}
            remove_english_first_families(ROOT, m)
            self.assertIn('st-lucy-master', m)

    def test_wrong_family_name_or_extra_field_is_kept(self):
        fam = expected_family('st-lucy.html')
        fam['discoveryRoutes'] = {'en': '/st-lucy'}
        m = {'st-lucy-master': fam, 'other-master': expected_family('st-lucy.html')}
        remove_english_first_families(ROOT, m)
        self.assertEqual(set(m), {'st-lucy-master', 'other-master'})

    def test_config_unchanged_requirement(self):
        data = json.loads((ROOT / 'locales/english-first-saint-books.json').read_text())
        self.assertIn('st-lucy.html', data['pages'])


if __name__ == '__main__':
    unittest.main()
