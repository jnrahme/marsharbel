"""Unit tests for scripts/ci/regen_all.sh's isolated-tree emit-only wrapper.

The wrapper regenerates in a disposable worktree at HEAD and NEVER writes to
the caller's checkout: it emits a verified patch + inventory to /tmp only
when the run exits 0 and every protected pin is byte-identical to HEAD.
Manifest freshness itself is canonical-only (build-same-page-control.py
--check in QA); no hash heuristics are tested or claimed here.
"""
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WRAPPER = ROOT / 'scripts' / 'ci' / 'regen_all.sh'


def _git(cwd, *args):
    return subprocess.run(['git', *args], cwd=cwd, check=True, capture_output=True, text=True)


class RegenAllIsolation(unittest.TestCase):
    def _wrapper_repo(self, d, stub_body, *, executable=True):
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
        stub.chmod(0o755 if executable else 0o644)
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
            self.assertIn('nothing emitted', out.stderr)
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
            self.assertIn('nothing emitted', out.stderr)
            self.assertFalse((Path(work) / 'derived.txt').exists())

    def test_successful_regen_emits_verified_patch_without_touching_checkout(self):
        # Emit-only: a successful run writes NOTHING to the caller's checkout;
        # it emits a verified patch + inventory covering the new derived file.
        stub = ('#!/usr/bin/env bash\n'
                'echo fresh > "$(git rev-parse --show-toplevel)/home.css"\n')
        with tempfile.TemporaryDirectory() as d:
            work, pin = self._wrapper_repo(d, stub)
            out = subprocess.run(['bash', str(WRAPPER), '--fast'], cwd=work, capture_output=True, text=True)
            self.assertEqual(out.returncode, 0, out.stderr)
            self.assertFalse((Path(work) / 'home.css').exists())  # nothing applied
            self.assertEqual(pin.read_text(), '{"pinned": true}\n')
            patch_line = next(line for line in out.stdout.splitlines() if line.startswith('  patch:'))
            patch = Path(patch_line.removeprefix('  patch:').strip())
            body = patch.read_text()
            self.assertIn('home.css', body)
            self.assertIn('fresh', body)
            self.assertNotIn('home-bindings.json', body)
            self.assertEqual(subprocess.run(['git', 'status', '--porcelain'], cwd=work,
                                            capture_output=True, text=True).stdout, '')


    def test_regen_runs_a_non_executable_native_script(self):
        stub = ('#!/usr/bin/env bash\nset -eu\n'
                'test "$#" -eq 1 && test "$1" = --regen-only\n'
                'test "$PROTECTED_PINS_VERIFY_ONLY" = 1\n'
                'printf fresh > home.css\n')
        with tempfile.TemporaryDirectory() as d:
            work, _ = self._wrapper_repo(d, stub, executable=False)
            mode = _git(work, 'ls-files', '-s', 'scripts/ci/prepush_regen.sh').stdout.split()[0]
            self.assertEqual(mode, '100644')
            out = subprocess.run(['bash', str(WRAPPER), '--regen-only'], cwd=work,
                                 capture_output=True, text=True)
            self.assertEqual(out.returncode, 0, out.stderr)
            inventory = next(line.split(':', 1)[1].strip() for line in out.stdout.splitlines()
                             if line.startswith('  inventory:'))
            self.assertEqual(Path(inventory).read_text(), 'home.css\n')
            self.assertFalse((Path(work) / 'home.css').exists())
            self.assertEqual(_git(work, 'status', '--porcelain').stdout, '')

    def test_outside_allowlist_output_refuses_emission(self):
        # A generator writing outside the declared derived-output allowlist
        # must fail closed, name the exact file, and emit nothing.
        stub = ('#!/usr/bin/env bash\n'
                'echo sneak > "$(git rev-parse --show-toplevel)/scripts/build_pages.py"\n')
        with tempfile.TemporaryDirectory() as d:
            work, _ = self._wrapper_repo(d, stub)
            (Path(work) / 'scripts' / 'build_pages.py').write_text('orig\n')
            _git(work, 'add', '-A')
            _git(work, 'commit', '-qm', 'track build script')
            out = subprocess.run(['bash', str(WRAPPER), '--fast'], cwd=work, capture_output=True, text=True)
            self.assertEqual(out.returncode, 1, out.stderr)
            self.assertIn('outside the declared derived-output allowlist', out.stderr)
            self.assertIn('scripts/build_pages.py', out.stderr)
            self.assertEqual((Path(work) / 'scripts' / 'build_pages.py').read_text(), 'orig\n')


    def test_broad_family_and_home_outputs_are_rejected(self):
        for relative in ('src/pages/index.html', 'ar/index.html', 'data/news.json',
                         'content/news/en.json', 'locales/registry.json'):
            with self.subTest(relative=relative), tempfile.TemporaryDirectory() as d:
                stub = ('#!/usr/bin/env bash\n'
                        f'mkdir -p "{Path(relative).parent}"\n'
                        f'echo changed > "{relative}"\n')
                work, _ = self._wrapper_repo(d, stub)
                path = Path(work) / relative
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text('original\n')
                _git(work, 'add', '--', relative)
                _git(work, 'commit', '-qm', 'track original')
                out = subprocess.run(['bash', str(WRAPPER), '--fast'], cwd=work, capture_output=True, text=True)
                self.assertNotEqual(out.returncode, 0, out.stdout)
                self.assertIn(relative, out.stderr)
                self.assertNotIn('patch:', out.stdout)
                self.assertEqual(path.read_text(), 'original\n')


    def test_inherited_temp_paths_do_not_write_to_caller(self):
        stub = ('#!/usr/bin/env bash\nset -eu\n'
                'test "$TMPDIR" = "$TEMP" && test "$TMPDIR" = "$TMP"\n'
                'printf scratch > "$(mktemp)"\n'
                'printf output > home.css\n')
        with tempfile.TemporaryDirectory() as d:
            work, _ = self._wrapper_repo(d, stub)
            env = dict(os.environ, TMPDIR=work, TMP=work, TEMP=work)
            before = sorted(Path(work).iterdir())
            out = subprocess.run(['bash', str(WRAPPER)], cwd=work, env=env,
                                 capture_output=True, text=True)
            self.assertEqual(out.returncode, 0, out.stderr)
            self.assertEqual(before, sorted(Path(work).iterdir()))
            self.assertEqual(_git(work, 'status', '--porcelain').stdout, '')


    def test_verify_only_treats_even_allowlisted_writes_as_failure(self):
        stub = '#!/usr/bin/env bash\ntest "$1" = --check\nprintf unexpected > sitemap-video.xml\n'
        with tempfile.TemporaryDirectory() as d:
            work, _ = self._wrapper_repo(d, stub)
            out = subprocess.run(['bash', str(WRAPPER), '--check'], cwd=work,
                                 capture_output=True, text=True)
            self.assertEqual(out.returncode, 1, out.stderr)
            self.assertIn('verify-only run changed derived outputs', out.stderr)
            self.assertIn('sitemap-video.xml', out.stderr)
            self.assertNotIn('patch:', out.stdout)
            self.assertEqual(_git(work, 'status', '--porcelain').stdout, '')

    def test_branch_push_is_blocked_until_canonical_verification_passes(self):
        stub = ('#!/usr/bin/env bash\nset -eu\ntest "$1" = --check\n'
                'test "$(cat sitemap-video.xml)" = fresh || '
                '{ echo stale sitemap-video.xml >&2; exit 1; }\n')
        with tempfile.TemporaryDirectory() as d:
            work, _ = self._wrapper_repo(d, stub)
            root = Path(work)
            (root / '.githooks').mkdir()
            hook = root / '.githooks/pre-push'
            hook.write_bytes((ROOT / '.githooks/pre-push').read_bytes())
            hook.chmod(0o755)
            (root / 'scripts/ci/regen_all.sh').write_bytes(WRAPPER.read_bytes())
            fast = root / 'scripts/ci/check_derived_fresh.sh'
            fast.write_text('#!/bin/sh\nexit 0\n')
            fast.chmod(0o755)
            policy = root / 'scripts/qa/check_i18n_policy.py'
            policy.parent.mkdir(parents=True)
            policy.write_text('from pathlib import Path\n'
                              'import os, subprocess\n'
                              'repo_vars = subprocess.check_output(["git", "rev-parse", "--local-env-vars"], text=True).splitlines()\n'
                              'assert not any(key in os.environ for key in repo_vars)\n'
                              'if Path("mutating-policy").exists():\n'
                              '    Path("unexpected-checkout-write").touch()\n'
                              '    raise SystemExit("policy failed after writing")\n'
                              'if Path("uncataloged-label").exists():\n'
                              '    raise SystemExit("uncataloged keyed copy")\n')

            tail = root / 'scripts/qa/prepush.sh'
            tail.write_text('#!/usr/bin/env bash\nset -eu\n'
                            'python3 scripts/qa/check_i18n_policy.py\n'
                            'printf checked > "$PREPUSH_TAIL_RECEIPT"\n')
            tail.chmod(0o755)
            tail_receipt = Path(d) / 'normal-tail-receipt.txt'

            # Run the actual hook and wrapper end-to-end against a local bare Git
            # repository. Fake only the npm launcher and native generators.
            binaries = Path(d) / 'bin'
            binaries.mkdir()
            npm = binaries / 'npm'
            npm.write_text('#!/usr/bin/env bash\nset -eu\n'
                           'test "$*" = "run regen -- --check"\n'
                           'exec bash scripts/ci/regen_all.sh --check\n')
            npm.chmod(0o755)
            _git(work, 'config', 'core.hooksPath', '.githooks')
            bare = str(Path(d) / 'destination.git')
            _git(d, 'init', '-q', '--bare', bare)
            env = dict(os.environ, SKIP_PREPUSH='1', PREPUSH_TAIL_RECEIPT=str(tail_receipt),
                       PATH=f"{binaries}{os.pathsep}{os.environ['PATH']}")

            def push():
                return subprocess.run(['git', '-c', 'core.hooksPath=.githooks',
                                       'push', bare, 'HEAD:refs/heads/proposal'],
                                      cwd=work, env=env, capture_output=True, text=True)

            denied_copy = root / 'uncataloged-label'
            denied_copy.write_text('not in a catalog')
            _git(work, 'add', '-A')
            _git(work, 'commit', '-qm', 'uncataloged copy fixture')
            uncataloged = push()
            self.assertNotEqual(uncataloged.returncode, 0)
            self.assertIn('Keyed copy/catalog check failed', uncataloged.stderr)
            self.assertNotIn('stale sitemap-video.xml', uncataloged.stderr)
            self.assertEqual(_git(work, 'ls-remote', bare, 'refs/heads/proposal').stdout, '')
            denied_copy.unlink()
            self.assertFalse(tail_receipt.exists())
            mutate = root / 'mutating-policy'
            mutate.touch()
            _git(work, 'add', '-A')
            _git(work, 'commit', '-qm', 'mutating policy fixture')
            mutated = push()
            self.assertNotEqual(mutated.returncode, 0)
            self.assertIn('Keyed copy check changed the pushed checkout', mutated.stderr)
            self.assertNotIn('Update the owning locale catalog', mutated.stderr)
            self.assertEqual(_git(work, 'ls-remote', bare, 'refs/heads/proposal').stdout, '')
            mutate.unlink()
            (root / 'unexpected-checkout-write').unlink()
            derived = root / 'sitemap-video.xml'
            derived.write_text('stale')
            _git(work, 'add', '-A')
            _git(work, 'commit', '-qm', 'stale fixture')
            stale = push()
            self.assertNotEqual(stale.returncode, 0)
            self.assertIn('stale sitemap-video.xml', stale.stderr)
            self.assertIn('push refused', stale.stderr)
            self.assertEqual(_git(work, 'ls-remote', bare, 'refs/heads/proposal').stdout, '')
            derived.write_text('fresh')
            _git(work, 'add', 'sitemap-video.xml')
            _git(work, 'commit', '-qm', 'fresh fixture')
            env.pop('SKIP_PREPUSH')
            fresh = push()
            self.assertEqual(fresh.returncode, 0, fresh.stderr)
            self.assertEqual(tail_receipt.read_text(), 'checked')
            self.assertEqual(_git(work, 'ls-remote', bare, 'refs/heads/proposal').stdout.split()[0],
                             _git(work, 'rev-parse', 'HEAD').stdout.strip())
            self.assertEqual(_git(work, 'status', '--porcelain').stdout, '')


if __name__ == '__main__':
    unittest.main()
