"""The branch guard refuses a head that lacks the current stage tip."""

import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

GUARD = Path(__file__).resolve().parents[1] / "ci" / "branch_guard.py"


def git(cwd, *args):
    subprocess.run(
        ["git", "-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", *args],
        cwd=cwd, check=True, capture_output=True,
    )


def guard(cwd, *args):
    return subprocess.run([sys.executable, str(GUARD), *args], cwd=cwd, text=True, capture_output=True)


class BranchGuard(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        root = Path(self.tmp.name)
        self.remote = root / "remote.git"
        self.work = root / "work"
        subprocess.run(["git", "init", "-q", "--bare", str(self.remote)], check=True)
        subprocess.run(["git", "init", "-q", str(self.work)], check=True)
        git(self.work, "checkout", "-q", "-b", "stage")
        git(self.work, "commit", "-q", "--allow-empty", "-m", "base")
        git(self.work, "remote", "add", "origin", str(self.remote))
        git(self.work, "push", "-q", "origin", "stage")
        git(self.work, "checkout", "-q", "-b", "feature")
        git(self.work, "commit", "-q", "--allow-empty", "-m", "feature")

    def advance_stage(self):
        git(self.work, "checkout", "-q", "stage")
        git(self.work, "commit", "-q", "--allow-empty", "-m", "stage moved")
        git(self.work, "push", "-q", "origin", "stage")
        git(self.work, "checkout", "-q", "feature")

    def test_current_branch_passes(self):
        self.assertEqual(guard(self.work, "--fetch", "origin").returncode, 0)

    def test_behind_branch_is_refused(self):
        self.advance_stage()
        result = guard(self.work, "--fetch", "origin")
        self.assertEqual(result.returncode, 1)
        self.assertIn("behind stage by 1", result.stderr)

    def test_merging_stage_clears_the_refusal(self):
        self.advance_stage()
        git(self.work, "merge", "-q", "--no-edit", "stage")
        self.assertEqual(guard(self.work, "--fetch", "origin").returncode, 0)

    def test_unknown_base_is_refused(self):
        self.assertEqual(guard(self.work, "--base", "origin/nothing").returncode, 1)

    def test_unreachable_remote_is_refused(self):
        self.assertEqual(guard(self.work, "--fetch", str(Path(self.tmp.name) / "gone")).returncode, 1)

    def test_remote_without_stage_is_not_judged(self):
        empty = Path(self.tmp.name) / "empty.git"
        subprocess.run(["git", "init", "-q", "--bare", str(empty)], check=True)
        self.assertEqual(guard(self.work, "--fetch", str(empty)).returncode, 0)


if __name__ == "__main__":
    unittest.main()
