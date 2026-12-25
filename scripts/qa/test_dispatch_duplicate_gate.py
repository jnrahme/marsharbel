#!/usr/bin/env python3
"""Dispatch dedupe: skip a duplicate workflow_dispatch, still run the sole one.

A skipped GitHub Actions job counts as success for a required check. These
tests lock the decision and the required-check finish script so a dispatch
cannot go green over an in-progress or failed pull_request run, and cannot
skip the suite when that run does not exist.
"""

import importlib.util
import json
import subprocess
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SHA = "a" * 40


def job_body(text, job_id):
    lines = text.splitlines()
    start = lines.index("  %s:" % job_id)
    body = []
    for line in lines[start + 1:]:
        if line.startswith("  ") and not line.startswith("   ") and line.rstrip().endswith(":"):
            break
        body.append(line)
    return body


def load_gate():
    path = ROOT / "scripts/ci/dispatch_duplicate_gate.py"
    spec = importlib.util.spec_from_file_location("dispatch_duplicate_gate", path)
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


def pr_run(run_id, status, conclusion, created_at="2026-12-09T00:00:00Z", event="pull_request"):
    return {
        "id": run_id,
        "event": event,
        "status": status,
        "conclusion": conclusion,
        "created_at": created_at,
    }


class CoveringMode(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.gate = load_gate()

    def mode(self, runs):
        return self.gate.covering_mode(runs)[0]

    def test_success_is_a_duplicate(self):
        runs = [pr_run(48412429275, "completed", "success")]
        mode, covered = self.gate.covering_mode(runs)
        self.assertEqual(mode, "skip-success")
        self.assertEqual(covered, "48412429275")

    def test_in_progress_waits_even_if_an_older_run_succeeded(self):
        runs = [
            pr_run(1, "completed", "success", "2026-12-09T00:00:00Z"),
            pr_run(2, "in_progress", None, "2026-12-09T00:01:00Z"),
        ]
        mode, covered = self.gate.covering_mode(runs)
        self.assertEqual(mode, "wait")
        self.assertEqual(covered, "2")

    def test_queued_and_waiting_are_in_progress(self):
        self.assertEqual(self.mode([pr_run(3, "queued", None)]), "wait")
        self.assertEqual(self.mode([pr_run(4, "waiting", None)]), "wait")
        self.assertEqual(self.mode([pr_run(5, "pending", None)]), "wait")
        self.assertEqual(self.mode([pr_run(6, "requested", None)]), "wait")

    def test_latest_failure_is_not_success(self):
        runs = [
            pr_run(1, "completed", "success", "2026-12-09T00:00:00Z"),
            pr_run(2, "completed", "failure", "2026-12-09T00:05:00Z"),
        ]
        mode, covered = self.gate.covering_mode(runs)
        self.assertEqual(mode, "skip-failure")
        self.assertEqual(covered, "2")

    def test_latest_success_covers_an_older_failure(self):
        runs = [
            pr_run(1, "completed", "failure", "2026-12-09T00:00:00Z"),
            pr_run(2, "completed", "success", "2026-12-09T00:05:00Z"),
        ]
        self.assertEqual(self.gate.covering_mode(runs), ("skip-success", "2"))

    def test_timed_out_is_a_failure(self):
        self.assertEqual(self.mode([pr_run(8, "completed", "timed_out")]), "skip-failure")

    def test_cancelled_startup_and_action_required_do_not_cover(self):
        # action_required has been observed completed with zero jobs. Those
        # runs must not suppress the only suite that will actually execute.
        for conclusion in ("cancelled", "startup_failure", "action_required", "neutral", "skipped", "stale"):
            self.assertEqual(
                self.mode([pr_run(9, "completed", conclusion)]),
                "run",
                conclusion,
            )

    def test_workflow_dispatch_runs_are_not_coverage(self):
        runs = [pr_run(10, "completed", "success", event="workflow_dispatch")]
        self.assertEqual(self.mode(runs), "run")

    def test_no_runs_means_run(self):
        self.assertEqual(self.gate.covering_mode([]), ("run", ""))


class Resolve(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.gate = load_gate()

    def resolve(self, event, fetches, grace=45, max_wait=3300, poll=10):
        clock = Clock()
        pending = list(fetches)

        def fetch():
            if not pending:
                raise AssertionError("fetch called more times than scripted")
            return pending.pop(0)

        mode, covered = self.gate.resolve(
            event, fetch, clock.sleep, clock.monotonic,
            grace_seconds=grace, max_wait_seconds=max_wait, poll_seconds=poll,
        )
        return mode, covered, clock.now, pending

    def test_push_pull_request_and_merge_group_never_consult_the_api(self):
        def fetch():
            raise AssertionError("push/pull_request/merge_group must not list runs")

        for event in ("push", "pull_request", "merge_group"):
            mode, covered = self.gate.resolve(event, fetch, lambda _s: None, lambda: 0)
            self.assertEqual((mode, covered), ("run", ""))

    def test_duplicate_success_skips_without_waiting(self):
        mode, covered, elapsed, left = self.resolve(
            "workflow_dispatch",
            [[pr_run(48412429275, "completed", "success")]],
        )
        self.assertEqual((mode, covered, elapsed, left), ("skip-success", "48412429275", 0.0, []))

    def test_sole_dispatch_runs_after_the_grace_window(self):
        # No pull_request run appears. This is the GITHUB_TOKEN autosync push.
        mode, covered, elapsed, left = self.resolve(
            "workflow_dispatch",
            [[], [], [], []],
            grace=25,
            poll=10,
        )
        self.assertEqual(mode, "run")
        self.assertEqual(covered, "")
        self.assertGreaterEqual(elapsed, 25)
        self.assertEqual(left, [])

    def test_pull_request_run_that_appears_during_grace_is_a_duplicate(self):
        success = [pr_run(42, "completed", "success")]
        mode, covered, _elapsed, left = self.resolve(
            "workflow_dispatch",
            [[], [], success],
            grace=45,
            poll=10,
        )
        self.assertEqual((mode, covered, left), ("skip-success", "42", []))

    def test_in_progress_then_success_skips_after_the_run_finishes(self):
        active = [pr_run(7, "in_progress", None)]
        done = [pr_run(7, "completed", "success")]
        mode, covered, elapsed, left = self.resolve(
            "workflow_dispatch",
            [active, active, done],
            poll=15,
        )
        self.assertEqual((mode, covered, left), ("skip-success", "7", []))
        self.assertGreater(elapsed, 0)

    def test_in_progress_then_failure_does_not_report_success(self):
        active = [pr_run(7, "queued", None)]
        failed = [pr_run(7, "completed", "failure")]
        mode, covered, _elapsed, left = self.resolve(
            "workflow_dispatch",
            [active, failed],
            poll=10,
        )
        self.assertEqual((mode, covered, left), ("skip-failure", "7", []))

    def test_in_progress_then_cancelled_runs_the_suite(self):
        active = [pr_run(7, "in_progress", None)]
        cancelled = [pr_run(7, "completed", "cancelled")]
        mode, covered, _elapsed, _left = self.resolve(
            "workflow_dispatch",
            [active, cancelled],
            poll=10,
        )
        self.assertEqual(mode, "run")
        self.assertEqual(covered, "7")

    def test_wait_cap_runs_the_suite_instead_of_skipping_green(self):
        active = [pr_run(11, "in_progress", None)]
        mode, covered, elapsed, _left = self.resolve(
            "workflow_dispatch",
            [active, active, active, active],
            max_wait=30,
            poll=20,
        )
        self.assertEqual(mode, "run")
        self.assertEqual(covered, "11")
        self.assertGreaterEqual(elapsed, 30)


class Fetch(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.gate = load_gate()

    def test_lists_only_pull_request_runs_for_the_sha(self):
        calls = []

        def runner(args, text, capture_output, timeout):
            self.assertEqual(args[0], "gh")
            self.assertEqual(args[1], "api")
            calls.append(args[2])
            body = {
                "total_count": 2,
                "workflow_runs": [
                    pr_run(1, "completed", "success"),
                    pr_run(2, "completed", "success", event="workflow_dispatch"),
                ],
            }
            return subprocess.CompletedProcess(args, 0, stdout=json.dumps(body), stderr="")

        runs = self.gate.fetch_pull_request_runs(
            "jnrahme/marsharbel", "qa.yml", SHA, runner=runner, sleeper=lambda _s: None,
        )
        self.assertEqual([run["id"] for run in runs], [1])
        self.assertEqual(len(calls), 1)
        self.assertIn("head_sha=" + SHA, calls[0])
        self.assertIn("event=pull_request", calls[0])
        self.assertIn("/actions/workflows/qa.yml/runs?", calls[0])

    def test_retries_a_failed_read_then_uses_the_next_page(self):
        calls = {"n": 0}

        def runner(args, text, capture_output, timeout):
            calls["n"] += 1
            if calls["n"] == 1:
                return subprocess.CompletedProcess(args, 1, stdout="", stderr="temporary")
            page = "page=2" in args[2]
            if page:
                body = {"total_count": 2, "workflow_runs": [pr_run(2, "completed", "failure")]}
            else:
                body = {"total_count": 2, "workflow_runs": [pr_run(1, "completed", "success")]}
            return subprocess.CompletedProcess(args, 0, stdout=json.dumps(body), stderr="")

        runs = self.gate.fetch_pull_request_runs(
            "jnrahme/marsharbel", "quality.yml", SHA, runner=runner, sleeper=lambda _s: None,
        )
        self.assertEqual([run["id"] for run in runs], [1, 2])
        self.assertGreaterEqual(calls["n"], 3)

    def test_rejects_a_short_sha(self):
        with self.assertRaises(ValueError):
            self.gate.fetch_pull_request_runs(
                "jnrahme/marsharbel", "qa.yml", "eb0a213", runner=lambda *a, **k: None, sleeper=lambda _s: None,
            )


class FinishScript(unittest.TestCase):
    script = ROOT / "scripts/ci/finish_dispatch_gate.sh"

    def finish(self, result, mode, jobs="", covered=""):
        completed = subprocess.run(
            ["bash", str(self.script)],
            text=True,
            capture_output=True,
            env={
                "GATE_RESULT": result,
                "GATE_MODE": mode,
                "GATE_COVERED_RUN": covered,
                "GATE_JOB_RESULTS": jobs,
                "PATH": "/usr/bin:/bin",
            },
        )
        return completed.returncode, completed.stdout, completed.stderr

    def test_skip_success_exits_zero_without_reading_job_results(self):
        code, out, err = self.finish("success", "skip-success", jobs="qa-shard=failure", covered="48412429275")
        self.assertEqual(code, 0, err)
        self.assertIn("48412429275", out)
        self.assertIn("duplicate suite skipped", out)

    def test_skip_failure_exits_one(self):
        code, _out, err = self.finish("success", "skip-failure", jobs="qa-shard=success", covered="99")
        self.assertEqual(code, 1)
        self.assertIn("not reporting success", err)

    def test_run_requires_every_job_success(self):
        code, out, err = self.finish(
            "success", "run",
            jobs="qa-shard=success qa-gates=success i18n-test=success",
        )
        self.assertEqual(code, 0, err)
        self.assertIn("qa-shard: success", out)

    def test_run_fails_when_freshness_did_not_succeed(self):
        code, out, err = self.finish(
            "success", "run",
            jobs=(
                "qa-shard=success qa-gates=success i18n-test=success "
                "qa-shared-derived=success qa-freshness=failure"
            ),
        )
        self.assertEqual(code, 1, err)
        self.assertIn("qa-freshness: failure", out)
        code, out, err = self.finish(
            "success", "run",
            jobs=(
                "qa-shard=success qa-gates=success i18n-test=success "
                "qa-shared-derived=success qa-freshness=success"
            ),
        )
        self.assertEqual(code, 0, err)
        self.assertIn("qa-freshness: success", out)
        code, _out, _err = self.finish(
            "success", "run",
            jobs=(
                "qa-shard=success qa-gates=success i18n-test=success "
                "qa-shared-derived=success qa-freshness=skipped"
            ),
        )
        self.assertEqual(code, 1)

    def test_run_fails_when_a_suite_job_did_not_succeed(self):
        for jobs in (
            "qa-shard=failure qa-gates=success i18n-test=success",
            "qa-shard=skipped qa-gates=success i18n-test=success",
            "browser-quality-shard=cancelled",
            "",
        ):
            code, _out, _err = self.finish("success", "run", jobs=jobs)
            self.assertEqual(code, 1, jobs)

    def test_gate_failure_and_unknown_mode_fail_closed(self):
        self.assertEqual(self.finish("failure", "run", jobs="qa-shard=success")[0], 1)
        self.assertEqual(self.finish("success", "", jobs="qa-shard=success")[0], 1)
        self.assertEqual(self.finish("success", "skip", jobs="qa-shard=success")[0], 1)
        self.assertEqual(self.finish("", "skip-success")[0], 1)


class WorkflowWiring(unittest.TestCase):
    qa = (ROOT / ".github/workflows/qa.yml").read_text(encoding="utf-8")
    quality = (ROOT / ".github/workflows/quality.yml").read_text(encoding="utf-8")
    autosync = (ROOT / "scripts/ci/autosync_open_prs.sh").read_text(encoding="utf-8")
    deploy = (ROOT / ".github/workflows/deploy-stage.yml").read_text(encoding="utf-8")

    def test_both_workflows_gate_the_suite_and_keep_required_check_names(self):
        for text, workflow, required, checks, gated_jobs in (
            (self.qa, "qa.yml", "\n  qa:\n",
             "qa-shard=${{ needs.qa-shard.result }} qa-gates=${{ needs.qa-gates.result }} i18n-test=${{ needs.i18n-test.result }} qa-shared-derived=${{ needs.qa-shared-derived.result }} qa-freshness=${{ needs.qa-freshness.result }}",
             ("qa-shard", "qa-gates", "i18n-test", "qa-shared-derived", "qa-freshness")),
            (self.quality, "quality.yml", "\n  browser-quality:\n",
             "browser-quality-shard=${{ needs.browser-quality-shard.result }}",
             ("browser-quality-shard",)),
        ):
            self.assertIn("workflow_dispatch:", text)
            self.assertIn("\n  merge_group:\n", text)
            self.assertIn("types: [checks_requested]", text)
            self.assertNotIn("inputs.pr_number", text)
            self.assertIn("name: dispatch-gate", text)
            self.assertIn("if: github.event_name != 'workflow_dispatch'", text)
            self.assertIn("GATE_WORKFLOW: %s" % workflow, text)
            self.assertEqual(text.count("needs.dispatch-gate.outputs.mode == 'run'"), len(gated_jobs))
            self.assertIn(required, text)
            self.assertIn("bash scripts/ci/finish_dispatch_gate.sh", text)
            self.assertIn(checks, text)
            self.assertIn("cancel-in-progress: ${{ github.event_name == 'pull_request' }}", text)
            self.assertIn(
                "group: ${{ github.workflow }}-${{ github.event.pull_request.number || github.sha }}",
                text,
            )
            # The gate job itself is not skipped on push: admission requires
            # its conclusion to be success, and a skipped job is not success.
            # Step-level `if:` is indented further than a job-level `if:`.
            body = job_body(text, "dispatch-gate")
            self.assertEqual([line for line in body if line.startswith("    if:")], [])
            for job_id in gated_jobs:
                gated = job_body(text, job_id)
                self.assertTrue(any(line.strip() == "needs: dispatch-gate" or line.strip().startswith("needs: [dispatch-gate") for line in gated))
                self.assertTrue(any("needs.dispatch-gate.outputs.mode == 'run'" in line for line in gated))

    def test_autosync_still_dispatches_both_workflows_without_a_shared_group_input(self):
        # pr_number is not passed: a shared concurrency group deadlocks the gate
        # against the pull_request run it is waiting on.
        self.assertIn('gh workflow run qa.yml --ref "$branch" || true', self.autosync)
        self.assertIn('gh workflow run quality.yml --ref "$branch" || true', self.autosync)
        self.assertNotIn("\ngh workflow run dead-code-check.yml", "\n" + self.autosync)
        self.assertNotIn("pr_number", self.autosync)

    def test_stage_admission_counts_the_gate_job(self):
        self.assertIn(
            "['qa-gates', 'i18n-test', 'qa', 'dispatch-gate', 'qa-shared-derived', 'qa-freshness', 'dead-code-held']",
            self.deploy,
        )
        self.assertIn("['browser-quality', 'dispatch-gate']", self.deploy)


def mapping_body(text, key):
    lines = text.splitlines()
    start = lines.index("  %s:" % key)
    body = []
    for line in lines[start + 1:]:
        if line.startswith("  ") and not line.startswith("   ") and line.rstrip().endswith(":"):
            break
        if line and not line.startswith(" ") and not line.startswith("#"):
            break
        body.append(line)
    return "\n".join(body)


class MergeGroupWiring(unittest.TestCase):
    """merge_group runs the required suites and does not read an empty pull_request."""

    workflows = (
        ".github/workflows/qa.yml",
        ".github/workflows/quality.yml",
        ".github/workflows/dead-code-check.yml",
        ".github/workflows/shop-link-contract.yml",
        ".github/workflows/fast-gates.yml",
    )

    def test_each_required_workflow_triggers_on_checks_requested(self):
        for path in self.workflows:
            text = (ROOT / path).read_text(encoding="utf-8")
            body = mapping_body(text, "merge_group")
            self.assertIn("types: [checks_requested]", body, path)
            self.assertNotIn("destroyed", body, path)

    def test_branch_filters_match_the_pull_request_scope(self):
        stage_only = (
            ".github/workflows/shop-link-contract.yml",
            ".github/workflows/fast-gates.yml",
        )
        for path in stage_only:
            body = mapping_body((ROOT / path).read_text(encoding="utf-8"), "merge_group")
            self.assertIn("stage", body, path)
        unfiltered = (
            ".github/workflows/qa.yml",
            ".github/workflows/quality.yml",
            ".github/workflows/dead-code-check.yml",
        )
        for path in unfiltered:
            body = mapping_body((ROOT / path).read_text(encoding="utf-8"), "merge_group")
            self.assertNotIn("branches:", body, path)

    def test_pull_request_fields_fall_back_when_the_payload_is_empty(self):
        expr = "github.event.pull_request.base.sha || github.event.merge_group.base_sha"
        for path in (
            ".github/workflows/qa.yml",
            ".github/workflows/shop-link-contract.yml",
        ):
            self.assertIn(expr, (ROOT / path).read_text(encoding="utf-8"), path)
        qa = (ROOT / ".github/workflows/qa.yml").read_text(encoding="utf-8")
        self.assertIn(
            "github.event_name == 'pull_request' || github.event_name == 'merge_group'",
            qa,
        )
        for path in self.workflows:
            text = (ROOT / path).read_text(encoding="utf-8")
            for line in text.splitlines():
                if "github.event.pull_request." not in line:
                    continue
                self.assertIn("||", line, "%s: %s" % (path, line.strip()))

    def test_queue_runs_are_not_cancelled_and_do_not_admit_a_deploy(self):
        for path in (
            ".github/workflows/qa.yml",
            ".github/workflows/quality.yml",
            ".github/workflows/fast-gates.yml",
        ):
            text = (ROOT / path).read_text(encoding="utf-8")
            self.assertIn("cancel-in-progress: ${{ github.event_name == 'pull_request' }}", text)
            self.assertIn(
                "group: ${{ github.workflow }}-${{ github.event.pull_request.number || github.sha }}",
                text,
            )
        deploy = (ROOT / ".github/workflows/deploy-stage.yml").read_text(encoding="utf-8")
        deploy_on = deploy.split("on:", 1)[1].split("jobs:", 1)[0]
        self.assertNotIn("merge_group", deploy_on)
        self.assertIn("run.get('event') == 'push'", deploy)
        self.assertIn("r.get('event') == 'push'", deploy)

    def test_merge_group_sitemap_baseline_is_not_squash_mode(self):
        script = (ROOT / "scripts/qa/run_full_qa.sh").read_text(encoding="utf-8")
        qa = (ROOT / ".github/workflows/qa.yml").read_text(encoding="utf-8")
        # The shards and the regeneration read the base dispatch-gate used. On a
        # merge_group event that is merge_group.base_sha. dispatch-gate writes it
        # for every event except push, so push keeps squash mode.
        self.assertEqual(qa.count("SITEMAP_BASELINE: ${{ needs.dispatch-gate.outputs.sitemap_base }}"), 2)
        gate = "\n".join(job_body(qa, "dispatch-gate"))
        self.assertIn("sitemap_base: ${{ steps.freshness.outputs.sitemap_base }}", gate)
        self.assertIn(
            "EVENT_BASE: ${{ github.event.pull_request.base.sha || github.event.merge_group.base_sha || github.event.before }}",
            gate,
        )
        push, other = gate.split('if [[ "$GITHUB_EVENT_NAME" == "push" ]]; then', 1)[1].split("\n          fi\n", 1)[0].split("\n          else\n", 1)
        self.assertIn('export SITEMAP_SQUASH_BASE="$EVENT_BASE"', push)
        self.assertNotIn("sitemap_base", push)
        self.assertIn('export SITEMAP_BASELINE="$EVENT_BASE"', other)
        self.assertIn('echo "sitemap_base=$EVENT_BASE" >> "$GITHUB_OUTPUT"', other)
        self.assertIn(
            '[[ "${LIST_ONLY:-}" != "1" ]] && [[ "${GITHUB_EVENT_NAME:-}" == "merge_group" ]]',
            script,
        )
        start = script.index('== "merge_group"')
        end = script.index('== "push"')
        block = script[start:end]
        self.assertIn("SITEMAP_BASELINE", block)
        self.assertNotIn("SITEMAP_SQUASH_BASE", block)
        self.assertLess(start, end)


def load_affected_fast():
    path = ROOT / "scripts/qa/run_affected_fast.py"
    spec = importlib.util.spec_from_file_location("run_affected_fast", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class AffectedFastAdvisory(unittest.TestCase):
    """qa-gates already runs this file, so the advisory contract is locked here
    without adding a step to qa.yml or to deploy admission."""

    @classmethod
    def setUpClass(cls):
        cls.fast = load_affected_fast()
        cls.workflow = (ROOT / ".github/workflows/fast-gates.yml").read_text(encoding="utf-8")
        cls.deploy = (ROOT / ".github/workflows/deploy-stage.yml").read_text(encoding="utf-8")
        cls.qa = (ROOT / ".github/workflows/qa.yml").read_text(encoding="utf-8")

    def test_workflow_stays_advisory(self):
        text = self.workflow
        self.assertIn("python3 scripts/qa/run_affected_fast.py origin/stage HEAD", text)
        self.assertIn("git fetch --no-tags origin stage:refs/remotes/origin/stage", text)
        command_at = text.index("python3 scripts/qa/run_affected_fast.py origin/stage HEAD")
        window = text[max(0, command_at - 600):command_at]
        self.assertIn("github.event_name == 'pull_request' && github.base_ref == 'stage'", window)
        self.assertIn("runs-on: ubuntu-24.04", text)
        self.assertIn("contents: read", text)
        self.assertIn("\n  push:\n    branches: [stage, main]\n", text)
        self.assertIn("cancel-in-progress: ${{ github.event_name == 'pull_request' }}", text)
        secret_at = text.index("python3 scripts/ci/check_no_deploy_secrets.py")
        secret_window = text[max(0, secret_at - 250):secret_at]
        self.assertNotIn("github.base_ref == 'stage'", secret_window)
        self.assertNotIn("qa-affected", self.deploy)
        self.assertNotIn("qa-affected", self.qa)
        self.assertIn("\n  qa:\n", self.qa)

    def test_full_suite_and_huge_sets_defer(self):
        fast = self.fast
        weights = {"python3 -m unittest discover -s scripts/qa -p test_seo.py": 2}
        decision = fast.decide(
            ["python3 -m unittest discover -s scripts/qa -p test_seo.py"] * 3,
            ["scripts/qa/run_full_qa.sh: suite wiring or generator; full suite"],
            weights,
        )
        self.assertEqual(decision[0], "defer")
        summary = fast.summary_for(decision, ["x"] * 3, ["full suite"])
        self.assertIn(fast.DEFER_LINE, summary)

        many = ["python3 -m unittest discover -s scripts/qa -p test_%d.py" % i for i in range(fast.HUGE_STEP_COUNT + 1)]
        weights = {command: 1 for command in many}
        decision = fast.decide(many, ["merged"], weights)
        self.assertEqual(decision[0], "defer")
        self.assertIn(fast.DEFER_LINE, fast.summary_for(decision, many, []))

    def test_fast_unit_runs_and_slow_steps_stay_behind(self):
        fast = self.fast
        unit = "python3 -m unittest discover -s scripts/qa -p test_seo.py"
        slow = "npx playwright test tests/language-persistence.spec.js"
        heavy = "python3 scripts/qa/test_prayer_keyed_masters.py"
        weights = {unit: 2, slow: 5, heavy: 200}
        decision = fast.decide([unit, slow, heavy], ["one test file"], weights)
        self.assertEqual(decision[0], "run")
        self.assertEqual(decision[1], [unit])
        self.assertEqual(decision[2], [slow, heavy])

    def test_over_budget_fast_set_defers(self):
        fast = self.fast
        commands = ["python3 -m unittest discover -s scripts/qa -p test_%d.py" % i for i in range(6)]
        weights = {command: 20 for command in commands}
        decision = fast.decide(commands, ["locale"], weights)
        self.assertEqual(decision[0], "defer")
        self.assertIn(fast.DEFER_LINE, fast.summary_for(decision, commands, []))




if __name__ == "__main__":
    unittest.main()
