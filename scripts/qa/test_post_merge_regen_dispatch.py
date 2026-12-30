#!/usr/bin/env python3
"""The regen PR must dispatch the required checks on its own head.

github-actions[bot] opens bot/post-merge-regen with GITHUB_TOKEN. Those
pull_request runs stay action_required, and the token push starts none, so
qa, browser-quality and dead-code never land. Autosync skips bot/ branches,
so this workflow dispatches qa.yml, quality.yml, and fast-gates.yml after
the PR is created or updated. dead-code rides on qa.yml's workflow_dispatch
job. GitHub reads workflow_dispatch from the default branch (main), and
main's dead-code-check.yml has none, so dispatching that file is HTTP 422.
fast-gates.yml declares workflow_dispatch, same as qa.yml and quality.yml.
A clean tree closes an open bot/post-merge-regen pull request instead of
leaving it stale.
No PyYAML on the runners: the contract is the workflow text.
"""
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WF = (ROOT / ".github/workflows/post-merge-regen.yml").read_text(encoding="utf-8")

DISPATCHES = (
    "gh workflow run qa.yml --ref bot/post-merge-regen || true",
    "gh workflow run quality.yml --ref bot/post-merge-regen || true",
    "gh workflow run fast-gates.yml --ref bot/post-merge-regen || true",
)


class PostMergeRegenDispatch(unittest.TestCase):
    def test_dispatches_required_workflows_after_pr_is_created_or_updated(self):
        publish = WF.split("Publish drift as an auto-merge PR", 1)[1]
        # Both arms of the create-or-reuse branch must fall through to the
        # dispatches. A command that lives only inside `gh pr create` would
        # miss the "PR already open; branch updated" path.
        create_at = publish.index("gh pr create")
        closed_at = publish.index("\n          fi\n", create_at)
        armed_at = publish.index("gh pr merge --auto")
        self.assertLess(closed_at, armed_at)
        for line in DISPATCHES:
            self.assertIn(line, publish)
            at = publish.index(line)
            self.assertGreater(at, closed_at, line)
            self.assertLess(at, armed_at, line)

    def test_dispatch_runs_only_after_the_drift_gate(self):
        # A clean tree exits before any branch, push, or PR command. The
        # dispatches have to stay on that same far side of the gate.
        gate_at = WF.index("git diff --quiet")
        exit_at = WF.index("exit 0", gate_at)
        for line in DISPATCHES:
            self.assertIn(line, WF)
            self.assertGreater(WF.index(line), exit_at, line)

    def test_does_not_dispatch_dead_code_check_workflow(self):
        # Default branch is main. Its dead-code-check.yml has no
        # workflow_dispatch, so this line 422s and || true used to hide it.
        # The dead-code check on this head comes from qa.yml.
        self.assertNotIn("\ngh workflow run dead-code-check.yml", "\n" + WF)
        self.assertIn("default branch", WF)
        self.assertIn("main", WF)
        self.assertIn("dead-code", WF)

    def test_regen_job_can_dispatch(self):
        # workflow_dispatch needs actions: write. A job-level permissions
        # block replaces the workflow grant, so it must name actions: write
        # itself. With no job block, the workflow grant is what the job uses.
        workflow_perms = WF.split("permissions:", 1)[1].split("concurrency:", 1)[0]
        job = WF.split("\n  regen:", 1)[1]
        if "\n    permissions:" in job:
            job_perms = job.split("\n    permissions:", 1)[1].split("\n    steps:", 1)[0]
            self.assertIn("actions: write", job_perms)
        else:
            self.assertIn("actions: write", workflow_perms)

    def test_clean_tree_closes_stale_regen_pr_before_any_publish(self):
        gate_at = WF.index("git diff --quiet")
        exit_at = WF.index("exit 0", gate_at)
        quiet = WF[gate_at:exit_at]
        self.assertIn(
            "gh pr list --base stage --head bot/post-merge-regen --state open",
            quiet,
        )
        self.assertIn("gh pr close", quiet)
        self.assertIn("no regeneration drift", quiet)
        close_at = quiet.index("gh pr close")
        self.assertLess(quiet.index("gh pr list --base stage --head bot/post-merge-regen"), close_at)
        for forbidden in ("git push", "gh pr create", "gh pr merge", "gh workflow run"):
            self.assertNotIn(forbidden, quiet, forbidden)


if __name__ == "__main__":
    unittest.main()
