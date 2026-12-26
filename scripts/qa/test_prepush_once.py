"""The pre-push hook runs each check of the static suite once per commit, and leaves none out by mistake.

The real hook and the real scripts run in a small Git repository. Only node, python3 and npm are
stand-ins: they write down each command and check nothing. So these tests compare what really ran.
"""
import json
import os
import re
import subprocess
import sys
import tempfile
import unittest
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REAL = ('.githooks/pre-push', 'scripts/qa/prepush.sh', 'scripts/qa/run_test_files.sh', 'scripts/ci/check_derived_fresh.sh',
        'scripts/ci/regen_all.sh', 'scripts/ci/prepush_regen.sh', 'package.json')
ALL_TESTS = sorted(path.name for path in (ROOT / 'scripts/qa').glob('test_*.py'))
# Enough for the tests that do not count every file: three that the first pass runs too, and two that it does not.
FEW_TESTS = ['test_seo.py', 'test_news_desk.py', 'test_shard_manifest.py', 'test_ci_ok.py', 'test_i18n.py']
DONE = '== first pass done'
# The first pass runs these in the live folder only, so they do not count as checked on the commit. They take seconds.
ALWAYS = {'python3 scripts/qa/check_master_digests.py', 'node scripts/content-api/extract-news-from-homes.mjs --check',
          'node scripts/content-api/extract-news-feed.mjs --check',
          'node scripts/content-api/extract-saint-of-day.mjs --check', 'python3 scripts/qa/check_content_schemas.py'}
POLICY = 'python3 scripts/qa/check_i18n_policy.py'

# FAIL_ON: a command with this text fails. AFTER_FIRST_PASS: shell text to run when the first pass ends.
TOOL = '''#!/bin/sh
name=${0##*/}
if [ "$name $1" = "node -p" ]; then echo 20; exit 0; fi
line="$name $*"
case "$line" in *sitemap_lastmod.py*) line="$line [compared with ${SITEMAP_BASELINE:-nothing}]" ;; esac
printf '%s\\n' "$line" >> "$COMMAND_LOG"
if [ -n "$FAIL_ON" ]; then case "$line" in *"$FAIL_ON"*) echo "stand-in failure: $line" >&2; exit 1 ;; esac; fi
if [ "$name" != npm ] || [ "$1" != run ]; then exit 0; fi
script=$2; shift 2
if [ "$1" = -- ]; then shift; fi
bash -c "$(cat "$NPM_SCRIPTS/$script") $*"
code=$?
if [ "$script" = regen ]; then printf '%s\\n' "$DONE" >> "$COMMAND_LOG"; eval "$AFTER_FIRST_PASS"; fi
exit "$code"
'''


def same(command):
    """One name for one check, however it was started."""
    if command.startswith('python3 '):
        found = re.search(r'(?:^|[ /])(test_\w+\.py)$', command)
        if found:
            return found.group(1)
    # origin/stage is what check_master_digests.py compares with when it is not told (see the test below).
    return command.replace(' --base origin/stage', '')


