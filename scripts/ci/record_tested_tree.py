#!/usr/bin/env python3
"""Write tested-tree.json for the commit this job checked out.

The tree is `git rev-parse HEAD^{tree}`. On pull_request, checkout is the
merge ref, so this is the tree the suite actually tested.
"""

import json
import os
import re
import subprocess
import sys
from pathlib import Path

EVENTS = frozenset({"pull_request", "push", "merge_group", "workflow_dispatch"})
WORKFLOWS = frozenset({"qa.yml", "quality.yml"})
HEX = re.compile(r"[0-9a-f]{40}")


def record(commit, tree, env):
    if not HEX.fullmatch(commit or "") or not HEX.fullmatch(tree or ""):
        raise ValueError("tested tree is not a full sha")
    covered = env.get("COVERED_RUN", "")
    payload = {
        "tree": tree,
        "commit": commit,
        "run_id": env.get("TESTED_RUN_ID", ""),
        "run_attempt": env.get("TESTED_RUN_ATTEMPT", ""),
        "event": env.get("TESTED_EVENT", ""),
        "workflow": env.get("TESTED_WORKFLOW", ""),
        "covered_run": covered,
    }
    if not re.fullmatch(r"[0-9]+", payload["run_id"] or ""):
        raise ValueError("tested run id missing")
    if not re.fullmatch(r"[0-9]+", payload["run_attempt"] or ""):
        raise ValueError("tested run attempt missing")
    if payload["event"] not in EVENTS:
        raise ValueError("tested event missing")
    if payload["workflow"] not in WORKFLOWS:
        raise ValueError("tested workflow missing")
    if covered and not re.fullmatch(r"[0-9]+", covered):
        raise ValueError("covered run id malformed")
    return payload


def main(argv):
    commit = subprocess.check_output(["git", "rev-parse", "HEAD"], text=True, timeout=10).strip()
    tree = subprocess.check_output(["git", "rev-parse", "HEAD^{tree}"], text=True, timeout=10).strip()
    payload = record(commit, tree, os.environ)
    destination = Path(argv[1] if len(argv) > 1 else "tested-tree.json")
    destination.write_text(json.dumps(payload, indent=2) + "\n")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main(sys.argv))
    except Exception as exc:
        print("record-tested-tree: %s" % exc, file=sys.stderr)
        sys.exit(1)
