"""Unit tests for scripts/ci/check_derived_fresh.sh's same-page-manifest
screen (DERIVED_FRESH_ONLY=screen seam) and for scripts/ci/regen_all.sh's
isolated-tree protected-pin guard.

The screen uses canonical manifest semantics: for each changed served page it
validates ONLY the entries whose sourcePath matches that page (including
variants). Canonical live-byte fields are sourceSha256 and variant
contentSha256 (pending entries mirror sourceSha256 into contentSha256). Stale
= the page's own entries carry its OLD bytes sha256 but not its NEW one (#1219
mode). Entries matching neither old nor new are UNVERIFIED (pending metadata),
not fresh, and fail. Pages the manifest does not track pass clean (#1242
mode). Throwaway repos only; the exact node/python checks are not exercised.
"""
import hashlib
import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / 'scripts' / 'ci' / 'check_derived_fresh.sh'
WRAPPER = ROOT / 'scripts' / 'ci' / 'regen_all.sh'


def _git(cwd, *args):
    return subprocess.run(['git', *args], cwd=cwd, check=True, capture_output=True, text=True)


def _sha(text):
    return hashlib.sha256(text.encode()).hexdigest()


def _manifest(pairs):
    return {'pages': {f'entry-{i}': {'sourcePath': p, 'sourceSha256': h} for i, (p, h) in enumerate(pairs)}}


def _write_manifest(work, data):
    (Path(work) / 'same-page-manifest.js').write_text(
        'window.SC_SAME_PAGE_MANIFEST = %s;\n' % json.dumps(data))


def _repo(d, page='miracles/index.html', page_in_manifest=True):
    work = os.path.join(d, 'work')
    os.makedirs(work)
    _git(work, 'init', '-q', '-b', 'stage')
    _git(work, 'config', 'user.email', 't@t')
    _git(work, 'config', 'user.name', 't')
    (Path(work) / page).parent.mkdir(parents=True, exist_ok=True)
    (Path(work) / page).write_text('base bytes\n')
    _write_manifest(work, _manifest([(page, _sha('base bytes\n'))]) if page_in_manifest else {'pages': {}})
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
            _write_manifest(work, _manifest([(page, _sha('changed bytes\n'))]))
            _git(work, 'add', '-A')
            _git(work, 'commit', '-qm', 'hero change plus manifest regen')
            out = _run(work)
            self.assertEqual(out.returncode, 0, out.stderr)

    def test_untracked_page_change_passes(self):
        # #1242 mode: the manifest does not track the page at all.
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

    def test_pending_metadata_hashes_are_unverified_not_fresh(self):
        # Entry hashes match neither the old nor the new page bytes (pending
        # metadata): the screen must not call that fresh.
        with tempfile.TemporaryDirectory() as d:
            work, page = _repo(d)
            (Path(work) / page).write_text('changed bytes\n')
            _write_manifest(work, _manifest([(page, _sha('some other preimage\n'))]))
            _git(work, 'add', '-A')
            _git(work, 'commit', '-qm', 'pending metadata')
            out = _run(work)
            self.assertEqual(out.returncode, 1, out.stderr)
            self.assertIn('UNVERIFIED for ' + page, out.stderr)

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
            _write_manifest(work, _manifest([
                ('changed/page.html', _sha('base bytes\n')),
                ('unrelated/page.html', _sha('unrelated bytes\n'))]))
            _git(work, 'add', '-A')
            _git(work, 'commit', '-qm', 'two tracked routes')
            (Path(work) / page).write_text('changed bytes\n')
            _write_manifest(work, _manifest([
                ('changed/page.html', _sha('base bytes\n')),
                ('unrelated/page.html', _sha('changed bytes\n'))]))  # new digest on the wrong entry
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


class RegenAllIsolation(unittest.TestCase):
    def _wrapper_repo(self, d, stub_body):
        work = os.path.join(d, 'work')
        os.makedirs(os.path.join(work, 'scripts', 'ci'))
        os.makedirs(os.path.join(work, 'locales', 'en'))
        _git(work, 'init', '-q', '-b', 'stage')
        _git(work, 'config', 'user.email', 't@t')
        _git(work, 'config', 'user.name', 't')
        pin = Path(work) / 'locales' / 'en' / 'home-bindings.json'
        pin.write_text('{"pinned": true}\n')
        stub = Path(work) / 'scripts' / 'ci' / 'prepush_regen.sh'
        stub.write_text(stub_body)
        stub.chmod(0o755)
        _git(work, 'add', '-A')
        _git(work, 'commit', '-qm', 'base')
        return work, pin

    def test_protected_pin_write_fails_and_user_tree_untouched(self):
        # Negative control: a prepush_regen.sh that writes a protected pin in
        # the isolated tree must make regen-all fail; the user's checkout keeps
        # its bytes (no restore path - nothing is ever overwritten).
        stub = ('#!/usr/bin/env bash\n'
                'echo \'{"pinned": "rewritten"}\' > "$(git rev-parse --show-toplevel)/locales/en/home-bindings.json"\n')
        with tempfile.TemporaryDirectory() as d:
            work, pin = self._wrapper_repo(d, stub)
            out = subprocess.run(['bash', str(WRAPPER), '--fast'], cwd=work, capture_output=True, text=True)
            self.assertEqual(out.returncode, 1, out.stderr)
            self.assertIn('protected pin', out.stderr)
            self.assertEqual(pin.read_text(), '{"pinned": true}\n')
            self.assertEqual(subprocess.run(['git', 'status', '--porcelain'], cwd=work,
                                            capture_output=True, text=True).stdout, '')

    def test_generator_failure_applies_nothing(self):
        # set -e / generator failure: exit nonzero, apply nothing.
        stub = '#!/usr/bin/env bash\necho boom > "$(git rev-parse --show-toplevel)/derived.txt"\nexit 3\n'
        with tempfile.TemporaryDirectory() as d:
            work, _ = self._wrapper_repo(d, stub)
            out = subprocess.run(['bash', str(WRAPPER), '--fast'], cwd=work, capture_output=True, text=True)
            self.assertEqual(out.returncode, 3, out.stderr)
            self.assertFalse((Path(work) / 'derived.txt').exists())

    def test_successful_regen_applies_nonprotected_outputs(self):
        stub = ('#!/usr/bin/env bash\n'
                'echo fresh > "$(git rev-parse --show-toplevel)/derived.txt"\n')
        with tempfile.TemporaryDirectory() as d:
            work, pin = self._wrapper_repo(d, stub)
            out = subprocess.run(['bash', str(WRAPPER), '--fast'], cwd=work, capture_output=True, text=True)
            self.assertEqual(out.returncode, 0, out.stderr)
            self.assertEqual((Path(work) / 'derived.txt').read_text(), 'fresh\n')
            self.assertEqual(pin.read_text(), '{"pinned": true}\n')


if __name__ == '__main__':
    unittest.main()
