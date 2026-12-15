#!/usr/bin/env python3
"""Wait until every required check on one head SHA has concluded success.

Branch protection can require this single context. The names it waits for
live in scripts/ci/required-checks.txt, so adding a check is a pull request
rather than a settings change.

A skipped check is not success. GitHub reports a job skipped by `if:` as
success for branch protection, which would hide a suite that never ran.
Skipped counts only when the same context's gate reported success: a
success commit status for that name, or another check run of that name in
the same check suite that concluded success. That is how qa and
browser-quality report skip-success, from the job that carries the context
name (finish_dispatch_gate.sh), not from a skipped shard.

Failure, cancellation, and timeout fail this job. An in-progress or missing
context is polled until the deadline. The loop sleeps between lookups so
the runner stays cheap.
"""

import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import urlencode

PENDING_STATUSES = frozenset({"queued", "in_progress", "waiting", "requested", "pending"})
NAME_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9 _.()+/-]*")
DEFAULT_TIMEOUT_SECONDS = 3480
DEFAULT_POLL_SECONDS = 30
MAX_PAGES = 10


def load_required(text):
    """Parse the required-context file. Blank lines and # comments are ignored."""
    names = []
    seen = set()
    for raw in text.splitlines():
        line = raw.split("#", 1)[0].strip()
        if not line:
            continue
        if not NAME_RE.fullmatch(line):
            raise ValueError("invalid required check name: %s" % line)
        if line == "ci-ok":
            raise ValueError("ci-ok cannot wait on its own check")
        if line in seen:
            continue
        seen.add(line)
        names.append(line)
    if not names:
        raise ValueError("required check list is empty")
    return names


def _ident(item):
    try:
        return int(item.get("id") or 0)
    except (TypeError, ValueError):
        return 0


def _check_key(run):
    return (run.get("started_at") or run.get("completed_at") or "", _ident(run))


def _status_key(status):
    return (status.get("updated_at") or status.get("created_at") or "", _ident(status))


def _suite_id(run):
    if run.get("check_suite_id") is not None:
        return run.get("check_suite_id")
    suite = run.get("check_suite") or {}
    if isinstance(suite, dict):
        return suite.get("id")
    return None


def gate_covers_skip(name, skipped, check_runs, statuses):
    """True when this skipped context's own gate explicitly reported success.

    A differently named job, including dispatch-gate, does not cover a
    skipped required context. The required name has to be the thing that
    succeeded.
    """
    for status in statuses:
        if status.get("context") == name and status.get("state") == "success":
            return True
    suite = _suite_id(skipped)
    skipped_id = skipped.get("id")
    if suite is None:
        return False
    for run in check_runs:
        if run.get("id") == skipped_id:
            continue
        if run.get("name") != name:
            continue
        if _suite_id(run) != suite:
            continue
        if run.get("status") == "completed" and run.get("conclusion") == "success":
            return True
    return False


def context_state(name, check_runs, statuses):
    """Return (state, detail) for one required context.

    state is success, failure, or pending. Check runs win over commit
    statuses when any check run has this name. A pending run is pending
    even if an older run of the same name already failed or succeeded,
    because the newest attempt is still open. Once every run has
    completed, the newest one decides.
    """
    checks = [run for run in check_runs if run.get("name") == name]
    if any(run.get("status") in PENDING_STATUSES for run in checks):
        return "pending", "in progress"
    if checks:
        latest = max(checks, key=_check_key)
        if latest.get("status") != "completed":
            return "pending", "status %s" % (latest.get("status") or "unknown")
        conclusion = latest.get("conclusion") or ""
        if conclusion == "success":
            return "success", "check success"
        if conclusion == "skipped":
            if gate_covers_skip(name, latest, check_runs, statuses):
                return "success", "skipped with explicit gate success"
            return "failure", "skipped without gate success"
        return "failure", conclusion or "completed without a conclusion"
    matched = [status for status in statuses if status.get("context") == name]
    if not matched:
        return "pending", "missing"
    if any(status.get("state") == "pending" for status in matched):
        return "pending", "status pending"
    latest = max(matched, key=_status_key)
    state = latest.get("state") or ""
    if state == "success":
        return "success", "status success"
    return "failure", state or "status not success"


def decide(required, check_runs, statuses):
    """Return (status, reasons). status is success, failure, or pending.

    One failed context fails the gate immediately. Pending is only the
    result when nothing has failed and at least one context is still open
    or missing.
    """
    reasons = []
    failed = False
    pending = False
    for name in required:
        state, detail = context_state(name, check_runs, statuses)
        reasons.append((name, state, detail))
        if state == "failure":
            failed = True
        elif state == "pending":
            pending = True
    if failed:
        return "failure", reasons
    if pending:
        return "pending", reasons
    return "success", reasons


def validate_target(repo, sha):
    if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo or ""):
        raise ValueError("invalid CI_OK_REPO")
    if not re.fullmatch(r"[0-9a-f]{40}", sha or ""):
        raise ValueError("invalid CI_OK_SHA")


