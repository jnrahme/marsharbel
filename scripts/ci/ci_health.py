#!/usr/bin/env python3
"""Read-only CI health report: durations, queue, DORA, flakes.

Stdlib only. The workflow passes GITHUB_TOKEN with actions/contents/
pull-requests read. This script never reruns, dispatches, or writes to
the repository. Sample sizes are capped so an hourly run stays inside
the Actions rate limit.

Methodology matches the 2026-12-15 audit:
- workflow duration = updated_at - run_started_at
- job queue = started_at - created_at
- slowest-shard queue = max queue among jobs whose name contains "shard"
- merges/day and deploy/day use America/New_York, with zeros on quiet days
- opened → merged is merged_at - created_at for non-bot PRs
- last sync → merged uses the latest pull_request-event run on the head SHA
- deploy lead time is verify-deployment completed_at minus the stage commit time
- a flaky test is a Playwright test whose JSON status is exactly "flaky"
"""

import argparse
import io
import json
import math
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from datetime import datetime, timedelta, timezone
from zoneinfo import ZoneInfo

ET = ZoneInfo("America/New_York")
API = "https://api.github.com"
USER_AGENT = "marsharbel-ci-health"
API_VERSION = "2022-11-28"

QA_WORKFLOW = ".github/workflows/qa.yml"
BQ_WORKFLOW = ".github/workflows/quality.yml"
DEPLOY_WORKFLOW = ".github/workflows/deploy-stage.yml"
HEAVY_WORKFLOWS = frozenset({QA_WORKFLOW, BQ_WORKFLOW, DEPLOY_WORKFLOW})

DURATION_CONCLUSIONS = frozenset({"success", "failure"})
FAILURE_CONCLUSIONS = frozenset({"failure", "timed_out", "startup_failure"})
CANCELLED_CONCLUSIONS = frozenset({"cancelled", "canceled"})
VERIFY_JOB = "verify-deployment"
FLAKY_STATUS = "flaky"
MAX_PW_JSON_BYTES = 30_000_000
MAX_DOWNLOAD_BYTES = 40_000_000

# Standing rule: a red line is 3 flakes inside the last 50 runs. The hourly
# scan is capped below 50; the threshold stays 3, and the report says so.
FLAKE_RED_LINE = 3
FLAKE_POLICY_WINDOW = 50


class BudgetExceeded(Exception):
    pass


class GitHubError(Exception):
    pass


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    """Let the caller drop Authorization before following an artifact redirect."""

    def redirect_request(self, req, fp, code, msg, headers, newurl):
        raise urllib.error.HTTPError(req.full_url, code, msg, headers, fp)


def parse_time(value):
    if not isinstance(value, str) or not value:
        return None
    try:
        return datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None


def et_date(moment):
    return moment.astimezone(ET).date()


def percentile(values, pct):
    """Linear percentile. p50 of an even count is the midpoint of the two middle values."""
    nums = sorted(float(value) for value in values)
    if not nums:
        return None
    if len(nums) == 1 or pct <= 0:
        return nums[0]
    if pct >= 100:
        return nums[-1]
    rank = (len(nums) - 1) * (pct / 100.0)
    low = math.floor(rank)
    high = math.ceil(rank)
    if low == high:
        return nums[low]
    weight = rank - low
    return nums[low] * (1.0 - weight) + nums[high] * weight


def seconds_between(start, end):
    if start is None or end is None or end < start:
        return None
    return (end - start).total_seconds()


def run_duration_seconds(run):
    if run.get("status") not in (None, "completed"):
        return None
    if run.get("conclusion") not in DURATION_CONCLUSIONS:
        return None
    return seconds_between(parse_time(run.get("run_started_at")), parse_time(run.get("updated_at")))


def job_queue_seconds(job):
    return seconds_between(parse_time(job.get("created_at")), parse_time(job.get("started_at")))


def step_duration_seconds(step):
    if step.get("conclusion") == "skipped":
        return None
    return seconds_between(parse_time(step.get("started_at")), parse_time(step.get("completed_at")))


def is_shard_job(job):
    return "shard" in str(job.get("name") or "").lower()


def branch_class(branch):
    name = branch or ""
    if name.startswith("promote/"):
        return "promote"
    if name.startswith("bot/"):
        return "bot"
    return "feature"


def is_bot_pr(pull):
    user = pull.get("user") or {}
    login = user.get("login") or ""
    if user.get("type") == "Bot" or login.endswith("[bot]"):
        return True
    ref = ((pull.get("head") or {}).get("ref")) or ""
    return ref.startswith("bot/") or ref.startswith("promote/")


def workflow_file(workflow):
    path = workflow.get("path") or ""
    return path.rsplit("/", 1)[-1]


def workflow_paths_on_disk(root):
    """Workflow files in this checkout. Historical Actions workflows are ignored."""
    folder = os.path.join(root, ".github", "workflows")
    if not os.path.isdir(folder):
        return None
    found = set()
    for name in os.listdir(folder):
        if name.endswith(".yml") or name.endswith(".yaml"):
            found.add(".github/workflows/" + name)
    return found


def _newest(runs):
    def key(run):
        return run.get("run_started_at") or run.get("created_at") or ""

    return sorted(runs, key=key, reverse=True)


