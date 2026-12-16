#!/usr/bin/env python3
"""The shared-derived artifact must reproduce a regen, including its drift.

regen_shared_derived.sh rewrites the working tree and leaves those edits
unstaged. sitemap_lastmod.py treats a dirty source as changed today
(`git status --porcelain` on that path). Packing then applying has to leave
the same unstaged drift: staging or committing the bytes would hide it and
let a stale lastmod pass. An empty regen (output already committed) must
leave the tree clean, which is how a no-op regen behaves.
"""
import re
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / 'scripts/ci/pack_shared_derived.sh'
APPLY = ROOT / 'scripts/ci/apply_shared_derived.sh'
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


class WorkflowContract(unittest.TestCase):
    def test_regen_runs_once_and_consumers_apply_the_artifact(self):
        text = QA.read_text()
        self.assertEqual(text.count('bash scripts/ci/regen_shared_derived.sh'), 1)
        setup = text.split('  qa-shared-derived:', 1)[1].split('\n  qa:', 1)[0]
        shard = text.split('  qa-shard:', 1)[1].split('  qa-gates:', 1)[0]
        gates = text.split('  qa-gates:', 1)[1].split('  i18n-test:', 1)[0]
        i18n = text.split('  i18n-test:', 1)[1].split('  qa-freshness:', 1)[0]
        fresh = text.split('  qa-freshness:', 1)[1].split('  qa-shared-derived:', 1)[0]
        self.assertIn('bash scripts/ci/regen_shared_derived.sh', setup)
        self.assertRegex(setup, r'uses: actions/upload-artifact@[0-9a-f]{40} # v4\.\d+\.\d+')
        self.assertNotIn('regen_shared_derived.sh', shard)
        self.assertNotIn('regen_shared_derived.sh', gates)
        self.assertNotIn('regen_shared_derived.sh', i18n)
        self.assertNotIn('regen_shared_derived.sh', fresh)
        self.assertNotIn('fetch_shared_derived', text)
        # Shards and gates take a runner only after the artifact is uploaded.
        # A skipped or failed producer must not start them (dispatch skip, or
        # a regen failure). i18n-test does not consume the artifact.
        for block in (shard, gates):
            self.assertIn('needs: [dispatch-gate, qa-shared-derived]', block)
            self.assertIn("needs.qa-shared-derived.result == 'success'", block)
            self.assertRegex(block, r'uses: actions/download-artifact@[0-9a-f]{40} # v4\.\d+\.\d+')
            self.assertIn('name: qa-shared-derived', block)
            self.assertIn('bash scripts/ci/apply_shared_derived.sh tmp/qa-shared-derived-in', block)
        self.assertNotIn('qa-shared-derived', i18n.split('needs:', 1)[-1].split('\n', 1)[0])
        # Freshness runs on its own untouched checkout. It must not wait for
        # regen, and the producer must not run those checks again.
        self.assertIn('needs: dispatch-gate', fresh)
        self.assertNotIn('qa-shared-derived', fresh.split('needs:', 1)[-1].split('\n', 1)[0])
        self.assertIn("needs.dispatch-gate.outputs.mode == 'run'", fresh)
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
        # The post-apply copy in qa-gates stays. It is not incoming-tree proof.
        self.assertIn('node scripts/build-pages.mjs --check', gates)
        for block in (shard, gates):
            self.assertNotIn('qa-freshness', block.split('needs:', 1)[1].split('\n', 1)[0])
        qa = text.split('\n  qa:', 1)[1]
        self.assertIn('qa-shared-derived', qa)
        self.assertIn('qa-freshness', qa)
        self.assertIn('qa-freshness=${{ needs.qa-freshness.result }}', qa)
        # Post-merge regen still owns its own regeneration. This PR must not
        # retarget that workflow; the drift gate there stays on the script.
        self.assertIn('bash scripts/ci/regen_shared_derived.sh', POST.read_text())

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


# Traced inputs that regen_shared_derived.sh can also write. build-international
# re-reads generated HTML too; these are the named non-HTML inputs. The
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
        # Non-empty overlap: the post-apply shard copy is not the incoming copy.
        self.assertTrue(self.i18n)
        self.assertTrue(self.eucharistic)
        self.assertIn('\nqa_step npm run i18n:check\n', self.runner)
        self.assertIn(
            '\nqa_step python3 scripts/build-eucharistic-miracles.py --check\n',
            self.runner,
        )
        # Incoming-checkout copies stay. i18n:check is the two i18n-test steps.
        # The eucharistic --check lives on qa-freshness, not in the regen job.
        self.assertIn('python3 scripts/build-international.py --check', self.i18n_job)
        self.assertIn('python3 scripts/qa/check_i18n_policy.py', self.i18n_job)
        self.assertIn('python3 scripts/build-eucharistic-miracles.py --check', self.fresh)
        self.assertNotIn('python3 scripts/build-eucharistic-miracles.py --check', self.producer)
        self.assertNotIn('npm run i18n:check', self.producer)


if __name__ == '__main__':
    unittest.main()
