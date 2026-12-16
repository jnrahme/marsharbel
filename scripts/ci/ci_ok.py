#!/usr/bin/env python3
"""Publish the ci-ok commit status from the pull_request run itself.

Branch protection can require the commit status context ci-ok. The names
behind it live in scripts/ci/required-checks.txt. GitHub reads a
workflow_run or schedule workflow from the default branch, which is main,
so a completion of QA on a pull request does not re-run this file until
it is on main. The pull_request job therefore waits until the required
checks have settled and publishes the terminal status itself.

The status is the gate, not this process's exit code. Success is published
only when every context succeeded. A failed, cancelled, timed-out, or
still-open context at the deadline is published as failure (commit
statuses have no cancelled or timed_out state). Pending is only an
announcement from this same process while it is still waiting. The exit
code is 0 after a successful publish, including a failure status, and 1
only when the lookup or the publish itself failed.

A skipped check is not success. GitHub reports a job skipped by `if:` as
success for branch protection, which would hide a suite that never ran.
Skipped counts only when the same context's gate reported success: a
success commit status for that name, or another check run of that name in
the same check suite that concluded success. That is how qa and
browser-quality report skip-success, from the job that carries the context
name (finish_dispatch_gate.sh), not from a skipped shard.
"""

import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path
from urllib.parse import urlencode, urlparse

PENDING_STATUSES = frozenset({"queued", "in_progress", "waiting", "requested", "pending"})
NAME_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9 _.()+/-]*")
STATUS_CONTEXT = "ci-ok"
# The eval job's check run must not share the status context name.
OWN_CHECK_NAMES = frozenset({STATUS_CONTEXT, "ci-ok-eval"})
DESCRIPTION_LIMIT = 140
MAX_PAGES = 10
# QA's recorded pull-request p90 is 2925s, and a shard can run until its
# own 45 minute timeout after the shared job. 90 minutes covers that and
# still ends before the workflow job timeout, so a deadline posts failure
# instead of leaving the status pending when the runner is killed.
DEFAULT_INTERVAL_SECONDS = 30
DEFAULT_DEADLINE_SECONDS = 5400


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
        if line in OWN_CHECK_NAMES:
            raise ValueError("%s cannot be a required context; it is this gate" % line)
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


def same_repository(event, head_repo, repo):
    """workflow_run from a fork must not publish a status on this repo.

    Other events have no head repository payload. An empty head repository
    on workflow_run is not this repo.
    """
    if event != "workflow_run":
        return True
    return bool(head_repo) and head_repo == repo


def without_own_results(check_runs, statuses):
    """Drop the status and check run this gate writes, so it cannot satisfy itself."""
    checks = [run for run in check_runs if run.get("name") not in OWN_CHECK_NAMES]
    stats = [item for item in statuses if item.get("context") != STATUS_CONTEXT]
    return checks, stats


def commit_status(decision, reasons):
    """Map one evaluation to a commit-status state and a short description.

    Success only when every context succeeded. Failure, cancellation, and
    timeout are already decision "failure"; commit statuses have no
    cancelled or timed_out state, so those publish as failure. A pending
    mapping is an in-progress announcement. The waiter replaces it with
    failure if the deadline passes while a required context is still open.
    """
    if decision == "success":
        return "success", "All required checks succeeded"
    if decision == "pending":
        waiting = [name for name, state, _detail in reasons if state == "pending"]
        text = "Waiting for " + ", ".join(waiting) if waiting else "Waiting for required checks"
        return "pending", text[:DESCRIPTION_LIMIT]
    parts = []
    for name, _state, detail in reasons:
        if _state == "failure":
            parts.append("%s (%s)" % (name, detail))
    text = "Failed: " + "; ".join(parts) if parts else "A required check failed"
    return "failure", text[:DESCRIPTION_LIMIT]


def validate_target_url(target_url):
    parsed = urlparse(target_url or "")
    if parsed.scheme != "https" or not parsed.netloc or len(target_url) > 1024:
        raise ValueError("invalid CI_OK_TARGET_URL")


def post_status(repo, sha, state, description, runner=None, sleeper=None, target_url=None):
    """POST the ci-ok commit status. Retries a failed request; does not change the state."""
    if state not in ("pending", "success", "failure"):
        raise ValueError("invalid status state %s" % state)
    validate_target(repo, sha)
    description = (description or "")[:DESCRIPTION_LIMIT]
    payload = {
        "state": state,
        "context": STATUS_CONTEXT,
        "description": description,
    }
    if target_url:
        validate_target_url(target_url)
        payload["target_url"] = target_url
    body = json.dumps(payload)
    runner = runner or subprocess.run
    sleeper = sleeper or time.sleep
    url = "repos/%s/statuses/%s" % (repo, sha)
    error = None
    for attempt in range(4):
        completed = runner(
            ["gh", "api", "--method", "POST", url, "--input", "-"],
            input=body,
            text=True,
            capture_output=True,
            timeout=30,
        )
        if completed.returncode == 0:
            return
        detail = "\n".join(
            part.strip() for part in (completed.stderr, completed.stdout) if part and part.strip()
        )
        lines = detail.splitlines()
        error = RuntimeError(lines[-1][:300] if lines else "gh api failed")
        sleeper(min(2 * (attempt + 1), 8))
    raise RuntimeError("GitHub status publish failed: %s" % error)


