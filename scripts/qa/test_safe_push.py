"""npm run push (scripts/ci/safe_push.sh) must refuse stale or unsafe commits."""
import os
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
# Ignore hook settings injected by the caller so each case controls them.
ENV = {k: v for k, v in os.environ.items()
       if not k.startswith('GIT_') and k not in ('SITEMAP_BASELINE', 'SITEMAP_SQUASH_BASE')}
ENV.update(GIT_CONFIG_GLOBAL='/dev/null', GIT_CONFIG_NOSYSTEM='1')


def run(cwd, *cmd, check=True):
    return subprocess.run(cmd, cwd=cwd, env=ENV, check=check, capture_output=True, text=True)


class SafePush(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.remote, self.work = Path(tmp.name) / 'remote.git', Path(tmp.name) / 'work'
        run(tmp.name, 'git', 'init', '-q', '--bare', str(self.remote))
        run(tmp.name, 'git', 'init', '-q', '-b', 'topic', str(self.work))
        for key, value in (('user.email', 't@t'), ('user.name', 't'), ('core.hooksPath', '/dev/null')):
            run(self.work, 'git', 'config', key, value)
        run(self.work, 'git', 'remote', 'add', 'origin', str(self.remote))
        (self.work / 'scripts/ci').mkdir(parents=True)
        for name in ('scripts/ci/safe_push.sh', 'scripts/sitemap_lastmod.py'):
            shutil.copy(ROOT / name, self.work / name)
        (self.work / 'scripts/ci/check_no_deploy_secrets.py').write_text('')
        # The real sitemap check stands in for the full fast-freshness list.
        (self.work / 'scripts/ci/check_derived_fresh.sh').write_text('python3 scripts/sitemap_lastmod.py --check\n')
        (self.work / 'page.html').write_text('<p>new content</p>\n')
        self.sitemap('2000-01-01')
        self.commit()

    def sitemap(self, lastmod):
        (self.work / 'sitemap.xml').write_text(
            f'<urlset>\n<url><loc>https://marsharbel.com/page</loc><lastmod>{lastmod}</lastmod></url>\n</urlset>\n')

    def commit(self):
        run(self.work, 'git', 'add', '-A')
        run(self.work, 'git', 'commit', '-qm', 'change')

    def push(self):
        return run(self.work, 'bash', 'scripts/ci/safe_push.sh', check=False)

    def pushed(self):
        return run(self.remote, 'git', 'for-each-ref', '--format=%(refname)').stdout.split()

    def test_stale_sitemap_is_refused_then_fresh_one_is_pushed(self):
        out = self.push()
        self.assertEqual(out.returncode, 1, out.stderr)
        self.assertIn('stale lastmod', out.stderr)
        self.assertIn('npm run regen', out.stderr)
        self.assertEqual(self.pushed(), [])
        self.sitemap(run(self.work, 'git', 'log', '-1', '--format=%as', '--', 'page.html').stdout.strip())
        self.commit()
        out = self.push()
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertEqual(self.pushed(), ['refs/heads/topic'])

    def test_secret_guard_failure_is_refused(self):
        (self.work / 'scripts/ci/check_no_deploy_secrets.py').write_text('raise SystemExit(1)\n')
        self.commit()
        out = self.push()
        self.assertEqual(out.returncode, 1, out.stderr)
        self.assertIn('secret guard', out.stderr)
        self.assertEqual(self.pushed(), [])

    def freshen(self):
        self.sitemap(run(self.work, 'git', 'log', '-1', '--format=%as', '--', 'page.html').stdout.strip())
        self.commit()

    def test_stage_and_main_are_refused(self):
        # Fresh fixture, so only the branch guard can refuse.
        self.freshen()
        for branch in ('stage', 'main'):
            run(self.work, 'git', 'checkout', '-qB', branch)
            out = self.push()
            self.assertEqual(out.returncode, 1, out.stderr)
            self.assertIn('open a pull request', out.stderr)
        self.assertEqual(self.pushed(), [])

    def test_branch_tracking_stage_never_moves_stage(self):
        self.freshen()
        base = run(self.work, 'git', 'rev-parse', 'HEAD').stdout.strip()
        run(self.work, 'git', 'push', '-q', 'origin', 'HEAD:refs/heads/stage')
        run(self.work, 'git', 'fetch', '-q', 'origin')
        run(self.work, 'git', 'branch', '--set-upstream-to=origin/stage')
        run(self.work, 'git', 'config', 'push.default', 'upstream')
        (self.work / 'note.txt').write_text('new work\n')
        self.commit()
        out = self.push()
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertEqual(run(self.remote, 'git', 'rev-parse', 'refs/heads/stage').stdout.strip(), base)
        self.assertEqual(self.pushed(), ['refs/heads/stage', 'refs/heads/topic'])


if __name__ == '__main__':
    unittest.main()
