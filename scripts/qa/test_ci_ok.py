#!/usr/bin/env python3
"""ci-ok waits for the configured contexts and does not treat a skip as success.

The decision is pure. These tests feed it check-run fixtures and also lock
the workflow text: the eval job does not use the ci-ok check name, the
pull_request run settles the status itself, and a failed or still-open
required check is published as failure.
"""

import importlib.util
import json
import os
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SHA = "a" * 40
REQUIRED = ["qa", "browser-quality", "dead-code", "fast-gates"]


def load_module():
    path = ROOT / "scripts/ci/ci_ok.py"
    spec = importlib.util.spec_from_file_location("ci_ok", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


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
        check("fast-gates", "completed", "success", run_id=4),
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
        for name in ("ci-ok", "ci-ok-eval"):
            with self.assertRaises(ValueError):
                self.mod.load_required("qa\n%s\n" % name)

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
        self.assertEqual([item[1] for item in reasons], ["success", "success", "success", "success"])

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
            check("fast-gates", "completed", "success", run_id=5),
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
            check("fast-gates", "completed", "success", run_id=4),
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


class EvaluateOnce(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.mod = load_module()

    def test_status_states(self):
        success, success_text = self.mod.commit_status("success", [])
        self.assertEqual((success, success_text), ("success", "All required checks succeeded"))
        pending, pending_text = self.mod.commit_status(
            "pending",
            [("qa", "pending", "missing"), ("browser-quality", "success", "check success")],
        )
        self.assertEqual(pending, "pending")
        self.assertIn("qa", pending_text)
        self.assertNotIn("browser-quality", pending_text)
        for detail in ("failure", "cancelled", "timed_out"):
            state, text = self.mod.commit_status("failure", [("qa", "failure", detail)])
            self.assertEqual(state, "failure", detail)
            self.assertIn(detail, text)
            self.assertLessEqual(len(text), 140)

    def test_description_is_capped_at_140_characters(self):
        reasons = [("check-%s" % index, "failure", "cancelled") for index in range(20)]
        state, text = self.mod.commit_status("failure", reasons)
        self.assertEqual(state, "failure")
        self.assertLessEqual(len(text), 140)

    def test_success_reads_once_and_posts_once(self):
        fetches = []
        posts = []

        def fetch():
            fetches.append(1)
            return succeeded(), []

        def post(state, description):
            posts.append((state, description))

        code = self.mod.evaluate_once(REQUIRED, fetch, post)
        self.assertEqual(code, 0)
        self.assertEqual(fetches, [1])
        self.assertEqual(posts, [("success", "All required checks succeeded")])

    def test_pending_and_terminal_failure_publish_and_exit_zero(self):
        posts = []

        def post(state, description):
            posts.append((state, description))

        code = self.mod.evaluate_once(REQUIRED, lambda: (succeeded()[:2], []), post)
        self.assertEqual(code, 0)
        self.assertEqual(posts[0][0], "pending")
        runs = succeeded()
        runs[0] = check("qa", "completed", "timed_out", run_id=8)
        code = self.mod.evaluate_once(REQUIRED, lambda: (runs, []), post)
        self.assertEqual(code, 0)
        self.assertEqual(posts[1][0], "failure")
        self.assertIn("timed_out", posts[1][1])
        runs[0] = check("qa", "completed", "cancelled", run_id=9)
        self.mod.evaluate_once(REQUIRED, lambda: (runs, []), post)
        self.assertIn("cancelled", posts[2][1])

    def test_a_lookup_error_does_not_publish_success(self):
        def fetch():
            raise RuntimeError("boom")

        def post(state, description):
            raise AssertionError("published %s %s" % (state, description))

        self.assertEqual(self.mod.run_evaluation(REQUIRED, fetch, post), 1)

    def test_own_status_cannot_satisfy_missing_checks(self):
        posts = []

        def fetch():
            return [], [status("ci-ok", "success")]

        code = self.mod.evaluate_once(
            REQUIRED, fetch, lambda state, description: posts.append(state),
        )
        self.assertEqual(code, 0)
        self.assertEqual(posts, ["pending"])

    def test_post_uses_the_statuses_api_and_the_ci_ok_context(self):
        calls = []

        def runner(args, text, capture_output, timeout, input):
            calls.append((args, input))
            return subprocess.CompletedProcess(args, 0, stdout="{}", stderr="")

        self.mod.post_status(
            "jnrahme/marsharbel", SHA, "pending", "Waiting for qa", runner, lambda _seconds: None,
        )
        args, body = calls[0]
        self.assertEqual(args[:4], ["gh", "api", "--method", "POST"])
        self.assertIn("/statuses/%s" % SHA, args[4])
        payload = json.loads(body)
        self.assertEqual(payload["context"], "ci-ok")
        self.assertEqual(payload["state"], "pending")
        self.assertLessEqual(len(payload["description"]), 140)
        self.assertNotIn("target_url", payload)

    def test_post_includes_the_run_url_when_one_is_given(self):
        calls = []

        def runner(args, text, capture_output, timeout, input):
            calls.append(input)
            return subprocess.CompletedProcess(args, 0, stdout="{}", stderr="")

        target = "https://github.com/jnrahme/marsharbel/actions/runs/49639196727"
        self.mod.post_status(
            "jnrahme/marsharbel",
            SHA,
            "success",
            "All required checks succeeded",
            runner,
            lambda _seconds: None,
            target_url=target,
        )
        self.assertEqual(json.loads(calls[0])["target_url"], target)

    def test_post_rejects_a_state_commit_statuses_cannot_hold(self):
        def runner(args, text, capture_output, timeout, input):
            raise AssertionError("gh was called")

        with self.assertRaises(ValueError):
            self.mod.post_status(
                "jnrahme/marsharbel", SHA, "cancelled", "nope", runner, lambda _seconds: None,
            )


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

    def _with_env(self, values):
        old = os.environ.copy()
        try:
            for key in ("CI_OK_EVENT", "CI_OK_HEAD_REPO", "CI_OK_REPO", "CI_OK_SHA", "CI_OK_CHECKS"):
                os.environ.pop(key, None)
            os.environ.update(values)
            return self.mod.main()
        finally:
            os.environ.clear()
            os.environ.update(old)

    def test_bad_target_url_fails_before_publishing(self):
        code = self._with_env({
            "CI_OK_REPO": "jnrahme/marsharbel",
            "CI_OK_SHA": SHA,
            "CI_OK_CHECKS": str(ROOT / "scripts/ci/required-checks.txt"),
            "CI_OK_TARGET_URL": "http://insecure.example/run",
        })
        self.assertEqual(code, 1)

    def test_bad_sha_fails_before_publishing(self):
        code = self._with_env({
            "CI_OK_REPO": "jnrahme/marsharbel",
            "CI_OK_SHA": "not-a-sha",
            "CI_OK_CHECKS": str(ROOT / "scripts/ci/required-checks.txt"),
        })
        self.assertEqual(code, 1)

    def test_workflow_run_from_a_fork_does_not_publish(self):
        # A bad SHA would fail closed if the fork guard did not return first.
        code = self._with_env({
            "CI_OK_EVENT": "workflow_run",
            "CI_OK_HEAD_REPO": "someone/fork",
            "CI_OK_REPO": "jnrahme/marsharbel",
            "CI_OK_SHA": "not-a-sha",
            "CI_OK_CHECKS": str(ROOT / "scripts/ci/required-checks.txt"),
        })
        self.assertEqual(code, 0)

    def test_workflow_run_from_this_repo_still_validates_the_sha(self):
        code = self._with_env({
            "CI_OK_EVENT": "workflow_run",
            "CI_OK_HEAD_REPO": "jnrahme/marsharbel",
            "CI_OK_REPO": "jnrahme/marsharbel",
            "CI_OK_SHA": "not-a-sha",
            "CI_OK_CHECKS": str(ROOT / "scripts/ci/required-checks.txt"),
        })
        self.assertEqual(code, 1)


def on_block(text):
    return text.split("\non:", 1)[1].split("\njobs:", 1)[0]


def job_ids(text):
    jobs = text.split("\njobs:", 1)[1]
    found = []
    for line in jobs.splitlines():
        if line.startswith("  ") and not line.startswith("   ") and line.rstrip().endswith(":"):
            found.append(line.strip()[:-1])
    return found


def workflow_display_name(path):
    for line in path.read_text(encoding="utf-8").splitlines():
        if line.startswith("name:"):
            return line.split(":", 1)[1].strip()
    raise AssertionError("no name in %s" % path)


class ManualClock:
    def __init__(self):
        self.now = 0
        self.slept = []

    def __call__(self):
        return self.now

    def sleep(self, seconds):
        self.slept.append(seconds)
        self.now += seconds


class Settle(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.mod = load_module()

    def settle(self, fetch, deadline, interval=30):
        posts = []
        clock = ManualClock()
        code = self.mod.evaluate_until_settled(
            REQUIRED,
            fetch,
            lambda state, description: posts.append((state, description)),
            clock.sleep,
            clock,
            deadline,
            interval,
        )
        return code, posts, clock

    def test_pending_then_success_posts_success_last(self):
        snapshots = [(succeeded()[:2], []), (succeeded(), [])]

        def fetch():
            return snapshots.pop(0)

        code, posts, clock = self.settle(fetch, 100)
        self.assertEqual(code, 0)
        self.assertEqual([item[0] for item in posts], ["pending", "success"])
        self.assertEqual(posts[-1][1], "All required checks succeeded")
        self.assertEqual(clock.slept, [30])

    def test_a_failed_required_check_posts_failure_without_waiting(self):
        runs = succeeded()
        runs[0] = check("qa", "completed", "failure", run_id=8)
        runs[1] = check("browser-quality", "in_progress", None, run_id=9)
        code, posts, clock = self.settle(lambda: (runs, []), 5400)
        self.assertEqual(code, 0)
        self.assertEqual(len(posts), 1)
        self.assertEqual(posts[0][0], "failure")
        self.assertIn("qa", posts[0][1])
        self.assertIn("failure", posts[0][1])
        self.assertEqual(clock.slept, [])

    def test_skipped_without_a_gate_fails_closed_without_waiting(self):
        runs = succeeded()
        runs[0] = check("qa", "completed", "skipped", run_id=5, suite=77)
        code, posts, clock = self.settle(lambda: (runs, []), 5400)
        self.assertEqual(code, 0)
        self.assertEqual(posts[0][0], "failure")
        self.assertIn("skipped without gate success", posts[0][1])
        self.assertEqual(clock.slept, [])

    def test_deadline_with_a_pending_check_posts_failure(self):
        code, posts, clock = self.settle(lambda: (succeeded()[:1], []), 0)
        self.assertEqual(code, 0)
        self.assertEqual(len(posts), 1)
        self.assertEqual(posts[0][0], "failure")
        self.assertIn("timed out", posts[0][1])
        self.assertNotEqual(posts[0][0], "success")
        self.assertEqual(clock.slept, [])

    def test_keeps_waiting_until_the_deadline_then_fails_closed(self):
        code, posts, clock = self.settle(lambda: (succeeded()[:1], []), 50)
        self.assertEqual(code, 0)
        self.assertEqual([item[0] for item in posts], ["pending", "failure"])
        self.assertIn("timed out", posts[1][1])
        self.assertEqual(clock.slept, [30, 20])

    def test_a_transient_read_error_is_retried(self):
        calls = {"n": 0}

        def fetch():
            calls["n"] += 1
            if calls["n"] == 1:
                raise RuntimeError("boom")
            return succeeded(), []

        code, posts, clock = self.settle(fetch, 100)
        self.assertEqual(code, 0)
        self.assertEqual(posts[0][0], "success")
        self.assertEqual(clock.slept, [30])

    def test_read_errors_do_not_post_success_and_fail_closed_at_the_deadline(self):
        def fetch():
            raise RuntimeError("boom")

        code, posts, clock = self.settle(fetch, 30)
        self.assertEqual(code, 0)
        self.assertEqual(posts, [("failure", "Timed out reading required checks")])
        self.assertEqual(clock.slept, [30])

    def test_an_in_progress_eval_job_does_not_keep_the_gate_pending(self):
        runs = succeeded() + [check("ci-ok-eval", "in_progress", None, run_id=99)]
        code, posts, clock = self.settle(lambda: (runs, []), 5400)
        self.assertEqual(code, 0)
        self.assertEqual(posts[0][0], "success")
        self.assertEqual(clock.slept, [])

    def test_a_negative_deadline_is_rejected(self):
        with self.assertRaises(ValueError):
            self.mod.evaluate_until_settled(
                REQUIRED,
                lambda: (succeeded(), []),
                lambda state, description: None,
                lambda seconds: None,
                lambda: 0,
                -1,
                30,
            )


class Workflow(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.mod = load_module()

    text = (ROOT / ".github/workflows/ci-ok.yml").read_text(encoding="utf-8")

    def test_eval_job_does_not_use_the_ci_ok_check_name(self):
        self.assertEqual(job_ids(self.text), ["ci-ok-eval"])
        self.assertIn("\n    name: ci-ok-eval\n", self.text)
        self.assertNotIn("\n    name: ci-ok\n", self.text)
        self.assertNotIn("\n  ci-ok:\n", self.text)
        self.assertIn("runs-on: ubuntu-24.04", self.text)
        self.assertNotIn("\n    container:", self.text)
        self.assertNotIn("timeout-minutes: 5\n", self.text)

    def test_pull_request_run_settles_the_status_itself(self):
        # workflow_run is loaded from the default branch (main), so this
        # pull_request job has to wait and post the terminal status. The
        # script deadline ends before the runner is killed, and a still-open
        # required check at that deadline is failure.
        source = (ROOT / "scripts/ci/ci_ok.py").read_text(encoding="utf-8")
        self.assertIn("def evaluate_until_settled", source)
        self.assertIn(
            'CI_OK_DEADLINE_SECONDS: "%d"' % self.mod.DEFAULT_DEADLINE_SECONDS,
            self.text,
        )
        self.assertIn(
            'CI_OK_INTERVAL_SECONDS: "%d"' % self.mod.DEFAULT_INTERVAL_SECONDS,
            self.text,
        )
        self.assertIn("timeout-minutes: 100\n", self.text)
        self.assertGreater(100 * 60, self.mod.DEFAULT_DEADLINE_SECONDS)
        self.assertIn("CI_OK_TARGET_URL:", self.text)
        self.assertIn("python3 -u scripts/ci/ci_ok.py", self.text)
        block = on_block(self.text)
        self.assertIn("pull_request:", block)

    def test_triggers_include_workflow_run_for_the_producing_workflows(self):
        block = on_block(self.text)
        self.assertIn("pull_request:", block)
        self.assertIn("\n  merge_group:\n", self.text)
        self.assertIn("types: [checks_requested]", block)
        self.assertIn("workflow_dispatch:", block)
        self.assertIn("workflow_run:", block)
        self.assertIn("types: [completed]", block)
        self.assertNotIn("paths:", block)
        names = [
            workflow_display_name(ROOT / ".github/workflows" / filename)
            for filename in ("qa.yml", "quality.yml", "dead-code-check.yml", "fast-gates.yml")
        ]
        self.assertEqual(names, ["QA", "Browser quality", "Dead Code Check", "Fast gates"])
        for name in names:
            self.assertIn('"%s"' % name, block)
        self.assertIn("github.event.workflow_run.head_sha", self.text)
        self.assertIn(
            "github.event.workflow_run.head_repository.full_name == github.repository",
            self.text,
        )
        # Same SHA, newer pass wins. The group is not github.sha, which on
        # workflow_run is the default branch.
        self.assertIn("cancel-in-progress: true", self.text)
        self.assertIn(
            "ci-ok-${{ github.event.workflow_run.head_sha || github.event.pull_request.head.sha || github.event.merge_group.head_sha || github.sha }}",
            self.text,
        )

    def test_statuses_write_is_only_on_the_job(self):
        workflow_perms = self.text.split("permissions:", 1)[1].split("jobs:", 1)[0]
        self.assertIn("checks: read", workflow_perms)
        self.assertIn("contents: read", workflow_perms)
        self.assertNotIn("write", workflow_perms)
        self.assertNotIn("statuses:", workflow_perms)
        job = self.text.split("\n  ci-ok-eval:", 1)[1]
        self.assertIn("statuses: write", job)
        self.assertIn("checks: read", job)
        self.assertIn("contents: read", job)
        self.assertIn("GH_TOKEN: ${{ github.token }}", job)
        self.assertIn("python3 -u scripts/ci/ci_ok.py", job)
        uses = [line.strip() for line in self.text.splitlines() if line.strip().startswith("uses:")]
        self.assertEqual(
            uses,
            ["uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4.4.0"],
        )
        self.assertIn("persist-credentials: false", self.text)

    def test_autosync_does_not_dispatch_ci_ok_yet(self):
        # PR 1300 is editing autosync_open_prs.sh. Dispatching ci-ok.yml is a
        # follow-up on that file, not part of this change.
        autosync = (ROOT / "scripts/ci/autosync_open_prs.sh").read_text(encoding="utf-8")
        self.assertNotIn("ci-ok.yml", autosync)


if __name__ == "__main__":
    unittest.main()
