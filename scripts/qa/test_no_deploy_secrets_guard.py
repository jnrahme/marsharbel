import importlib.util, os, shutil, subprocess, tempfile, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('guard', ROOT / 'scripts/ci/check_no_deploy_secrets.py')
guard = importlib.util.module_from_spec(spec); spec.loader.exec_module(guard)


class DeploySecretGuardTests(unittest.TestCase):
    def git(self, root, *args):
        result = subprocess.run(
            ['git', '-C', str(root), '-c', 'user.name=Synthetic test',
             '-c', 'user.email=test@example.invalid', '-c', 'commit.gpgsign=false',
             '-c', 'core.hooksPath=/dev/null', *args],
            env={**os.environ, 'GIT_CONFIG_NOSYSTEM': '1', 'GIT_CONFIG_GLOBAL': os.devnull},
            capture_output=True, check=False,
        )
        self.assertEqual(result.returncode, 0, 'synthetic fixture Git setup failed; output suppressed')
        return result.stdout.decode().strip()

    def tree(self, workflow='', extra=None, allowed=None):
        fixture = tempfile.TemporaryDirectory()
        self.addCleanup(fixture.cleanup)
        tmp = Path(fixture.name)
        self.git(tmp, 'init', '-q')
        (tmp / '.github/workflows').mkdir(parents=True)
        (tmp / '.github/workflows/w.yml').write_text(workflow)
        if allowed is not None:
            (tmp / 'config/security').mkdir(parents=True)
            (tmp / 'config/security/allowed-workflow-secrets.json').write_text(
                '{"allowedCredentialShapedSecrets": %s}' % allowed)
        for name, body in (extra or {}).items():
            (tmp / name).write_text(body)
        self.git(tmp, 'add', '--', '.')
        return tmp

    def test_repo_is_clean(self):
        self.assertEqual(guard.check(ROOT), [])

    def test_forbidden_secret_names_fail(self):
        for name in ('VPS_SSH_KEY', 'VPS_SSH_KNOWN_HOSTS', 'DEPLOY_KEY', 'PROD_PRIVATE_KEY', 'SERVER_PEM'):
            wf = 'jobs:\n  a:\n    steps:\n      - run: echo ${{ secrets.%s }}\n' % name
            self.assertTrue(guard.check(self.tree(wf)), name)

    def test_ordinary_secrets_pass(self):
        wf = 'env:\n  T: ${{ secrets.GITHUB_TOKEN }}\n  N: ${{ secrets.NETLIFY_AUTH_TOKEN }}\n'
        self.assertEqual(guard.check(self.tree(wf)), [])

    def test_explicit_allowlist_is_the_only_exception(self):
        wf = 'env:\n  K: ${{ secrets.VPS_SSH_KEY }}\n'
        self.assertEqual(guard.check(self.tree(wf, allowed='["VPS_SSH_KEY"]')), [])
        self.assertTrue(guard.check(self.tree(wf, allowed='[]')))

    def test_ssh_install_steps_fail(self):
        for wf in ('- uses: webfactory/ssh-agent@v0.9\n', '- run: ssh-add key\n',
                   '- run: printf x > ~/.ssh/id\n', '- run: install -d -m 700 ~/.ssh\n'):
            self.assertTrue(guard.check(self.tree(wf)), wf)

    def test_private_key_block_fails(self):
        block = '-----BEGIN ' + 'OPENSSH PRIVATE KEY-----\nabc\n'
        self.assertTrue(guard.check(self.tree('', {'leak.txt': block})))


    def test_github_prefixes_block_without_values(self):
        prefixes = ('ghp_', 'github_pat_', 'gho_', 'ghu_', 'ghs_', 'ghr_')
        for index, prefix in enumerate(prefixes):
            with self.subTest(prefix_case=index + 1):
                fixture = prefix + '0' * 36
                tmp = self.tree('', {'tracked.bin': 'placeholder'})
                (tmp / 'tracked.bin').write_bytes(b'\xff\0' + fixture.encode())
                problems = guard.check(tmp)
                self.assertEqual(problems, [
                    'tracked file contains GitHub token-shaped material; details suppressed',
                ])

    def test_untracked_material_and_bare_prefix_names_are_not_matches(self):
        tmp = self.tree('', {'names.txt': 'ghp_ github_pat_ gho_ ghu_ ghs_ ghr_\n'})
        (tmp / 'untracked.txt').write_text('gh' + 'p_' + '0' * 36)
        self.assertEqual(guard.check(tmp), [])

    def test_staged_mode_catches_index_material_not_in_clean_checkout(self):
        tmp = self.tree('', {'tracked.txt': 'ordinary content'})
        (tmp / 'tracked.txt').write_text('gh' + 'p_' + '0' * 36)
        self.git(tmp, 'add', 'tracked.txt')
        (tmp / 'tracked.txt').write_text('clean worktree')
        self.assertEqual(guard.check(tmp), [])
        self.assertTrue(guard.check(tmp, staged=True))

    def test_missing_ref_fails_closed(self):
        self.assertEqual(guard.check(self.tree(), '0' * 40), [
            'GitHub token scan could not complete; details suppressed',
        ])

    def test_skip_prepush_still_blocks_a_token_in_outgoing_commit(self):
        tmp = self.tree('', {'tracked.txt': 'ordinary content'})
        for path in ('.githooks/pre-push', 'scripts/ci/check_no_deploy_secrets.py'):
            dest = tmp / path
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(ROOT / path, dest)
        # Stub only unrelated freshness and static checks; run the real hook and guard.
        for path, marker in (('scripts/ci/check_derived_fresh.sh', 'FRESHNESS_RAN'),
                             ('scripts/qa/prepush.sh', 'STATIC_RAN'), ('bin/npm', 'REGEN_RAN')):
            dest = tmp / path
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(f'#!/bin/sh\nprintf "{marker}\\n"\n')
            dest.chmod(0o755)
        self.git(tmp, 'commit', '-qm', 'clean synthetic fixture')
        clean_head = self.git(tmp, 'rev-parse', 'HEAD')

        def run_hook(head):
            env = {**os.environ, 'SKIP_PREPUSH': '1',
                   'PATH': str(tmp / 'bin') + os.pathsep + os.environ['PATH']}
            return subprocess.run(
                ['bash', '.githooks/pre-push'], cwd=tmp, env=env, capture_output=True, check=False,
                input=f'refs/heads/local {head} refs/heads/example {"0" * len(head)}\n'.encode(),
            )

        clean = run_hook(clean_head)
        self.assertEqual(clean.returncode, 0)
        self.assertTrue(all(marker in clean.stdout for marker in (b'FRESHNESS_RAN', b'REGEN_RAN')))
        self.assertFalse(b'STATIC_RAN' in clean.stdout)

        fixture = ('gh' + 'p_' + '0' * 36).encode()
        (tmp / 'tracked.txt').write_bytes(fixture)
        self.git(tmp, 'add', 'tracked.txt')
        self.git(tmp, 'commit', '-qm', 'blocked synthetic fixture')
        blocked_head = self.git(tmp, 'rev-parse', 'HEAD')
        (tmp / 'tracked.txt').write_text('clean worktree does not sanitize outgoing commit')
        blocked = run_hook(blocked_head)
        self.assertEqual(blocked.returncode, 1)
        self.assertTrue(b'GitHub token-shaped material' in blocked.stdout)
        self.assertFalse(fixture in blocked.stdout + blocked.stderr)
        self.assertFalse(b'FRESHNESS_RAN' in blocked.stdout)


if __name__ == '__main__':
    unittest.main()
