#!/usr/bin/env python3
"""Decide whether a workflow_dispatch of QA or Browser quality should run.

Autosync pushes with GITHUB_TOKEN, which does not trigger pull_request, then
dispatches this workflow so the head SHA still gets required checks. When the
push also produced a pull_request run of the same workflow, the dispatch is a
duplicate and must not run the suite.

A skipped job is a success for branch protection. The gate therefore waits out
an in-progress pull_request run before choosing skip-success, and it reports
skip-failure (the required check exits 1) when that run failed. It never
reports success while the covering run is still open, and it runs the suite
when no pull_request run covers the SHA.

Stdout is only `mode=` and `covered_run=` for $GITHUB_OUTPUT. Diagnostics go
to stderr.
"""

import json
import os
import re
import subprocess
import sys
import time
from urllib.parse import urlencode

ACTIVE_STATUSES = frozenset({"queued", "in_progress", "waiting", "requested", "pending"})
FAILURE_CONCLUSIONS = frozenset({"failure", "timed_out"})
MODES = frozenset({"run", "skip-success", "skip-failure"})
WORKFLOWS = frozenset({"qa.yml", "quality.yml"})


def _run_id(run):
    try:
        return int(run.get("id") or 0)
    except (TypeError, ValueError):
        return 0


def _latest(runs):
    return max(runs, key=lambda run: (run.get("created_at") or "", _run_id(run)))


def covering_mode(runs):
    """Classify pull_request runs of this workflow for one head SHA.

    Returns (mode, covered_run_id). mode is wait, run, skip-success, or
    skip-failure. wait is internal: the caller polls until the run finishes.
    """
    relevant = []
    for run in runs:
        event = run.get("event")
        if event not in (None, "pull_request"):
            continue
        relevant.append(run)
    active = [run for run in relevant if run.get("status") in ACTIVE_STATUSES]
    if active:
        return "wait", str(_run_id(_latest(active)) or "")
    if not relevant:
        return "run", ""
    latest = _latest(relevant)
    covered = str(_run_id(latest) or "")
    conclusion = latest.get("conclusion")
    if conclusion == "success":
        return "skip-success", covered
    if conclusion in FAILURE_CONCLUSIONS:
        return "skip-failure", covered
    # cancelled, startup_failure, action_required, and neutral did not produce
    # a result auto-merge can trust. action_required runs have been observed
    # with zero jobs. The dispatch has to run the suite itself.
    return "run", covered


def resolve(event, fetch, sleep, monotonic, grace_seconds=45, max_wait_seconds=3300, poll_seconds=20):
    """Return (mode, covered_run_id) for this workflow event.

    push, pull_request, and merge_group always run. A merge_group SHA is the
    speculative merge commit, not the pull request head, so a pull_request run
    is not coverage and this function must not wait on one. workflow_dispatch
    with an empty run list waits out grace_seconds so a pull_request run
    created in the same second is not missed, then runs (the autosync-only
    case). An in-progress pull_request run is polled until it finishes or
    max_wait_seconds elapses.
    Hitting the cap returns run: a stuck run must not be turned into a green
    required check, and the suite is the fail-safe.
    """
    if event != "workflow_dispatch":
        return "run", ""
    start = monotonic()
    grace_until = start + grace_seconds
    deadline = start + max_wait_seconds
    covered = ""
    for _ in range(500):
        runs = fetch()
        mode, covered = covering_mode(runs)
        now = monotonic()
        if mode == "wait":
            if now >= deadline:
                print(
                    "dispatch-gate: pull_request run %s still open at the wait cap; running the suite"
                    % (covered or "?"),
                    file=sys.stderr,
                    flush=True,
                )
                return "run", covered
            print(
                "dispatch-gate: pull_request run %s still %s; waiting"
                % (covered or "?", "in progress"),
                file=sys.stderr,
                flush=True,
            )
            sleep(min(poll_seconds, max(0.0, deadline - now)))
            continue
        if mode == "run" and not runs and now < grace_until:
            print(
                "dispatch-gate: no pull_request run yet; grace %.0fs" % (grace_until - now),
                file=sys.stderr,
                flush=True,
            )
            sleep(min(poll_seconds, max(0.0, grace_until - now)))
            continue
        print(
            "dispatch-gate: mode=%s covered_run=%s pull_request_runs=%s"
            % (mode, covered or "-", len(runs)),
            file=sys.stderr,
            flush=True,
        )
        return mode, covered
    print("dispatch-gate: poll cap reached; running the suite", file=sys.stderr, flush=True)
    return "run", covered