def duration_rows(workflow, runs):
    grouped = {}
    for run in runs:
        duration = run_duration_seconds(run)
        if duration is None:
            continue
        event = run.get("event") or "unknown"
        grouped.setdefault(event, []).append((duration, run))
    rows = []
    for event, pairs in sorted(grouped.items()):
        ordered = sorted(pairs, key=lambda pair: pair[1].get("created_at") or "")
        durations = [pair[0] for pair in pairs]
        failures = sum(1 for _, run in pairs if run.get("conclusion") == "failure")
        rows.append({
            "workflow": workflow.get("name") or workflow_file(workflow),
            "path": workflow.get("path") or "",
            "event": event,
            "n": len(pairs),
            "p50": percentile(durations, 50),
            "p90": percentile(durations, 90),
            "failures": failures,
            "oldest_run_id": ordered[0][1].get("id"),
            "newest_run_id": ordered[-1][1].get("id"),
        })
    return rows


def queue_summary(workflow, jobs):
    queues = []
    for job in jobs:
        queued = job_queue_seconds(job)
        if queued is None:
            continue
        queues.append(queued)
    if not queues:
        return None
    return {
        "workflow": workflow.get("name") or workflow_file(workflow),
        "path": workflow.get("path") or "",
        "n_jobs": len(queues),
        "p50": percentile(queues, 50),
        "p90": percentile(queues, 90),
    }


def slowest_shard_summary(workflow, jobs_by_run):
    slowest = []
    for jobs in jobs_by_run:
        queues = []
        for job in jobs:
            if not is_shard_job(job):
                continue
            queued = job_queue_seconds(job)
            if queued is None:
                continue
            queues.append(queued)
        if queues:
            slowest.append(max(queues))
    if not slowest:
        return None
    return {
        "workflow": workflow.get("name") or workflow_file(workflow),
        "path": workflow.get("path") or "",
        "n_runs": len(slowest),
        "p50": percentile(slowest, 50),
        "p90": percentile(slowest, 90),
        "max": max(slowest),
    }


def _day_keys(now, full_days):
    today = et_date(now)
    start = today - timedelta(days=full_days)
    days = []
    cursor = start
    while cursor < today:
        days.append(cursor)
        cursor += timedelta(days=1)
    return days, today


def window_start(now, full_days):
    days, _today = _day_keys(now, full_days)
    first = days[0] if days else et_date(now)
    return datetime(first.year, first.month, first.day, tzinfo=ET)


def merges_report(pulls, now, full_days):
    days, today = _day_keys(now, full_days)
    counts = {day: 0 for day in days}
    today_count = 0
    for pull in pulls:
        merged = parse_time(pull.get("merged_at"))
        if not _merged_into_stage(pull):
            continue
        day = et_date(merged)
        if day == today:
            today_count += 1
        elif day in counts:
            counts[day] += 1
    series = [counts[day] for day in days]
    return {
        "timezone": "America/New_York",
        "full_days": full_days,
        "days": [{"date": day.isoformat(), "count": counts[day], "partial": False} for day in days],
        "mean": (sum(series) / len(series)) if series else None,
        "median": percentile(series, 50) if series else None,
        "today": today.isoformat(),
        "today_count": today_count,
    }


def _merged_into_stage(pull):
    return (pull.get("base") or {}).get("ref") == "stage" and parse_time(pull.get("merged_at")) is not None


def opened_to_merged(pulls, now, lead_days):
    cutoff = now - timedelta(days=lead_days)
    hours = []
    for pull in pulls:
        if not _merged_into_stage(pull) or is_bot_pr(pull):
            continue
        merged = parse_time(pull.get("merged_at"))
        created = parse_time(pull.get("created_at"))
        if merged is None or created is None or merged < cutoff or merged > now:
            continue
        delta = seconds_between(created, merged)
        if delta is None:
            continue
        hours.append(delta / 3600.0)
    return {"n": len(hours), "p50_hours": percentile(hours, 50), "p90_hours": percentile(hours, 90)}


def last_sync_to_merged(pairs):
    """pairs are (merged_at, latest pull_request run created_at) datetimes."""
    minutes = []
    for merged, synced in pairs:
        delta = seconds_between(synced, merged)
        if delta is None:
            continue
        minutes.append(delta / 60.0)
    return {
        "n": len(minutes),
        "p50_minutes": percentile(minutes, 50),
        "p90_minutes": percentile(minutes, 90),
    }


def _in_et_window(moment, now, full_days):
    if moment is None:
        return False
    days, today = _day_keys(now, full_days)
    day = et_date(moment)
    return day == today or day in days


def deploy_report(runs, jobs_by_run_id, now, full_days):
    days, today = _day_keys(now, full_days)
    success_days = {day: 0 for day in days}
    today_success = 0
    n_success = 0
    n_failure = 0
    n_cancelled = 0
    leads = []
    for run in runs:
        moment = parse_time((run.get("head_commit") or {}).get("timestamp"))
        if moment is None:
            moment = parse_time(run.get("run_started_at")) or parse_time(run.get("created_at"))
        if not _in_et_window(moment, now, full_days):
            continue
        conclusion = run.get("conclusion") or ""
        if conclusion in CANCELLED_CONCLUSIONS:
            n_cancelled += 1
            continue
        if conclusion == "success":
            n_success += 1
            day = et_date(moment)
            if day == today:
                today_success += 1
            elif day in success_days:
                success_days[day] += 1
        elif conclusion in FAILURE_CONCLUSIONS:
            n_failure += 1
        jobs = jobs_by_run_id.get(run.get("id")) or []
        if conclusion != "success":
            continue
        verify = next((job for job in jobs if job.get("name") == VERIFY_JOB), None)
        if verify is None or verify.get("conclusion") != "success":
            continue
        commit = parse_time((run.get("head_commit") or {}).get("timestamp"))
        finished = parse_time(verify.get("completed_at"))
        lead = seconds_between(commit, finished)
        if lead is None:
            continue
        leads.append(lead)
    finished = n_success + n_failure
    series = [success_days[day] for day in days]
    return {
        "n_success": n_success,
        "n_failure": n_failure,
        "n_cancelled": n_cancelled,
        "change_failure_rate": (n_failure / finished) if finished else None,
        "per_full_day_mean": (sum(series) / len(series)) if series else None,
        "today_success": today_success,
        "lead_seconds": {
            "n": len(leads),
            "p50": percentile(leads, 50),
            "p90": percentile(leads, 90),
        },
    }


