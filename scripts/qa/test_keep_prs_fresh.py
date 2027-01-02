"""Red-streak and ownership rules of the keep-PRs-fresh workflow."""

import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ci"))
import red_too_long as r  # noqa: E402

AGENT = "agent@instinct.com"


def run(name, conclusion, at):
    return {"name": name, "conclusion": conclusion, "completed_at": at}


def commit(email, parents=1):
    return {"commit": {"author": {"email": email}}, "parents": [{}] * parents}


class RedStreakTests(unittest.TestCase):
    def test_streak_starts_at_first_failure_after_last_success(self):
        runs = {
            "c": [run("qa", "failure", "2026-01-01T09:00:00Z")],
            "b": [run("qa", "failure", "2026-01-01T02:00:00Z")],
            "a": [run("qa", "success", "2026-01-01T01:00:00Z")],
        }
        self.assertEqual(r.red_since(["c", "b", "a"], runs.get), {"qa": "2026-01-01T02:00:00Z"})

    def test_check_that_passes_now_is_not_red(self):
        runs = {"b": [run("qa", "success", "2026-01-01T09:00:00Z")], "a": [run("qa", "failure", "2026-01-01T01:00:00Z")]}
        self.assertEqual(r.red_since(["b", "a"], runs.get), {})

    def test_running_head_keeps_the_older_failure(self):
        runs = {"b": [run("qa", None, None)], "a": [run("qa", "failure", "2026-01-01T01:00:00Z")]}
        self.assertEqual(r.red_since(["b", "a"], runs.get), {"qa": "2026-01-01T01:00:00Z"})


class OwnershipTests(unittest.TestCase):
    def test_agent_commits_plus_merges_and_sync_are_own(self):
        commits = [commit(AGENT), commit("x@y.z", parents=2), commit(r.SYNC_EMAIL)]
        self.assertTrue(r.is_own(commits, AGENT))

    def test_any_other_author_is_not_own(self):
        self.assertFalse(r.is_own([commit(AGENT), commit("owner@example.com")], AGENT))
        self.assertFalse(r.is_own([commit(r.SYNC_EMAIL)], AGENT))


if __name__ == "__main__":
    unittest.main()
