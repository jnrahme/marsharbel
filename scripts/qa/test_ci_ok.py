#!/usr/bin/env python3
"""ci-ok waits for the configured contexts and does not treat a skip as success.

The decision is pure. These tests feed it check-run fixtures and also lock
the workflow text: one job named ci-ok, a runner rather than a container,
and a dispatch trigger so autosync can call it later.
"""

import importlib.util
import json
import os
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SHA = "a" * 40
REQUIRED = ["qa", "browser-quality", "dead-code"]


def load_module():
    path = ROOT / "scripts/ci/ci_ok.py"
    spec = importlib.util.spec_from_file_location("ci_ok", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class Clock:
    def __init__(self):
        self.now = 0.0

    def monotonic(self):
        return self.now

    def sleep(self, seconds):
        self.now += seconds


def check(name, status, conclusion, started="2026-12-15T00:00:00Z", run_id=1, suite=10):
    return {
        "id": run_id,
        "name": name,
        "status": status,
        "conclusion": conclusion,
        "started_at": started,
        "check_suite": {"id": suite},
    }


def status(context, state, updated="2026-12-15T00:00:00Z", status_id=1):
    return {
        "id": status_id,
        "context": context,
        "state": state,
        "updated_at": updated,
    }


def succeeded():
    return [
        check("qa", "completed", "success", run_id=1),
        check("browser-quality", "completed", "success", run_id=2),
        check("dead-code", "completed", "success", run_id=3),
    ]


class LoadRequired(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.mod = load_module()

    def test_shipped_list_is_the_three_stage_contexts(self):
        text = (ROOT / "scripts/ci/required-checks.txt").read_text(encoding="utf-8")
        self.assertEqual(self.mod.load_required(text), REQUIRED)

    def test_comments_and_blank_lines_are_ignored(self):
        text = "# note\n\nqa\n\n# browser-quality is not this line\nbrowser-quality\n"
        self.assertEqual(self.mod.load_required(text), ["qa", "browser-quality"])

    def test_duplicate_names_are_waited_on_once(self):
        self.assertEqual(self.mod.load_required("qa\nqa\ndead-code\n"), ["qa", "dead-code"])

    def test_a_future_display_name_is_a_legal_context(self):
        # The UI jobs report their `name:` field. The file has to be able to
        # list that later without a parser change.
        self.assertEqual(
            self.mod.load_required("UI layout (advisory)\n"),
            ["UI layout (advisory)"],
        )

    def test_ci_ok_cannot_wait_on_itself(self):
        with self.assertRaises(ValueError):
            self.mod.load_required("qa\nci-ok\n")

    def test_empty_list_fails_closed(self):
        with self.assertRaises(ValueError):
            self.mod.load_required("# nothing\n\n")

    def test_invalid_name_fails_closed(self):
        with self.assertRaises(ValueError):
            self.mod.load_required("qa\n@evil\n")


class Decide(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.mod = load_module()

    def decide(self, runs, statuses=None):
        return self.mod.decide(REQUIRED, runs, statuses or [])

    def test_all_success_is_success(self):
        status, reasons = self.decide(succeeded())
        self.assertEqual(status, "success")
        self.assertEqual([item[1] for item in reasons], ["success", "success", "success"])

    def test_missing_context_is_pending(self):
        runs = succeeded()[:2]
        status, reasons = self.decide(runs)
        self.assertEqual(status, "pending")
        self.assertEqual(reasons[2], ("dead-code", "pending", "missing"))

    def test_in_progress_is_pending_even_after_an_older_success(self):
        runs = succeeded() + [
            check("qa", "in_progress", None, "2026-12-15T00:05:00Z", run_id=9),
        ]
        status, reasons = self.decide(runs)
        self.assertEqual(status, "pending")
        self.assertEqual(reasons[0][1], "pending")

    def test_queued_waiting_and_requested_are_pending(self):
        for state in ("queued", "waiting", "requested", "pending"):
            runs = succeeded()
            runs[2] = check("dead-code", state, None, run_id=4)
            self.assertEqual(self.decide(runs)[0], "pending", state)

    def test_latest_failure_fails_without_using_an_older_success(self):
        runs = [
            check("qa", "completed", "success", "2026-12-15T00:00:00Z", run_id=1),
            check("qa", "completed", "failure", "2026-12-15T00:05:00Z", run_id=2),
            check("browser-quality", "completed", "success", run_id=3),
            check("dead-code", "completed", "success", run_id=4),
        ]
        status, reasons = self.decide(runs)
        self.assertEqual(status, "failure")
        self.assertEqual(reasons[0][2], "failure")

    def test_latest_success_covers_an_older_failure(self):
        runs = [
            check("qa", "completed", "failure", "2026-12-15T00:00:00Z", run_id=1),
            check("qa", "completed", "success", "2026-12-15T00:05:00Z", run_id=2),
            check("browser-quality", "completed", "success", run_id=3),
            check("dead-code", "completed", "success", run_id=4),
        ]
        self.assertEqual(self.decide(runs)[0], "success")

    def test_cancelled_and_timeout_fail(self):
        for conclusion in ("cancelled", "timed_out", "action_required", "startup_failure", "stale", "neutral"):
            runs = succeeded()
            runs[0] = check("qa", "completed", conclusion, run_id=8)
            status, reasons = self.decide(runs)
            self.assertEqual(status, "failure", conclusion)
            self.assertEqual(reasons[0][2], conclusion)

    def test_skipped_without_a_gate_fails(self):
        runs = succeeded()
        runs[0] = check("qa", "completed", "skipped", run_id=5, suite=77)
        runs.append(check("dispatch-gate", "completed", "success", run_id=6, suite=77))
        status, reasons = self.decide(runs)
        self.assertEqual(status, "failure")
        self.assertEqual(reasons[0][2], "skipped without gate success")

    def test_skipped_counts_when_the_same_suite_gate_succeeded(self):
        runs = succeeded()
        runs[0] = check("qa", "completed", "skipped", "2026-12-15T00:05:00Z", run_id=5, suite=77)
        runs.append(check("qa", "completed", "success", "2026-12-15T00:01:00Z", run_id=4, suite=77))
        self.assertEqual(self.decide(runs)[0], "success")

    def test_an_older_success_in_another_suite_does_not_cover_a_skip(self):
        runs = [
            check("qa", "completed", "success", "2026-12-15T00:00:00Z", run_id=1, suite=1),
            check("qa", "completed", "skipped", "2026-12-15T00:05:00Z", run_id=2, suite=2),
            check("browser-quality", "completed", "success", run_id=3),
            check("dead-code", "completed", "success", run_id=4),
        ]
        self.assertEqual(self.decide(runs)[0], "failure")

    def test_skipped_counts_when_a_status_reports_success(self):
        runs = succeeded()
        runs[1] = check("browser-quality", "completed", "skipped", run_id=5, suite=3)
        statuses = [status("browser-quality", "success")]
        self.assertEqual(self.decide(runs, statuses)[0], "success")

    def test_a_failed_check_is_not_overridden_by_a_success_status(self):
        runs = succeeded()
        runs[0] = check("qa", "completed", "failure", run_id=5)
        statuses = [status("qa", "success")]
        self.assertEqual(self.decide(runs, statuses)[0], "failure")

    def test_status_only_success_counts_when_there_is_no_check_run(self):
        runs = [
            check("qa", "completed", "success", run_id=1),
            check("browser-quality", "completed", "success", run_id=2),
        ]
        statuses = [status("dead-code", "success")]
        self.assertEqual(self.decide(runs, statuses)[0], "success")

    def test_status_failure_and_error_fail(self):
        runs = succeeded()[:2]
        for state in ("failure", "error"):
            self.assertEqual(self.decide(runs, [status("dead-code", state)])[0], "failure", state)

    def test_one_failure_fails_even_if_another_context_is_still_running(self):
        runs = [
            check("qa", "completed", "failure", run_id=1),
            check("browser-quality", "in_progress", None, run_id=2),
            check("dead-code", "completed", "success", run_id=3),
        ]
        status, reasons = self.decide(runs)
        self.assertEqual(status, "failure")
        self.assertEqual(reasons[1][1], "pending")

    def test_ci_ok_itself_being_in_progress_is_ignored(self):
        runs = succeeded() + [check("ci-ok", "in_progress", None, run_id=99)]
        self.assertEqual(self.decide(runs)[0], "success")


class Poll(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.mod = load_module()

    def poll(self, snapshots, timeout=100, poll_seconds=30):
        clock = Clock()
        pending = list(snapshots)

        def fetch():
            if not pending:
                raise AssertionError("fetch called more times than scripted")
            item = pending.pop(0)
            if isinstance(item, Exception):
                raise item
            return item

        code = self.mod.poll(REQUIRED, fetch, clock.sleep, clock.monotonic, timeout, poll_seconds)
        return code, clock.now, pending

    def test_already_green_does_not_sleep(self):
        code, elapsed, left = self.poll([(succeeded(), [])])
        self.assertEqual((code, elapsed, left), (0, 0.0, []))

    def test_pending_then_success_sleeps_between_lookups(self):
        missing = (succeeded()[:2], [])
        done = (succeeded(), [])
        code, elapsed, left = self.poll([missing, done], poll_seconds=30)
        self.assertEqual(code, 0)
        self.assertEqual(left, [])
        self.assertGreaterEqual(elapsed, 30)

    def test_failure_returns_immediately(self):
        runs = succeeded()
        runs[0] = check("qa", "completed", "cancelled", run_id=4)
        code, elapsed, left = self.poll([(runs, [])])
        self.assertEqual((code, elapsed, left), (1, 0.0, []))

    def test_timeout_while_pending_fails(self):
        missing = (succeeded()[:1], [])
        code, elapsed, _left = self.poll([missing, missing, missing], timeout=50, poll_seconds=30)
        self.assertEqual(code, 1)
        self.assertGreaterEqual(elapsed, 50)

    def test_lookup_errors_are_retried_until_the_deadline(self):
        code, elapsed, left = self.poll(
            [RuntimeError("boom"), (succeeded(), [])],
            timeout=100,
            poll_seconds=30,
        )
        self.assertEqual((code, left), (0, []))
        self.assertGreaterEqual(elapsed, 30)

    def test_lookup_errors_until_the_deadline_fail(self):
        code, elapsed, _left = self.poll(
            [RuntimeError("boom"), RuntimeError("boom")],
            timeout=20,
            poll_seconds=30,
        )
        self.assertEqual(code, 1)
        self.assertGreaterEqual(elapsed, 20)


class Fetch(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.mod = load_module()

    def test_requests_every_check_run_and_the_status_list(self):
        calls = []

        def runner(args, text, capture_output, timeout):
            self.assertEqual(args[0], "gh")
            self.assertEqual(args[1], "api")
            calls.append(args[2])
            if "check-runs" in args[2]:
                body = {"total_count": 1, "check_runs": [check("qa", "completed", "success")]}
            else:
                body = {"total_count": 0, "statuses": []}
            return subprocess.CompletedProcess(args, 0, stdout=json.dumps(body), stderr="")

        runs, statuses = self.mod.fetch_snapshot("jnrahme/marsharbel", SHA, runner, lambda _seconds: None)
        self.assertEqual(len(runs), 1)
        self.assertEqual(statuses, [])
        self.assertIn("filter=all", calls[0])
        self.assertIn("/commits/%s/check-runs" % SHA, calls[0])
        self.assertIn("/commits/%s/status" % SHA, calls[1])

    def test_a_short_page_fails_closed(self):
        def runner(args, text, capture_output, timeout):
            body = {"total_count": 5, "check_runs": []}
            return subprocess.CompletedProcess(args, 0, stdout=json.dumps(body), stderr="")

        with self.assertRaises(RuntimeError):
            self.mod.fetch_snapshot("jnrahme/marsharbel", SHA, runner, lambda _seconds: None)

    def test_missing_status_endpoint_is_an_empty_list(self):
        def runner(args, text, capture_output, timeout):
            if "check-runs" in args[2]:
                body = {"total_count": 1, "check_runs": [check("qa", "completed", "success")]}
                return subprocess.CompletedProcess(args, 0, stdout=json.dumps(body), stderr="")
            return subprocess.CompletedProcess(args, 1, stdout="", stderr='{"message":"Not Found"}')

        runs, statuses = self.mod.fetch_snapshot(
            "jnrahme/marsharbel", SHA, runner, lambda _seconds: None,
        )
        self.assertEqual(len(runs), 1)
        self.assertEqual(statuses, [])

    def test_invalid_sha_is_rejected_before_any_call(self):
        def runner(args, text, capture_output, timeout):
            raise AssertionError("gh was called")

        with self.assertRaises(ValueError):
            self.mod.fetch_snapshot("jnrahme/marsharbel", "abc", runner, lambda _seconds: None)


class Main(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.mod = load_module()

    def test_bad_sha_fails_before_polling(self):
        old = os.environ.copy()
        try:
            os.environ["CI_OK_REPO"] = "jnrahme/marsharbel"
            os.environ["CI_OK_SHA"] = "not-a-sha"
            os.environ["CI_OK_CHECKS"] = str(ROOT / "scripts/ci/required-checks.txt")
            self.assertEqual(self.mod.main(), 1)
        finally:
            os.environ.clear()
            os.environ.update(old)


def on_block(text):
    return text.split("\non:", 1)[1].split("\njobs:", 1)[0]


def job_ids(text):
    jobs = text.split("\njobs:", 1)[1]
    found = []
    for line in jobs.splitlines():
        if line.startswith("  ") and not line.startswith("   ") and line.rstrip().endswith(":"):
            found.append(line.strip()[:-1])
    return found


class Workflow(unittest.TestCase):
    text = (ROOT / ".github/workflows/ci-ok.yml").read_text(encoding="utf-8")

    def test_one_job_named_ci_ok_on_a_runner(self):
        self.assertEqual(job_ids(self.text), ["ci-ok"])
        self.assertIn("\n    name: ci-ok\n", self.text)
        self.assertIn("runs-on: ubuntu-24.04", self.text)
        self.assertNotIn("\n    container:", self.text)
        self.assertIn("timeout-minutes: 60", self.text)

    def test_triggers_and_cancel_only_pull_requests(self):
        block = on_block(self.text)
        self.assertIn("pull_request:", block)
        self.assertIn("\n  merge_group:\n", self.text)
        self.assertIn("types: [checks_requested]", block)
        self.assertIn("workflow_dispatch:", block)
        self.assertNotIn("paths:", block)
        self.assertIn("cancel-in-progress: ${{ github.event_name == 'pull_request' }}", self.text)
        self.assertNotIn("cancel-in-progress: true", self.text)

    def test_token_permissions_and_head_sha(self):
        perms = self.text.split("permissions:", 1)[1].split("jobs:", 1)[0]
        self.assertIn("checks: read", perms)
        self.assertIn("statuses: read", perms)
        self.assertIn("contents: read", perms)
        self.assertNotIn("write", perms)
        self.assertIn("GH_TOKEN: ${{ github.token }}", self.text)
        self.assertIn(
            "github.event.pull_request.head.sha || github.event.merge_group.head_sha || github.sha",
            self.text,
        )
        self.assertIn('CI_OK_POLL_SECONDS: "30"', self.text)
        self.assertIn("python3 -u scripts/ci/ci_ok.py", self.text)

    def test_autosync_does_not_dispatch_ci_ok_yet(self):
        # PR 1300 is editing autosync_open_prs.sh. Dispatching ci-ok.yml is a
        # follow-up on that file, not part of this change.
        autosync = (ROOT / "scripts/ci/autosync_open_prs.sh").read_text(encoding="utf-8")
        self.assertNotIn("ci-ok.yml", autosync)


if __name__ == "__main__":
    unittest.main()
