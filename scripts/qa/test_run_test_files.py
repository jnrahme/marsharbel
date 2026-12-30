"""The side-by-side test runner must run every file, report every failure and never pass by accident.

The runner starts each file directly, so a file must also start its own tests: without the usual
unittest ending as its last lines it passes with zero tests.
"""
import ast
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

RUNNER = Path(__file__).resolve().parent / 'run_test_files.sh'
SCRIPTS = RUNNER.parents[1]
ENDING = "if __name__ == '__main__':\n    unittest.main()\n"


class RunTestFiles(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name).resolve() / 'with space'
        self.root.mkdir()

    def file(self, name, body):
        path = self.root / name
        path.write_text(body)
        return str(path)

    def run_files(self, *files, **env):
        return subprocess.run(['bash', str(RUNNER), *files], capture_output=True, text=True, env={**os.environ, **env})

    def test_all_pass_and_each_runs_once_in_its_own_folder(self):
        body = "import os\nopen('ran-' + os.path.basename(__file__), 'x').write(os.getcwd())\n"
        files = [self.file(f'test_{n}.py', body) for n in range(9)]
        done = self.run_files(*files, PREPUSH_JOBS='4')
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertIn('9 test files passed, 4 at a time', done.stdout)
        self.assertEqual(len(list(self.root.glob('ran-*'))), 9)
        self.assertEqual({p.read_text() for p in self.root.glob('ran-*')}, {str(self.root)})

    def test_every_failure_is_named_and_the_rest_still_runs(self):
        files = [self.file('test_a.py', "raise SystemExit('first reason')"), self.file('test_b.py', "open('b', 'w')"),
                 self.file('test_c.py', "raise SystemExit('third reason')")]
        done = self.run_files(*files, PREPUSH_JOBS='1')
        self.assertEqual(done.returncode, 1)
        for text in ('test_a.py', 'first reason', 'test_c.py', 'third reason', '2 of 3 test files failed'):
            self.assertIn(text, done.stderr)
        self.assertNotIn('test_b.py', done.stderr)
        self.assertTrue((self.root / 'b').exists())

    def test_a_killed_or_missing_file_is_a_failure(self):
        killed = self.file('test_killed.py', 'import os, signal\nos.kill(os.getpid(), signal.SIGKILL)\n')
        for bad in (killed, str(self.root / 'test_missing.py'), str(self.root / 'nowhere' / 'test_x.py')):
            done = self.run_files(self.file('test_good.py', ''), bad)
            self.assertEqual(done.returncode, 1, bad)
            self.assertIn('1 of 2 test files failed', done.stderr)

    def test_no_git_setting_of_a_running_push_reaches_a_test(self):
        # A test with GIT_DIR of the real repository would commit its throwaway files there.
        body = "import os, sys\nleft = [n for n in os.environ if n.startswith('GIT_')]\nsys.exit(f'leaked {left}' if left else 0)\n"
        done = self.run_files(self.file('test_env.py', body), GIT_DIR='/nowhere/.git', GIT_INDEX_FILE='/nowhere/index', GIT_WORK_TREE='/nowhere')
        self.assertEqual(done.returncode, 0, done.stderr)

    def test_nothing_to_run_and_a_bad_number_are_refused(self):
        self.assertEqual(self.run_files().returncode, 2)
        for number in ('many', '0', '-3'):
            self.assertEqual(self.run_files(self.file('test_good.py', ''), PREPUSH_JOBS=number).returncode, 2, number)

    def test_files_really_run_at_the_same_time(self):
        # Each waits for the other. One after another, both would give up.
        body = ("import pathlib, sys, time\nme, other = {!r}, {!r}\npathlib.Path(me).touch()\nend = time.time() + 20\n"
                "while not pathlib.Path(other).exists():\n    time.sleep(.05)\n    if time.time() > end: sys.exit('alone')\n")
        done = self.run_files(self.file('test_one.py', body.format('one', 'two')), self.file('test_two.py', body.format('two', 'one')), PREPUSH_JOBS='2')
        self.assertEqual(done.returncode, 0, done.stderr)

    def test_the_hook_gives_every_test_file_to_the_runner(self):
        text = (RUNNER.parent / 'prepush.sh').read_text()
        self.assertIn('for t in scripts/qa/test_*.py; do', text)
        self.assertIn('bash scripts/qa/run_test_files.sh "${tests[@]}"', text)
        # The slow i18n suite, and files that the hook has just run. test_prepush_once.py counts what really runs.
        self.assertEqual(text.count('continue ;;'), 2, 'no other test file may be left out')


def never_started(source):
    """Names of the test classes that do not run when a file with this text is run directly."""
    tree = ast.parse(source)
    found = []
    for node in ast.walk(tree):
        if isinstance(node, ast.ClassDef):
            bases = [ast.unparse(base) for base in node.bases]
            if (any('TestCase' in base or base in found for base in bases)
                    or any(isinstance(item, ast.FunctionDef) and item.name.startswith('test') for item in node.body)):
                found.append(node.name)
    starts = [node for node in ast.walk(tree) if isinstance(node, ast.Call) and ast.unparse(node.func) == 'unittest.main']
    # unittest.main() ends the program. One call, in the last statement, reaches every class.
    if found and (len(starts) != 1 or ast.unparse(tree.body[-1]) != ENDING.rstrip()):
        return found
    return []


class EveryTestFileStartsItsTests(unittest.TestCase):
    def test_every_file_with_test_classes_starts_them(self):
        files = [path for folder in ('qa', 'ci') for path in sorted((SCRIPTS / folder).rglob('*.py'))]
        # The search must really find both folders.
        self.assertIn(Path(__file__).resolve(), files)
        self.assertIn(SCRIPTS / 'ci' / 'test_parallel_checks.py', files)
        silent = [f'{path.relative_to(SCRIPTS.parent)}: {", ".join(names)}' for path in files
                  if (names := never_started(path.read_text(encoding='utf-8')))]
        if silent:
            self.fail('Run directly, these files leave out test classes:\n' + '\n'.join(silent)
                      + f'\nEnd each file with this, once and last:\n\n{ENDING}')

    def test_a_missing_early_or_changed_ending_is_found(self):
        one = 'import unittest\nclass One(unittest.TestCase):\n    def test_x(self): pass\n'
        two = 'class Two(One):\n    pass\n'
        self.assertEqual(never_started(one + two + ENDING), [])
        self.assertEqual(never_started('print("a plain script")\n'), [])
        for source, names in ((one, ['One']),
                              (one + ENDING + two, ['One', 'Two']),
                              (one + ENDING + two + ENDING, ['One', 'Two']),
                              (one + "if __name__ == '__main__':\n    pass\n", ['One']),
                              (one + ENDING.replace('main()', "main(defaultTest='One')"), ['One']),
                              ('class Mixed(Base):\n    def test_x(self): pass\n', ['Mixed'])):
            with self.subTest(source=source):
                self.assertEqual(never_started(source), names)


if __name__ == '__main__':
    unittest.main()
