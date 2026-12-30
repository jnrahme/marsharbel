"""Exact inverse of the catalog resume-prompt hooks, with unchanged shelf candidate bytes."""
import hashlib
import sys
import unittest
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.resume_prompt_reader_artifact_continuation import (
    CANDIDATE_SHA256, PREVIOUS_SHA256, PAIRS, resume_prompt_reader_preimage,
)
from i18n.reader_repairs_artifact_continuation import reader_repairs_preimage
from i18n.stories_shelf_reader_artifact_continuation import CANDIDATE_SHA256 as SHELF_CANDIDATE


class ResumePromptReaderArtifactContinuation(unittest.TestCase):
    def test_current_reader_restores_shelf_candidate(self):
        raw = reader_repairs_preimage('storybook.js', (ROOT / 'storybook.js').read_bytes())
        self.assertEqual(hashlib.sha256(raw).hexdigest(), CANDIDATE_SHA256)
        original = resume_prompt_reader_preimage(raw)
        self.assertEqual(hashlib.sha256(original).hexdigest(), PREVIOUS_SHA256)
        self.assertEqual(PREVIOUS_SHA256, SHELF_CANDIDATE)
        self.assertEqual(resume_prompt_reader_preimage(original), original)

    def test_unrelated_drift_duplicate_and_partial_hook_rejected(self):
        raw = reader_repairs_preimage('storybook.js', (ROOT / 'storybook.js').read_bytes())
        new = PAIRS[0][1]
        for changed in [raw + b'\n', raw + new, raw.replace(new, new.replace(b'{page}', b'{n}'), 1), raw.replace(new, b'', 1)]:
            with self.assertRaises(ValueError):
                resume_prompt_reader_preimage(changed)
        partial = raw.replace(PAIRS[3][1], PAIRS[3][0], 1)
        if hashlib.sha256(partial).hexdigest() != PREVIOUS_SHA256:
            with self.assertRaises(ValueError):
                resume_prompt_reader_preimage(partial)

    def test_reviewed_veronica_sources_use_the_resume_inverse(self):
        src = (ROOT / 'scripts/i18n/reviewed_veronica.py').read_text()
        self.assertIn('resume_prompt_reader_preimage', src)
        self.assertRegex(src, r'stories_shelf_reader_preimage\(resume_prompt_reader_preimage\(')


if __name__ == '__main__':
    unittest.main()
