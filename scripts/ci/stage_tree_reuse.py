#!/usr/bin/env python3
"""Decide whether a stage push can reuse a pull_request QA or Browser quality run.

The aggregate job records `git rev-parse HEAD^{tree}` of the commit it checked
out. On pull_request that commit is the merge ref. A stage push may skip the
heavy jobs only when the merged pull request's latest run of this workflow
succeeded and that recorded tree is the stage commit's tree. The required
check then cites that run id, the same way dispatch-gate skip-success does.

Any API error, missing artifact, failed or unfinished run, or tree mismatch
returns mode=run so the suite runs. Stdout is only `mode=` and `covered_run=`.
"""

import io
import json
import os
import re
import subprocess
import sys
import time
import zipfile
from urllib.parse import urlencode

WORKFLOWS = frozenset({"qa.yml", "quality.yml"})
HEX = re.compile(r"[0-9a-f]{40}")


def _run(mode, covered=""):
    if mode == "skip-success" and re.fullmatch(r"[0-9]+", str(covered or "")):
        return "skip-success", str(covered)
    return "run", ""


def stage_pull(pulls, stage_sha):
    """The one merged pull request this stage commit came from, or None."""
    if not isinstance(pulls, list):
        raise ValueError("pull list missing")
    matched = []
    for pr in pulls:
        if not isinstance(pr, dict):
            raise ValueError("malformed pull")
        base = (pr.get("base") or {}).get("ref")
        merge = pr.get("merge_commit_sha") or ""
        if base == "stage" and pr.get("merged_at") and merge == stage_sha:
            matched.append(pr)
    if len(matched) != 1:
        return None
    head = ((matched[0].get("head") or {}).get("sha")) or ""
    if not HEX.fullmatch(head):
        raise ValueError("pull head sha missing")
    return matched[0]


def latest_pull_request_run(runs, head_sha):
    if not isinstance(runs, list):
        raise ValueError("run list missing")
    relevant = []
    for run in runs:
        if not isinstance(run, dict):
            raise ValueError("malformed run")
        if run.get("event") != "pull_request" or run.get("head_sha") != head_sha:
            continue
        relevant.append(run)
    if not relevant:
        return None

    def key(run):
        try:
            run_id = int(run.get("id") or 0)
        except (TypeError, ValueError):
            run_id = 0
        return (run.get("created_at") or "", run_id)

    return max(relevant, key=key)


def tree_record(blob):
    if not isinstance(blob, (bytes, bytearray)) or not blob:
        raise ValueError("empty tested-tree artifact")
    with zipfile.ZipFile(io.BytesIO(blob)) as archive:
        names = [name for name in archive.namelist() if name == "tested-tree.json" or name.endswith("/tested-tree.json")]
        if len(names) != 1:
            raise ValueError("tested-tree.json missing")
        data = json.loads(archive.read(names[0]))
    if not isinstance(data, dict):
        raise ValueError("tested-tree malformed")
    return data


def decide(stage_sha, stage_tree, pulls, runs, artifact, workflow, repo):
    """Return (mode, covered_run). A mismatch is mode=run. Malformed input raises."""
    if workflow not in WORKFLOWS:
        raise ValueError("invalid workflow")
    if not HEX.fullmatch(stage_sha or "") or not HEX.fullmatch(stage_tree or ""):
        raise ValueError("invalid stage sha or tree")
    if not re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo or ""):
        raise ValueError("invalid repository")
    pr = stage_pull(pulls, stage_sha)
    if pr is None:
        return _run("run")
    run = latest_pull_request_run(runs, pr["head"]["sha"])
    if run is None:
        return _run("run")
    if run.get("status") != "completed" or run.get("conclusion") != "success":
        return _run("run")
    if run.get("path") != ".github/workflows/" + workflow:
        return _run("run")
    if (run.get("repository") or {}).get("full_name") != repo:
        return _run("run")
    if (run.get("head_repository") or {}).get("full_name") != repo:
        return _run("run")
    if not isinstance(artifact, dict):
        return _run("run")
    if artifact.get("tree") != stage_tree:
        return _run("run")
    if artifact.get("event") != "pull_request" or artifact.get("workflow") != workflow:
        return _run("run")
    if str(artifact.get("run_id")) != str(run.get("id")):
        return _run("run")
    if not HEX.fullmatch(str(artifact.get("commit") or "")):
        return _run("run")
    return _run("skip-success", run.get("id"))


def from_checkout(head, stage_sha, stage_tree, lookup):
    """Reuse only the tree of the checked-out push SHA. Anything else runs."""
    if head != stage_sha or not HEX.fullmatch(stage_tree or "") or not HEX.fullmatch(stage_sha or ""):
        return _run("run")
    return lookup(stage_sha, stage_tree)


def _pages(fetch_json, url):
    runs = []
    total = None
    for page in range(1, 5):
        join = "&" if "?" in url else "?"
        payload = fetch_json(url + join + urlencode({"per_page": 50, "page": page}))
        if not isinstance(payload, dict):
            raise RuntimeError("workflow run list missing")
        batch = payload.get("workflow_runs")
        if not isinstance(batch, list):
            raise RuntimeError("workflow run list missing")
        if total is None:
            total = payload.get("total_count")
            if type(total) is not int:
                raise RuntimeError("workflow run count missing")
        runs.extend(batch)
        if len(runs) >= total or not batch:
            return runs
    raise RuntimeError("workflow run list truncated")