def max_step_seconds(jobs):
    durations = {}
    for job in jobs:
        for step in job.get("steps") or []:
            if not isinstance(step, dict):
                continue
            name = step.get("name") or ""
            if not name:
                continue
            seconds = step_duration_seconds(step)
            if seconds is None:
                continue
            prior = durations.get(name)
            if prior is None or seconds > prior:
                durations[name] = seconds
    return durations


def qa_step_regressions(runs, jobs_by_run_id, now, ratio=1.5, min_delta=60, min_samples=3):
    """Flag a QA step whose latest run exceeds 1.5× the median of the other 7-day samples."""
    window_start = now - timedelta(days=7)
    usable = []
    for run in runs:
        if run.get("conclusion") != "success":
            continue
        updated = parse_time(run.get("updated_at"))
        if updated is None or updated < window_start or updated > now + timedelta(minutes=5):
            continue
        jobs = jobs_by_run_id.get(run.get("id")) or []
        if not jobs:
            continue
        usable.append((updated, max_step_seconds(jobs)))
    usable.sort(key=lambda item: item[0])
    if len(usable) < min_samples + 1:
        return []
    latest = usable[-1][1]
    baseline = usable[:-1]
    samples = {}
    for _updated, steps in baseline:
        for name, seconds in steps.items():
            samples.setdefault(name, []).append(seconds)
    found = []
    for name, current in latest.items():
        history = samples.get(name) or []
        if len(history) < min_samples:
            continue
        median = percentile(history, 50)
        if median is None or median <= 0:
            continue
        if current < median * ratio or current - median < min_delta:
            continue
        found.append({
            "step": name,
            "latest": current,
            "median": median,
            "samples": len(history),
            "ratio": current / median,
        })
    found.sort(key=lambda row: row["ratio"], reverse=True)
    return found


def iter_flaky_tests(report):
    if not isinstance(report, dict):
        return

    def walk(suite, prefix, inherited_file):
        if not isinstance(suite, dict):
            return
        title = suite.get("title") or ""
        file_here = suite.get("file") or inherited_file or ""
        base = file_here.rsplit("/", 1)[-1]
        # Playwright's top suite title is often the file name. Don't repeat it.
        if title and title not in (file_here, base):
            here = prefix + [title]
        else:
            here = prefix
        for spec in suite.get("specs") or []:
            if not isinstance(spec, dict):
                continue
            spec_title = spec.get("title") or ""
            titles = here + ([spec_title] if spec_title else [])
            file_name = spec.get("file") or file_here
            label = " › ".join(titles)
            for test in spec.get("tests") or []:
                if not isinstance(test, dict) or test.get("status") != FLAKY_STATUS:
                    continue
                project = test.get("projectName") or "default"
                yield {
                    "file": file_name,
                    "title": label,
                    "project": project,
                    "id": "%s :: %s [%s]" % (file_name, label, project),
                }
        for child in suite.get("suites") or []:
            yield from walk(child, here, file_here)

    for suite in report.get("suites") or []:
        yield from walk(suite, [], "")


def flake_rows(reports_by_run, red_line):
    hits = {}
    scanned = 0
    for run_id, reports in reports_by_run:
        scanned += 1
        seen = set()
        for report in reports:
            for test in iter_flaky_tests(report):
                seen.add(test["id"])
        for identity in seen:
            hits.setdefault(identity, set()).add(run_id)
    rows = []
    for identity, run_ids in hits.items():
        count = len(run_ids)
        rows.append({
            "id": identity,
            "runs": count,
            "red": count >= red_line,
            "run_ids": sorted(run_ids),
        })
    rows.sort(key=lambda row: (-int(row["red"]), -row["runs"], row["id"]))
    return scanned, rows


def action_required_report(runs, cap):
    by_class = {"promote": 0, "bot": 0, "feature": 0}
    by_branch = {}
    kept = runs[:cap]
    for run in kept:
        branch = run.get("head_branch") or ""
        kind = branch_class(branch)
        by_class[kind] += 1
        label = branch or "(none)"
        by_branch[label] = by_branch.get(label, 0) + 1
    return {"cap": cap, "n": len(kept), "by_class": by_class, "by_branch": by_branch}


def _fmt(value, digits):
    if value is None:
        return "n/a"
    return "%.*f" % (digits, value)


def _seconds(value):
    if value is None:
        return "n/a"
    return str(int(round(value)))


