from pathlib import Path
import json
import sys
import unittest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from bs4 import BeautifulSoup
from i18n.film_availability_dec14 import PATH, strip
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


if __name__ == '__main__':
    unittest.main()
