"""Inline daily-prayer signup: fourteen English pages, exact inverse on the four pinned ones."""
import re
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'scripts'))
from unittest import mock
from i18n.inline_signup import PATHS, SCRIPTS, strip
from i18n.keyed_master import apply_keyed_master

PAGES = ['saint-charbel-oil.html', 'saint-charbel-prayer-for-healing.html', '22nd-of-the-month.html',
         *[f'saint-charbel-novena-day-{n}.html' for n in range(1, 10)],
         'saint-charbel-christmas-week.html', 'saint-of-the-day.html']
FAMILIES = {'22nd-of-the-month.html': 'twenty-second-master',
            'saint-charbel-christmas-week.html': 'saint-charbel-christmas-week-master',
            'saint-charbel-prayer-for-healing.html': 'saint-charbel-prayer-for-healing-master',
            'saint-of-the-day.html': 'saint-of-the-day-master'}
IDS = ('subscribe-form', 'submit-status', 'subscribe-btn', 'subscribe-availability', 'turnstile-slot',
       'submit-readiness', 'email-error', 'email-help')


class InlineSignup(unittest.TestCase):
    def test_each_page_has_one_form_one_link_and_the_scripts_in_order(self):
        for name in PAGES:
            with self.subTest(page=name):
                text = (ROOT / name).read_text()
                for ident in IDS:
                    self.assertEqual(text.count(f'id="{ident}"'), 1, ident)
                self.assertEqual(text.count(SCRIPTS), 1)
                for tag in SCRIPTS.splitlines():
                    self.assertEqual(text.count(tag), 1, tag)
                link = '/saint-charbel-prayers' if name == 'saint-of-the-day.html' else '/saint-of-the-day'
                self.assertIn(f'<a class="btn subtle" href="{link}"><strong>', text)

    def test_no_other_page_gains_the_signup(self):
        found = sorted(p.relative_to(ROOT).as_posix() for p in ROOT.rglob('*.html')
                       if 'node_modules' not in p.parts and 'partials' not in p.parts
                       and 'inline-signup' in p.read_text(errors='replace')
                       and p.relative_to(ROOT).parts[0] != 'src')
        self.assertEqual(found, sorted(PAGES))

    def test_strip_removes_the_exact_addition(self):
        for name in PATHS:
            with self.subTest(page=name):
                text = (ROOT / name).read_text()
                bare = strip(name, text)
                self.assertNotIn('inline-signup', bare)
                self.assertNotIn(SCRIPTS, bare)
                self.assertEqual(len(bare), len(text) - len(PATHS[name]) - len(SCRIPTS))
                self.assertEqual(strip(name, text.encode()), bare.encode())

    def test_altered_or_repeated_addition_is_left_in_place(self):
        for name in PATHS:
            with self.subTest(page=name):
                text = (ROOT / name).read_text()
                for changed in (text.replace('Send me the daily prayer', 'Send it', 1),
                                text.replace(PATHS[name], PATHS[name] * 2, 1),
                                text.replace(SCRIPTS, SCRIPTS * 2, 1),
                                text.replace(SCRIPTS, '', 1)):
                    self.assertEqual(strip(name, changed), changed)

    def test_pins_still_hold_and_an_unrelated_change_still_fails(self):
        read = Path.read_bytes
        for name, family in FAMILIES.items():
            with self.subTest(page=name):
                apply_keyed_master(ROOT, family, 'en')
                target = ROOT / name

                def changed(path):
                    data = read(path)
                    return data.replace(b'</main>', b'<p>unrelated</p></main>', 1) if path == target else data

                with mock.patch.object(Path, 'read_bytes', changed), self.assertRaises(ValueError):
                    apply_keyed_master(ROOT, family, 'en')

    def test_other_pages_pass_through(self):
        text = (ROOT / 'saint-charbel-oil.html').read_text()
        self.assertEqual(strip('saint-charbel-oil.html', text), text)


if __name__ == '__main__':
    unittest.main()
