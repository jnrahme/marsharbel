"""Finite exact selector inverse with unchanged historical hash and hostile controls."""
import hashlib
import json
import sys
import unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.shared_reader_artifact_continuation import artifact_preimage, OLD, NEW


class SharedReaderArtifactContinuation(unittest.TestCase):
    def setUp(self):
        self.pin = json.loads((ROOT / 'locales/veronica-equivalence.json').read_text())['artifacts']['storybook-stage.css']
        self.raw = (ROOT / 'storybook-stage.css').read_bytes()
        self.original = artifact_preimage('storybook-stage.css', self.raw, self.pin)

    def test_exact_original_and_selector_fix_restore_original_pin(self):
        self.assertEqual(hashlib.sha256(self.original).hexdigest(), self.pin)
        self.assertEqual(artifact_preimage('storybook-stage.css', self.original, self.pin), self.original)
        self.assertEqual(artifact_preimage('storybook-stage.css', self.original.replace(OLD, NEW), self.pin), self.original)

    def test_unrelated_drift_wrong_file_and_duplicate_rejected(self):
        candidate = self.original.replace(OLD, NEW)
        for rel, raw in [('storybook-stage.css', candidate + b'\n'),
                         ('storybook-stage.css', candidate + NEW),
                         ('storybook.js', candidate),
                         ('storybook-stage.css', candidate.replace(NEW, NEW.replace(b'180deg', b'179deg'))),
                         ('storybook-stage.css', candidate.replace(NEW, b''))]:
            with self.assertRaises(ValueError):
                artifact_preimage(rel, raw, self.pin)


if __name__ == '__main__':
    unittest.main()
