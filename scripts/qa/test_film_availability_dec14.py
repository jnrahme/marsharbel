from pathlib import Path
import json
import sys
import unittest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from bs4 import BeautifulSoup
from i18n.film_availability_dec14 import CHRISTMAS_LANDMARK, CHRISTMAS_LINK, CHRISTMAS_MARKER, FILM_META_EDITS, PATH, apply_es, strip
from i18n.film_master_family import validate_family
from check_i18n_policy import extract_html


class FilmAvailability(unittest.TestCase):
    def test_exact_official_destinations_and_historical_sources(self):
        raw = (ROOT / PATH).read_bytes()
        old = strip(PATH, raw)
        soup = BeautifulSoup(raw, 'html.parser')
        panel = soup.select_one('p[data-film-availability-dec14]')
        self.assertEqual([a['href'] for a in panel.select('a')], [
            'https://lbn.voxcinemas.com/movies/mar-charbel-movie-arabic',
            'https://uae.voxcinemas.com/movies/mar-charbel-movie-arabic',
        ])
        self.assertIn('UAE sessions could not be confirmed.', panel.get_text())
        copy = json.loads((ROOT / 'locales/en/film-availability-dec14-copy.json').read_text())['copy']
        words = extract_html(raw.decode()) - extract_html(old.decode())
        unconfirmed = copy.pop('unconfirmed')
        self.assertTrue(any(unconfirmed in wording for wording in words))
        self.assertTrue(all(words[k] > 0 for k in copy.values()))
        self.assertEqual(validate_family(ROOT), [])

    def test_unreviewed_href_copy_or_duplicate_fails(self):
        raw = (ROOT / PATH).read_bytes()
        for changed in (raw.replace(b'Check VOX Lebanon showtimes', b'Buy tickets here', 1),
                        raw.replace(b'https://uae.voxcinemas.com/movies/', b'https://uae.voxcinemas.com/showtimes/', 1),
                        raw + b'<p data-film-availability-dec14></p>'):
            with self.assertRaisesRegex(ValueError, 'Film Dec 14'):
                strip(PATH, changed)
        self.assertEqual(strip('ar/' + PATH, raw), raw)

    def test_spanish_carries_the_same_facts_and_strips_back_exactly(self):
        path = 'es/' + PATH
        raw = (ROOT / path).read_bytes()
        old = strip(path, raw)
        self.assertNotIn(b'data-film-availability-dec14', old)
        self.assertEqual(apply_es(old), raw)
        panel = BeautifulSoup(raw, 'html.parser').select_one('p[data-film-availability-dec14]')
        self.assertEqual([a['href'] for a in panel.select('a')], [
            'https://lbn.voxcinemas.com/movies/mar-charbel-movie-arabic',
            'https://uae.voxcinemas.com/movies/mar-charbel-movie-arabic',
        ])
        for changed in (raw.replace(b'Consultar horarios', b'Comprar entradas', 1),
                        raw + b'<p data-film-availability-dec14></p>'):
            with self.assertRaisesRegex(ValueError, 'Film Dec 14'):
                strip(path, changed)

    def test_christmas_link_is_exact_english_only_and_does_not_mutate_prior_projections(self):
        raw = (ROOT / PATH).read_bytes()
        self.assertEqual(raw.count(CHRISTMAS_LINK + CHRISTMAS_LANDMARK), 1)
        self.assertEqual(strip(PATH, raw), strip(PATH, raw.replace(CHRISTMAS_LINK, b'', 1)))
        self.assertEqual(strip('ar/' + PATH, raw), raw)
        invalid = (
            raw.replace(CHRISTMAS_LINK, CHRISTMAS_LINK.replace(b'follow ', b'open '), 1),
            raw.replace(CHRISTMAS_LINK, CHRISTMAS_LINK.replace(b'charbel-christmas-week', b'charbel-novena'), 1),
            raw.replace(CHRISTMAS_LINK + CHRISTMAS_LANDMARK, CHRISTMAS_LANDMARK + CHRISTMAS_LINK, 1),
            raw.replace(CHRISTMAS_LINK, CHRISTMAS_LINK * 2, 1),
            raw.replace(CHRISTMAS_LINK, b'<p ' + CHRISTMAS_MARKER + b'></p>', 1),
        )
        for payload in invalid:
            with self.assertRaisesRegex(ValueError, 'Film Christmas Week'):
                strip(PATH, payload)

    def test_seo_projection_requires_each_exact_head_and_h1_field(self):
        raw = (ROOT / PATH).read_bytes()
        lines = raw.splitlines(keepends=True)
        inverse = {new: old for old, new in FILM_META_EDITS}
        self.assertEqual(len(inverse), 11)
        prior = b''.join(inverse.get(line, line) for line in lines)
        self.assertEqual(strip(PATH, raw), strip(PATH, prior))
        for new, old in inverse.items():
            damaged = b''.join(old if line == new else line for line in lines)
            with self.assertRaisesRegex(ValueError, 'Film Dec 15 SEO'):
                strip(PATH, damaged)


if __name__ == '__main__':
    unittest.main()