def headline_lines(report):
    merges = report["merges"]
    opened = report["lead_time"]["opened_to_merged"]
    synced = report["lead_time"]["last_sync_to_merged"]
    deploy = report["deploy"]
    lead = deploy["lead_seconds"]
    flakes = report["flakes"]
    classes = report["action_required"]["by_class"]
    bq_duration = next(
        (row for row in report["durations"] if row["path"] == BQ_WORKFLOW and row["event"] == "pull_request"),
        None,
    )
    bq_shard = next((row for row in report["slowest_shard_queue"] if row["path"] == BQ_WORKFLOW), None)
    red = sum(1 for row in flakes["tests"] if row["red"])
    rate = deploy["change_failure_rate"]
    rate_text = "n/a" if rate is None else "%.1f%% (%d failed / %d finished)" % (
        rate * 100.0, deploy["n_failure"], deploy["n_success"] + deploy["n_failure"])
    lines = [
        "Merges/day (%d full ET days): mean %s, median %s (today %s partial: %d)" % (
            merges["full_days"], _fmt(merges["mean"], 2), _fmt(merges["median"], 2),
            merges["today"], merges["today_count"]),
        "Opened → merged (7d, non-bot, n=%d): p50 %s h, p90 %s h" % (
            opened["n"], _fmt(opened["p50_hours"], 2), _fmt(opened["p90_hours"], 2)),
        "Last sync → merged (n=%d): p50 %s min, p90 %s min" % (
            synced["n"], _fmt(synced["p50_minutes"], 0), _fmt(synced["p90_minutes"], 0)),
        "Stage deploys/day (%d full ET days): mean %s (today partial: %d)" % (
            merges["full_days"], _fmt(deploy["per_full_day_mean"], 2), deploy["today_success"]),
        "Lead time merge → verify-deployment: p50 %s s, p90 %s s (n=%d)" % (
            _seconds(lead["p50"]), _seconds(lead["p90"]), lead["n"]),
        "Change-failure proxy: %s" % rate_text,
    ]
    if bq_shard is None:
        lines.append("Browser quality slowest-shard queue: n/a")
    else:
        lines.append(
            "Browser quality slowest-shard queue: p50 %s s, max %s s (n=%d)" % (
                _seconds(bq_shard["p50"]), _seconds(bq_shard["max"]), bq_shard["n_runs"]))
    if bq_duration is None:
        lines.append("Browser quality duration (pull_request): n/a")
    else:
        lines.append(
            "Browser quality duration (pull_request): p50 %s s, p90 %s s (n=%d, failures %d, runs %s..%s)" % (
                _seconds(bq_duration["p50"]), _seconds(bq_duration["p90"]), bq_duration["n"],
                bq_duration["failures"], bq_duration["oldest_run_id"], bq_duration["newest_run_id"]))
    lines.append(
        "Flaky tests: %d (red lines: %d; scanned %d runs, policy %d of %d)" % (
            len(flakes["tests"]), red, flakes["runs_scanned"], flakes["red_line"], flakes["policy_window"]))
    lines.append(
        "action_required: promote %d, bot %d, feature %d (n=%d, cap %d)" % (
            classes["promote"], classes["bot"], classes["feature"],
            report["action_required"]["n"], report["action_required"]["cap"]))
    return lines


