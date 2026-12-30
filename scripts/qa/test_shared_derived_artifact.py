#!/usr/bin/env python3
"""A stale shared derived file must fail QA, and the artifact must show it.

qa-shared-derived regenerates the shared files beside the shards. The shards
test the committed files, so check_shared_derived.py has to fail that job when
the regeneration changes one. Two parts are tested here: which drift passes,
and that qa.yml cannot go green around the check.

The artifact must also reproduce a regen, including its drift.

regen_shared_derived.sh rewrites the working tree and leaves those edits
unstaged. sitemap_lastmod.py treats a dirty source as changed today
(`git status --porcelain` on that path). Packing then applying has to leave
the same unstaged drift: staging or committing the bytes would hide it and
let a stale lastmod pass. An empty regen (output already committed) must
leave the tree clean, which is how a no-op regen behaves.
"""
import importlib.util
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / 'scripts/ci/pack_shared_derived.sh'
APPLY = ROOT / 'scripts/ci/apply_shared_derived.sh'
CHECK = ROOT / 'scripts/ci/check_shared_derived.py'
RESTORE_DEPS = ROOT / 'scripts/ci/restore_dependency_symlink.sh'
QA = ROOT / '.github/workflows/qa.yml'
DEPLOY = ROOT / '.github/workflows/deploy-stage.yml'
POST = ROOT / '.github/workflows/post-merge-regen.yml'


def git(repo, *args, check=True):
    return subprocess.run(['git', *args], cwd=repo, check=check, capture_output=True, text=True)


def init_repo(path):
    path.mkdir(parents=True)
    git(path, 'init', '-q')
    git(path, 'config', 'user.email', 'test@example.com')
    git(path, 'config', 'user.name', 'test')
    (path / 'page.html').write_text('<p>committed</p>\n')
    (path / 'gone.txt').write_text('delete me\n')
    git(path, 'add', 'page.html', 'gone.txt')
    git(path, 'commit', '-q', '-m', 'base')


def porcelain(repo):
    return git(repo, 'status', '--porcelain').stdout


