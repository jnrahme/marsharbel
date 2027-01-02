#!/usr/bin/env python3
"""Reject a branch that does not contain the current tip of stage.

A pull request that is behind stage was tested against a site that no longer
exists. Its browser checks say nothing about the merged result.

CI mode:    branch_guard.py --base origin/stage --head <pull request head sha>
Push mode:  branch_guard.py --fetch <remote>

Exit 0: the head contains the base, or the remote has no stage branch.
Exit 1: the head is behind, or the answer cannot be established.
"""

import argparse
import subprocess
import sys


def git(*args):
    return subprocess.run(["git", *args], text=True, capture_output=True, timeout=120)


def refuse(message):
    print("[branch-guard] Refused: %s" % message, file=sys.stderr)
    return 1


def check(base, head):
    for ref in (base, head):
        if git("rev-parse", "--verify", "-q", ref + "^{commit}").returncode != 0:
            return refuse("cannot read %s, so it is unknown whether the branch is current." % ref)
    result = git("merge-base", "--is-ancestor", base, head)
    if result.returncode == 0:
        return 0
    if result.returncode != 1:
        return refuse("could not compare the branch with stage: %s" % result.stderr.strip())
    count = git("rev-list", "--count", "%s..%s" % (head, base)).stdout.strip() or "some"
    return refuse(
        "this branch is behind stage by %s commit(s). Run git fetch origin stage && "
        "git merge origin/stage, rebuild derived files (npm run regen), then push again." % count
    )


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base")
    parser.add_argument("--head", default="HEAD")
    parser.add_argument("--fetch", metavar="REMOTE")
    args = parser.parse_args(argv)
    if bool(args.base) == bool(args.fetch):
        parser.error("give exactly one of --base or --fetch")
    if args.base:
        return check(args.base, args.head)
    listed = git("ls-remote", "--exit-code", "--heads", args.fetch, "refs/heads/stage")
    if listed.returncode == 2:  # this remote has no stage branch
        return 0
    if listed.returncode != 0:
        return refuse("cannot reach %s to check the branch against stage." % args.fetch)
    if git("fetch", "-q", "--no-tags", args.fetch, "refs/heads/stage").returncode != 0:
        return refuse("cannot fetch stage from %s." % args.fetch)
    return check("FETCH_HEAD", args.head)


if __name__ == "__main__":
    sys.exit(main())
