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

    def test_reviewer_control_old_on_changed_new_on_unrelated_fails(self):
        # Independent reviewer's false-pass repro: the changed route's own
        # entry still carries its OLD sha256 while the NEW sha256 sits only on
        # an unrelated route's entry. A global string match accepts this; the
        # per-entry screen must reject it.
        with tempfile.TemporaryDirectory() as d:
            work, page = _repo(d, page='changed/page.html')
            (Path(work) / 'unrelated').mkdir(exist_ok=True)
            (Path(work) / 'unrelated' / 'page.html').write_text('unrelated bytes\n')
            import json as _json
            manifest = {'pages': {
                'changed/page.html': {'sourcePath': 'changed/page.html',
                                      'pageContentSha256': _sha('base bytes\n')},
                'unrelated/page.html': {'sourcePath': 'unrelated/page.html',
                                        'pageContentSha256': _sha('unrelated bytes\n')}}}
            (Path(work) / 'same-page-manifest.js').write_text(
                'window.SC_SAME_PAGE_MANIFEST = %s;\n' % _json.dumps(manifest))
            _git(work, 'add', '-A')
            _git(work, 'commit', '-qm', 'real manifest shape')
            (Path(work) / page).write_text('changed bytes\n')
            # move the new digest onto the unrelated entry only
            manifest['pages']['unrelated/page.html']['pageContentSha256'] = _sha('changed bytes\n')
            (Path(work) / 'same-page-manifest.js').write_text(
                'window.SC_SAME_PAGE_MANIFEST = %s;\n' % _json.dumps(manifest))
            _git(work, 'add', '-A')
            _git(work, 'commit', '-qm', 'page change, digest on wrong entry')
            out = _run(work)
            self.assertEqual(out.returncode, 1, out.stderr)
            self.assertIn('changed/page.html', out.stderr)

    def test_dirty_tree_refuses_to_run(self):
        with tempfile.TemporaryDirectory() as d:
            work, page = _repo(d)
            (Path(work) / page).write_text('uncommitted change\n')  # not staged
            out = _run(work)
            self.assertEqual(out.returncode, 1, out.stderr)
            self.assertIn('worktree differs', out.stderr + out.stdout)

    def test_regen_all_restores_and_fails_on_protected_pin_write(self):
        # Negative control for the wrapper guard: a prepush_regen.sh stub that
        # writes a protected pin must make regen-all fail AND restore the pin.
        wrapper = ROOT / 'scripts' / 'ci' / 'regen_all.sh'
        with tempfile.TemporaryDirectory() as d:
            work = os.path.join(d, 'work')
            os.makedirs(os.path.join(work, 'scripts', 'ci'))
            os.makedirs(os.path.join(work, 'locales', 'en'))
            _git(work, 'init', '-q', '-b', 'stage')
            _git(work, 'config', 'user.email', 't@t')
            _git(work, 'config', 'user.name', 't')
            pin = Path(work) / 'locales' / 'en' / 'home-bindings.json'
            pin.write_text('{"pinned": true}\n')
            stub = Path(work) / 'scripts' / 'ci' / 'prepush_regen.sh'
            stub.write_text('#!/usr/bin/env bash\necho \'{"pinned": "rewritten"}\' > "$(git rev-parse --show-toplevel)/locales/en/home-bindings.json"\n')
            stub.chmod(0o755)
            _git(work, 'add', '-A')
            _git(work, 'commit', '-qm', 'base')
            out = subprocess.run(['bash', str(wrapper), '--fast'], cwd=work, capture_output=True, text=True)
            self.assertEqual(out.returncode, 1, out.stderr)
            self.assertIn('protected pin', out.stderr)
            self.assertEqual(pin.read_text(), '{"pinned": true}\n')  # restored


if __name__ == '__main__':
    unittest.main()
