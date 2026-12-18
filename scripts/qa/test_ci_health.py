#!/usr/bin/env python3
"""CI health report: recorded fixtures, caps, and the flaky-test policy."""

import importlib.util
import io
import json
import os
import unittest
import zipfile
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FIXTURES = Path(__file__).resolve().parent / "fixtures" / "ci_health"
WORKFLOW = ROOT / ".github" / "workflows" / "ci-health.yml"
DOC = ROOT / "docs" / "ci" / "metrics.md"
NOW = datetime(2026, 12, 15, 16, 0, tzinfo=timezone.utc)


def load_health():
    path = ROOT / "scripts" / "ci" / "ci_health.py"
    spec = importlib.util.spec_from_file_location("ci_health", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def read_json(name):
    return json.loads((FIXTURES / name).read_text(encoding="utf-8"))


class FixtureClient:
    """Serves the recorded API fixtures. No network."""

    def __init__(self):
        self.repo = "jnrahme/marsharbel"
        self.request_count = 0
        self.calls = []
        self.workflows = read_json("workflows.json")["workflows"]
        self.runs = read_json("runs.json")
        self.jobs = read_json("jobs.json")
        self.pulls = read_json("pulls.json")
        self.action_required = read_json("action_required.json")["workflow_runs"]
        self.pr_runs = read_json("pr_runs.json")
        self.playwright = read_json("pw_results.json")

    def _call(self, name):
        self.request_count += 1
        self.calls.append(name)

    def list_workflows(self):
        self._call("workflows")
        return [item for item in self.workflows if item.get("state") == "active"]

    def list_runs(self, filename, per_page, max_pages, created=None):
        self._call(("runs", filename, per_page, max_pages, created))
        return list(self.runs[filename])

    def list_jobs(self, run_id):
        self._call(("jobs", run_id))
        return list(self.jobs.get(str(run_id), []))

    def list_pulls(self, max_pages, stop_before):
        self._call(("pulls", max_pages, stop_before.isoformat()))
        return list(self.pulls)

    def list_action_required(self, created, max_pages):
        self._call(("action_required", created, max_pages))
        return list(self.action_required)

    def list_pull_request_runs(self, sha):
        self._call(("sync", sha))
        return list(self.pr_runs.get(sha, []))

    def playwright_reports(self, run_id):
        self._call(("pw", run_id))
        report = self.playwright.get(str(run_id))
        return [report] if report else []


class Percentiles(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.health = load_health()

    def test_linear_p50_and_p90(self):
        # n=6, rank = 5 * p. p50 lands halfway between 1200 and 1300.
        # p90 lands halfway between 1400 and 2000.
        values = [2000, 1000, 1400, 1100, 1300, 1200]
        self.assertEqual(self.health.percentile(values, 50), 1250)
        self.assertEqual(self.health.percentile(values, 90), 1700)

    def test_empty_and_single(self):
        self.assertIsNone(self.health.percentile([], 50))
        self.assertEqual(self.health.percentile([42], 90), 42)

    def test_december_evening_utc_is_the_previous_et_day(self):
        moment = self.health.parse_time("2026-12-15T04:30:00Z")
        self.assertEqual(self.health.et_date(moment).isoformat(), "2026-12-14")

    def test_cancelled_runs_are_not_a_duration(self):
        run = {
            "status": "completed",
            "conclusion": "cancelled",
            "run_started_at": "2026-12-15T00:00:00Z",
            "updated_at": "2026-12-15T01:00:00Z",
        }
        self.assertIsNone(self.health.run_duration_seconds(run))

    def test_negative_queue_is_ignored(self):
        job = {
            "created_at": "2026-12-15T00:00:10Z",
            "started_at": "2026-12-15T00:00:00Z",
        }
        self.assertIsNone(self.health.job_queue_seconds(job))

    def test_shared_derived_is_not_a_shard_job(self):
        self.assertFalse(self.health.is_shard_job({"name": "qa-shared-derived"}))
        self.assertTrue(self.health.is_shard_job({"name": "qa-shard (0/8)"}))
        self.assertTrue(self.health.is_shard_job({"name": "browser-quality-shard (3)"}))


class Classification(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.health = load_health()

    def test_branch_classes(self):
        self.assertEqual(self.health.branch_class("promote/stage-to-main"), "promote")
        self.assertEqual(self.health.branch_class("bot/post-merge-regen"), "bot")
        self.assertEqual(self.health.branch_class("cursor/foo"), "feature")

    def test_bot_pull_requests(self):
        bot = {"user": {"login": "github-actions[bot]", "type": "Bot"}, "head": {"ref": "feature"}}
        promote = {"user": {"login": "jnrahme", "type": "User"}, "head": {"ref": "promote/stage-to-main"}}
        human = {"user": {"login": "jnrahme", "type": "User"}, "head": {"ref": "cursor/foo"}}
        self.assertTrue(self.health.is_bot_pr(bot))
        self.assertTrue(self.health.is_bot_pr(promote))
        self.assertFalse(self.health.is_bot_pr(human))

    def test_only_status_flaky_counts_and_nested_suites_count_once(self):
        report = read_json("pw_results.json")["9002"]
        found = list(self.health.iter_flaky_tests(report))
        self.assertEqual(len(found), 1)
        self.assertIn("travel-equivalence.spec.js", found[0]["id"])
        self.assertIn("small-phone", found[0]["id"])
        unexpected = {"suites": [{"specs": [{"title": "nope", "tests": [{"status": "unexpected", "projectName": "phone"}]}]}]}
        self.assertEqual(list(self.health.iter_flaky_tests(unexpected)), [])


class RecordedReport(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.health = load_health()
        cls.client = FixtureClient()
        cls.config = cls.health.config_from_env({
            "CI_HEALTH_N": "30",
            "CI_HEALTH_JOB_RUNS": "5",
            "CI_HEALTH_JOB_RUNS_LIGHT": "1",
            "CI_HEALTH_FLAKE_RUNS": "3",
            "CI_HEALTH_MAX_REQUESTS": "160",
            "CI_HEALTH_FULL_DAYS": "3",
            "CI_HEALTH_SYNC_SAMPLE": "8",
            "CI_HEALTH_ACTION_REQUIRED_CAP": "200",
        })
        saved = os.environ.get("GITHUB_RUN_ID")
        os.environ["GITHUB_RUN_ID"] = "123456"
        try:
            cls.report = cls.health.collect(cls.client, cls.config, now=NOW)
        finally:
            if saved is None:
                os.environ.pop("GITHUB_RUN_ID", None)
            else:
                os.environ["GITHUB_RUN_ID"] = saved
        cls.markdown = cls.health.render_markdown(cls.report)

    def test_headline_matches_the_recorded_window(self):
        self.assertEqual(self.report["headline"], [
            "Merges/day (3 full ET days): mean 1.67, median 2.00 (today 2026-12-15 partial: 2)",
            "Opened → merged (7d, non-bot, n=6): p50 2.00 h, p90 5.00 h",
            "Last sync → merged (n=6): p50 35 min, p90 55 min",
            "Stage deploys/day (3 full ET days): mean 0.67 (today partial: 0)",
            "Lead time merge → verify-deployment: p50 2000 s, p90 2800 s (n=2)",
            "Change-failure proxy: 33.3% (1 failed / 3 finished)",
            "Browser quality slowest-shard queue: p50 450 s, max 500 s (n=2)",
            "Browser quality duration (pull_request): p50 1250 s, p90 1700 s (n=6, failures 1, runs 9006..9001)",
            "Flaky tests: 2 (red lines: 1; scanned 3 runs, policy 3 of 50)",
            "action_required: promote 3, bot 2, feature 1 (n=6, cap 200)",
        ])

    def test_dispatch_gate_queue_is_not_the_slowest_shard(self):
        quality = next(row for row in self.report["job_queue"] if row["path"].endswith("quality.yml"))
        self.assertEqual(quality["p50"], 150)
        self.assertEqual(quality["p90"], 430)
        self.assertEqual(quality["n_runs"], 5)
        shard = next(row for row in self.report["slowest_shard_queue"] if row["path"].endswith("quality.yml"))
        self.assertEqual(shard["p50"], 450)
        self.assertEqual(shard["max"], 500)

    def test_utc_boundary_merge_lands_on_the_et_day(self):
        counts = {day["date"]: day["count"] for day in self.report["merges"]["days"]}
        self.assertEqual(counts["2026-12-12"], 1)
        self.assertEqual(counts["2026-12-13"], 2)
        self.assertEqual(counts["2026-12-14"], 2)
        self.assertEqual(self.report["merges"]["today_count"], 2)

    def test_red_line_is_three_flakes_and_one_flake_is_only_listed(self):
        red = [row for row in self.report["flakes"]["tests"] if row["red"]]
        plain = [row for row in self.report["flakes"]["tests"] if not row["red"]]
        self.assertEqual(len(red), 1)
        self.assertEqual(red[0]["runs"], 3)
        self.assertIn("travel-equivalence.spec.js", red[0]["id"])
        self.assertEqual(len(plain), 1)
        self.assertEqual(plain[0]["runs"], 1)
        self.assertIn("lucy-story.spec.js", plain[0]["id"])
        self.assertIn("| RED |", self.markdown)
        self.assertIn("never auto-skipped", self.markdown)
        lucy = next(line for line in self.markdown.splitlines() if "lucy-story.spec.js" in line)
        self.assertNotIn("RED", lucy)

    def test_qa_step_regression_needs_the_ratio_and_sixty_seconds(self):
        names = [row["step"] for row in self.report["qa_step_regressions"]]
        self.assertEqual(names, ["Run QA suite shard"])
        row = self.report["qa_step_regressions"][0]
        self.assertEqual(row["latest"], 200)
        self.assertEqual(row["median"], 100)
        self.assertEqual(row["samples"], 4)

    def test_sync_skips_heads_with_no_pull_request_run(self):
        now = NOW
        missing = {
            "number": 1,
            "created_at": "2026-12-15T12:00:00Z",
            "merged_at": "2026-12-15T14:00:00Z",
            "user": {"login": "jnrahme", "type": "User"},
            "head": {"ref": "feature-a", "sha": "nosync"},
            "base": {"ref": "stage"},
        }
        present = {
            "number": 2,
            "created_at": "2026-12-15T10:00:00Z",
            "merged_at": "2026-12-15T13:00:00Z",
            "user": {"login": "jnrahme", "type": "User"},
            "head": {"ref": "feature-b", "sha": "hassync"},
            "base": {"ref": "stage"},
        }
        seen = []

        def lookup(sha):
            seen.append(sha)
            if sha == "nosync":
                return []
            return [{"event": "pull_request", "created_at": "2026-12-15T12:30:00Z"}]

        pairs = self.health.take_sync_pairs(
            self.health.sync_candidates([missing, present], now, 7),
            1,
            lookup,
        )
        self.assertEqual(seen, ["nosync", "hassync"])
        self.assertEqual(len(pairs), 1)
        self.assertEqual(pairs[0][1].isoformat(), "2026-12-15T12:30:00+00:00")

    def test_sync_ignores_a_pull_request_run_created_after_the_merge(self):
        merged = self.health.parse_time("2026-12-15T14:00:00Z")
        runs = [
            {"created_at": "2026-12-15T13:40:00Z"},
            {"created_at": "2026-12-15T14:00:05Z"},
        ]
        self.assertEqual(
            self.health._latest_sync(runs, before=merged).isoformat(),
            "2026-12-15T13:40:00+00:00",
        )

    def test_historical_workflows_are_not_measured(self):
        class Two(FixtureClient):
            def list_workflows(self):
                self._call("workflows")
                return [
                    {"name": "QA", "path": ".github/workflows/qa.yml", "state": "active"},
                    {"name": "Old battery", "path": ".github/workflows/old-battery.yml", "state": "active"},
                ]

        config = dict(self.config)
        config["workflow_paths"] = frozenset({".github/workflows/qa.yml"})
        config["job_runs_heavy"] = 0
        config["job_runs_light"] = 0
        config["flake_runs"] = 0
        config["sync_sample"] = 0
        report = self.health.collect(Two(), config, now=NOW)
        paths = {row["path"] for row in report["durations"]}
        self.assertIn(".github/workflows/qa.yml", paths)
        self.assertNotIn(".github/workflows/old-battery.yml", paths)

    def test_sampling_stays_inside_the_caps(self):
        run_calls = [call for call in self.client.calls if isinstance(call, tuple) and call[0] == "runs"]
        by_file = {call[1]: call for call in run_calls}
        self.assertEqual(by_file["qa.yml"][2:], (30, 1, None))
        self.assertEqual(by_file["quality.yml"][3], 1)
        self.assertEqual(by_file["deploy-stage.yml"][2], 100)
        self.assertEqual(by_file["deploy-stage.yml"][3], 4)
        self.assertTrue(by_file["deploy-stage.yml"][4].startswith(">="))
        synced = [call[1] for call in self.client.calls if isinstance(call, tuple) and call[0] == "sync"]
        self.assertNotIn("botsha", synced)
        self.assertEqual(len(synced), 6)
        pw = [call[1] for call in self.client.calls if isinstance(call, tuple) and call[0] == "pw"]
        self.assertEqual(pw, [9001, 9002, 9003])
        self.assertLess(self.client.request_count, 40)
        self.assertFalse(self.report["partial"])
        self.assertEqual(self.report["actions_run_id"], "123456")

    def test_budget_keeps_the_rows_already_collected(self):
        class Stopping(FixtureClient):
            def list_pulls(self, max_pages, stop_before):
                raise self.health.BudgetExceeded("cap")

        stopping = Stopping()
        stopping.health = self.health
        report = self.health.collect(stopping, self.config, now=NOW)
        self.assertTrue(report["partial"])
        self.assertTrue(any(row["path"].endswith("quality.yml") for row in report["durations"]))
        self.assertEqual(report["merges"]["today_count"], 0)


class ClientBudget(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.health = load_health()

    def _client(self, transport, max_requests=10, deadline=30, clock=None):
        return self.health.GitHubClient(
            token="test-token",
            repo="jnrahme/marsharbel",
            max_requests=max_requests,
            deadline_seconds=deadline,
            transport=transport,
            clock=clock,
            sleep=lambda _seconds: None,
        )

    def test_recorded_workflow_list_and_auth_header(self):
        body = (FIXTURES / "workflows.json").read_bytes()
        seen = []

        def transport(url, headers):
            seen.append((url, headers.get("Authorization")))
            return 200, {}, body

        client = self._client(transport)
        names = [item["name"] for item in client.list_workflows()]
        self.assertIn("Browser quality", names)
        self.assertNotIn("Disabled example", names)
        self.assertIn("/repos/jnrahme/marsharbel/actions/workflows", seen[0][0])
        self.assertEqual(seen[0][1], "Bearer test-token")

    def test_artifact_redirect_drops_authorization(self):
        archive = io.BytesIO()
        with zipfile.ZipFile(archive, "w") as handle:
            handle.writestr("nested/pw-results.json", json.dumps(read_json("pw_results.json")["9001"]))
            handle.writestr("note.txt", "ignore")
        blob = archive.getvalue()
        seen = []

        def transport(url, headers):
            seen.append((url, headers.get("Authorization")))
            if url.endswith("/artifacts?per_page=100"):
                payload = {"artifacts": [
                    {"name": "other", "expired": False, "archive_download_url": "https://api.github.com/skip"},
                    {"name": "pw-spec-timings-1", "expired": True, "archive_download_url": "https://api.github.com/expired"},
                    {
                        "name": "pw-spec-timings-2",
                        "expired": False,
                        "archive_download_url": "https://api.github.com/repos/jnrahme/marsharbel/actions/artifacts/5/zip",
                    },
                ]}
                return 200, {}, json.dumps(payload).encode()
            if url.endswith("/zip"):
                return 302, {"Location": "https://objects.example/blob"}, b""
            if url == "https://objects.example/blob":
                return 200, {}, blob
            raise AssertionError(url)

        client = self._client(transport)
        reports = client.playwright_reports(49573413827)
        found = list(self.health.iter_flaky_tests(reports[0]))
        self.assertEqual(len(found), 1)
        self.assertEqual(seen[1][1], "Bearer test-token")
        self.assertIsNone(seen[2][1])
        self.assertTrue(seen[2][0].startswith("https://objects.example/"))

    def test_request_cap_and_clock_and_retry(self):
        def ok(url, headers):
            return 200, {}, b'{"workflows":[]}'

        capped = self._client(ok, max_requests=1)
        self.assertEqual(capped.list_workflows(), [])
        with self.assertRaises(self.health.BudgetExceeded):
            capped.list_workflows()

        ticks = iter([0, 100])

        def clock():
            return next(ticks)

        expired = self._client(ok, clock=clock, deadline=30)
        with self.assertRaises(self.health.BudgetExceeded):
            expired.list_workflows()

        attempts = {"n": 0}

        def flaky(url, headers):
            attempts["n"] += 1
            if attempts["n"] == 1:
                return 503, {}, b"unavailable"
            return 200, {}, b'{"workflows":[]}'

        retried = self._client(flaky)
        self.assertEqual(retried.list_workflows(), [])
        self.assertEqual(attempts["n"], 2)

    def test_bad_zip_is_empty(self):
        self.assertEqual(self.health.load_pw_results_from_zip(b"not a zip"), [])


class CapsAndPolicy(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.health = load_health()

    def test_env_caps_cannot_exceed_the_hard_limits(self):
        config = self.health.config_from_env({
            "CI_HEALTH_N": "999",
            "CI_HEALTH_JOB_RUNS": "99",
            "CI_HEALTH_FLAKE_RUNS": "0",
            "CI_HEALTH_MAX_REQUESTS": "9999",
        })
        self.assertEqual(config["n_runs"], 50)
        self.assertEqual(config["job_runs_heavy"], 15)
        self.assertEqual(config["flake_runs"], 0)
        self.assertEqual(config["max_requests"], 250)
        self.assertEqual(self.health.config_from_env({"CI_HEALTH_N": "0"})["n_runs"], 1)

    def test_module_stays_on_the_standard_library(self):
        text = (ROOT / "scripts" / "ci" / "ci_health.py").read_text(encoding="utf-8")
        self.assertNotIn("import requests", text)
        self.assertNotIn("import subprocess", text)
        self.assertNotIn("urllib3", text)

    def test_workflow_is_not_a_pull_request_check(self):
        text = WORKFLOW.read_text(encoding="utf-8")
        self.assertNotIn("pull_request:", text)
        self.assertIn("schedule:", text)
        self.assertIn("workflow_dispatch:", text)
        self.assertIn("cron: '17 * * * *'", text)
        self.assertIn("actions: read", text)
        self.assertIn("contents: read", text)
        self.assertIn("pull-requests: read", text)
        self.assertNotIn("actions: write", text)
        self.assertNotIn("contents: write", text)
        self.assertIn("group: ci-health", text)
        self.assertIn("cancel-in-progress: false", text)
        self.assertIn("timeout-minutes: 10", text)
        self.assertIn("CI_HEALTH_MAX_REQUESTS: \"160\"", text)
        self.assertIn("python3 -m unittest discover -s scripts/qa -p test_ci_health.py", text)
        self.assertIn("python3 scripts/ci/ci_health.py", text)
        self.assertIn("name: ci-health-report", text)

    def test_metrics_doc_states_the_flaky_policy(self):
        text = DOC.read_text(encoding="utf-8")
        self.assertIn("America/New_York", text)
        self.assertIn("never auto-skipped", text)
        self.assertIn("3 or more of", text)
        self.assertIn("the last 50", text)
        self.assertIn("explicit pull request", text)
        self.assertIn("expiry", text)
        self.assertIn("49573413827", text)
        self.assertNotIn("test.skip", text.replace("does not add `test.skip`", ""))


if __name__ == "__main__":
    unittest.main()
