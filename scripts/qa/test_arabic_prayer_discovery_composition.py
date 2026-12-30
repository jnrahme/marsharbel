"""Exact-nine discovery composition, isolated from historical proof execution."""
import copy
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.prayer_metadata import compose_arabic_prayer_heads, ARABIC_PRAYER_SLUGS


class PrayerDiscoveryComposition(unittest.TestCase):
    def fixture(self):
        slug = ARABIC_PRAYER_SLUGS[0]
        en, ar = '/' + slug, '/ar/' + slug
        cfg = dict(master=slug + '.html', english=en, routes={'ar': ar},
                   renderLocales=['ar'],
                   discoveryRoutes={'en': en, 'ar': ar, 'x-default': en})
        registry = {'site': 'https://marsharbel.com',
                    'pageMirrors': {slug + '-master': cfg}}
        path = ROOT / (slug + '.html')
        page = ('<html><head><link rel="canonical" href="https://marsharbel.com'
                + en + '" /><link rel="alternate" hreflang="en" href="https://marsharbel.com'
                + en + '" />\n</head><body><main>UNCHANGED</main></body></html>')
        return registry, path, page

    def test_head_only_idempotent_and_one_source_input(self):
        registry, path, page = self.fixture()
        first = compose_arabic_prayer_heads(ROOT, registry, {path: page}, True)
        self.assertEqual(set(first), {path})
        self.assertEqual(first[path].split('</head>')[1], page.split('</head>')[1])
        self.assertEqual(first[path].count('hreflang="ar"'), 1)
        self.assertEqual(compose_arabic_prayer_heads(ROOT, registry, dict(first), True), first)

    def test_absent_families_and_unknown_tenth_untouched(self):
        registry, path, page = self.fixture()
        registry['pageMirrors'] = {'foreign-master': registry['pageMirrors'].popitem()[1]}
        self.assertEqual(compose_arabic_prayer_heads(ROOT, registry, {path: page}, True), {path: page})

    def test_wrong_family_shape_rejected(self):
        registry, path, page = self.fixture()
        name = next(iter(registry['pageMirrors']))
        for field, value in [('master', 'foreign.html'), ('english', '/foreign'),
                             ('routes', {'ar': '/ar/foreign'}), ('renderLocales', ['ar', 'fr']),
                             ('discoveryRoutes', {'en': '/foreign'})]:
            changed = copy.deepcopy(registry)
            changed['pageMirrors'][name][field] = value
            with self.assertRaises(ValueError, msg=field):
                compose_arabic_prayer_heads(ROOT, changed, {path: page}, True)

    def test_actual_base_english_heads_preserve_body_and_converge(self):
        import subprocess
        for slug in ARABIC_PRAYER_SLUGS:
            registry, _, _ = self.fixture()
            cfg = registry['pageMirrors'].popitem()[1]
            en, ar = '/' + slug, '/ar/' + slug
            cfg.update(master=slug + '.html', english=en, routes={'ar': ar},
                       discoveryRoutes={'en': en, 'ar': ar, 'x-default': en})
            registry['pageMirrors'][slug + '-master'] = cfg
            raw = subprocess.check_output(['git', 'show', '37b0c69af7603e3660fd99d6c3da87defea4be2f:' + slug + '.html'], cwd=ROOT).decode()
            path = ROOT / (slug + '.html')
            out = compose_arabic_prayer_heads(ROOT, registry, {path: raw}, True)
            self.assertEqual(out[path].split('</head>')[1], raw.split('</head>')[1])
            self.assertEqual(compose_arabic_prayer_heads(ROOT, registry, dict(out), True), out)

    def test_bad_canonical_or_head_rejected(self):
        registry, path, page = self.fixture()
        for changed in [page.replace('rel="canonical"', 'rel="other"'),
                        page.replace('</head>', '</head></head>'),
                        page.replace('https://marsharbel.com', 'https://foreign.invalid', 1),
                        page.replace('https://marsharbel.com', 'http://marsharbel.com', 1),
                        page.replace('healing" />', 'foreign" />', 1),
                        page.replace('healing" />', 'healing#foreign" />', 1),
                        page.replace('</head>', '<link rel="canonical" href="https://marsharbel.com/foreign" /></head>'),
                        page.replace('healing" />', 'healing?x=1" />', 1)]:
            with self.assertRaises(ValueError):
                compose_arabic_prayer_heads(ROOT, registry, {path: changed}, True)


if __name__ == '__main__':
    unittest.main()