def render_markdown(report):
    lines = ["# CI health", ""]
    if report.get("actions_run_id"):
        lines.extend(["Actions run %s." % report["actions_run_id"], ""])
    if report.get("partial"):
        lines.extend([
            "> Partial report: %s" % (report.get("partial_reason") or "stopped early"),
            "",
        ])
    lines.extend([
        "Generated %s (%s)." % (report["generated_at_et"], report["generated_at"]),
        "",
        "Duration is `updated_at` minus `run_started_at` on completed success or failure runs. "
        "Job queue is `started_at` minus `created_at`. The slowest-shard queue is the max queue "
        "among that run's shard jobs. Merges per day and deploy frequency use America/New_York, "
        "including days with zero. Lead time is `verify-deployment` `completed_at` minus the "
        "stage commit timestamp.",
        "",
        "## Headline",
        "",
    ])
    for line in report["headline"]:
        lines.append("- %s" % line)
    lines.extend(["", "## Workflow duration (seconds)", ""])
    lines.append("| Workflow | Event | n | p50 | p90 | failures | runs |")
    lines.append("| --- | --- | ---: | ---: | ---: | ---: | --- |")
    if not report["durations"]:
        lines.append("| n/a | n/a | 0 | n/a | n/a | 0 | n/a |")
    for row in report["durations"]:
        lines.append("| %s | %s | %d | %s | %s | %d | %s..%s |" % (
            row["workflow"], row["event"], row["n"], _seconds(row["p50"]), _seconds(row["p90"]),
            row["failures"], row["oldest_run_id"], row["newest_run_id"]))
    lines.extend(["", "## Job queue (seconds)", ""])
    lines.append("| Workflow | jobs | p50 | p90 | runs sampled |")
    lines.append("| --- | ---: | ---: | ---: | ---: |")
    if not report["job_queue"]:
        lines.append("| n/a | 0 | n/a | n/a | 0 |")
    for row in report["job_queue"]:
        lines.append("| %s | %d | %s | %s | %d |" % (
            row["workflow"], row["n_jobs"], _seconds(row["p50"]), _seconds(row["p90"]), row["n_runs"]))
    lines.extend(["", "## Slowest-shard queue (seconds)", ""])
    lines.append("| Workflow | runs | p50 | p90 | max |")
    lines.append("| --- | ---: | ---: | ---: | ---: |")
    if not report["slowest_shard_queue"]:
        lines.append("| n/a | 0 | n/a | n/a | n/a |")
    for row in report["slowest_shard_queue"]:
        lines.append("| %s | %d | %s | %s | %s |" % (
            row["workflow"], row["n_runs"], _seconds(row["p50"]), _seconds(row["p90"]), _seconds(row["max"])))
    merges = report["merges"]
    lines.extend(["", "## Merges into stage per America/New_York day", ""])
    lines.append("| Date | Merges |")
    lines.append("| --- | ---: |")
    for day in merges["days"]:
        if day["count"]:
            lines.append("| %s | %d |" % (day["date"], day["count"]))
    lines.append("| %s (partial) | %d |" % (merges["today"], merges["today_count"]))
    lines.extend(["", "## Flaky tests", ""])
    lines.append(
        "Flaky tests are reported, never auto-skipped. A red line means the test was flaky "
        "in %d or more of the scanned runs (policy: %d of the last %d). Quarantine happens "
        "only through an explicit pull request that links an issue and names an expiry."
        % (report["flakes"]["red_line"], report["flakes"]["red_line"], report["flakes"]["policy_window"]))
    lines.append("")
    if not report["flakes"]["tests"]:
        lines.append("No Playwright test with status `flaky` in the %d scanned runs." % report["flakes"]["runs_scanned"])
    else:
        lines.append("| | Test | Flaky runs |")
        lines.append("| --- | --- | ---: |")
        for row in report["flakes"]["tests"]:
            mark = "RED" if row["red"] else ""
            identity = row["id"].replace("|", "/")
            lines.append("| %s | `%s` | %d |" % (mark, identity, row["runs"]))
    lines.extend(["", "## QA step regressions vs the 7-day sample median", ""])
    lines.append(
        "The latest successful sampled QA run is compared with the median of the other "
        "successful QA runs in the last 7 days. A step is listed when that median has at "
        "least 3 samples and the latest duration is at least 1.5× the median and at least "
        "60 seconds slower. Shard jobs contribute the slowest copy of each step name.")
    lines.append("")
    if not report["qa_step_regressions"]:
        lines.append("No QA step regressed past that bar in this sample.")
    else:
        lines.append("| Step | Latest s | 7-day median s | samples | ratio |")
        lines.append("| --- | ---: | ---: | ---: | ---: |")
        for row in report["qa_step_regressions"]:
            lines.append("| %s | %s | %s | %d | %s |" % (
                row["step"], _seconds(row["latest"]), _seconds(row["median"]),
                row["samples"], _fmt(row["ratio"], 2)))
    required = report["action_required"]
    lines.extend(["", "## action_required by branch class", ""])
    lines.append(
        "Newest %d runs with conclusion action_required (cap %d). "
        "`promote/` is the stage-to-main PR, `bot/` is post-merge regen, everything else is feature."
        % (required["n"], required["cap"]))
    lines.append("")
    lines.append("| Branch | Class | Runs |")
    lines.append("| --- | --- | ---: |")
    for branch, count in sorted(required["by_branch"].items(), key=lambda item: (-item[1], item[0])):
        lines.append("| `%s` | %s | %d |" % (branch, branch_class(branch if branch != "(none)" else ""), count))
    lines.extend([
        "",
        "Sample caps: last %d runs for duration, %d job-level runs on QA / Browser quality / Deploy, "
        "%d job-level run on each other workflow, %d Browser quality runs for flake artifacts, "
        "%d API requests." % (
            report["caps"]["n_runs"], report["caps"]["job_runs_heavy"],
            report["caps"]["job_runs_light"], report["caps"]["flake_runs"],
            report["caps"]["max_requests"]),
        "",
    ])
    return "\n".join(lines)


def _clamp(value, low, high):
    return max(low, min(high, value))


def _env_int(name, default, low, high):
    raw = os.environ.get(name)
    if raw is None or not str(raw).strip():
        return default
    try:
        value = int(str(raw).strip())
    except ValueError:
        return default
    return _clamp(value, low, high)


def config_from_env(environ=None):
    if environ is not None:
        previous = os.environ
        os.environ = environ
        try:
            return _config_from_current_env()
        finally:
            os.environ = previous
    return _config_from_current_env()


def _config_from_current_env():
    return {
        "n_runs": _env_int("CI_HEALTH_N", 30, 1, 50),
        "job_runs_heavy": _env_int("CI_HEALTH_JOB_RUNS", 6, 1, 15),
        "job_runs_light": _env_int("CI_HEALTH_JOB_RUNS_LIGHT", 1, 0, 3),
        "flake_runs": _env_int("CI_HEALTH_FLAKE_RUNS", 4, 0, 15),
        "max_requests": _env_int("CI_HEALTH_MAX_REQUESTS", 160, 20, 250),
        "action_required_cap": _env_int("CI_HEALTH_ACTION_REQUIRED_CAP", 200, 1, 300),
        "full_days": _env_int("CI_HEALTH_FULL_DAYS", 14, 1, 30),
        "lead_days": 7,
        "sync_sample": _env_int("CI_HEALTH_SYNC_SAMPLE", 8, 0, 20),
        "pull_pages": 4,
        "deploy_pages": 4,
        "action_required_pages": 2,
        "deadline_seconds": _env_int("CI_HEALTH_DEADLINE_SECONDS", 420, 30, 540),
        "flake_red_line": FLAKE_RED_LINE,
        "flake_policy_window": FLAKE_POLICY_WINDOW,
    }


def _select_measured(runs, limit):
    chosen = []
    for run in _newest(runs):
        if run.get("conclusion") not in DURATION_CONCLUSIONS:
            continue
        chosen.append(run)
        if len(chosen) >= limit:
            break
    return chosen


