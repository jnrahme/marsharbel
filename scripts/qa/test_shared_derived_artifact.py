#!/usr/bin/env python3
"""The shared-derived artifact must reproduce a regen, including its drift.

regen_shared_derived.sh rewrites the working tree and leaves those edits
unstaged. sitemap_lastmod.py treats a dirty source as changed today
(`git status --porcelain` on that path). Packing then applying has to leave
the same unstaged drift: staging or committing the bytes would hide it and
let a stale lastmod pass. An empty regen (output already committed) must
leave the tree clean, which is how a no-op regen behaves.
"""
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PACK = ROOT / 'scripts/ci/pack_shared_derived.sh'
APPLY = ROOT / 'scripts/ci/apply_shared_derived.sh'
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
        i18n = text.split('  i18n-test:', 1)[1].split('  qa-shared-derived:', 1)[0]
        self.assertIn('bash scripts/ci/regen_shared_derived.sh', setup)
        self.assertIn('actions/upload-artifact@v4', setup)
        self.assertNotIn('regen_shared_derived.sh', shard)
        self.assertNotIn('regen_shared_derived.sh', gates)
        self.assertNotIn('regen_shared_derived.sh', i18n)
        self.assertNotIn('fetch_shared_derived', text)
        # Shards and gates take a runner only after the artifact is uploaded.
        # A skipped or failed producer must not start them (dispatch skip, or
        # a regen failure). i18n-test does not consume the artifact.
        for block in (shard, gates):
            self.assertIn('needs: [dispatch-gate, qa-shared-derived]', block)
            self.assertIn("needs.qa-shared-derived.result == 'success'", block)
            self.assertIn('uses: actions/download-artifact@v4', block)
            self.assertIn('name: qa-shared-derived', block)
            self.assertIn('bash scripts/ci/apply_shared_derived.sh tmp/qa-shared-derived-in', block)
        self.assertNotIn('qa-shared-derived', i18n.split('needs:', 1)[-1].split('\n', 1)[0])
        qa = text.split('\n  qa:', 1)[1]
        self.assertIn('qa-shared-derived', qa)
        # Post-merge regen still owns its own regeneration. This PR must not
        # retarget that workflow; the drift gate there stays on the script.
        self.assertIn('bash scripts/ci/regen_shared_derived.sh', POST.read_text())

    def test_deploy_admission_expects_the_producer_job(self):
        # Admission compares the job-name multiset exactly. A new QA job that
        # is missing here fails the next stage deploy closed.
        deploy = DEPLOY.read_text()
        self.assertIn("'qa-shared-derived'", deploy)
        self.assertIn("'qa-gates', 'i18n-test', 'qa', 'dispatch-gate', 'qa-shared-derived'", deploy)


if __name__ == '__main__':
    unittest.main()