class PackApply(unittest.TestCase):
    def test_drift_stays_unstaged_and_bytes_match(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            src = tmp / 'src'
            init_repo(src)
            (src / 'page.html').write_text('<p>regenerated</p>\n')
            (src / 'gone.txt').unlink()
            nested = src / 'locales/en'
            nested.mkdir(parents=True)
            (nested / 'extra.json').write_text('{"k": "v"}\n')
            dest = tmp / 'artifact'
            subprocess.check_call(['bash', str(PACK), str(dest)], cwd=src)
            clone = tmp / 'clone'
            git(tmp, 'clone', '-q', str(src), str(clone))
            # clone of a dirty work tree records the committed tree only.
            subprocess.check_call(['bash', str(APPLY), str(dest)], cwd=clone)
            self.assertEqual((clone / 'page.html').read_text(), '<p>regenerated</p>\n')
            self.assertFalse((clone / 'gone.txt').exists())
            self.assertEqual((clone / 'locales/en/extra.json').read_text(), '{"k": "v"}\n')
            # Same dirt a local regen would show, and the index still matches HEAD.
            self.assertEqual(porcelain(clone), porcelain(src))
            git(clone, 'diff', '--cached', '--quiet')
            self.assertNotEqual(git(clone, 'diff', 'HEAD').stdout, '')
            dirty = git(clone, 'status', '--porcelain', '--', 'page.html').stdout
            # Index column blank, worktree column M: unstaged, same as regen.
            self.assertRegex(dirty, r'^ M ')

    def setup_dependency_link(self, repo):
        (repo / '.gitignore').write_text('node_modules/\n')
        (repo / 'node_modules').symlink_to('/downloads/marsharbel/node_modules')
        git(repo, 'add', '.gitignore', 'node_modules')
        git(repo, 'commit', '-qm', 'tracked setup link')

    def install_dependency_fixture(self, repo):
        deps = repo / 'node_modules'
        deps.unlink()
        deps.mkdir()
        (deps / '.package-lock.json').write_text('{}\n')
        return deps

    def test_setup_symlink_restored_then_artifact_applies_to_installed_consumer(self):
        with tempfile.TemporaryDirectory() as d:
            work = Path(d)
            src, clone, dest = (work / k for k in ('src', 'clone', 'artifact'))
            init_repo(src)
            self.setup_dependency_link(src)
            git(work, 'clone', '-q', str(src), str(clone))
            self.install_dependency_fixture(src)
            consumer_deps = self.install_dependency_fixture(clone)
            (consumer_deps / 'keep').write_bytes(b'consumer dependency bytes')
            (src / 'page.html').write_text('<p>regenerated</p>\n')
            early = subprocess.run(['bash', str(PACK), str(dest)], cwd=src, capture_output=True)
            self.assertNotEqual(early.returncode, 0)
            self.assertFalse(dest.exists())
            subprocess.check_call(['bash', str(RESTORE_DEPS)], cwd=src)
            self.assertTrue((src / 'node_modules').is_symlink())
            self.assertEqual(git(src, 'status', '--porcelain', '--', 'node_modules').stdout, '')
            subprocess.check_call(['bash', str(PACK), str(dest)], cwd=src)
            self.assertNotIn(b'node_modules', (dest / 'shared-derived.patch').read_bytes())
            subprocess.check_call(['bash', str(APPLY), str(dest)], cwd=clone)
            self.assertEqual((clone / 'page.html').read_bytes(), (src / 'page.html').read_bytes())
            self.assertEqual((consumer_deps / 'keep').read_bytes(), b'consumer dependency bytes')
            git(clone, 'diff', '--cached', '--quiet')

    def test_dependency_restore_refuses_wrong_states_without_replacing_path(self):
        for kind in ('wrong-link', 'bare-directory', 'staged-delete', 'missing'):
            with self.subTest(kind=kind), tempfile.TemporaryDirectory() as d:
                repo = Path(d) / 'repo'
                init_repo(repo)
                self.setup_dependency_link(repo)
                deps = repo / 'node_modules'
                deps.unlink()
                if kind == 'wrong-link':
                    deps.symlink_to('somewhere-else')
                elif kind == 'bare-directory':
                    deps.mkdir()
                elif kind == 'staged-delete':
                    git(repo, 'add', '-u')
                    deps.mkdir()
                    (deps / '.package-lock.json').write_text('{}\n')
                before = porcelain(repo)
                outcome = subprocess.run(['bash', str(RESTORE_DEPS)], cwd=repo, capture_output=True)
                self.assertNotEqual(outcome.returncode, 0)
                self.assertEqual(porcelain(repo), before)
                if kind == 'wrong-link':
                    self.assertEqual(str(deps.readlink()), 'somewhere-else')
                if kind in ('bare-directory', 'staged-delete'):
                    self.assertTrue(deps.is_dir())

    def test_clean_regen_leaves_a_clean_tree(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            src = tmp / 'src'
            init_repo(src)
            dest = tmp / 'artifact'
            subprocess.check_call(['bash', str(PACK), str(dest)], cwd=src)
            self.assertEqual((dest / 'shared-derived.patch').read_bytes(), b'')
            clone = tmp / 'clone'
            git(tmp, 'clone', '-q', str(src), str(clone))
            subprocess.check_call(['bash', str(APPLY), str(dest)], cwd=clone)
            self.assertEqual(porcelain(clone), '')
            git(clone, 'diff', '--quiet')
            git(clone, 'diff', '--cached', '--quiet')

    def test_sha_mismatch_does_not_touch_the_tree(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            src = tmp / 'src'
            init_repo(src)
            (src / 'page.html').write_text('<p>regenerated</p>\n')
            dest = tmp / 'artifact'
            subprocess.check_call(['bash', str(PACK), str(dest)], cwd=src)
            (dest / 'source-sha').write_text('0123456789abcdef0123456789abcdef01234567\n')
            clone = tmp / 'clone'
            git(tmp, 'clone', '-q', str(src), str(clone))
            before = (clone / 'page.html').read_text()
            result = subprocess.run(['bash', str(APPLY), str(dest)], cwd=clone, capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual((clone / 'page.html').read_text(), before)
            self.assertEqual(porcelain(clone), '')

    def test_npm_ci_symlink_removal_does_not_block_apply(self):
        # The committed node_modules entry is a symlink. npm ci removes it
        # before this apply step; that one deletion must not hide other drift.
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            src = tmp / 'src'
            init_repo(src)
            (src / 'node_modules').symlink_to('/unused/node_modules')
            git(src, 'add', 'node_modules')
            git(src, 'commit', '-q', '-m', 'symlink')
            (src / 'page.html').write_text('<p>regenerated</p>\n')
            dest = tmp / 'artifact'
            subprocess.check_call(['bash', str(PACK), str(dest)], cwd=src)
            clone = tmp / 'clone'
            git(tmp, 'clone', '-q', str(src), str(clone))
            (clone / 'node_modules').unlink()
            subprocess.check_call(['bash', str(APPLY), str(dest)], cwd=clone)
            self.assertEqual((clone / 'page.html').read_text(), '<p>regenerated</p>\n')
            status = porcelain(clone)
            self.assertIn(' D node_modules', status)
            self.assertIn(' M page.html', status)
            git(clone, 'diff', '--cached', '--quiet')

    def test_apply_finds_artifact_nested_one_directory(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            src = tmp / 'src'
            init_repo(src)
            (src / 'page.html').write_text('<p>regenerated</p>\n')
            flat = tmp / 'flat'
            subprocess.check_call(['bash', str(PACK), str(flat)], cwd=src)
            nested = tmp / 'download' / 'qa-shared-derived-pack'
            nested.mkdir(parents=True)
            (nested / 'source-sha').write_bytes((flat / 'source-sha').read_bytes())
            (nested / 'shared-derived.patch').write_bytes((flat / 'shared-derived.patch').read_bytes())
            clone = tmp / 'clone'
            git(tmp, 'clone', '-q', str(src), str(clone))
            subprocess.check_call(['bash', str(APPLY), str(tmp / 'download')], cwd=clone)
            self.assertEqual((clone / 'page.html').read_text(), '<p>regenerated</p>\n')

    def test_dirty_tree_is_refused(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            src = tmp / 'src'
            init_repo(src)
            (src / 'page.html').write_text('<p>regenerated</p>\n')
            dest = tmp / 'artifact'
            subprocess.check_call(['bash', str(PACK), str(dest)], cwd=src)
            clone = tmp / 'clone'
            git(tmp, 'clone', '-q', str(src), str(clone))
            (clone / 'page.html').write_text('<p>local edit</p>\n')
            result = subprocess.run(['bash', str(APPLY), str(dest)], cwd=clone, capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertEqual((clone / 'page.html').read_text(), '<p>local edit</p>\n')

    def test_pack_refuses_an_in_repo_dest(self):
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            src = tmp / 'src'
            init_repo(src)
            dest = src / 'out'
            result = subprocess.run(['bash', str(PACK), str(dest)], cwd=src, capture_output=True, text=True)
            self.assertNotEqual(result.returncode, 0)
            self.assertIn('not gitignored', result.stderr)


REPAIR = 'SITEMAP_BASELINE=origin/stage bash scripts/ci/regen_shared_derived.sh'
STAGE_PUSH = ('push', 'refs/heads/stage')
OTHER_EVENTS = (
    ('pull_request', 'refs/pull/7/merge'),
    ('merge_group', 'refs/heads/gh-readonly-queue/stage/pr-7-abc'),
    ('workflow_dispatch', 'refs/heads/stage'),
    ('push', 'refs/heads/main'),
    ('', ''),
)


def sitemap(*rows):
    body = ''.join(f'<url><loc>https://marsharbel.com/{slug}</loc><lastmod>{day}</lastmod>'
                   f'<changefreq>monthly</changefreq></url>\n' for slug, day in rows)
    return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset>\n' + body + '</urlset>\n'


COMMITTED = sitemap(('page', '2026-12-01'), ('other', '2026-12-02'))
MERGE_DAY = sitemap(('page', '2026-12-05'), ('other', '2026-12-02'))


class DriftCheck(unittest.TestCase):
    """check_shared_derived.py: any drift fails, except merge-day dates on stage."""

    def setUp(self):
        holder = tempfile.TemporaryDirectory()
        self.addCleanup(holder.cleanup)
        self.tmp = Path(holder.name)
        self.repo = self.tmp / 'repo'
        init_repo(self.repo)
        (self.repo / 'sitemap.xml').write_text(COMMITTED)
        git(self.repo, 'add', 'sitemap.xml')
        git(self.repo, 'commit', '-q', '-m', 'sitemap')
        self.pack = self.tmp / 'pack'

    def run_check(self, event, ref, pack=True):
        if pack:
            subprocess.run(['bash', str(PACK), str(self.pack)], cwd=self.repo, check=True, capture_output=True)
        env = dict(os.environ, GITHUB_EVENT_NAME=event, GITHUB_REF=ref)
        return subprocess.run([sys.executable, str(CHECK), str(self.pack)], cwd=self.repo, env=env,
                              capture_output=True, text=True)

    def assert_refused(self, result, *paths):
        self.assertEqual(result.returncode, 1, result.stdout + result.stderr)
        self.assertIn('::error title=Stale shared derived files::', result.stdout)
        self.assertIn(REPAIR, result.stdout)
        self.assertIn(REPAIR, result.stderr)
        for path in paths:
            self.assertIn(path, result.stdout)
            self.assertIn(path, result.stderr)

    def test_no_drift_passes_on_every_event(self):
        for event, ref in (STAGE_PUSH,) + OTHER_EVENTS:
            with self.subTest(event=event, ref=ref):
                result = self.run_check(event, ref)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertIn('match a fresh regeneration', result.stdout)

    # Point 4 of the plan, allowed case.
    def test_stage_push_accepts_dates_that_moved_to_the_merge_day(self):
        for name, after, count in (
            ('one page', MERGE_DAY, 1),
            ('every page', sitemap(('page', '2026-12-05'), ('other', '2027-01-01')), 2),
        ):
            with self.subTest(name):
                (self.repo / 'sitemap.xml').write_text(after)
                result = self.run_check(*STAGE_PUSH)
                self.assertEqual(result.returncode, 0, result.stderr)
                self.assertIn(f'{count} sitemap date(s) moved', result.stdout)
                self.assertIn('post-merge-regen.yml', result.stdout)

    # Point 4 of the plan, refused cases.
    def test_the_same_dates_fail_everywhere_else(self):
        (self.repo / 'sitemap.xml').write_text(MERGE_DAY)
        for event, ref in OTHER_EVENTS:
            with self.subTest(event=event, ref=ref):
                result = self.run_check(event, ref)
                self.assert_refused(result, "M 'sitemap.xml'")
                self.assertIn('only a push to stage', result.stderr)

    def test_stage_push_refuses_any_other_sitemap_change(self):
        day = '<lastmod>2026-12-01</lastmod>'
        cases = {
            'new page': sitemap(('page', '2026-12-05'), ('other', '2026-12-02'), ('new', '2026-12-05')),
            'lost page': sitemap(('page', '2026-12-05')),
            'other address': MERGE_DAY.replace('com/other', 'com/moved'),
            'other field': MERGE_DAY.replace('monthly', 'daily', 1),
            'white space': MERGE_DAY + '\n',
            'lost date': COMMITTED.replace(day, ''),
            'empty date': COMMITTED.replace(day, '<lastmod></lastmod>'),
            'date with a time': COMMITTED.replace(day, '<lastmod>2026-12-05T00:00:00Z</lastmod>'),
            'impossible date': COMMITTED.replace(day, '<lastmod>2026-13-05</lastmod>'),
            'date moved back': COMMITTED.replace(day, '<lastmod>2026-11-30</lastmod>'),
            'one forward, one back': sitemap(('page', '2026-12-05'), ('other', '2026-12-01')),
            'a date where an empty tag stood': COMMITTED.replace(day, '<lastmod/>'),
            'a zero byte': COMMITTED.replace(day, '\0'),
        }
        for name, after in cases.items():
            with self.subTest(name):
                (self.repo / 'sitemap.xml').write_text(after)
                self.assert_refused(self.run_check(*STAGE_PUSH), 'sitemap.xml')

    def test_stage_push_refuses_a_deleted_or_replaced_sitemap(self):
        path = self.repo / 'sitemap.xml'
        path.unlink()
        self.assert_refused(self.run_check(*STAGE_PUSH), "D 'sitemap.xml'")
        path.symlink_to('page.html')
        self.assert_refused(self.run_check(*STAGE_PUSH), "T 'sitemap.xml'")
        path.unlink()
        path.write_text(MERGE_DAY)
        path.chmod(0o755)
        self.assert_refused(self.run_check(*STAGE_PUSH), "M 'sitemap.xml'")

    def test_any_other_file_fails_on_every_event_and_is_named(self):
        def edit():
            (self.repo / 'page.html').write_text('<p>regenerated</p>\n')

        def remove():
            (self.repo / 'gone.txt').unlink()

        def add():
            (self.repo / 'search-index').mkdir()
            (self.repo / 'search-index/en.json').write_text('[]\n')

        for change, shown in ((edit, "M 'page.html'"), (remove, "D 'gone.txt'"), (add, "A 'search-index/en.json'")):
            for dates in (COMMITTED, MERGE_DAY):
                git(self.repo, 'checkout', '-q', '--', '.')
                git(self.repo, 'clean', '-fdq')
                (self.repo / 'sitemap.xml').write_text(dates)
                change()
                for event, ref in (STAGE_PUSH,) + OTHER_EVENTS[:1]:
                    with self.subTest(shown=shown, dates=dates == MERGE_DAY, event=event):
                        self.assert_refused(self.run_check(event, ref), shown)

    def test_a_path_cannot_start_a_log_command(self):
        (self.repo / 'a\n::warning::b').write_text('x\n')
        result = self.run_check('pull_request', 'refs/pull/7/merge')
        self.assertEqual(result.returncode, 1)
        for line in (result.stdout + result.stderr).splitlines():
            self.assertFalse(line.startswith('::warning'), line)

    def test_the_pack_must_describe_this_checkout(self):
        missing = self.run_check(*STAGE_PUSH, pack=False)
        self.assertEqual(missing.returncode, 1)
        self.assertIn('run pack_shared_derived.sh first', missing.stderr)
        # Clean pack, dirty tree.
        self.assertEqual(self.run_check(*STAGE_PUSH).returncode, 0)
        (self.repo / 'sitemap.xml').write_text(MERGE_DAY)
        late = self.run_check(*STAGE_PUSH, pack=False)
        self.assertEqual(late.returncode, 1)
        self.assertIn('disagree about drift', late.stderr)
        # Dirty pack, clean tree.
        self.assertEqual(self.run_check(*STAGE_PUSH).returncode, 0)
        git(self.repo, 'checkout', '-q', '--', '.')
        self.assertEqual(self.run_check(*STAGE_PUSH, pack=False).returncode, 1)
        # A pack from another commit.
        self.assertEqual(self.run_check(*STAGE_PUSH).returncode, 0)
        git(self.repo, 'commit', '-q', '--allow-empty', '-m', 'next')
        other = self.run_check(*STAGE_PUSH, pack=False)
        self.assertEqual(other.returncode, 1)
        self.assertIn('another commit', other.stderr)


class SquashDates(unittest.TestCase):
    """The real date generator, on a pull request that stayed open for four days."""

    def test_pull_request_has_no_drift_and_its_squash_commit_has_dates_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            repo, pack = Path(tmp) / 'repo', Path(tmp) / 'pack'
            init_repo(repo)
            (repo / 'scripts').mkdir()
            shutil.copy(ROOT / 'scripts/sitemap_lastmod.py', repo / 'scripts/sitemap_lastmod.py')
            (repo / 'other.html').write_text('<p>other</p>\n')
            (repo / 'sitemap.xml').write_text(sitemap(('page', '2026-12-01'), ('other', '2026-12-01')))

            def commit(day, message):
                git(repo, 'add', '-A')
                stamp = f'{day}T12:00:00+0000'
                subprocess.run(['git', 'commit', '-q', '-m', message], cwd=repo, check=True,
                               env=dict(os.environ, GIT_AUTHOR_DATE=stamp, GIT_COMMITTER_DATE=stamp))
                return git(repo, 'rev-parse', 'HEAD').stdout.strip()

            def regenerate(event, ref, baseline):
                env = {k: v for k, v in os.environ.items() if not k.startswith('SITEMAP_')}
                env.update(GITHUB_EVENT_NAME=event, GITHUB_REF=ref, SITEMAP_BASELINE=baseline,
                           PYTHONDONTWRITEBYTECODE='1')
                subprocess.run([sys.executable, 'scripts/sitemap_lastmod.py'], cwd=repo, env=env,
                               check=True, capture_output=True)
                subprocess.run(['bash', str(PACK), str(pack)], cwd=repo, env=env, check=True, capture_output=True)
                result = subprocess.run([sys.executable, str(CHECK), str(pack)], cwd=repo, env=env,
                                        capture_output=True, text=True)
                patch = (pack / 'shared-derived.patch').read_text()
                git(repo, 'checkout', '-q', '--', '.')
                return result, patch

            base = commit('2026-12-01', 'stage')
            git(repo, 'checkout', '-q', '-b', 'pr')
            (repo / 'page.html').write_text('<p>pull request</p>\n')
            (repo / 'sitemap.xml').write_text(sitemap(('page', '2026-12-02'), ('other', '2026-12-01')))
            head = commit('2026-12-02', 'edit')
            result, patch = regenerate('pull_request', 'refs/pull/7/merge', base)
            self.assertEqual((result.returncode, patch), (0, ''), result.stderr)

            git(repo, 'checkout', '-q', '-b', 'squash', base)
            git(repo, 'checkout', '-q', head, '--', '.')
            commit('2026-12-06', 'squash of the pull request')
            result, patch = regenerate('push', 'refs/heads/stage', '')
            self.assertIn('+<url><loc>https://marsharbel.com/page</loc><lastmod>2026-12-06</lastmod>', patch)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn('1 sitemap date(s) moved', result.stdout)


def load_workflow(path):
    """The workflow as data, read by the parser the hygiene check uses."""
    spec = importlib.util.spec_from_file_location('hygiene', ROOT / 'scripts/ci/check_workflow_hygiene.py')
    hygiene = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(hygiene)
    return hygiene.Parser(path.read_text()).parse()


class WorkflowContract(unittest.TestCase):
    def test_regen_runs_once_beside_the_shards(self):
        text = QA.read_text()
        self.assertEqual(text.count('bash scripts/ci/regen_shared_derived.sh'), 1)
        jobs = load_workflow(QA)['jobs']
        # Every suite job starts after dispatch-gate and waits for nothing else.
        for name in ('qa-shard', 'qa-gates', 'i18n-test', 'qa-freshness', 'qa-shared-derived'):
            self.assertEqual(jobs[name]['needs'], 'dispatch-gate', name)
            self.assertEqual(jobs[name]['if'], "${{ needs.dispatch-gate.outputs.mode == 'run' }}", name)
        # The suite jobs test the committed files. No job applies the patch.
        self.assertNotIn('download-artifact', text)
        self.assertNotIn('apply_shared_derived', text)
        self.assertNotIn('fetch_shared_derived', text)
        setup = text.split('  qa-shared-derived:', 1)[1].split('\n  qa:', 1)[0]
        gates = text.split('  qa-gates:', 1)[1].split('  i18n-test:', 1)[0]
        fresh = text.split('  qa-freshness:', 1)[1].split('  qa-shared-derived:', 1)[0]
        self.assertIn('bash scripts/ci/regen_shared_derived.sh', setup)
        # Freshness runs on its own untouched checkout, and the producer must
        # not run those checks again.
        freshness_commands = (
            'node scripts/build-pages.mjs --check',
            'python3 scripts/build-same-page-control.py --check',
            'python3 scripts/qa/check_runtime_labels.py',
            'node scripts/build-testimony-baseline.mjs --check',
            'python3 scripts/build_daily_saint.py --check',
            'python3 scripts/i18n/refresh_saint_home_bindings.py --check',
            'python3 scripts/build_news_desk.py --check',
            'python3 scripts/build_news_thumbs.py --check',
            'python3 scripts/build_nader_context.py --check',
            'python3 scripts/build_saint_day_archive.py --check',
            'python3 scripts/build-eucharistic-miracles.py --check',
            'npm run books:check',
            'node scripts/ci/check_bq_shard_lists.mjs',
            'Canonical freshness checks changed the incoming checkout',
        )
        for command in freshness_commands:
            self.assertIn(command, fresh)
            self.assertNotIn(command, setup)
        self.assertIn('node scripts/build-pages.mjs --check', gates)
        # Post-merge regen still owns its own regeneration. This workflow must
        # not retarget that one; the drift gate there stays on the script.
        self.assertIn('bash scripts/ci/regen_shared_derived.sh', POST.read_text())

    def test_long_freshness_checks_run_side_by_side_and_fail_closed(self):
        steps = load_workflow(QA)['jobs']['qa-freshness']['steps']
        long_steps = [step for step in steps if 'parallel_checks.sh' in step.get('run', '')]
        self.assertEqual(len(long_steps), 1)
        step = long_steps[0]
        self.assertNotIn('if', step)
        self.assertNotIn('continue-on-error', step)
        # The last step still fails the job when a check changed a file.
        self.assertIn('Canonical freshness checks changed the incoming checkout', steps[-1]['run'])
        self.assertNotIn('if', steps[-1])
        self.assertNotIn('continue-on-error', steps[-1])
        commands = [
            'node scripts/build-pages.mjs --check',
            'python3 scripts/build-eucharistic-miracles.py --check',
            'python3 scripts/build-same-page-control.py --check',
        ]
        # Run the real step text. node and python3 are stand-ins that record
        # their call, and fail or die when their command is the chosen one.
        with tempfile.TemporaryDirectory() as tmp:
            tmp = Path(tmp)
            (tmp / 'bin').mkdir()
            for name in ('node', 'python3'):
                tool = tmp / 'bin' / name
                tool.write_text('#!/bin/bash\n'
                                f'call="{name} $*"\n'
                                'printf "%s\\n" "$call" >> "$CALLS"\n'
                                '[ "$call" = "$BREAK" ] || exit 0\n'
                                '[ "$HOW" = die ] && kill -9 $PPID\n'
                                'exit 1\n')
                tool.chmod(0o755)

            def run(broken='', how='fail'):
                calls = tmp / 'calls'
                calls.write_text('')
                env = dict(os.environ, PATH=f"{tmp / 'bin'}{os.pathsep}{os.environ['PATH']}", CALLS=str(calls),
                           BREAK=broken, HOW=how, RUNNER_TEMP=str(tmp / 'runner'),
                           CI_TIMINGS_FILE=str(tmp / 'timings.tsv'))
                result = subprocess.run(['bash', '-c', step['run']], cwd=ROOT, env=env, capture_output=True, text=True)
                self.assertEqual(sorted(calls.read_text().splitlines()), commands, result.stdout + result.stderr)
                return result.returncode

            self.assertEqual(run(), 0)
            for command in commands:
                for how in ('fail', 'die'):
                    with self.subTest(command=command, how=how):
                        self.assertNotEqual(run(command, how), 0)

    def test_drift_fails_the_producer_and_the_required_check(self):
        jobs = load_workflow(QA)['jobs']
        producer = jobs['qa-shared-derived']
        self.assertNotIn('continue-on-error', producer)
        steps = producer['steps']
        position = {}
        for index, step in enumerate(steps):
            if 'regen_shared_derived.sh' in step.get('run', ''):
                position['regen'] = index
                self.assertIn('bash scripts/ci/pack_shared_derived.sh tmp/qa-shared-derived-pack', step['run'])
            if step.get('uses', '').startswith('actions/upload-artifact@'):
                position['upload'] = index
                self.assertRegex(step['uses'], r'@[0-9a-f]{40}$')
                self.assertEqual(step['with']['name'], 'qa-shared-derived')
                self.assertEqual(step['with']['path'], 'tmp/qa-shared-derived-pack')
            if 'check_shared_derived.py' in step.get('run', ''):
                position['check'] = index
                self.assertEqual(step['run'], 'python3 scripts/ci/check_shared_derived.py tmp/qa-shared-derived-pack')
        # The patch is uploaded first, so it can be read when the check fails.
        self.assertLess(position['regen'], position['upload'])
        self.assertLess(position['upload'], position['check'])
        for index in position.values():
            self.assertNotIn('if', steps[index])
            self.assertNotIn('continue-on-error', steps[index])
        # "qa" reads the result of every suite job, and refuses a failed producer.
        qa = jobs['qa']
        suite = ['qa-shard', 'qa-gates', 'i18n-test', 'qa-shared-derived', 'qa-freshness']
        self.assertEqual(sorted(qa['needs']), sorted(['dispatch-gate'] + suite))
        required = [step for step in qa['steps'] if 'finish_dispatch_gate.sh' in step.get('run', '')]
        self.assertEqual(len(required), 1)
        self.assertNotIn('continue-on-error', required[0])
        results = required[0]['env']['GATE_JOB_RESULTS']
        for job in suite:
            self.assertIn('%s=${{ needs.%s.result }}' % (job, job), results)
        for outcome, expected in (('success', 0), ('failure', 1), ('skipped', 1), ('cancelled', 1)):
            filled = results
            for job in suite:
                filled = filled.replace('${{ needs.%s.result }}' % job,
                                        outcome if job == 'qa-shared-derived' else 'success')
            done = subprocess.run(['bash', str(ROOT / 'scripts/ci/finish_dispatch_gate.sh')], capture_output=True,
                                  env=dict(os.environ, GATE_RESULT='success', GATE_MODE='run', GATE_JOB_RESULTS=filled))
            self.assertEqual(done.returncode, expected, outcome)

    def test_shards_and_regen_use_the_sitemap_base_of_dispatch_gate(self):
        jobs = load_workflow(QA)['jobs']
        self.assertEqual(jobs['dispatch-gate']['outputs']['sitemap_base'],
                         '${{ steps.freshness.outputs.sitemap_base }}')
        for name in ('qa-shard', 'qa-shared-derived'):
            self.assertEqual(jobs[name]['env']['SITEMAP_BASELINE'],
                             '${{ needs.dispatch-gate.outputs.sitemap_base }}', name)

    def test_accepted_stage_dates_still_have_an_owner(self):
        # The drift check lets merge-day dates pass on a push to stage because
        # this workflow commits them, and dispatch-gate still reads the
        # committed dates on that same push.
        post = POST.read_text()
        self.assertRegex(post, r'on:\n  push:\n    branches:\n      - stage\n')
        self.assertRegex(post, r'\n +git add sitemap\.xml ')
        gate = [step for step in load_workflow(QA)['jobs']['dispatch-gate']['steps'] if step.get('id') == 'freshness']
        self.assertEqual(len(gate), 1)
        self.assertIn('bash scripts/ci/check_derived_fresh.sh', gate[0]['run'])
        self.assertIn('export SITEMAP_SQUASH_BASE="$EVENT_BASE"', gate[0]['run'])
        self.assertIn('python3 scripts/sitemap_lastmod.py --check',
                      (ROOT / 'scripts/ci/check_derived_fresh.sh').read_text())

    def test_required_check_job_fetches_what_it_runs(self):
        steps = load_workflow(QA)['jobs']['qa']['steps']
        checkout = steps[0]['with']
        self.assertEqual(checkout['sparse-checkout'], '/scripts/ci/')
        self.assertEqual(checkout['sparse-checkout-cone-mode'], 'false')
        for step in steps[1:]:
            for script in re.findall(r'\S+\.(?:sh|py)\b', step['run']):
                self.assertTrue(script.startswith('scripts/ci/'), script)
                self.assertTrue((ROOT / script).is_file(), script)

    def test_deploy_admission_expects_the_producer_job(self):
        # Admission compares the job-name multiset exactly. A new QA job that
        # is missing here fails the next stage deploy closed.
        deploy = DEPLOY.read_text()
        self.assertIn("'qa-shared-derived'", deploy)
        self.assertIn("'qa-freshness'", deploy)
        self.assertIn(
            "'qa-gates', 'i18n-test', 'qa', 'dispatch-gate', 'qa-shared-derived', 'qa-freshness', 'dead-code-held'",
            deploy,
        )


# Traced inputs that regen_shared_derived.sh can also write. The committed copy
# of these files is what every job tests. build-international re-reads generated
# HTML too; these are the named non-HTML inputs. The
# eucharistic check reads its rendered pages, which same-page control rewrites.
I18N_CHECK_OVERLAP = {
    'locales/ar/home-copy.json',
    'locales/en/home-copy.json',
    'same-page-copy.js',
    'same-page-manifest.js',
    'sitemap.xml',
}
EUCHARISTIC_CHECK_OVERLAP = {
    'miracles/eucharistic/amsterdam.html',
    'miracles/eucharistic/bolsena-orvieto.html',
    'miracles/eucharistic/faverney.html',
    'miracles/eucharistic/index.html',
    'miracles/eucharistic/ivorra.html',
    'miracles/eucharistic/lanciano.html',
    'miracles/eucharistic/legnica.html',
    'miracles/eucharistic/ludbreg.html',
    'miracles/eucharistic/santarem.html',
    'miracles/eucharistic/siena.html',
    'miracles/eucharistic/sokolka.html',
    'miracles/index.html',
    'same-page-copy.js',
    'same-page-manifest.js',
}


class SharedDerivedShardOverlap(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        import sys
        qa = str(ROOT / 'scripts/qa')
        if qa not in sys.path:
            sys.path.insert(0, qa)
        import shared_derived_overlap as overlap
        cls.overlap = overlap
        cls.i18n = overlap.overlap(overlap.i18n_check_reads())
        cls.eucharistic_reads = overlap.eucharistic_check_reads()
        cls.eucharistic = overlap.overlap(cls.eucharistic_reads)
        cls.runner = (ROOT / 'scripts/qa/run_full_qa.sh').read_text()
        text = QA.read_text()
        cls.i18n_job = text.split('  i18n-test:', 1)[1].split('  qa-freshness:', 1)[0]
        cls.fresh = text.split('  qa-freshness:', 1)[1].split('  qa-shared-derived:', 1)[0]
        cls.producer = text.split('  qa-shared-derived:', 1)[1].split('\n  qa:', 1)[0]

    def test_traced_overlap_is_unchanged(self):
        self.assertEqual(self.i18n, I18N_CHECK_OVERLAP)
        self.assertEqual(self.eucharistic, EUCHARISTIC_CHECK_OVERLAP)
        # The nav partial is an input and not a shared-derived output.
        self.assertIn('partials/primary-navigation.html', self.eucharistic_reads)
        self.assertNotIn('partials/primary-navigation.html', self.eucharistic)

    def test_shard_keeps_checks_that_read_shared_derived_output(self):
        # The shards read the committed files, like the two jobs below. A step
        # may leave the shards only with its own proof that another job runs it.
        self.assertTrue(self.i18n)
        self.assertTrue(self.eucharistic)
        self.assertIn('\nqa_step npm run i18n:check\n', self.runner)
        self.assertIn(
            '\nqa_step python3 scripts/build-eucharistic-miracles.py --check\n',
            self.runner,
        )
        # The other copies stay too. i18n:check is the two i18n-test steps.
        # The eucharistic --check lives on qa-freshness, not in the regen job.
        self.assertIn('python3 scripts/build-international.py --check', self.i18n_job)
        self.assertIn('python3 scripts/qa/check_i18n_policy.py', self.i18n_job)
        self.assertIn('python3 scripts/build-eucharistic-miracles.py --check', self.fresh)
        self.assertNotIn('python3 scripts/build-eucharistic-miracles.py --check', self.producer)
        self.assertNotIn('npm run i18n:check', self.producer)


if __name__ == '__main__':
    unittest.main()
