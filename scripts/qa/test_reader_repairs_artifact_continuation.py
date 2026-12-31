"""The reader repairs lead back to the sealed files exactly, and nothing else passes with them."""
import hashlib
import json
import sys
import unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.label_in_name_artifact_continuation import label_in_name_preimage
from i18n.reader_repairs_artifact_continuation import EDITS, SUMS, reader_repairs_preimage
from i18n.resume_prompt_reader_artifact_continuation import CANDIDATE_SHA256, resume_prompt_reader_preimage
from i18n.shared_reader_artifact_continuation import artifact_preimage


def digest(raw):
    return hashlib.sha256(raw).hexdigest()


class ReaderRepairsArtifactContinuation(unittest.TestCase):
    def setUp(self):
        self.pins = json.loads((ROOT / 'locales/veronica-equivalence.json').read_text())['artifacts']

    def seal(self, name, raw):
        """What reviewed_veronica.py asks for this file."""
        return resume_prompt_reader_preimage(raw) if name == 'storybook.js' else artifact_preimage(name, raw, self.pins[name])

    def test_every_file_leads_back_to_its_seal(self):
        self.assertEqual(set(EDITS), set(SUMS))
        self.assertEqual(SUMS['storybook.js'][0], CANDIDATE_SHA256)
        for name, (before, now) in SUMS.items():
            raw = label_in_name_preimage(name, (ROOT / name).read_bytes())  # The later name fix is taken back first.
            self.assertEqual(digest(raw), now, name)
            self.assertEqual(digest(reader_repairs_preimage(name, raw)), before, name)
            self.seal(name, raw)

    def test_a_missing_doubled_or_other_edit_fails_the_seal(self):
        for name, edits in EDITS.items():
            raw = label_in_name_preimage(name, (ROOT / name).read_bytes())  # The later name fix is taken back first.
            for before, now in edits:
                missing = raw.replace(now.encode(), before.encode(), 1)
                if len(edits) == 1:
                    self.seal(name, missing)  # Without its only edit the file is the sealed one.
                    missing = raw + b' '
                for changed in (missing, raw + now.encode(), raw.replace(now.encode(), now.encode() + b' ', 1)):
                    with self.assertRaises(ValueError, msg=(name, now[:60])):
                        self.seal(name, changed)
            with self.assertRaises(ValueError):
                self.seal(name, raw + b'\n')

    def test_other_files_pass_unchanged(self):
        self.assertEqual(reader_repairs_preimage('storybook-joy.css', b'x'), b'x')


if __name__ == '__main__':
    unittest.main()
