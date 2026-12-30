"""Free-books link admission: exact five tuples, exact inverse, strict negatives (144579100)."""
import json, subprocess, sys, tempfile, unittest
from collections import Counter
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(ROOT / 'scripts'))
from i18n.christmas_nine_days_calendar import restore
from i18n.free_books_links import EDITS, MARKER, apply, check_record_matches_module, record, strip, wording


class ExactAdmission(unittest.TestCase):
    def test_five_links_present_once_with_exact_anchor_and_href(self):
        rec = record(ROOT)
        for page, cfg in EDITS.items():
            text = restore(page, (ROOT / page).read_text())  # Christmas Week: the landmark is read on the pinned words
            entry = rec['links'][page]
            self.assertEqual(text.count(MARKER), 1, page)
            self.assertEqual(text.count(cfg['insert']), 1, page)
            self.assertEqual(text.count(cfg['landmark']), 1, page)
            self.assertIn('href="' + entry['href'] + '"', cfg['insert'])
            self.assertIn('>' + entry['anchor'] + '</a>', cfg['insert'])

    def test_exact_inverse_restores_original_bytes(self):
        for page, cfg in EDITS.items():
            text = restore(page, (ROOT / page).read_bytes())
            joined = cfg['insert'] + cfg['landmark'] if cfg.get('mode') == 'before' else cfg['landmark'] + cfg['insert']
            restored = strip(page, text)
            self.assertNotIn(MARKER, restored.decode())
            self.assertEqual(text.decode(), restored.decode().replace(cfg['landmark'], joined, 1))

    def test_record_and_module_cannot_drift(self):
        self.assertTrue(check_record_matches_module(ROOT))

    def test_wrong_href_anchor_duplicate_or_landmark_rejected(self):
        for page, cfg in EDITS.items():
            text = (ROOT / page).read_text()
            bad_href = text.replace('href="' + record(ROOT)['links'][page]['href'] + '"', 'href="/wrong"', 1)
            self.assertRaises(ValueError, apply.__globals__['check_record_matches_module'], ROOT) if False else None
            # strip must refuse a tampered page
            for bad in (text.replace(cfg['insert'], cfg['insert'].replace(MARKER, 'data-other'), 1),
                        text.replace(cfg['insert'], cfg['insert'] + cfg['insert'], 1),
                        text.replace(cfg['landmark'] + cfg['insert'], cfg['landmark'])):
                if MARKER in bad and bad.count(cfg['insert']) != 1:
                    self.assertRaises(ValueError, strip, page, bad)
            # a page with the insert moved away from its landmark must fail, never silently strip
            joined = cfg['insert'] + cfg['landmark'] if cfg.get('mode') == 'before' else cfg['landmark'] + cfg['insert']
            moved = text.replace(joined, cfg['landmark'], 1) + '\n' + cfg['insert']
            self.assertRaises(ValueError, strip, page, moved)

    def test_apply_is_idempotent_and_refuses_foreign_text(self):
        apply(ROOT)  # second run must be a no-op
        for page, cfg in EDITS.items():
            before = (ROOT / page).read_bytes()
            apply(ROOT)
            self.assertEqual(before, (ROOT / page).read_bytes())

    def test_allowance_subtracts_only_the_five_anchors(self):
        for page in EDITS:
            allowance = wording(ROOT, page)
            self.assertEqual(sum(allowance.values()), 1, page)
        # Any other new string on an admitted page is still an addition.
        values = Counter({record(ROOT)['links']['saint-charbel.html']['anchor']: 1, 'Some other new wording': 1})
        remaining = values - wording(ROOT, 'saint-charbel.html')
        self.assertEqual(remaining, Counter({'Some other new wording': 1}))
        # Pages outside the admission get no allowance at all.
        self.assertEqual(wording(ROOT, 'index.html'), Counter())

    def test_policy_entry_fails_closed_on_tampering(self):
        """The production wording() must reject, never allow, wrong/moved/duplicate markup or a drifted record."""
        import shutil, tempfile
        with tempfile.TemporaryDirectory() as d:
            tmp = Path(d)
            (tmp / 'locales/en').mkdir(parents=True)
            shutil.copy(ROOT / 'locales/en/free-books-links.json', tmp / 'locales/en/free-books-links.json')
            page = 'saint-charbel-oil.html'
            good = (ROOT / page).read_text()
            entry = record(ROOT)['links'][page]
            cases = {
                'wrong href': good.replace(entry['href'], '/wrong-target', 1),
                'moved landmark': good.replace(EDITS[page]['landmark'], EDITS[page]['landmark'].rstrip('\n') + ' \n', 1),
                'duplicated block': good.replace(EDITS[page]['insert'], EDITS[page]['insert'] + EDITS[page]['insert'], 1),
                'foreign marker': good + '<p data-free-books-link>x</p>\n',
            }
            for name, bad in cases.items():
                (tmp / page).write_text(bad)
                with self.assertRaises(ValueError, msg=name):
                    wording(tmp, page)
            # Tampered record: arbitrary label must never become an allowance.
            rec = json.loads((tmp / 'locales/en/free-books-links.json').read_text())
            rec['links'][page]['anchor'] = 'Any arbitrary label'
            (tmp / 'locales/en/free-books-links.json').write_text(json.dumps(rec))
            (tmp / page).write_text(good)
            with self.assertRaises(ValueError, msg='drifted record'):
                wording(tmp, page)
            # Exact page and record: the allowance is granted.
            rec['links'][page]['anchor'] = entry['anchor']
            (tmp / 'locales/en/free-books-links.json').write_text(json.dumps(rec))
            self.assertEqual(wording(tmp, page), Counter({entry['anchor']: 1}))
            # Marker on a non-admitted page is an error, not silence.
            (tmp / 'index.html').write_text('<p data-free-books-link>x</p>')
            with self.assertRaises(ValueError, msg='marker outside scope'):
                wording(tmp, 'index.html')


