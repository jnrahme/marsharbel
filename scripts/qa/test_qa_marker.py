"""Every browser sweep in scripts/ marks itself as ours, so that it stays out of the visit statistics."""
import re
import shutil
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCRIPTS = ('.js', '.cjs', '.mjs', '.py')
LAUNCH = re.compile(r'\.(launch|launch_persistent_context|launchPersistentContext|connect_over_cdp|connectOverCDP)\(')
LIVE_BASE = re.compile(r'BASE_URL\s*[:=]\s*["\']?https?://(www\.)?marsharbel\.com|--base-url[= ]["\']?https?://(www\.)?marsharbel\.com')


def unmarked(source):
    """Line numbers of browser launches that are not wrapped in markQa(...)."""
    found = []
    for number, line in enumerate(source.splitlines(), 1):
        for match in LAUNCH.finditer(line):
            if match.group(1) != 'launch' or 'markQa(await ' not in line[:match.start()]:
                found.append(number)
    return found


def sweeps():
    tracked = subprocess.run(['git', 'ls-files', 'scripts'], cwd=ROOT, text=True, capture_output=True, check=True)
    return [ROOT / name for name in tracked.stdout.split()
            if name.endswith(SCRIPTS) and name != 'scripts/qa/test_qa_marker.py']


class Marker(unittest.TestCase):
    def test_every_sweep_marks_its_browser(self):
        missing = [f'{path.relative_to(ROOT)}:{number}' for path in sweeps()
                   for number in unmarked(path.read_text(encoding='utf-8'))]
        self.assertEqual(missing, [], 'wrap the launch: markQa(await chromium.launch(...)), from scripts/qa/qa_marker.cjs')

    def test_an_unmarked_launch_is_caught(self):
        self.assertEqual(unmarked('const b = await chromium.launch();'), [1])
        self.assertEqual(unmarked('b = await chromium.launchPersistentContext(dir);'), [1])
        self.assertEqual(unmarked('const b = markQa(await chromium.launch({ headless: true }));'), [])

    def test_no_workflow_points_a_suite_at_the_live_site(self):
        for path in (ROOT / '.github/workflows').glob('*.yml'):
            self.assertIsNone(LIVE_BASE.search(path.read_text(encoding='utf-8')), path.name)

    @unittest.skipUnless(shutil.which('node'), 'node is not installed')
    def test_the_helper_marks_contexts_and_pages(self):
        script = """
const { markQa, MARKER } = require('./scripts/qa/qa_marker.cjs');
const scripts = [], closed = [];
const browser = markQa({ newContext: async () => ({
  addInitScript: async s => scripts.push(s), close: async () => closed.push(1),
  newPage: async () => ({ once: (event, done) => done() }) }) });
(async () => { await browser.newContext(); await browser.newPage();
  if (scripts.length !== 2 || scripts.some(s => s !== MARKER) || closed.length !== 1) process.exit(1); })();
"""
        result = subprocess.run(['node', '-e', script], cwd=ROOT, text=True, capture_output=True)
        self.assertEqual(result.returncode, 0, result.stderr)


if __name__ == '__main__':
    unittest.main()
