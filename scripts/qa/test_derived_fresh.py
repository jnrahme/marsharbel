"""Unit tests for scripts/ci/check_derived_fresh.sh's same-page-manifest
screen (DERIVED_FRESH_ONLY=screen seam).

The screen is hash-exact: a changed served HTML file is stale iff the
manifest references its OLD sha256 but not its NEW one (#1219 mode). A page
whose bytes no manifest hash tracks passes clean (#1242 mode). Throwaway
repos only; the exact node/python checks are not exercised here.
"""
import hashlib
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / 'scripts' / 'ci' / 'check_derived_fresh.sh'


def _git(cwd, *args):
    return subprocess.run(['git', *args], cwd=cwd, check=True, capture_output=True, text=True)


def _sha(text):
    return hashlib.sha256(text.encode()).hexdigest()


def _repo(d, page='miracles/index.html', page_in_manifest=True):
    work = os.path.join(d, 'work')
    os.makedirs(work)
    _git(work, 'init', '-q', '-b', 'stage')
    _git(work, 'config', 'user.email', 't@t')
    _git(work, 'config', 'user.name', 't')
    (Path(work) / 'miracles').mkdir()
    (Path(work) / page).parent.mkdir(parents=True, exist_ok=True)
    (Path(work) / page).write_text('base bytes\n')
    manifest = '"proof": {"candidateFileSha256": "%s"}' % _sha('base bytes\n') if page_in_manifest else '"proof": {}'
    (Path(work) / 'same-page-manifest.js').write_text('window.SC_SAME_PAGE_MANIFEST = {%s};\n' % manifest)
    _git(work, 'add', '-A')
    _git(work, 'commit', '-qm', 'base')
    _git(work, 'update-ref', 'refs/remotes/origin/stage', 'HEAD')
    _git(work, 'checkout', '-qb', 'feature')
    return work, page


def _run(work):
    env = os.environ.copy()
    env['DERIVED_FRESH_ONLY'] = 'screen'
    return subprocess.run(['bash', str(SCRIPT)], cwd=work, capture_output=True, text=True, env=env)


class ManifestHashScreen(unittest.TestCase):
    def test_tracked_page_change_without_manifest_regen_fails(self):
        with tempfile.TemporaryDirectory() as d:
            work, page = _repo(d)
            (Path(work) / page).write_text('changed bytes\n')
            _git(work, 'add', '-A')
            _git(work, 'commit', '-qm', 'hero change, no manifest regen')
            out = _run(work)
            self.assertEqual(out.returncode, 1, out.stderr)
            self.assertIn('same-page-manifest.js is stale for ' + page, out.stderr)
            self.assertIn('regen', out.stderr)

    def test_tracked_page_change_with_manifest_regen_passes(self):
        with tempfile.TemporaryDirectory() as d:
            work, page = _repo(d)
            (Path(work) / page).write_text('changed bytes\n')
            (Path(work) / 'same-page-manifest.js').write_text(
                'window.SC_SAME_PAGE_MANIFEST = {"proof": {"candidateFileSha256": "%s"}};\n' % _sha('changed bytes\n'))
            _git(work, 'add', '-A')
            _git(work, 'commit', '-qm', 'hero change plus manifest regen')
            out = _run(work)
            self.assertEqual(out.returncode, 0, out.stderr)

    def test_untracked_page_change_passes(self):
        # #1242 mode: the page's bytes are not referenced by any manifest hash.
        with tempfile.TemporaryDirectory() as d:
            work, page = _repo(d, page_in_manifest=False)
            (Path(work) / page).write_text('changed bytes\n')
            _git(work, 'add', '-A')
            _git(work, 'commit', '-qm', 'link addition, manifest unaffected')
            out = _run(work)
            self.assertEqual(out.returncode, 0, out.stderr)

    def test_locale_page_change_without_manifest_regen_fails(self):
        with tempfile.TemporaryDirectory() as d:
            work, page = _repo(d, page='ar/index.html')
            (Path(work) / page).write_text('changed bytes\n')
            _git(work, 'add', '-A')
            _git(work, 'commit', '-qm', 'locale page change')
            out = _run(work)
            self.assertEqual(out.returncode, 1, out.stderr)

    def test_manifest_input_change_without_manifest_fails(self):
        with tempfile.TemporaryDirectory() as d:
            work, _ = _repo(d)
            (Path(work) / 'locales').mkdir(exist_ok=True)
            (Path(work) / 'locales' / 'same-page-copy.json').write_text('{"a":1}\n')
            _git(work, 'add', '-A')
            _git(work, 'commit', '-qm', 'copy catalog change')
            out = _run(work)
            self.assertEqual(out.returncode, 1, out.stderr)

    def test_source_and_script_changes_do_not_trip_the_screen(self):
        with tempfile.TemporaryDirectory() as d:
            work, _ = _repo(d)
            (Path(work) / 'src').mkdir()
            (Path(work) / 'src' / 'page.html').write_text('source, not served\n')
            (Path(work) / 'build.py').write_text('print(1)\n')
            _git(work, 'add', '-A')
            _git(work, 'commit', '-qm', 'source-only change')
            out = _run(work)
            self.assertEqual(out.returncode, 0, out.stderr)


if __name__ == '__main__':
    unittest.main()