def evaluate_once(required, fetch, post):
    """Read the checks once and publish that snapshot.

    The pull_request process uses evaluate_until_settled and does not stop
    on pending. This helper remains so one snapshot can be tested on its
    own. Returns 0 after the publish, including when the published state is
    failure. fetch and post raise on errors; the caller turns that into
    exit 1 and does not treat it as a successful required check.
    """
    check_runs, statuses = fetch()
    check_runs, statuses = without_own_results(check_runs, statuses)
    decision, reasons = decide(required, check_runs, statuses)
    for name, state, detail in reasons:
        print("ci-ok: %s %s (%s)" % (name, state, detail), file=sys.stderr, flush=True)
    status_state, description = commit_status(decision, reasons)
    post(status_state, description)
    print("ci-ok: posted %s" % status_state, file=sys.stderr, flush=True)
    return 0


def run_evaluation(required, fetch, post):
    """evaluate_once, with lookup and publish errors as exit 1."""
    try:
        return evaluate_once(required, fetch, post)
    except Exception as exc:
        print("ci-ok: %s" % exc, file=sys.stderr, flush=True)
        return 1


def _env_int(name, default):
    raw = os.environ.get(name, "").strip()
    if not raw:
        return default
    try:
        value = int(raw)
    except ValueError as exc:
        raise ValueError("invalid %s" % name) from exc
    if value <= 0:
        raise ValueError("invalid %s" % name)
    return value


def _timeout_failure(reasons):
    """A context still open at the deadline is a failure, not a success."""
    timed = []
    for name, state, detail in reasons:
        if state == "pending":
            timed.append((name, "failure", "timed out"))
        else:
            timed.append((name, state, detail))
    return commit_status("failure", timed)


def evaluate_until_settled(required, fetch, post, sleeper, clock, deadline_seconds, interval_seconds):
    """Wait until the required checks settle, then publish a terminal status.

    Failure is published as soon as any required context has failed, without
    waiting out the others. Success is published only when every context
    succeeded. If the deadline passes while a context is still open, or the
    check list cannot be read, the status is failure. Pending is announced
    at most once, from this same process, and is never the final post.
    """
    if deadline_seconds < 0 or interval_seconds <= 0:
        raise ValueError("invalid wait")
    deadline = clock() + deadline_seconds
    announced = False
    while True:
        now = clock()
        try:
            check_runs, statuses = fetch()
        except Exception as exc:
            print("ci-ok: %s" % exc, file=sys.stderr, flush=True)
            if now >= deadline:
                post("failure", "Timed out reading required checks")
                print("ci-ok: posted failure", file=sys.stderr, flush=True)
                return 0
            sleeper(min(interval_seconds, deadline - now))
            continue
        check_runs, statuses = without_own_results(check_runs, statuses)
        decision, reasons = decide(required, check_runs, statuses)
        for name, state, detail in reasons:
            print("ci-ok: %s %s (%s)" % (name, state, detail), file=sys.stderr, flush=True)
        if decision != "pending":
            status_state, description = commit_status(decision, reasons)
            post(status_state, description)
            print("ci-ok: posted %s" % status_state, file=sys.stderr, flush=True)
            return 0
        if now >= deadline:
            status_state, description = _timeout_failure(reasons)
            post(status_state, description)
            print("ci-ok: posted %s" % status_state, file=sys.stderr, flush=True)
            return 0
        if not announced:
            status_state, description = commit_status("pending", reasons)
            post(status_state, description)
            print("ci-ok: posted %s" % status_state, file=sys.stderr, flush=True)
            announced = True
        remaining = deadline - clock()
        if remaining <= 0:
            continue
        sleeper(min(interval_seconds, remaining))


def main(argv=None):
    del argv
    event = os.environ.get("CI_OK_EVENT", "")
    repo = os.environ.get("CI_OK_REPO", "")
    sha = os.environ.get("CI_OK_SHA", "")
    head_repo = os.environ.get("CI_OK_HEAD_REPO", "")
    if not same_repository(event, head_repo, repo):
        print(
            "ci-ok: workflow_run head %s is not %s; not publishing"
            % (head_repo or "-", repo or "-"),
            file=sys.stderr,
            flush=True,
        )
        return 0
    path = os.environ.get("CI_OK_CHECKS", "")
    if not path:
        path = str(Path(__file__).resolve().parent / "required-checks.txt")
    try:
        required = load_required(Path(path).read_text(encoding="utf-8"))
        validate_target(repo, sha)
        interval = _env_int("CI_OK_INTERVAL_SECONDS", DEFAULT_INTERVAL_SECONDS)
        deadline = _env_int("CI_OK_DEADLINE_SECONDS", DEFAULT_DEADLINE_SECONDS)
        target = os.environ.get("CI_OK_TARGET_URL", "").strip()
        if target:
            validate_target_url(target)
    except (OSError, ValueError) as exc:
        print("ci-ok: %s" % exc, file=sys.stderr)
        return 1
    print(
        "ci-ok: evaluating %s for %s until settled (%ss)"
        % (", ".join(required), sha, deadline),
        file=sys.stderr,
        flush=True,
    )

    def fetch():
        return fetch_snapshot(repo, sha)

    def post(state, description):
        post_status(repo, sha, state, description, target_url=target or None)

    try:
        return evaluate_until_settled(
            required,
            fetch,
            post,
            time.sleep,
            time.monotonic,
            deadline,
            interval,
        )
    except Exception as exc:
        print("ci-ok: %s" % exc, file=sys.stderr, flush=True)
        return 1


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print("ci-ok: %s" % exc, file=sys.stderr)
        sys.exit(1)