class GitHubClient:
    def __init__(self, token, repo, max_requests, deadline_seconds, transport=None, clock=None, sleep=None):
        self.token = token
        self.repo = repo
        self.max_requests = max_requests
        self.clock = clock or time.monotonic
        self.deadline = self.clock() + deadline_seconds
        self.transport = transport or self._urllib_transport
        self.sleep = sleep or time.sleep
        self.request_count = 0

    def _budget(self):
        if self.request_count >= self.max_requests:
            raise BudgetExceeded("API request cap %d" % self.max_requests)
        if self.clock() > self.deadline:
            raise BudgetExceeded("time budget elapsed after %d requests" % self.request_count)

    def _headers(self, url):
        host = urllib.parse.urlparse(url).hostname or ""
        headers = {"User-Agent": USER_AGENT, "Accept": "application/vnd.github+json"}
        if host == "api.github.com":
            headers["Authorization"] = "Bearer %s" % self.token
            headers["X-GitHub-Api-Version"] = API_VERSION
        return headers

    def _urllib_transport(self, url, headers):
        request = urllib.request.Request(url, headers=headers, method="GET")
        opener = urllib.request.build_opener(_NoRedirect)
        try:
            response = opener.open(request, timeout=45)
        except urllib.error.HTTPError as exc:
            body = exc.read(64_000)
            return exc.code, dict(exc.headers.items()), body
        try:
            return response.status, dict(response.headers.items()), self._read_limited(response)
        finally:
            response.close()

    def _read_limited(self, response):
        chunks = []
        total = 0
        while True:
            chunk = response.read(65_536)
            if not chunk:
                break
            total += len(chunk)
            if total > MAX_DOWNLOAD_BYTES:
                raise GitHubError("response exceeded %d bytes" % MAX_DOWNLOAD_BYTES)
            chunks.append(chunk)
        return b"".join(chunks)

    def _once(self, url):
        self._budget()
        self.request_count += 1
        return self.transport(url, self._headers(url))

    def _request(self, url, allow_redirect=False):
        status, headers, body = self._once(url)
        if status in (502, 503, 504):
            self.sleep(1)
            status, headers, body = self._once(url)
        if status in (301, 302, 303, 307, 308) and allow_redirect:
            location = headers.get("Location") or headers.get("location")
            if not location:
                raise GitHubError("redirect from %s had no Location" % url)
            self._budget()
            self.request_count += 1
            status, headers, body = self.transport(location, self._headers(location))
        if status == 429 or (status == 403 and b"rate limit" in body.lower()):
            raise BudgetExceeded("GitHub rate limit at %s" % url.split("?", 1)[0])
        if status >= 400:
            detail = body.decode("utf-8", "replace")[:200].replace("\n", " ")
            raise GitHubError("HTTP %s for %s (%s)" % (status, url.split("?", 1)[0], detail))
        return headers, body

    def _get_json(self, path):
        _headers, body = self._request(API + path)
        try:
            return json.loads(body.decode("utf-8"))
        except json.JSONDecodeError as exc:
            raise GitHubError("invalid JSON from %s" % path.split("?", 1)[0]) from exc

    def list_workflows(self):
        payload = self._get_json("/repos/%s/actions/workflows?per_page=100" % self.repo)
        workflows = payload.get("workflows")
        if not isinstance(workflows, list):
            raise GitHubError("workflow list missing")
        active = [item for item in workflows if item.get("state") == "active" and workflow_file(item)]
        active.sort(key=lambda item: workflow_file(item))
        return active

    def list_runs(self, filename, per_page, max_pages, created=None):
        runs = []
        safe_name = urllib.parse.quote(filename)
        for page in range(1, max_pages + 1):
            params = {"status": "completed", "per_page": per_page, "page": page}
            if created:
                params["created"] = created
            query = urllib.parse.urlencode(params)
            try:
                payload = self._get_json(
                    "/repos/%s/actions/workflows/%s/runs?%s" % (self.repo, safe_name, query))
            except GitHubError as exc:
                print("ci-health: runs %s page %d: %s" % (filename, page, exc), file=sys.stderr)
                break
            batch = payload.get("workflow_runs")
            if not isinstance(batch, list) or not batch:
                break
            runs.extend(batch)
            if len(batch) < per_page:
                break
        return runs

    def list_jobs(self, run_id):
        try:
            payload = self._get_json(
                "/repos/%s/actions/runs/%s/jobs?per_page=100" % (self.repo, run_id))
        except GitHubError as exc:
            print("ci-health: jobs %s: %s" % (run_id, exc), file=sys.stderr)
            return []
        jobs = payload.get("jobs")
        return jobs if isinstance(jobs, list) else []

    def list_pulls(self, max_pages, stop_before):
        pulls = []
        for page in range(1, max_pages + 1):
            params = urllib.parse.urlencode({
                "state": "closed",
                "base": "stage",
                "sort": "updated",
                "direction": "desc",
                "per_page": 100,
                "page": page,
            })
            payload = self._get_json("/repos/%s/pulls?%s" % (self.repo, params))
            if not isinstance(payload, list) or not payload:
                break
            newest = parse_time(payload[0].get("updated_at"))
            if newest is not None and newest < stop_before:
                break
            pulls.extend(payload)
            if len(payload) < 100:
                break
        return pulls

    def list_action_required(self, created, max_pages):
        runs = []
        for page in range(1, max_pages + 1):
            params = urllib.parse.urlencode({
                "status": "action_required",
                "per_page": 100,
                "page": page,
                "created": created,
            })
            try:
                payload = self._get_json("/repos/%s/actions/runs?%s" % (self.repo, params))
            except GitHubError as exc:
                print("ci-health: action_required: %s" % exc, file=sys.stderr)
                break
            batch = payload.get("workflow_runs")
            if not isinstance(batch, list) or not batch:
                break
            runs.extend(batch)
            if len(batch) < 100:
                break
        return runs

    def list_pull_request_runs(self, sha):
        params = urllib.parse.urlencode({
            "event": "pull_request",
            "head_sha": sha,
            "per_page": 20,
        })
        try:
            payload = self._get_json("/repos/%s/actions/runs?%s" % (self.repo, params))
        except GitHubError as exc:
            print("ci-health: pull_request runs %s: %s" % (sha[:12], exc), file=sys.stderr)
            return []
        batch = payload.get("workflow_runs")
        if not isinstance(batch, list):
            return []
        return [run for run in batch if run.get("event") == "pull_request"]

    def playwright_reports(self, run_id):
        try:
            payload = self._get_json(
                "/repos/%s/actions/runs/%s/artifacts?per_page=100" % (self.repo, run_id))
        except GitHubError as exc:
            print("ci-health: artifacts %s: %s" % (run_id, exc), file=sys.stderr)
            return []
        artifacts = payload.get("artifacts")
        if not isinstance(artifacts, list):
            return []
        reports = []
        for artifact in artifacts:
            name = artifact.get("name") or ""
            if not name.startswith("pw-spec-timings-") or artifact.get("expired"):
                continue
            url = artifact.get("archive_download_url")
            if not url:
                continue
            try:
                _headers, body = self._request(url, allow_redirect=True)
                reports.extend(load_pw_results_from_zip(body))
            except (GitHubError, BudgetExceeded):
                raise
            except Exception as exc:
                print("ci-health: pw zip %s: %s" % (name, exc), file=sys.stderr)
        return reports


