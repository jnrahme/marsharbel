"""Regression tests for the English-only home sourcing note."""
from pathlib import Path
import sys
import unittest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from i18n import how_we_source_home as note
from i18n.home_order import restore


class TestHomeSourcingNote(unittest.TestCase):
    def test_exact_source_and_output(self):
        for path in ('src/pages/index.html', 'index.html'):
            page = restore(note.PATH, (ROOT / path).read_bytes())  # The note is described in the old order.
            self.assertTrue(note.took(page))
            self.assertEqual(note.derive(note.strip(note.PATH, page)), page)
        self.assertNotIn(note.INSERT, (ROOT / 'ar/index.html').read_bytes())

    def test_saint_binding_refresh_does_not_pin_the_english_note(self):
        from i18n.refresh_saint_home_bindings import outputs
        binding = ROOT / 'locales/en/home-bindings.json'
        self.assertEqual(outputs()[binding], binding.read_text())

    def test_strip_does_not_hide_drift(self):
        original = b'<main>\n' + note.OLD + b'</main>'
        rendered = note.derive(original)
        self.assertEqual(note.strip(note.PATH, original), original)
        self.assertEqual(note.strip('ar/index.html', rendered), rendered)
        drift = rendered + b'\n'
        self.assertEqual(note.strip(note.PATH, drift), original + b'\n')
        partial = rendered.replace(b'Updated', b'Last updated')
        self.assertEqual(note.strip(note.PATH, partial), partial)
        for misplaced in (rendered + note.INSERT, original + note.INSERT):
            with self.assertRaisesRegex(ValueError, 'new occurrence drift'):
                note.strip(note.PATH, misplaced)


if __name__ == '__main__':
    unittest.main()
