"""npm run push (scripts/ci/safe_push.sh) must refuse stale or unsafe commits."""
import os
import shutil
import subprocess
import sys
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
        for name in ('scripts/ci/safe_push.sh', 'scripts/ci/ui_affected_specs.py', 'scripts/ci/ui_gate.sh',
                     'scripts/ci/branch_guard.py',
                     'scripts/sitemap_lastmod.py'):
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

    def test_a_branch_behind_stage_is_refused(self):
        self.freshen()
        run(self.work, 'git', 'push', '-q', 'origin', 'HEAD:refs/heads/stage')
        run(self.work, 'git', 'checkout', '-q', '-b', 'ahead')
        (self.work / 'other.txt').write_text('someone else merged\n')
        self.commit()
        run(self.work, 'git', 'push', '-q', 'origin', 'HEAD:refs/heads/stage')
        run(self.work, 'git', 'checkout', '-q', 'topic')
        out = self.push()
        self.assertEqual(out.returncode, 1, out.stderr)
        self.assertIn('behind stage', out.stderr)
        self.assertEqual(self.pushed(), ['refs/heads/stage'])

    def ui_change(self, playwright_exit=None):
        """A branch off origin/stage that changes a stylesheet, with a stand-in Playwright."""
        self.freshen()
        run(self.work, 'git', 'push', '-q', 'origin', 'HEAD:refs/heads/stage')
        run(self.work, 'git', 'fetch', '-q', 'origin')
        (self.work / '.gitignore').write_text('node_modules/\nran.txt\n__pycache__/\n')
        (self.work / 'tests').mkdir()
        (self.work / 'tests/element-collision.spec.js').write_text('// layout\n')
        (self.work / 'styles.css').write_text('p { color: red; }\n')
        self.commit()
        if playwright_exit is not None:
            tool = self.work / 'node_modules/.bin/playwright'
            tool.parent.mkdir(parents=True)
            tool.write_text(f'#!/bin/sh\necho "$@" > ran.txt\nexit {playwright_exit}\n')
            tool.chmod(0o755)

    def test_ui_change_without_a_browser_runner_is_refused(self):
        self.ui_change()
        out = self.push()
        self.assertEqual(out.returncode, 1, out.stderr)
        self.assertIn('needs browser checks', out.stderr)
        self.assertEqual(self.pushed(), ['refs/heads/stage'])

    def test_failing_browser_check_blocks_the_push(self):
        self.ui_change(playwright_exit=1)
        out = self.push()
        self.assertEqual(out.returncode, 1, out.stderr)
        self.assertIn('browser-quality checks failed', out.stderr)
        self.assertIn('tests/element-collision.spec.js', (self.work / 'ran.txt').read_text())
        self.assertEqual(self.pushed(), ['refs/heads/stage'])

    @unittest.skipUnless((ROOT / 'node_modules/.bin/playwright').exists(), 'needs npm ci')
    def test_a_known_failing_spec_blocks_npm_run_push_and_plain_git_push(self):
        """The real Playwright runner and a spec that must fail: nothing reaches the remote either way."""
        self.ui_change()
        (self.work / '.gitignore').write_text('node_modules\n__pycache__/\ntest-results/\n')
        (self.work / 'node_modules').symlink_to(ROOT / 'node_modules')
        (self.work / 'playwright.config.cjs').write_text(
            "module.exports = { testDir: './tests', projects: [{ name: 'phone' }, { name: 'wide-desktop' }] };\n")
        (self.work / 'tests/element-collision.spec.js').write_text(
            "const { test, expect } = require('@playwright/test');\n"
            "test('known failure', ({}, info) => { expect(info.project.name).not.toBe('wide-desktop'); });\n")
        (self.work / '.githooks').mkdir()
        shutil.copy(ROOT / '.githooks/pre-push', self.work / '.githooks/pre-push')
        # Stand-ins for the static checks, so only the browser gate can refuse.
        (self.work / 'scripts/qa').mkdir(parents=True)
        (self.work / 'scripts/qa/prepush.sh').write_text('true\n')
        (self.work / 'package.json').write_text('{"scripts": {"regen": "true"}}\n')
        (self.work / 'scripts/ci/check_derived_fresh.sh').chmod(0o755)
        self.commit()
        out = self.push()
        self.assertEqual(out.returncode, 1, out.stdout + out.stderr)
        self.assertIn('browser-quality checks failed', out.stderr)
        self.assertIn('[wide-desktop]', out.stdout + out.stderr)
        run(self.work, 'git', 'config', 'core.hooksPath', '.githooks')
        out = run(self.work, 'git', 'push', 'origin', 'topic', check=False)
        self.assertNotEqual(out.returncode, 0, out.stderr)
        self.assertIn('browser-quality checks failed', out.stderr)
        self.assertEqual(self.pushed(), ['refs/heads/stage'])

    def test_passing_browser_check_pushes(self):
        self.ui_change(playwright_exit=0)
        out = self.push()
        self.assertEqual(out.returncode, 0, out.stderr)
        self.assertEqual(self.pushed(), ['refs/heads/stage', 'refs/heads/topic'])

    def test_passed_parts_are_not_run_again_for_the_same_commit(self):
        self.ui_change(playwright_exit=0)
        tool = self.work / 'node_modules/.bin/playwright'
        tool.write_text('#!/bin/sh\necho "$@" >> ran.txt\ncase "$*" in *--shard=2/3*) test -e fixed.txt;; esac\n')
        with (self.work / '.gitignore').open('a') as ignored:
            ignored.write('fixed.txt\n')
        self.commit()
        ENV['PUSH_UI_SHARDS'] = '3'
        self.addCleanup(ENV.pop, 'PUSH_UI_SHARDS')
        self.assertIn('part 2 of 3', self.push().stderr)
        (self.work / 'fixed.txt').write_text('')
        self.assertEqual(self.push().returncode, 0)
        parts = [line.split('--shard=')[1].split()[0] for line in (self.work / 'ran.txt').read_text().splitlines()]
        self.assertEqual(parts, ['1/3', '2/3', '2/3', '3/3'])

    def test_specs_get_their_own_server(self):
        self.ui_change(playwright_exit=0)
        tool = self.work / 'node_modules/.bin/playwright'
        tool.write_text('#!/bin/sh\necho "base=${BASE_URL-unset} port=$PORT" > ran.txt\n')
        ENV.update(BASE_URL='http://127.0.0.1:4173', PORT='4173')
        self.addCleanup(ENV.pop, 'BASE_URL')
        self.addCleanup(ENV.pop, 'PORT')
        self.assertEqual(self.push().returncode, 0)
        base, port = (self.work / 'ran.txt').read_text().split()
        self.assertEqual(base, 'base=unset')
        self.assertNotEqual(port, 'port=4173')


