"""The IndexNow preflight stays complete and fail-closed when it runs side by side (#904)."""
import importlib.util
from pathlib import Path
import unittest
from unittest import mock

spec = importlib.util.spec_from_file_location('submit_indexnow', Path(__file__).resolve().parents[1] / 'submit-indexnow.py')
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class PreflightTest(unittest.TestCase):
    def test_every_url_and_file_is_checked(self):
        urls, paths = [f'u{i}' for i in range(40)], [f'p{i}' for i in range(40)]
        seen = []
        with mock.patch.object(module, 'url_error', side_effect=seen.append):
            module.preflight(urls, paths, seen.append)
        self.assertEqual(sorted(seen), sorted(urls + paths))

    def test_one_bad_url_stops_before_the_file_sweep(self):
        files = []
        with mock.patch.object(module, 'url_error', side_effect=lambda u: 'bad ' + u if u == 'b' else None):
            with self.assertRaises(SystemExit) as raised:
                module.preflight(['a', 'b', 'c'], ['p'], files.append)
        self.assertEqual(str(raised.exception), 'bad b')
        self.assertEqual(files, [])

    def test_bad_files_are_counted(self):
        with mock.patch.object(module, 'url_error', return_value=None):
            with self.assertRaises(SystemExit) as raised:
                module.preflight(['a'], ['p', 'q'], lambda path: 'differs ' + path)
        self.assertEqual(str(raised.exception), 'differs p (1 more failing)')

    def test_network_error_fails_closed(self):
        with mock.patch.object(module, 'urlopen', side_effect=OSError('down')):
            self.assertIn('down', module.url_error('https://marsharbel.com/'))


if __name__ == '__main__':
    unittest.main()
