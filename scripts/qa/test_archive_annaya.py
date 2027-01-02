"""Check permanent saint links and the place described by the Annaya guides."""
import hashlib
import json
from pathlib import Path
import sys
import unittest

from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.daily_prayer_link import strip
from i18n.keyed_master import strip_static_fallback
from i18n.store_nav import strip as strip_store


class ArchiveAnnaya(unittest.TestCase):
    def test_links_and_original_pin(self):
        path = 'saint-of-the-day.html'
        raw = (ROOT / path).read_bytes()
        original = strip(path, raw)
        contract = json.loads((ROOT / 'locales/en/saint-of-the-day-master-bindings.json').read_text())
        digest = hashlib.sha256(strip_static_fallback(strip_store(original))).hexdigest()
        self.assertEqual(digest, contract['masterSha256'])
        for day, link, name in (
            ('12', b'<a href="/st-spyridon">Saint Spyridon</a>', b'Saint Spyridon'),
            ('13', b'<a href="/st-lucy">Saint Lucy</a>', b'Saint Lucy'),
        ):
            row = raw.split(f'id="saint-day-2026-12-{day}"'.encode())[1].split(b'</article>')[0]
            self.assertIn(link, row.split(b'class="news-lead-summary">')[1].split(b'</p>')[0])
            # Once the calendar that has the day, and twice the source of the card: at its name and below.
            self.assertEqual(row.count(b'href="https://www.stmaron.org/s/'), 1)
            self.assertEqual(row.count(b'href="https://'), 3)
            self.assertIn(name, original)
            for replacement in (link + link, link.replace(b'/st-', b'/other-'), link.replace(name, b'Other')):
                with self.assertRaises(ValueError):
                    strip(path, raw.replace(link, replacement))

    def test_place_names(self):
        files = ['visit-annaya.html', 'zh-Hans/visit-annaya.html']
        files.extend(f'{lang}/annaya.html' for lang in 'ar de es fr it pl pt ru'.split())
        for file in files:
            soup = BeautifulSoup((ROOT / file).read_text(), 'html.parser')
            schemas = [json.loads(s.string) for s in soup.select('script[type="application/ld+json"]')]
            place, = [s for s in schemas if s.get('@type') == 'TouristAttraction']
            expected = ('Monastery of Saint Maron, Annaya' if file == 'visit-annaya.html'
                        else soup.select_one('main .kicker').get_text().split(' · ')[0])
            self.assertIn(expected, soup.main.get_text())
            self.assertEqual(place['name'], expected, file)


if __name__ == '__main__':
    unittest.main()
