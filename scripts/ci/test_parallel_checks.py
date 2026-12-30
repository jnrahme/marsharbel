import os
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SCRIPT = ROOT / "scripts" / "ci" / "parallel_checks.sh"


class ParallelChecks(unittest.TestCase):
    def run_checks(self, *args):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            timings = root / "timings.tsv"
            timings.write_text("1\t0\tpreexisting\n", encoding="utf-8")
            env = os.environ.copy()
            env["RUNNER_TEMP"] = str(root / "runner")
            env["CI_TIMINGS_FILE"] = str(timings)
            result = subprocess.run(
                ["bash", str(SCRIPT), *args],
                cwd=root,
                env=env,
                capture_output=True,
                text=True,
                check=False,
            )
            logs = root / "runner" / "i18n-parallel-checks"
            captured = {}
            if logs.is_dir():
                captured = {path.name: path.read_text(encoding="utf-8") for path in logs.iterdir()}
            return result, timings.read_text(encoding="utf-8"), captured

    def test_usage_rejects_an_odd_argument_list(self):
        result = subprocess.run(
            ["bash", str(SCRIPT), "only-label"],
            capture_output=True,
            text=True,
            check=False,
        )
        self.assertEqual(result.returncode, 2)
        self.assertIn("usage:", result.stderr)

    def test_prints_in_argument_order_and_appends_timings(self):
        result, timings, logs = self.run_checks(
            "first check", "echo from-first; echo first-err >&2",
            "second check", "echo from-second",
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertLess(result.stdout.index("::group::first check"), result.stdout.index("::group::second check"))
        self.assertLess(result.stdout.index("from-first"), result.stdout.index("from-second"))
        self.assertIn("first-err", result.stdout)
        self.assertNotIn("from-second", logs["0.log"])
        self.assertIn("from-second", logs["1.log"])
        lines = timings.splitlines()
        self.assertEqual(lines[0], "1\t0\tpreexisting")
        self.assertEqual(lines[1].split("\t")[1:], ["0", "first check"])
        self.assertEqual(lines[2].split("\t")[1:], ["0", "second check"])

    def test_fast_command_is_not_charged_for_an_earlier_slow_one(self):
        result, timings, _logs = self.run_checks(
            "slow", "sleep 2; echo slow-out",
            "fast", "echo fast-out",
        )
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertLess(result.stdout.index("slow-out"), result.stdout.index("fast-out"))
        lines = timings.splitlines()
        slow = lines[1].split("\t")
        fast = lines[2].split("\t")
        self.assertGreaterEqual(int(slow[0]), 2)
        self.assertEqual(int(fast[0]), 0)
        self.assertEqual(slow[1:], ["0", "slow"])
        self.assertEqual(fast[1:], ["0", "fast"])

    def test_every_check_runs_and_a_failure_exits_non_zero(self):
        result, timings, logs = self.run_checks(
            "ok", "echo from-ok",
            "bad", "echo from-bad >&2; exit 3",
            "bytecode", "python3 -c 'import sys; raise SystemExit(0 if sys.dont_write_bytecode else 1)'",
        )
        self.assertEqual(result.returncode, 1)
        self.assertLess(result.stdout.index("from-ok"), result.stdout.index("from-bad"))
        self.assertIn("(exit 3, ", result.stdout)
        self.assertIn("from-bad", logs["1.log"])
        self.assertNotIn("from-bad", logs["0.log"])
        lines = timings.splitlines()
        self.assertEqual([line.split("\t")[1] for line in lines[1:]], ["0", "3", "0"])
        self.assertEqual([line.split("\t")[2] for line in lines[1:]], ["ok", "bad", "bytecode"])


if __name__ == '__main__':
    unittest.main()
