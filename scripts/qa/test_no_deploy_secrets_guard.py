import importlib.util, tempfile, unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('guard', ROOT / 'scripts/ci/check_no_deploy_secrets.py')
guard = importlib.util.module_from_spec(spec); spec.loader.exec_module(guard)


class DeploySecretGuardTests(unittest.TestCase):
    def tree(self, workflow='', extra=None, allowed=None):
        tmp = Path(tempfile.mkdtemp())
        (tmp / '.github/workflows').mkdir(parents=True)
        (tmp / '.github/workflows/w.yml').write_text(workflow)
        if allowed is not None:
            (tmp / 'config/security').mkdir(parents=True)
            (tmp / 'config/security/allowed-workflow-secrets.json').write_text(
                '{"allowedCredentialShapedSecrets": %s}' % allowed)
        for name, body in (extra or {}).items():
            (tmp / name).write_text(body)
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


if __name__ == '__main__':
    unittest.main()
