#!/usr/bin/env python3
"""CI's Playwright image follows package-lock.json; no workflow or script names a version of its own."""
import importlib.util
import json
import re
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location('playwright_image', ROOT / 'scripts/ci/playwright_image.py')
MODULE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(MODULE)


class Image(unittest.TestCase):
    def test_a_new_package_version_moves_the_image(self):
        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp) / 'package-lock.json').write_text(
                json.dumps({'packages': {'node_modules/@playwright/test': {'version': '9.8.7'}}}))
            self.assertEqual(MODULE.image(tmp), 'mcr.microsoft.com/playwright:v9.8.7-noble')

    def test_nothing_repeats_the_version(self):
        files = [*ROOT.glob('.github/workflows/*.yml'), *ROOT.glob('scripts/ci/*.sh')]
        for path in files:
            text = path.read_text(encoding='utf-8')
            self.assertIsNone(re.search(r'playwright:v\d', text), path.name)
            self.assertIsNone(re.search(r"version !== '\d", text), path.name)


if __name__ == '__main__':
    unittest.main()
