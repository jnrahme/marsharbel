import hashlib
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.label_in_name_artifact_continuation import (
    BEFORE, CANDIDATE_SHA256, NOW, PREVIOUS_SHA256, label_in_name_preimage,
)
from i18n.recording_address_artifact_continuation import recording_address_preimage


class LabelInNameContinuation(unittest.TestCase):
    raw = recording_address_preimage('storybook.js', (ROOT / 'storybook.js').read_bytes())  # The later addresses of the recordings are taken back first.

    def test_the_one_edit_is_taken_back_exactly(self):
        self.assertEqual(hashlib.sha256(self.raw).hexdigest(), CANDIDATE_SHA256)
        original = label_in_name_preimage('storybook.js', self.raw)
        self.assertEqual(hashlib.sha256(original).hexdigest(), PREVIOUS_SHA256)
        self.assertEqual(original, self.raw.replace(NOW, BEFORE))

    def test_any_other_change_or_file_passes_to_the_next_seal_as_it_is(self):
        for name, raw in (('storybook.js', self.raw + b' '), ('storybook.js', self.raw.replace(NOW, BEFORE)), ('storybook-stage.js', self.raw)):
            self.assertEqual(label_in_name_preimage(name, raw), raw)


if __name__ == '__main__':
    unittest.main()
