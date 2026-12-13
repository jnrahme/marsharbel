"""Scoped Rafqa copy-policy proof with missing and duplicate controls."""
import shutil
import tempfile
import unittest
from pathlib import Path
from check_i18n_policy import extract_html, rafqa_profile_wording

ROOT = Path(__file__).resolve().parents[2]
FILE = 'st-rafqa.html'


class RafqaProfileWording(unittest.TestCase):
    def test_exact_page_does_not_admit_other_routes(self):
        raw = (ROOT / FILE).read_text()
        values = extract_html(raw)
        credit = rafqa_profile_wording(ROOT, FILE, values)
        self.assertEqual(sum(credit.values()), 3)
        self.assertFalse(rafqa_profile_wording(ROOT, 'index.html', values))
        self.assertTrue(all(values[value] == 1 for value in credit))

    def test_missing_duplicate_changed_or_misplaced_nodes_are_rejected(self):
        raw = (ROOT / FILE).read_text()
        h = '<h1>Saint Rafqa of Lebanon</h1>'
        join = '</a> and of <a href="history">Charbel Makhlouf</a>'
        self.assertEqual(raw.count(h), 1)
        self.assertEqual(raw.count(join), 1)
        fixtures = (raw.replace(h, ''), raw.replace(h, h + h),
                    raw.replace('was a Lebanese Maronite nun.', 'was a nun.', 1),
                    raw.replace(join, join.replace(' and of ', ' along with '), 1),
                    raw.replace(h, '') + h)
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            rel = Path('locales/en/rafqa-profile-copy.json')
            (root / rel.parent).mkdir(parents=True)
            shutil.copyfile(ROOT / rel, root / rel)
            for text in fixtures:
                with self.subTest(text_length=len(text)):
                    (root / FILE).write_text(text)
                    with self.assertRaisesRegex(ValueError, 'missing, changed, misplaced or duplicated'):
                        rafqa_profile_wording(root, FILE, extract_html(text))


if __name__ == '__main__':
    unittest.main()
