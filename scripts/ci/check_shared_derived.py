#!/usr/bin/env python3
"""Fail when regen_shared_derived.sh changed a committed file.

The QA shards and qa-gates test the committed files and start without waiting
for the regeneration. So a stale file must fail here: qa-shared-derived is one
of the jobs the required check `qa` needs.

Run this in the checkout that was regenerated, after pack_shared_derived.sh.
The working tree still holds the drift, and the pack is the uploaded copy of
it. The two must agree.

One case passes with drift: a push to stage where only <lastmod> dates in
sitemap.xml moved forward. A squash commit is dated on merge day, so a pull
request that was open for more than a day lands with older dates. No pull
request author can fix that, and post-merge-regen.yml owns the repair.
dispatch-gate still checks the committed dates on every push. Everything else
fails, on every event.

Usage: check_shared_derived.py <pack dir>
Reads GITHUB_EVENT_NAME and GITHUB_REF.
"""
import os
import re
import subprocess
import sys
from datetime import date
from pathlib import Path

SITEMAP = "sitemap.xml"
LASTMOD = re.compile(rb"<lastmod>([0-9]{4}-[0-9]{2}-[0-9]{2})</lastmod>")
REPAIR = "SITEMAP_BASELINE=origin/stage bash scripts/ci/regen_shared_derived.sh"
ANNOTATED_PATHS = 10


class Refused(Exception):
    pass


def git(*args):
    return subprocess.run(["git", *args], check=True, stdout=subprocess.PIPE).stdout


def changes():
    """(status, old mode, new mode, path) for every path that differs from HEAD."""
    found = []
    fields = git("diff", "--raw", "--no-renames", "--no-ext-diff", "-z", "HEAD", "--").split(b"\0")
    for meta, path in zip(fields[0::2], fields[1::2]):
        old_mode, new_mode, _old, _new, status = meta.decode("ascii").lstrip(":").split(" ")
        found.append((status, old_mode, new_mode, os.fsdecode(path)))
    for path in git("ls-files", "--others", "--exclude-standard", "-z").split(b"\0"):
        if path:
            found.append(("A", "000000", "", os.fsdecode(path)))
    return sorted(found, key=lambda change: change[3])


def check_pack(pack, drift):
    """The uploaded patch is the evidence. It must describe this checkout."""
    source, patch = pack / "source-sha", pack / "shared-derived.patch"
    if not source.is_file() or not patch.is_file():
        raise Refused(f"{pack} has no source-sha or shared-derived.patch; run pack_shared_derived.sh first")
    if source.read_text().strip() != git("rev-parse", "HEAD").decode().strip():
        raise Refused("the packed patch was built from another commit")
    if bool(patch.stat().st_size) != bool(drift):
        raise Refused("the packed patch and the working tree disagree about drift")


def moved_dates(before, after):
    """Number of <lastmod> dates that moved forward, or Refused for any other change."""
    # A zero byte cannot occur in XML, so nothing in the file can look like a removed date.
    if LASTMOD.sub(b"\0", before) != LASTMOD.sub(b"\0", after) or b"\0" in before + after:
        raise Refused("sitemap.xml changed outside its <lastmod> dates")
    moved = 0
    for old, new in zip(LASTMOD.findall(before), LASTMOD.findall(after)):
        if old == new:
            continue
        try:
            forward = date.fromisoformat(new.decode()) > date.fromisoformat(old.decode())
        except ValueError as error:
            raise Refused(f"sitemap.xml has an invalid <lastmod> date: {error}") from error
        if not forward:
            raise Refused(f"a <lastmod> date moved back from {old.decode()} to {new.decode()}")
        moved += 1
    if not moved:
        raise Refused("sitemap.xml differs, but no <lastmod> date moved")
    return moved


def squash_dates_only(drift, event, ref):
    """Moved date count for the one allowed case. Refused in every other case."""
    if event != "push" or ref != "refs/heads/stage":
        raise Refused("only a push to stage may carry older sitemap dates")
    if [change[3] for change in drift] != [SITEMAP]:
        raise Refused("a file other than sitemap.xml changed")
    status, old_mode, new_mode, _path = drift[0]
    if status != "M" or old_mode != new_mode:
        raise Refused("sitemap.xml was added, deleted or changed its file mode")
    return moved_dates(git("show", f"HEAD:{SITEMAP}"), Path(SITEMAP).read_bytes())


def annotation(text):
    return text.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")


def main(argv):
    if len(argv) != 1:
        print("usage: check_shared_derived.py <pack dir>", file=sys.stderr)
        return 2
    pack = Path(argv[0]).resolve()
    os.chdir(git("rev-parse", "--show-toplevel").decode().rstrip("\n"))
    drift = changes()
    try:
        check_pack(pack, drift)
    except Refused as reason:
        print(f"shared derived check: {reason}", file=sys.stderr)
        return 1
    if not drift:
        print("shared derived check: the committed files match a fresh regeneration")
        return 0
    try:
        moved = squash_dates_only(drift, os.environ.get("GITHUB_EVENT_NAME", ""), os.environ.get("GITHUB_REF", ""))
    except Refused as reason:
        # ascii() keeps a line break in a path from starting a new log command.
        names = [f"{status} {path!a}" for status, _old, _new, path in drift]
        shown = ", ".join(names[:ANNOTATED_PATHS])
        if len(names) > ANNOTATED_PATHS:
            shown += f" and {len(names) - ANNOTATED_PATHS} more"
        print("::error title=Stale shared derived files::" + annotation(f"{shown}. Repair: {REPAIR}"))
        print(f"shared derived check: {len(names)} stale file(s):", file=sys.stderr)
        for name in names:
            print(f"  {name}", file=sys.stderr)
        print(f"Not accepted as merge-day dates: {reason}.", file=sys.stderr)
        print("Repair on your branch, with the latest stage merged in:", file=sys.stderr)
        print(f"  {REPAIR}", file=sys.stderr)
        print("Then review git diff and commit the listed files. The qa-shared-derived artifact holds the same patch.",
              file=sys.stderr)
        return 1
    print(f"shared derived check: {moved} sitemap date(s) moved to the merge day on this push to stage. "
          "Nothing else changed. post-merge-regen.yml commits these dates.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
