"""Verify the narrow English Christmas link and unchanged protected preimage."""
from pathlib import Path
import sys
import unittest
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.christmas_daily_return import AFTER, BEFORE, INSERT, PATH, strip


class ChristmasReturn(unittest.TestCase):
    def test_exact_location_and_copy(self):
        current = (ROOT / PATH).read_bytes()
        original = strip(PATH, current)
        self.assertNotEqual(current, original)
        self.assertEqual(original.count(BEFORE + AFTER), 1)
        self.assertEqual(original.replace(BEFORE + AFTER, BEFORE + INSERT + AFTER), current)
        self.assertEqual(strip('ar/' + PATH, current), current)
        for mutant in (current + INSERT,
                       current.replace(INSERT + AFTER, AFTER + INSERT),
                       current.replace(b'href="/saint-charbel-christmas-week"', b'href="/news"')):
            with self.assertRaisesRegex(ValueError, 'invalid landmark'):
                strip(PATH, mutant)


if __name__ == '__main__':
    unittest.main()
