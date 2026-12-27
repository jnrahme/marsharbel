"""Exact inverse of the locale-shelf return, with unchanged Michael candidate bytes."""
import hashlib
import sys
import unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.stories_shelf_reader_artifact_continuation import (
    CANDIDATE_SHA256, PREVIOUS_SHA256, OLD, NEW, stories_shelf_reader_preimage,
)
from i18n.michael_reader_artifact_continuation import CANDIDATE_SHA256 as MICHAEL_CANDIDATE
from i18n.resume_prompt_reader_artifact_continuation import resume_prompt_reader_preimage


class StoriesShelfReaderArtifactContinuation(unittest.TestCase):
    def test_current_reader_restores_michael_candidate(self):
        raw = resume_prompt_reader_preimage((ROOT / 'storybook.js').read_bytes())
        self.assertEqual(hashlib.sha256(raw).hexdigest(), CANDIDATE_SHA256)
        original = stories_shelf_reader_preimage(raw)
        self.assertEqual(hashlib.sha256(original).hexdigest(), PREVIOUS_SHA256)
        self.assertEqual(PREVIOUS_SHA256, MICHAEL_CANDIDATE)
        self.assertEqual(stories_shelf_reader_preimage(original), original)

    def test_unrelated_drift_duplicate_and_partial_hook_rejected(self):
        raw = resume_prompt_reader_preimage((ROOT / 'storybook.js').read_bytes())
        for changed in [raw + b'\n', raw + NEW, raw.replace(NEW, NEW.replace(b'/stories', b'/story'), 1), raw.replace(NEW, b'', 1)]:
            with self.assertRaises(ValueError):
                stories_shelf_reader_preimage(changed)
        # The old hook alone gives the reader before this one. With any other change beside it, nothing is accepted.
        self.assertEqual(hashlib.sha256(raw.replace(NEW, OLD, 1)).hexdigest(), PREVIOUS_SHA256)
        for partial in [raw.replace(NEW, OLD, 1) + b'\n', raw.replace(NEW, OLD[:-1], 1), raw.replace(NEW, OLD + NEW, 1)]:
            with self.assertRaises(ValueError):
                stories_shelf_reader_preimage(partial)

    def test_reviewed_veronica_sources_use_the_shelf_inverse(self):
        src = (ROOT / 'scripts/i18n/reviewed_veronica.py').read_text()
        self.assertIn('stories_shelf_reader_preimage', src)
        self.assertRegex(src, r'michael_reader_preimage\(stories_shelf_reader_preimage\(')


if __name__ == '__main__':
    unittest.main()