class PrepushOnce(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.temp = Path(temp.name).resolve()
        self.repo = self.temp / 'repo'
        self.log = self.temp / 'commands'
        for path in REAL:
            target = self.repo / path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes((ROOT / path).read_bytes())
            target.chmod(0o755)
        dead = self.repo / 'scripts/qa/dead_code_check.sh'
        dead.write_text('echo "bash scripts/qa/dead_code_check.sh" >> "$COMMAND_LOG"\n')
        for folder in ('bin', 'npm-scripts'):
            (self.temp / folder).mkdir()
        for name in ('node', 'python3', 'npm'):
            tool = self.temp / 'bin' / name
            tool.write_text(TOOL)
            tool.chmod(0o755)
        for name, text in json.loads((ROOT / 'package.json').read_text())['scripts'].items():
            (self.temp / 'npm-scripts' / name).write_text(text)

    def git(self, *args):
        return subprocess.run(['git', '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', *args], cwd=self.repo,
                              env=self.env(), check=True, capture_output=True, text=True).stdout.strip()

    def env(self, **more):
        # Settings of the push that may be running these tests must not reach the stand-in repository.
        own = ('GIT_', 'SITEMAP_', 'DERIVED_FRESH_', 'SKIP_PREPUSH', 'PREPUSH_JOBS')
        env = {key: value for key, value in os.environ.items() if not key.startswith(own)}
        return {**env, 'PATH': f'{self.temp / "bin"}{os.pathsep}{env["PATH"]}', 'COMMAND_LOG': str(self.log),
                'NPM_SCRIPTS': str(self.temp / 'npm-scripts'), 'DONE': DONE, 'FAIL_ON': '', 'AFTER_FIRST_PASS': '', **more}

    def commit(self, tests=FEW_TESTS):
        for name in tests:
            (self.repo / 'scripts/qa' / name).touch()
        self.git('init', '-q', '-b', 'topic')
        self.git('add', '-A')
        self.git('commit', '-qm', 'stand-in')
        self.git('update-ref', 'refs/remotes/origin/stage', 'HEAD')
        return self.git('rev-parse', 'HEAD')

    def run_script(self, *command, stdin='', **env):
        self.log.write_text('')
        done = subprocess.run(command, cwd=self.repo, env=self.env(**env), input=stdin, capture_output=True, text=True)
        return done, self.log.read_text().splitlines()

    def suite(self, *args, **env):
        """The static suite on its own, as 'npm run qa:static' starts it."""
        done, lines = self.run_script('scripts/qa/prepush.sh', *args, **env)
        return done, [same(line) for line in lines]

    def push(self, **env):
        """The hook. Returns the result, the checks of the first pass, and the checks after it."""
        head = self.git('rev-parse', 'HEAD')
        done, lines = self.run_script('.githooks/pre-push', stdin=f'refs/heads/topic {head} refs/heads/topic {"0" * 40}\n', **env)
        end = lines.index(DONE) if DONE in lines else len(lines)
        return done, [same(line) for line in lines[:end]], [same(line) for line in lines[end + 1:]]

    def test_every_check_runs_and_none_of_the_suite_runs_twice(self):
        head = self.commit(ALL_TESTS)
        done, everything = self.suite()
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertNotIn('left out', done.stdout)
        self.assertEqual([name for name, count in Counter(everything).items() if count > 1], [])
        self.assertEqual(sorted(set(ALL_TESTS) - set(everything)), ['test_i18n.py'])

        done, first, second = self.push()
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertEqual(set(everything) - set(first) - set(second), set(), 'left out, but the first pass does not run it')
        self.assertEqual(set(first) & set(second), ALWAYS, 'the hook runs this twice')
        self.assertEqual(sorted(second), sorted((set(everything) - set(first)) | ALWAYS))
        # Every check that is left out is named, with the commit.
        named = [same(line.split(': ', 1)[1]) for line in done.stdout.splitlines() if line.startswith(f'left out, passed on {head[:12]}: ')]
        names = [re.sub(r' \[compared with .*', '', name) for name in (set(everything) & set(first)) - ALWAYS]
        self.assertEqual(sorted(named), sorted(names))
        self.assertGreater(len(named), 10)
        self.assertEqual(first.count(POLICY), 1, 'the wording policy check is slow and must run once')

    def test_git_push_leaves_out_the_same_checks(self):
        # Git itself starts the hook here, from a subfolder and from a linked worktree.
        self.commit()
        _, _, second = self.push()
        self.git('config', 'core.hooksPath', '.githooks')
        self.git('init', '-q', '--bare', str(self.temp / 'remote.git'))
        self.git('worktree', 'add', '-q', '-b', 'linked', str(self.temp / 'linked'))
        for folder in (self.repo / 'scripts', self.temp / 'linked'):
            with self.subTest(folder=folder.name):
                self.log.write_text('')
                done = subprocess.run(['git', 'push', '-q', str(self.temp / 'remote.git'), 'HEAD'], cwd=folder,
                                      env=self.env(), capture_output=True, text=True)
                self.assertEqual(done.returncode, 0, done.stderr)
                ran = [same(line) for line in self.log.read_text().splitlines()]
                self.assertEqual(sorted(ran[ran.index(DONE) + 1:]), sorted(second))

    def test_the_comparison_notices_a_check_that_would_get_lost(self):
        script = self.repo / 'scripts/qa/prepush.sh'
        text = script.read_text()
        self.assertEqual(text.count('\npython3 scripts/qa/check_seo.py\n'), 1)
        script.write_text(text.replace('\npython3 scripts/qa/check_seo.py\n', '\nonce python3 scripts/qa/check_seo.py\n'))
        self.commit()
        _, everything = self.suite()
        _, first, second = self.push()
        self.assertEqual(set(everything) - set(first) - set(second), {'python3 scripts/qa/check_seo.py'})

    def test_nothing_outside_the_hook_can_leave_a_check_out(self):
        head = self.commit()
        _, everything = self.suite()
        claims = {'first_pass_commit': head, 'checked': head}
        for args in ((), (head,)):
            done, ran = self.suite(*args, **claims)
            self.assertEqual((done.returncode, sorted(ran)), (0, sorted(everything)))
        # Old versions of bash accept a false name for the script. Then it runs everything or it fails.
        done, ran = self.suite(BASH_SOURCE='.githooks/pre-push', **claims)
        self.assertNotIn('left out', done.stdout)
        self.assertTrue(done.returncode != 0 or sorted(ran) == sorted(everything))
        # Loaded by another script, which claims the same.
        (self.temp / 'other.sh').write_text(f'first_pass_commit={head}\n. scripts/qa/prepush.sh\n')
        _, lines = self.run_script('bash', str(self.temp / 'other.sh'), **claims)
        self.assertEqual(sorted(map(same, lines)), sorted(everything))
        # The hook itself does not believe it either.
        done, first, second = self.push(AFTER_FIRST_PASS='git commit -q --allow-empty -m moved', **claims,
                                        GIT_AUTHOR_NAME='t', GIT_AUTHOR_EMAIL='t@example.invalid',
                                        GIT_COMMITTER_NAME='t', GIT_COMMITTER_EMAIL='t@example.invalid')
        self.assertEqual((done.returncode, sorted(second)), (0, sorted(everything)))

    def test_a_first_pass_that_did_not_really_run_counts_for_nothing(self):
        self.commit()
        _, everything = self.suite()
        # npm ends well but runs nothing, as with a shell setting that points to /usr/bin/true.
        tool = self.temp / 'bin/npm'
        real = tool.read_text()
        tool.write_text('#!/bin/sh\nprintf "%s\\n" "$DONE" >> "$COMMAND_LOG"\nexit 0\n')
        done, _, second = self.push()
        self.assertEqual((done.returncode, sorted(second)), (0, sorted(everything)))
        self.assertNotIn('left out', done.stdout)
        # It writes a proof of its own choice from outside: the hook uses its own file.
        proof = self.temp / 'proof'
        proof.write_text(self.git('rev-parse', 'HEAD') + '\n')
        done, _, second = self.push(REGEN_CHECKED_COMMIT_FILE=str(proof))
        self.assertEqual(sorted(second), sorted(everything))
        tool.write_text(real)

    def test_a_check_of_another_commit_counts_for_nothing(self):
        # The folder stands on another commit while the long check starts, and is back before the suite.
        head = self.commit()
        _, everything = self.suite()
        self.git('commit', '-q', '--allow-empty', '-m', 'other')
        self.git('branch', 'other')
        self.git('reset', '-q', '--hard', head)
        fast = self.repo / 'scripts/ci/check_derived_fresh.sh'
        fast.write_text(fast.read_text().rstrip('\n') + '\n[ -z "$SWITCH" ] || git checkout -q other\n')
        self.git('commit', '-qam', 'switching first check')
        head = self.git('rev-parse', 'HEAD')
        self.git('update-ref', 'refs/remotes/origin/stage', 'HEAD')
        _, everything = self.suite()
        done, _, second = self.push(SWITCH='1', AFTER_FIRST_PASS='git checkout -q topic')
        self.assertEqual(self.git('rev-parse', 'HEAD'), head)
        self.assertNotIn('left out', done.stdout)
        self.assertEqual((done.returncode, sorted(second)), (0, sorted(everything)))

    def test_a_changed_folder_makes_everything_run_again(self):
        self.commit()
        _, everything = self.suite()
        for change in ('touch new-file.txt', 'echo "# edit" >> scripts/ci/regen_all.sh', 'git rm -q --cached package.json'):
            with self.subTest(change=change):
                done, _, second = self.push(AFTER_FIRST_PASS=change)
                self.assertEqual((done.returncode, sorted(second)), (0, sorted(everything)))
                self.assertNotIn('left out', done.stdout)
                self.assertIn('every check runs again', done.stdout)
                self.git('reset', '-q', '--hard')
                self.git('clean', '-qfd')

    def test_another_comparison_base_makes_everything_run_again(self):
        self.commit()
        _, everything = self.suite()
        for name in ('SITEMAP_BASELINE', 'DERIVED_FRESH_BASE'):
            with self.subTest(name=name):
                done, _, second = self.push(**{name: 'HEAD'})
                self.assertEqual((done.returncode, sorted(second)), (0, sorted(everything)))
        # The first pass names origin/stage, the suite relies on this default. They must stay the same.
        self.assertIn("'--base', default='origin/stage'", (ROOT / 'scripts/qa/check_master_digests.py').read_text())

    def test_a_failure_still_stops_the_push(self):
        self.commit()
        for text, where in (('build-search-index.mjs', 'fast'), (POLICY, 'canonical'), ('check_seo.py', 'suite'), ('test_ci_ok.py', 'suite')):
            with self.subTest(text=text):
                done, _, second = self.push(FAIL_ON=text)
                self.assertNotEqual(done.returncode, 0)
                self.assertNotIn('all static gates passed', done.stdout)
                self.assertEqual(bool(second), where == 'suite')
        # On its own, the suite also stops at a check that the hook would leave out.
        done, ran = self.suite(FAIL_ON=POLICY)
        self.assertNotEqual(done.returncode, 0)
        self.assertEqual(ran[-1], POLICY)

    def test_the_wording_policy_runs_once_in_each_mode(self):
        self.commit()
        for args, fail_on, code in ((['--check'], '', 0), (['--fast'], '', 0), (['--check'], 'build-international.py --check', 1)):
            with self.subTest(args=args, fail_on=fail_on):
                done, lines = self.run_script('bash', 'scripts/ci/prepush_regen.sh', *args, FAIL_ON=fail_on)
                self.assertEqual(done.returncode, code, done.stderr)
                self.assertEqual(lines.count(POLICY), 1)


if __name__ == '__main__':
    unittest.main()