def load_pw_results_from_zip(blob):
    reports = []
    try:
        archive = zipfile.ZipFile(io.BytesIO(blob))
    except zipfile.BadZipFile:
        return reports
    with archive:
        for info in archive.infolist():
            if info.is_dir():
                continue
            base = info.filename.rsplit("/", 1)[-1]
            if base != "pw-results.json" or info.file_size > MAX_PW_JSON_BYTES:
                continue
            try:
                with archive.open(info) as handle:
                    raw = handle.read(MAX_PW_JSON_BYTES + 1)
                if len(raw) > MAX_PW_JSON_BYTES:
                    continue
                payload = json.loads(raw)
            except (json.JSONDecodeError, zipfile.BadZipFile, RuntimeError):
                continue
            if isinstance(payload, dict):
                reports.append(payload)
    return reports


def _latest_sync(runs, before=None):
    """Latest pull_request run at or before the merge.

    Closing a pull request starts another pull_request run (preview cleanup).
    That run is after merged_at and is not the last sync.
    """
    moments = []
    for run in runs:
        moment = parse_time(run.get("created_at"))
        if moment is None:
            continue
        if before is not None and moment > before:
            continue
        moments.append(moment)
    return max(moments) if moments else None


def sync_candidates(pulls, now, lead_days):
    candidates = []
    for pull in pulls:
        if not _merged_into_stage(pull) or is_bot_pr(pull):
            continue
        merged = parse_time(pull.get("merged_at"))
        if merged is None or merged < now - timedelta(days=lead_days) or merged > now:
            continue
        sha = ((pull.get("head") or {}).get("sha")) or ""
        if not sha:
            continue
        candidates.append((merged, sha))
    candidates.sort(key=lambda item: item[0], reverse=True)
    return candidates


def take_sync_pairs(candidates, limit, lookup):
    """Keep looking past heads that have no pull_request run.

    Autosync dispatches workflow_dispatch runs and never starts pull_request,
    so the newest merged PRs can have nothing to measure. lookup returns a run
    list, or None when the caller must stop.
    """
    pairs = []
    lookups = 0
    max_lookups = min(24, max(limit * 3, limit))
    for merged, sha in candidates:
        if len(pairs) >= limit or lookups >= max_lookups:
            break
        lookups += 1
        runs = lookup(sha)
        if runs is None:
            break
        synced = _latest_sync(runs, before=merged)
        if synced is not None:
            pairs.append((merged, synced))
    return pairs


