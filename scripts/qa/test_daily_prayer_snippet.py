"""The daily-prayer snippet restore gives back the pinned master and nothing looser."""
import hashlib
import json
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.christmas_daily_return import strip as christmas_strip
from i18n.daily_prayer_snippet import EDITS, H1, PATH, restore
from i18n.keyed_master import apply_keyed_master, strip_static_fallback
from i18n.seo_continuations import pinned_preimage
from i18n.store_nav import strip as store_strip

PIN = json.loads((ROOT / 'locales/en/daily-prayer-bindings.json').read_text())['masterSha256']


def pinned(raw):
    """The hash the pin reader takes of this page: its finite continuations, in its order."""
    raw = store_strip(pinned_preimage(ROOT, PATH, raw))
    return hashlib.sha256(strip_static_fallback(christmas_strip(PATH, restore(PATH, raw)))).hexdigest()


class DailyPrayerSnippet(unittest.TestCase):
    def setUp(self):
        self.page = (ROOT / PATH).read_bytes()

    def test_current_page_restores_to_the_pinned_master(self):
        self.assertIn(H1[1], self.page)
        self.assertEqual(pinned(self.page), PIN)
        apply_keyed_master(ROOT, 'daily-prayer', 'en')  # the real pin reader accepts it

    def test_drifted_h1_or_title_does_not_satisfy_the_pin(self):
        h1 = self.page.replace(H1[1], b'>Daily Prayer: Begin Every Evening in Prayer</h1>', 1)
        self.assertNotEqual(pinned(h1), PIN)
        title = self.page.replace(EDITS[0][1], b'Daily Prayer with Saint Charbel | Every Morning')
        with self.assertRaises(ValueError):
            restore(PATH, title)
        one_title = self.page.replace(EDITS[0][1], b'Another title', 1)
        self.assertNotEqual(pinned(one_title), PIN)

    def test_half_reverted_head_is_refused(self):
        for old, new in EDITS:
            with self.assertRaises(ValueError):
                restore(PATH, self.page.replace(new, old, 1))

    def test_other_paths_are_untouched(self):
        self.assertIs(restore('stories.html', self.page), self.page)


if __name__ == '__main__':
    unittest.main()
