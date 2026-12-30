"""Finite exact selector inverse with unchanged historical hash and hostile controls."""
import hashlib
import json
import sys
import unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.shared_reader_artifact_continuation import artifact_preimage, OLD, NEW, DISMISS, LARGE_TEXT, STAGE_OLD, STAGE_NEW


class SharedReaderArtifactContinuation(unittest.TestCase):
    def setUp(self):
        self.pin = json.loads((ROOT / 'locales/veronica-equivalence.json').read_text())['artifacts']['storybook-stage.css']
        self.raw = (ROOT / 'storybook-stage.css').read_bytes()
        self.original = artifact_preimage('storybook-stage.css', self.raw, self.pin)

    def test_exact_original_and_selector_fix_restore_original_pin(self):
        self.assertEqual(hashlib.sha256(self.original).hexdigest(), self.pin)
        self.assertEqual(artifact_preimage('storybook-stage.css', self.original, self.pin), self.original)
        self.assertEqual(artifact_preimage('storybook-stage.css', self.original.replace(OLD, NEW), self.pin), self.original)

    def test_resume_contrast_requires_the_exact_rule_in_place(self):
        self.assertEqual(self.raw.count(DISMISS), 1)
        for raw in (self.raw + DISMISS, DISMISS + self.raw.replace(DISMISS, b''),
                    self.raw.replace(DISMISS, DISMISS.replace(b'inherit', b'black'))):
            with self.assertRaises(ValueError):
                artifact_preimage('storybook-stage.css', raw, self.pin)

    def test_unrelated_drift_wrong_file_and_duplicate_rejected(self):
        candidate = self.original.replace(OLD, NEW)
        for rel, raw in [('storybook-stage.css', candidate + b'\n'),
                         ('storybook-stage.css', candidate + NEW),
                         ('storybook.js', candidate),
                         ('storybook-stage.css', candidate.replace(NEW, NEW.replace(b'180deg', b'179deg'))),
                         ('storybook-stage.css', candidate.replace(NEW, b''))]:
            with self.assertRaises(ValueError):
                artifact_preimage(rel, raw, self.pin)

    def test_stage_clone_freeze_restores_original_pin(self):
        pin = json.loads((ROOT / 'locales/veronica-equivalence.json').read_text())['artifacts']['storybook-stage.js']
        raw = (ROOT / 'storybook-stage.js').read_bytes()
        original = artifact_preimage('storybook-stage.js', raw, pin)
        self.assertEqual(hashlib.sha256(original).hexdigest(), pin)
        self.assertEqual(artifact_preimage('storybook-stage.js', original, pin), original)
        self.assertEqual(raw.count(STAGE_NEW), 1)
        self.assertNotIn(STAGE_OLD, raw)

    def test_stage_clone_freeze_rejects_unrelated_drift(self):
        pin = json.loads((ROOT / 'locales/veronica-equivalence.json').read_text())['artifacts']['storybook-stage.js']
        raw = (ROOT / 'storybook-stage.js').read_bytes()
        original = artifact_preimage('storybook-stage.js', raw, pin)
        for changed in (raw + b'\n', raw + STAGE_NEW, raw.replace(STAGE_NEW, STAGE_NEW.replace(b'importNode(el, true)', b'importNode(el, false)'), 1), original.replace(STAGE_OLD, STAGE_OLD.replace(b'cloneNode(true)', b'cloneNode(false)'), 1)):
            with self.assertRaises(ValueError):
                artifact_preimage('storybook-stage.js', changed, pin)

    def test_large_text_block_only_exact_once_and_at_the_end(self):
        candidate = self.original.replace(OLD, NEW)
        self.assertEqual(artifact_preimage('storybook-stage.css', candidate + LARGE_TEXT, self.pin), self.original)
        for raw in [candidate + LARGE_TEXT + LARGE_TEXT,
                    LARGE_TEXT + candidate,
                    candidate + LARGE_TEXT.replace(b'min-width:0', b'min-width:1px', 1),
                    candidate + LARGE_TEXT + b'p{display:none}']:
            with self.assertRaises(ValueError):
                artifact_preimage('storybook-stage.css', raw, self.pin)


if __name__ == '__main__':
    unittest.main()
