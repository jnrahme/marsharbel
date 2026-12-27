"""Reject every partial Lucy hook subset and unrelated shared-reader drift."""
import hashlib
import itertools
import json
import sys
import unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.stories_shelf_reader_artifact_continuation import stories_shelf_reader_preimage
from i18n.resume_prompt_reader_artifact_continuation import resume_prompt_reader_preimage
from i18n.lucy_reader_artifact_continuation import PAIRS, lucy_reader_preimage
from i18n.george_reader_artifact_continuation import george_reader_preimage
from i18n.catherine_reader_artifact_continuation import catherine_reader_preimage
from i18n.nicholas_reader_artifact_continuation import nicholas_reader_preimage
from i18n.estephan_nehme_reader_artifact_continuation import estephan_nehme_reader_preimage
from i18n.michael_reader_artifact_continuation import michael_reader_preimage
from i18n.catherine_reader_artifact_continuation import catherine_reader_preimage
from i18n.nicholas_reader_artifact_continuation import nicholas_reader_preimage
from i18n.george_reader_artifact_continuation import george_reader_preimage


class LucyArtifactContinuation(unittest.TestCase):
    def setUp(self):
        self.pin = json.loads((ROOT / 'locales/veronica-equivalence.json').read_text())['artifacts']['storybook.js']
        raw = george_reader_preimage(catherine_reader_preimage(nicholas_reader_preimage(estephan_nehme_reader_preimage(michael_reader_preimage(stories_shelf_reader_preimage(resume_prompt_reader_preimage((ROOT / 'storybook.js').read_bytes())))))))
        self.original = lucy_reader_preimage(raw, self.pin)

    def test_original_and_all_exact_hooks_only(self):
        for mask in itertools.product([False, True], repeat=len(PAIRS)):
            raw = george_reader_preimage(catherine_reader_preimage(nicholas_reader_preimage(estephan_nehme_reader_preimage(michael_reader_preimage(stories_shelf_reader_preimage(resume_prompt_reader_preimage((ROOT / 'storybook.js').read_bytes())))))))
            for use, (old, new) in zip(mask, PAIRS):
                if not use:
                    self.assertEqual(raw.count(new), 1)
                    raw = raw.replace(new, old, 1)
            if all(mask) or not any(mask):
                self.assertEqual(lucy_reader_preimage(raw, self.pin), self.original)
            else:
                with self.assertRaises(ValueError):
                    lucy_reader_preimage(raw, self.pin)

    def test_all_three_insertions_relocated_to_eof_other_function_or_reordered_reject(self):
        raw = george_reader_preimage(catherine_reader_preimage(nicholas_reader_preimage(estephan_nehme_reader_preimage(michael_reader_preimage(stories_shelf_reader_preimage(resume_prompt_reader_preimage((ROOT / 'storybook.js').read_bytes())))))))
        for index in [1, 2, 3]:
            block = PAIRS[index][1]
            stripped = raw.replace(block, b'', 1)
            moved = [stripped + block,
                     stripped.replace(b'(() => {\n', b'(() => {\n' + block, 1)]
            other = PAIRS[1 if index != 1 else 2][1]
            moved.append(stripped.replace(other, other + block, 1))
            for candidate in moved:
                with self.assertRaises(ValueError):
                    lucy_reader_preimage(candidate, self.pin)

    def test_unrelated_drift_duplicate_whitespace_and_wrong_pin_rejected(self):
        raw = george_reader_preimage(catherine_reader_preimage(nicholas_reader_preimage(estephan_nehme_reader_preimage(michael_reader_preimage(stories_shelf_reader_preimage(resume_prompt_reader_preimage((ROOT / 'storybook.js').read_bytes())))))))
        moved = raw.replace(PAIRS[1][1], b'', 1) + PAIRS[1][1]
        for changed in [moved, raw + b'\n', raw + PAIRS[0][1], raw.replace(b"raw === 'lucy'", b"raw ===  'lucy'", 1), raw.replace(b'Array.isArray', b'Array.isArrayX', 1)]:
            with self.assertRaises(ValueError):
                lucy_reader_preimage(changed, self.pin)
        with self.assertRaises(ValueError):
            lucy_reader_preimage(raw, '0' * 64)


if __name__ == '__main__':
    unittest.main()