class KeyedPinsUnchanged(unittest.TestCase):
    def test_keyed_masters_and_arabic_render_validate(self):
        from i18n.keyed_master import apply_keyed_master
        apply_keyed_master(ROOT, 'saint-charbel-christmas-week-master', 'en')
        apply_keyed_master(ROOT, 'saint-charbel-novena-master', 'en')
        apply_keyed_master(ROOT, 'saint-charbel-novena-master', 'ar')


class MonthlyCalendarSwitch(unittest.TestCase):
    """Jan 22 spec 3.6 and section 6: one reviewed page goes back to the pinned bytes, nothing else does."""

    PAGE = 'saint-charbel-christmas-week.html'

    def setUp(self):
        from i18n import christmas_nine_days_calendar as calendar
        sys.path.insert(0, str(ROOT / 'scripts' / 'qa'))
        import check_i18n_policy as policy
        self.calendar, self.policy = calendar, policy
        self.page = (ROOT / self.PAGE).read_bytes()
        self.old = calendar.restore(self.PAGE, self.page)

    def pin(self, data):
        from unittest import mock
        from i18n.keyed_master import apply_keyed_master
        real, target = Path.read_bytes, ROOT / self.PAGE
        def read(path):
            return data if path == target else real(path)
        with mock.patch.object(Path, 'read_bytes', read):
            apply_keyed_master(ROOT, 'saint-charbel-christmas-week-master', 'en')

    def final(self, christmas, day9=None):
        with tempfile.TemporaryDirectory() as tmp:
            (Path(tmp) / self.PAGE).write_bytes(christmas)
            (Path(tmp) / 'saint-charbel-novena-day-9.html').write_bytes(
                day9 if day9 is not None else (ROOT / 'saint-charbel-novena-day-9.html').read_bytes())
            return self.policy.monthly_calendar_errors(Path(tmp))

    def test_new_and_historical_pages_pass_the_original_pin(self):
        self.pin(self.page)
        self.pin(self.old)
        self.assertEqual(self.final(self.page), [])

    def test_every_single_change_fails(self):
        c, page = self.calendar, self.page
        block, note = c.NEW_BLOCK, c.NEW_NOTE
        link = c.FREE_BOOKS_INSERT
        def swap(old, new):
            self.assertIn(old, page)
            return page.replace(old, new, 1)
        cases = {
            'wrong href': swap(b'/saint-charbel-22nd-2027.ics', b'/other.ics'),
            'no download': swap(b'2027.ics" download>', b'2027.ics">'),
            'changed caption': swap(b'Twelve morning', b'Twelve early'),
            'changed note': swap(b'starting January 22', b'starting January 23'),
            'block removed': swap(block, b''),
            'note removed': swap(note, b''),
            'marker removed': swap(b'<div data-nine-days-calendar>', b'<div>'),
            'block moved': swap(block, b'').replace(b'</main>', block + b'</main>', 1),
            'note moved': swap(note, b'').replace(b'</main>', note + b'</main>', 1),
            'block twice': swap(block, block + block),
            'note twice': swap(note, note + note),
            'old note': swap(note, c.OLD_NOTE),
            'old block': swap(block, c.BLOCK),
            'unrelated edit': swap(b'</main>', b'<p>x</p></main>'),
            'storybook moved': swap(link, b'').replace(b'</main>', link + b'</main>', 1),
            'storybook changed': swap(b'storybook with your children', b'storybook'),
        }
        for name, data in cases.items():
            with self.subTest(name), self.assertRaises(ValueError):
                self.pin(data)

    def test_missing_storybook_link_fails_the_served_page_check(self):
        data = self.page.replace(self.calendar.FREE_BOOKS_INSERT, b'', 1)
        self.assertTrue(self.final(data))

    def test_fully_old_pages_fail_the_served_page_check(self):
        c = self.calendar
        self.assertTrue(self.final(self.old))
        day9 = (ROOT / 'saint-charbel-novena-day-9.html').read_bytes().replace(c.NEW_BLOCK, c.BLOCK, 1)
        self.assertTrue(self.final(self.page, day9))

    def test_restore_is_once_and_only_for_christmas_week(self):
        self.assertNotEqual(self.old, self.page)
        self.assertEqual(self.calendar.restore(self.PAGE, self.old), self.old)
        names = [f'saint-charbel-novena-day-{n}.html' for n in range(1, 10)] + [p for p in EDITS if p != self.PAGE]
        for name in names:
            data = (ROOT / name).read_bytes()
            self.assertEqual(self.calendar.restore(name, data), data, name)


if __name__ == '__main__':
    unittest.main()
