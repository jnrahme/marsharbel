"""Exact nine-route registry inversion, never a copy/publication approval."""
import copy
import hashlib
import itertools
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / 'scripts'), str(ROOT / 'scripts/qa')]
from i18n.arabic_prayer_registry_continuation import SLUGS, expected_family
from i18n.secret_prayers_registry_continuation import registry_preimage, ORIGINAL_SHA256


class ArabicPrayerRegistryContinuation(unittest.TestCase):
    def setUp(self):
        self.base = json.loads((ROOT / 'locales/registry.json').read_bytes())
        for slug in SLUGS:
            self.base['pageMirrors'].pop(slug + '-master', None)

    def raw(self, data):
        return (json.dumps(data, ensure_ascii=False, indent=1) + '\n').encode()

    def check(self, data):
        self.assertEqual(hashlib.sha256(registry_preimage(ROOT, self.raw(data))).hexdigest(), ORIGINAL_SHA256)

    def test_every_subset_restores_fixed_historical_hash(self):
        for size in range(len(SLUGS) + 1):
            for subset in itertools.combinations(SLUGS, size):
                data = copy.deepcopy(self.base)
                for slug in subset:
                    data['pageMirrors'][slug + '-master'] = expected_family(slug)
                self.check(data)

    def test_each_family_field_and_extra_field_rejected(self):
        for slug in SLUGS:
            for field, value in (
                ('master', 'foreign.html'), ('english', '/foreign'),
                ('routes', {'ar': '/ar/foreign'}),
                ('renderLocales', []), ('discoveryRoutes', {}),
                ('unapproved', True),
            ):
                data = copy.deepcopy(self.base)
                data['pageMirrors'][slug + '-master'] = expected_family(slug)
                data['pageMirrors'][slug + '-master'][field] = value
                with self.assertRaises(ValueError, msg=slug + ':' + field):
                    registry_preimage(ROOT, self.raw(data))

    def test_new_locale_wrong_default_and_missing_field_rejected(self):
        for slug in SLUGS:
            for change in ('locale', 'default', 'missing'):
                data = copy.deepcopy(self.base)
                family = expected_family(slug)
                if change == 'locale':
                    family['routes']['fr'] = '/fr/' + slug
                    family['renderLocales'].append('fr')
                elif change == 'default':
                    family['discoveryRoutes']['x-default'] = '/ar/' + slug
                else:
                    del family['master']
                data['pageMirrors'][slug + '-master'] = family
                with self.assertRaises(ValueError):
                    registry_preimage(ROOT, self.raw(data))

    def test_unknown_tenth_route_and_unrelated_drift_rejected(self):
        for change in ('tenth', 'locale', 'serializer'):
            data = copy.deepcopy(self.base)
            for slug in SLUGS:
                data['pageMirrors'][slug + '-master'] = expected_family(slug)
            if change == 'tenth':
                data['pageMirrors']['saint-charbel-prayer-for-foreign-master'] = expected_family(SLUGS[0])
            elif change == 'locale':
                data['locales']['ar']['nativeName'] = 'foreign'
            raw = self.raw(data) if change != 'serializer' else json.dumps(data).encode()
            with self.assertRaises(ValueError):
                registry_preimage(ROOT, raw)
        with self.assertRaises(ValueError):
            expected_family('saint-charbel-prayer-for-foreign')


if __name__ == '__main__':
    unittest.main()