def _validate_target(repo, workflow, sha):
    if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo or ""):
        raise ValueError("invalid GATE_REPO")
    if workflow not in WORKFLOWS:
        raise ValueError("invalid GATE_WORKFLOW")
    if not re.fullmatch(r"[0-9a-f]{40}", sha or ""):
        raise ValueError("invalid GATE_SHA")


def fetch_pull_request_runs(repo, workflow, sha, runner=None, sleeper=None):
    """List pull_request runs of one workflow for one full head SHA."""
    _validate_target(repo, workflow, sha)
    runner = runner or subprocess.run
    sleeper = sleeper or time.sleep
    runs = []
    total = None
    for page in range(1, 6):
        query = urlencode({
            "head_sha": sha,
            "event": "pull_request",
            "per_page": 50,
            "page": page,
        })
        url = "repos/%s/actions/workflows/%s/runs?%s" % (repo, workflow, query)
        payload = None
        error = None
        for attempt in range(4):
            completed = runner(
                ["gh", "api", url],
                text=True,
                capture_output=True,
                timeout=30,
            )
            if completed.returncode == 0:
                try:
                    payload = json.loads(completed.stdout)
                    error = None
                    break
                except ValueError as exc:
                    error = exc
            else:
                detail = (completed.stderr or completed.stdout or "").strip().splitlines()
                error = RuntimeError(detail[-1][:300] if detail else "gh api failed")
            sleeper(min(2 * (attempt + 1), 8))
        if payload is None:
            raise RuntimeError("GitHub run lookup failed: %s" % error)
        batch = payload.get("workflow_runs")
        if not isinstance(batch, list):
            raise RuntimeError("workflow run list missing")
        if total is None:
            total = payload.get("total_count")
            if type(total) is not int:
                raise RuntimeError("workflow run count missing")
        runs.extend(batch)
        if len(runs) >= total or not batch:
            break
    return [run for run in runs if run.get("event") == "pull_request"]


def emit(mode, covered):
    if mode not in MODES:
        raise ValueError("bad mode %s" % mode)
    if covered and not re.fullmatch(r"[0-9]+", str(covered)):
        covered = ""
    sys.stdout.write("mode=%s\ncovered_run=%s\n" % (mode, covered or ""))


def main(argv=None):
    argv = list(sys.argv[1:] if argv is None else argv)
    once = "--once" in argv or os.environ.get("GATE_ONCE") == "1"
    event = os.environ.get("GATE_EVENT", "")
    grace = 0 if once else int(os.environ.get("GATE_GRACE_SECONDS", "45"))
    max_wait = 0 if once else int(os.environ.get("GATE_MAX_WAIT_SECONDS", "3300"))
    poll = int(os.environ.get("GATE_POLL_SECONDS", "20"))

    def fetch():
        return fetch_pull_request_runs(
            os.environ.get("GATE_REPO", ""),
            os.environ.get("GATE_WORKFLOW", ""),
            os.environ.get("GATE_SHA", ""),
        )

    mode, covered = resolve(
        event,
        fetch,
        time.sleep,
        time.monotonic,
        grace_seconds=grace,
        max_wait_seconds=max_wait,
        poll_seconds=poll,
    )
    emit(mode, covered)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print("dispatch-gate: %s" % exc, file=sys.stderr)
        sys.exit(1)
