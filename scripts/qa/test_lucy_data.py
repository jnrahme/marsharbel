"""Lucy generated data must reject stale prose, images, audio and alt descriptions."""
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]


class LucyDataGeneration(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        (self.root / 'scripts/books').mkdir(parents=True)
        shutil.copyfile(ROOT / 'scripts/books/build-lucy-data.mjs', self.root / 'scripts/books/build-lucy-data.mjs')
        shutil.copytree(ROOT / 'content/books/lucy-story', self.root / 'content/books/lucy-story')
        shutil.copyfile(ROOT / 'lucy-story-data.js', self.root / 'lucy-story-data.js')

    def check(self):
        return subprocess.run(['node', str(self.root / 'scripts/books/build-lucy-data.mjs'), '--check'], capture_output=True, text=True).returncode

    def test_current_data_passes(self):
        self.assertEqual(self.check(), 0)

    def test_changed_runtime_prose_fails(self):
        path = self.root / 'lucy-story-data.js'
        path.write_text(path.read_text().replace('Lucy of Syracuse', 'Wrong saint', 1))
        self.assertNotEqual(self.check(), 0)

    def test_changed_canonical_image_fails(self):
        path = self.root / 'content/books/lucy-story/book.json'
        book = json.loads(path.read_text()); book['pages'][0]['image'] = book['pages'][1]['image']
        path.write_text(json.dumps(book))
        self.assertNotEqual(self.check(), 0)

    def test_changed_canonical_audio_fails(self):
        path = self.root / 'content/books/lucy-story/book.json'
        book = json.loads(path.read_text()); book['pages'][0]['audio'] = book['pages'][1]['audio']
        path.write_text(json.dumps(book))
        self.assertNotEqual(self.check(), 0)

    def test_missing_alt_fails(self):
        path = self.root / 'content/books/lucy-story/en.json'
        copy = json.loads(path.read_text()); copy['pages'][0]['alt'] = ''
        path.write_text(json.dumps(copy))
        self.assertNotEqual(self.check(), 0)


if __name__ == '__main__':
    unittest.main()
