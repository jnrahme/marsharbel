import shutil
import tempfile
import unittest
from pathlib import Path
from check_i18n_policy import extract_html, miracles_prayer_guide_wording

ROOT = Path(__file__).resolve().parents[2]
FILE = 'miracles/index.html'
CATALOG = 'locales/en/miracles-prayer-guide-link-copy.json'


class MiraclesPrayerGuideWording(unittest.TestCase):
    def test_exact_english_page_and_count(self):
        raw = (ROOT / FILE).read_text()
        values = extract_html(raw)
        self.assertEqual(sum(miracles_prayer_guide_wording(ROOT, FILE, values).values()), 2)
        self.assertFalse(miracles_prayer_guide_wording(ROOT, 'ar/' + FILE, values))

    def test_changed_href_duplicate_and_changed_wording(self):
        raw = (ROOT / FILE).read_text()
        label = 'A guide to asking Saint Charbel to pray with you'
        variants = (raw.replace('href="/saint-charbel-prayer-request"', 'href="/news"', 1),
                    raw + '<p>' + label + '</p>', raw.replace(label, 'Submit a prayer request', 1))
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            (root / FILE).parent.mkdir()
            (root / CATALOG).parent.mkdir(parents=True)
            shutil.copyfile(ROOT / CATALOG, root / CATALOG)
            for variant in variants:
                (root / FILE).write_text(variant)
                with self.assertRaisesRegex(ValueError, 'missing, changed, misplaced or duplicated'):
                    miracles_prayer_guide_wording(root, FILE, extract_html(variant))


if __name__ == '__main__':
    unittest.main()
