"""The addresses of the recordings lead back to the sealed reader exactly, whatever their number is, and nothing else passes with them."""
import hashlib
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.recording_address_artifact_continuation import EDITS, NUMBER, PREVIOUS_SHA256, recording_address_preimage
from i18n.resume_prompt_reader_artifact_continuation import resume_prompt_reader_preimage


class RecordingAddressContinuation(unittest.TestCase):
    raw = (ROOT / 'storybook.js').read_bytes()

    def test_the_three_edits_are_taken_back_exactly(self):
        original = recording_address_preimage('storybook.js', self.raw)
        self.assertEqual(hashlib.sha256(original).hexdigest(), PREVIOUS_SHA256)
        self.assertNotIn(b'RECORDINGS', original)
        resume_prompt_reader_preimage(self.raw)  # The seal that the language build asks for.

    def test_a_new_recording_changes_the_number_and_keeps_the_seal(self):
        for number in (b'0123abcd', b'ffffffff'):
            self.assertEqual(recording_address_preimage('storybook.js', NUMBER.sub(rb"\g<1>" + number + rb"\g<2>", self.raw)),
                             recording_address_preimage('storybook.js', self.raw))

    def test_any_other_change_fails_the_seal(self):
        plain = NUMBER.sub(rb"\g<1>00000000\g<2>", self.raw)
        changes = [self.raw + b' ', self.raw.replace(b"?v=${RECORDINGS}", b"?w=${RECORDINGS}"), NUMBER.sub(rb"\g<1>0123abcde\g<2>", self.raw)]
        changes += [plain.replace(now, before) for before, now in EDITS] + [plain + now for _, now in EDITS]
        for changed in changes:
            self.assertNotEqual(changed, self.raw)
            self.assertEqual(recording_address_preimage('storybook.js', changed), changed)
            with self.assertRaises(ValueError):
                resume_prompt_reader_preimage(changed)

    def test_other_files_pass_unchanged(self):
        self.assertEqual(recording_address_preimage('storybook-stage.js', self.raw), self.raw)


if __name__ == '__main__':
    unittest.main()