def collect(client, config, now=None):
    now = now or datetime.now(timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)
    partial_reason = ""
    workflows = []
    durations = []
    job_queue = []
    slowest = []
    jobs_by_run_id = {}
    qa_runs = []
    deploy_runs = []
    bq_runs = []
    pulls = []
    action_runs = []
    sync_pairs = []
    flake_reports = []
    start = window_start(now, config["full_days"])
    created = ">=" + start.astimezone(timezone.utc).date().isoformat()

    def guarded(label, fn):
        nonlocal partial_reason
        if partial_reason:
            return None
        try:
            return fn()
        except BudgetExceeded as exc:
            partial_reason = "%s: %s" % (label, exc)
            print("ci-health: %s" % partial_reason, file=sys.stderr)
            return None
        except GitHubError as exc:
            if label == "workflows":
                raise
            partial_reason = "%s: %s" % (label, exc)
            print("ci-health: %s" % partial_reason, file=sys.stderr)
            return None

    found = guarded("workflows", client.list_workflows)
    if found is None and not partial_reason:
        found = []
    workflows = found or []
    allowed = config.get("workflow_paths")
    if allowed is None:
        allowed = workflow_paths_on_disk(config.get("root") or os.getcwd())
    if allowed is not None:
        workflows = [workflow for workflow in workflows if workflow.get("path") in allowed]

    for workflow in workflows:
        filename = workflow_file(workflow)
        path = workflow.get("path") or ""
        if path == DEPLOY_WORKFLOW:
            runs = guarded(
                "deploy runs",
                lambda filename=filename: client.list_runs(
                    filename, 100, config["deploy_pages"], created=created))
        else:
            runs = guarded(
                "runs %s" % filename,
                lambda filename=filename: client.list_runs(filename, config["n_runs"], 1))
        if not runs:
            continue
        if path == DEPLOY_WORKFLOW:
            deploy_runs = runs
        if path == QA_WORKFLOW:
            qa_runs = runs
        if path == BQ_WORKFLOW:
            bq_runs = runs
        durations.extend(duration_rows(workflow, _select_measured(runs, config["n_runs"])))
        limit = config["job_runs_heavy"] if path in HEAVY_WORKFLOWS else config["job_runs_light"]
        if limit <= 0:
            continue
        sampled = _select_measured(runs, limit)
        collected = []
        for run in sampled:
            jobs = guarded("jobs %s" % run.get("id"), lambda run=run: client.list_jobs(run.get("id")))
            if jobs is None:
                break
            jobs_by_run_id[run.get("id")] = jobs
            collected.append(jobs)
        summary = queue_summary(workflow, [job for jobs in collected for job in jobs])
        if summary is not None:
            summary["n_runs"] = len(collected)
            job_queue.append(summary)
        shard = slowest_shard_summary(workflow, collected)
        if shard is not None:
            slowest.append(shard)

    pulls = guarded(
        "pulls",
        lambda: client.list_pulls(config["pull_pages"], start)) or []
    action_runs = guarded(
        "action_required",
        lambda: client.list_action_required(created, config["action_required_pages"])) or []
    in_window = []
    for run in action_runs:
        created_at = parse_time(run.get("created_at"))
        if created_at is not None and (created_at < start or created_at > now + timedelta(hours=1)):
            continue
        in_window.append(run)
    action_runs = in_window

    def lookup_sync(sha):
        return guarded("sync %s" % sha[:7], lambda sha=sha: client.list_pull_request_runs(sha))

    sync_pairs = take_sync_pairs(
        sync_candidates(pulls, now, config["lead_days"]),
        config["sync_sample"],
        lookup_sync,
    )

    for run in _select_measured(bq_runs, config["flake_runs"]):
        reports = guarded(
            "flakes %s" % run.get("id"),
            lambda run=run: client.playwright_reports(run.get("id")))
        if reports is None:
            break
        flake_reports.append((run.get("id"), reports))

    scanned, flakes = flake_rows(flake_reports, config["flake_red_line"])
    merges = merges_report(pulls, now, config["full_days"])
    report = {
        "schema": 1,
        "repo": getattr(client, "repo", ""),
        "actions_run_id": os.environ.get("GITHUB_RUN_ID") or "",
        "generated_at": now.astimezone(timezone.utc).isoformat(),
        "generated_at_et": now.astimezone(ET).isoformat(),
        "partial": bool(partial_reason),
        "partial_reason": partial_reason,
        "requests": getattr(client, "request_count", None),
        "caps": {
            "n_runs": config["n_runs"],
            "job_runs_heavy": config["job_runs_heavy"],
            "job_runs_light": config["job_runs_light"],
            "flake_runs": config["flake_runs"],
            "max_requests": config["max_requests"],
        },
        "durations": durations,
        "job_queue": job_queue,
        "slowest_shard_queue": slowest,
        "merges": merges,
        "lead_time": {
            "opened_to_merged": opened_to_merged(pulls, now, config["lead_days"]),
            "last_sync_to_merged": last_sync_to_merged(sync_pairs),
        },
        "deploy": deploy_report(deploy_runs, jobs_by_run_id, now, config["full_days"]),
        "flakes": {
            "runs_scanned": scanned,
            "policy_window": config["flake_policy_window"],
            "red_line": config["flake_red_line"],
            "tests": flakes,
        },
        "qa_step_regressions": qa_step_regressions(qa_runs, jobs_by_run_id, now),
        "action_required": action_required_report(action_runs, config["action_required_cap"]),
    }
    report["headline"] = headline_lines(report)
    return report


def write_report(report, out_dir, summary_path=None):
    os.makedirs(out_dir, exist_ok=True)
    json_path = os.path.join(out_dir, "report.json")
    markdown = render_markdown(report)
    with open(json_path, "w", encoding="utf-8") as handle:
        json.dump(report, handle, indent=2, sort_keys=True)
        handle.write("\n")
    with open(os.path.join(out_dir, "summary.md"), "w", encoding="utf-8") as handle:
        handle.write(markdown)
    if summary_path:
        with open(summary_path, "a", encoding="utf-8") as handle:
            handle.write(markdown)
    return markdown


def main(argv=None):
    parser = argparse.ArgumentParser(description="Write the CI health report")
    parser.add_argument("--out", default="ci-health-report")
    parser.add_argument("--repo", default=os.environ.get("GITHUB_REPOSITORY", ""))
    args = parser.parse_args(argv)
    token = os.environ.get("GITHUB_TOKEN") or os.environ.get("GH_TOKEN") or ""
    repo = args.repo.strip()
    if not token:
        print("ci-health: GITHUB_TOKEN is not set", file=sys.stderr)
        return 1
    if not repo or "/" not in repo:
        print("ci-health: repo must be owner/name", file=sys.stderr)
        return 1
    config = config_from_env()
    client = GitHubClient(
        token=token,
        repo=repo,
        max_requests=config["max_requests"],
        deadline_seconds=config["deadline_seconds"],
    )
    try:
        report = collect(client, config)
    except GitHubError as exc:
        print("ci-health: %s" % exc, file=sys.stderr)
        return 1
    markdown = write_report(report, args.out, os.environ.get("GITHUB_STEP_SUMMARY"))
    print(markdown)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except KeyboardInterrupt:
        sys.exit(1)