def evaluate(repo, workflow, stage_sha, stage_tree, fetch_json, fetch_bytes):
    """Look up the merged pull request and its tested tree. Errors run the suite."""
    try:
        commit = fetch_json("repos/%s/commits/%s" % (repo, stage_sha))
        api_tree = ((commit.get("commit") or {}).get("tree") or {}).get("sha")
        if api_tree != stage_tree:
            print("stage-tree-reuse: commit tree does not match checkout", file=sys.stderr)
            return _run("run")
        pulls = fetch_json("repos/%s/commits/%s/pulls?per_page=100" % (repo, stage_sha))
        pr = stage_pull(pulls, stage_sha)
        if pr is None:
            print("stage-tree-reuse: no single merged stage pull request", file=sys.stderr)
            return _run("run")
        query = urlencode({"event": "pull_request", "head_sha": pr["head"]["sha"]})
        runs = _pages(fetch_json, "repos/%s/actions/workflows/%s/runs?%s" % (repo, workflow, query))
        run = latest_pull_request_run(runs, pr["head"]["sha"])
        if run is None or run.get("status") != "completed" or run.get("conclusion") != "success":
            print("stage-tree-reuse: latest pull_request run is not success", file=sys.stderr)
            return _run("run")
        run_id = int(run.get("id"))
        listing = fetch_json("repos/%s/actions/runs/%s/artifacts?per_page=100" % (repo, run_id))
        artifacts = listing.get("artifacts") if isinstance(listing, dict) else None
        if not isinstance(artifacts, list):
            raise RuntimeError("artifact list missing")
        found = [item for item in artifacts if item.get("name") == "tested-tree" and item.get("expired") is False]
        if len(found) != 1 or type(found[0].get("id")) is not int:
            print("stage-tree-reuse: tested-tree artifact missing", file=sys.stderr)
            return _run("run")
        artifact = tree_record(fetch_bytes("repos/%s/actions/artifacts/%s/zip" % (repo, found[0]["id"])))
        mode, covered = decide(stage_sha, stage_tree, pulls, runs, artifact, workflow, repo)
        print(
            "stage-tree-reuse: mode=%s covered_run=%s tree=%s" % (mode, covered or "-", stage_tree),
            file=sys.stderr,
        )
        return mode, covered
    except Exception as exc:
        print("stage-tree-reuse: %s" % exc, file=sys.stderr)
        return _run("run")


def _detail(completed):
    detail = (completed.stderr or completed.stdout or "")
    if isinstance(detail, bytes):
        detail = detail.decode("utf-8", "replace")
    lines = detail.strip().splitlines()
    return lines[-1][:300] if lines else "gh api failed"


def gh_json(url, runner, sleeper):
    error = None
    for attempt in range(4):
        completed = runner(["gh", "api", url], text=True, capture_output=True, timeout=30)
        if completed.returncode == 0:
            try:
                return json.loads(completed.stdout)
            except ValueError as exc:
                error = exc
        else:
            error = RuntimeError(_detail(completed))
        sleeper(min(2 * (attempt + 1), 8))
    raise RuntimeError("GitHub read failed: %s" % error)


def gh_bytes(url, runner, sleeper):
    error = None
    for attempt in range(4):
        completed = runner(["gh", "api", url], capture_output=True, timeout=60)
        if completed.returncode == 0 and completed.stdout:
            return completed.stdout
        error = RuntimeError(_detail(completed) if completed.returncode else "empty artifact")
        sleeper(min(2 * (attempt + 1), 8))
    raise RuntimeError("GitHub artifact read failed: %s" % error)


def emit(mode, covered):
    mode, covered = _run(mode, covered)
    sys.stdout.write("mode=%s\ncovered_run=%s\n" % (mode, covered))


def main():
    repo = os.environ.get("GATE_REPO", "")
    workflow = os.environ.get("GATE_WORKFLOW", "")
    stage_sha = os.environ.get("GATE_SHA", "")
    try:
        head = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True, timeout=10).strip()
        tree = subprocess.check_output(["git", "rev-parse", "HEAD^{tree}"], text=True, timeout=10).strip()
    except (OSError, subprocess.CalledProcessError, subprocess.TimeoutExpired) as exc:
        print("stage-tree-reuse: %s" % exc, file=sys.stderr)
        emit("run", "")
        return 0

    def lookup(sha, stage_tree):
        return evaluate(
            repo,
            workflow,
            sha,
            stage_tree,
            lambda url: gh_json(url, subprocess.run, time.sleep),
            lambda url: gh_bytes(url, subprocess.run, time.sleep),
        )

    mode, covered = from_checkout(head, stage_sha, tree, lookup)
    emit(mode, covered)
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print("stage-tree-reuse: %s" % exc, file=sys.stderr)
        emit("run", "")
        sys.exit(0)
