#!/usr/bin/env python3
"""Name open PRs that have been red on the same check for too long.

A check's red streak starts at its first failure after its last success on the
PR's own commits, so a new push (or a sync with stage) does not reset the clock.
Only PRs whose commits are all the agent's are read. Report only: it prints,
writes the job summary and raises warning annotations, and never fails the run.

Env: GH_TOKEN, GITHUB_REPOSITORY, BASE (stage), RED_HOURS (6), OWN_EMAIL,
SKIP_PR (regex of PR numbers).
"""

import json
import os
import re
import subprocess
from datetime import datetime, timezone

SYNC_EMAIL = "autosync@users.noreply.github.com"
BAD = {"failure", "timed_out"}


def is_own(commits, own_email):
    """True when every non-merge commit is the agent's (or the sync's)."""
    authors = {c["commit"]["author"]["email"] for c in commits if len(c["parents"]) < 2}
    return own_email in authors and authors <= {own_email, SYNC_EMAIL}


def results(check_runs):
    """{check name: (failed, completed_at)} from the latest finished run of each."""
    latest = {}
    for run in check_runs:
        if run.get("conclusion") not in BAD | {"success"}:
            continue
        name = run["name"]
        if name not in latest or run["completed_at"] > latest[name]["completed_at"]:
            latest[name] = run
    return {n: (r["conclusion"] in BAD, r["completed_at"]) for n, r in latest.items()}


def red_since(shas_newest_first, fetch):
    """{check name: start of its current red streak}."""
    since, closed, seen, failing = {}, set(), set(), set()
    for sha in shas_newest_first:
        for name, (failed, at) in results(fetch(sha)).items():
            # The newest finished run decides whether a check is red now, so a
            # check still running on the head is judged from an older commit.
            if name not in seen:
                seen.add(name)
                if failed:
                    failing.add(name)
            if name in failing and name not in closed:
                if failed:
                    since[name] = at
                else:
                    closed.add(name)
    return since


def age_hours(stamp, now):
    then = datetime.fromisoformat(stamp.replace("Z", "+00:00"))
    return (now - then).total_seconds() / 3600


def api(path, key=None):
    out = subprocess.run(
        ["gh", "api", "--paginate", path, "--jq", (".%s[]" % key) if key else ".[]"],
        text=True, capture_output=True, check=True, timeout=120,
    ).stdout
    return [json.loads(line) for line in out.splitlines() if line.strip()]


def main():
    repo = os.environ["GITHUB_REPOSITORY"]
    base = os.environ.get("BASE", "stage")
    limit = float(os.environ.get("RED_HOURS", "6"))
    own = os.environ["OWN_EMAIL"]
    skip = re.compile(os.environ.get("SKIP_PR") or r"^$")
    now = datetime.now(timezone.utc)
    lines = []
    read = 0
    for pr in api("repos/%s/pulls?state=open&base=%s&per_page=100" % (repo, base)):
        if pr["draft"] or skip.match(str(pr["number"])):
            continue
        commits = api("repos/%s/pulls/%d/commits?per_page=100" % (repo, pr["number"]))
        if not is_own(commits, own):
            continue
        read += 1
        shas = [c["sha"] for c in reversed(commits)][:30]
        streaks = red_since(
            shas, lambda sha: api("repos/%s/commits/%s/check-runs?per_page=100" % (repo, sha), "check_runs")
        )
        for name, stamp in sorted(streaks.items()):
            hours = age_hours(stamp, now)
            if hours > limit:
                lines.append("#%d %s: '%s' red for %.1f h (since %s)" % (pr["number"], pr["head"]["ref"], name, hours, stamp))
    for line in lines:
        print("::warning title=PR red too long::" + line)
    report = "### PRs red on one check for more than %g h\n\n" % limit
    report += "".join("- %s\n" % line for line in lines) or "None.\n"
    report += "\n%d of the agent's open PRs into %s read.\n" % (read, base)
    print(report)
    if os.environ.get("GITHUB_STEP_SUMMARY"):
        with open(os.environ["GITHUB_STEP_SUMMARY"], "a") as fh:
            fh.write(report)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