def _gh_json(url, runner, sleeper, missing_ok=False):
    error = None
    for attempt in range(4):
        completed = runner(
            ["gh", "api", url],
            text=True,
            capture_output=True,
            timeout=30,
        )
        detail = "\n".join(part.strip() for part in (completed.stderr, completed.stdout) if part and part.strip())
        if completed.returncode == 0:
            try:
                return json.loads(completed.stdout)
            except ValueError as exc:
                error = exc
        elif missing_ok and "Not Found" in detail:
            return {"statuses": [], "total_count": 0}
        else:
            lines = detail.splitlines()
            error = RuntimeError(lines[-1][:300] if lines else "gh api failed")
        sleeper(min(2 * (attempt + 1), 8))
    raise RuntimeError("GitHub check lookup failed: %s" % error)


def fetch_snapshot(repo, sha, runner=None, sleeper=None):
    """Return (check_runs, statuses) for one full SHA.

    Asks for every check run, not the API's default latest filter, so an
    in-progress rerun is visible next to an older success. A truncated page
    list fails closed rather than deciding from a partial snapshot.
    """
    validate_target(repo, sha)
    runner = runner or subprocess.run
    sleeper = sleeper or time.sleep
    check_runs = []
    total = None
    truncated = True
    for page in range(1, MAX_PAGES + 1):
        query = urlencode({"per_page": 100, "page": page, "filter": "all"})
        url = "repos/%s/commits/%s/check-runs?%s" % (repo, sha, query)
        payload = _gh_json(url, runner, sleeper)
        batch = payload.get("check_runs")
        if not isinstance(batch, list):
            raise RuntimeError("check run list missing")
        if total is None:
            total = payload.get("total_count")
            if type(total) is not int:
                raise RuntimeError("check run count missing")
        check_runs.extend(batch)
        if not batch or len(check_runs) >= total:
            if len(check_runs) < total:
                raise RuntimeError("check run list truncated")
            truncated = False
            break
    if truncated:
        raise RuntimeError("check run list truncated")
    # A commit with no commit statuses can 404 this endpoint. Check runs are
    # the Actions results; an empty status list must not fail the lookup.
    status_payload = _gh_json(
        "repos/%s/commits/%s/status" % (repo, sha),
        runner,
        sleeper,
        missing_ok=True,
    )
    statuses = status_payload.get("statuses", [])
    if not isinstance(statuses, list):
        raise RuntimeError("status list missing")
    status_total = status_payload.get("total_count")
    if type(status_total) is int and status_total > len(statuses):
        raise RuntimeError("status list truncated")
    return check_runs, statuses


def poll(required, fetch, sleep, monotonic, timeout_seconds, poll_seconds):
    """Poll until every context succeeded, one failed, or the deadline passed.

    fetch raises on a lookup error. Those are retried until the deadline
    and then fail; a green result is never inferred from a failed lookup.
    """
    start = monotonic()
    deadline = start + timeout_seconds
    while True:
        snapshot = None
        try:
            snapshot = fetch()
        except Exception as exc:
            print("ci-ok: check lookup failed: %s" % exc, file=sys.stderr, flush=True)
        if snapshot is not None:
            check_runs, statuses = snapshot
            status, reasons = decide(required, check_runs, statuses)
            for name, state, detail in reasons:
                print("ci-ok: %s %s (%s)" % (name, state, detail), file=sys.stderr, flush=True)
            if status == "success":
                return 0
            if status == "failure":
                print("ci-ok: required check failed", file=sys.stderr, flush=True)
                return 1
        now = monotonic()
        if now >= deadline:
            print("ci-ok: timed out after %.0fs" % (now - start), file=sys.stderr, flush=True)
            return 1
        sleep(min(poll_seconds, max(0.0, deadline - now)))


def _positive_int(raw, default, label):
    if raw is None or raw == "":
        return default
    try:
        value = int(raw)
    except ValueError as exc:
        raise ValueError("invalid %s" % label) from exc
    if value < 1:
        raise ValueError("%s must be positive" % label)
    return value


def main(argv=None):
    del argv
    repo = os.environ.get("CI_OK_REPO", "")
    sha = os.environ.get("CI_OK_SHA", "")
    path = os.environ.get("CI_OK_CHECKS", "")
    if not path:
        path = str(Path(__file__).resolve().parent / "required-checks.txt")
    try:
        required = load_required(Path(path).read_text(encoding="utf-8"))
        validate_target(repo, sha)
        timeout = _positive_int(
            os.environ.get("CI_OK_TIMEOUT_SECONDS"),
            DEFAULT_TIMEOUT_SECONDS,
            "CI_OK_TIMEOUT_SECONDS",
        )
        poll_seconds = _positive_int(
            os.environ.get("CI_OK_POLL_SECONDS"),
            DEFAULT_POLL_SECONDS,
            "CI_OK_POLL_SECONDS",
        )
    except (OSError, ValueError) as exc:
        print("ci-ok: %s" % exc, file=sys.stderr)
        return 1
    print(
        "ci-ok: waiting on %s for %s (poll %ss, timeout %ss)"
        % (", ".join(required), sha, poll_seconds, timeout),
        file=sys.stderr,
        flush=True,
    )

    def fetch():
        return fetch_snapshot(repo, sha)

    return poll(required, fetch, time.sleep, time.monotonic, timeout, poll_seconds)


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print("ci-ok: %s" % exc, file=sys.stderr)
        sys.exit(1)