class AffectedSpecs(unittest.TestCase):
    def select(self, *files):
        sys.path.insert(0, str(ROOT / 'scripts/ci'))
        self.addCleanup(sys.path.remove, str(ROOT / 'scripts/ci'))
        import ui_affected_specs
        names = set(ui_affected_specs.CORE) | {'store', 'store-light'}
        specs = {f'tests/{name}.spec.js': '' for name in names}
        return {s[len('tests/'):-len('.spec.js')] for s in ui_affected_specs.select(list(files), specs)}, set(ui_affected_specs.CORE)

    def test_asset_scripts_and_styles_are_shared_ui(self):
        for path in ('assets/help-me-pray.js', 'assets/css/site.css'):
            chosen, core = self.select(path)
            self.assertEqual(chosen, core, path)

    def test_store_files_also_run_the_store_specs(self):
        for path in ('store.css', 'store.js', 'assets/store.js'):
            chosen, core = self.select(path)
            self.assertEqual(chosen, core | {'store', 'store-light'}, path)

    def test_a_shared_change_also_runs_the_store_specs(self):
        # 30 December 2026: two pull requests that touched no store file went red on a store spec.
        for path in ('styles.css', 'service-worker.js', 'partials/primary-navigation.html'):
            self.assertLessEqual({'store', 'store-light'}, self.select(path)[0], path)

    def test_non_ui_change_selects_nothing(self):
        self.assertEqual(self.select('docs/a.md', 'scripts/qa/x.py')[0], set())


if __name__ == '__main__':
    unittest.main()
