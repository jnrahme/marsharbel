#!/usr/bin/env python3
"""Keep sitemap.xml <lastmod> values equal to each page's last real change.

Search engines only trust lastmod when it tracks the page itself, so the date
comes from the git history of the HTML file behind each canonical URL. Files
with uncommitted edits count as changed today.

Usage:
  python3 scripts/sitemap_lastmod.py          # rewrite lastmod values
  python3 scripts/sitemap_lastmod.py --check  # fail if any value is stale
"""
import argparse
from datetime import date, timedelta
import os
from pathlib import Path
import re
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]
SITE = "https://marsharbel.com"
ENTRY = re.compile(r"<url>\s*<loc>([^<]+)</loc>(.*?)</url>", re.S)
LASTMOD = re.compile(r"\s*<lastmod>([^<]*)</lastmod>")
SKEW = timedelta(days=1)
DATE = re.compile(r"\d{4}-\d{2}-\d{2}$")


def source_for(root, url):
    """Return the committed HTML file that is served at a canonical URL."""
    if not url.startswith(SITE + "/"):
        raise ValueError(f"not a site URL: {url}")
    path = url[len(SITE) + 1:]
    candidate = root / (path + "index.html" if path == "" or path.endswith("/") else path + ".html")
    if not candidate.is_file():
        raise ValueError(f"no source file for {url}: expected {candidate.relative_to(root)}")
    return candidate


def git(root, *args):
    return subprocess.run(["git", "-C", str(root), *args], check=True,
                          capture_output=True, text=True).stdout.strip()


def history_available(root):
    try:
        return git(root, "rev-parse", "--is-shallow-repository") == "false"
    except (OSError, subprocess.CalledProcessError):
        return False


def blob_id(root, rev, relative):
    try:
        return git(root, "rev-parse", f"{rev}:{relative}")
    except subprocess.CalledProcessError:
        return None


def last_changed(root, path, baseline=None):
    """Author date (YYYY-MM-DD) of the last commit touching path; today if edited.

    With an explicit baseline ref (the PR base), a page whose committed bytes
    are identical at HEAD and at the baseline keeps the date its history had at
    the baseline: transient branch commits that revert each other must not bump
    lastmod for content the squash merge will not touch.

    With SITEMAP_SQUASH_BASE set (stage/main push runs, where HEAD is a squash
    merge dated merge-day), freshness is measured as of that pre-merge ref: the
    committed sitemap can only carry PR-authored dates, which the squash
    rewrite no longer records (the 2026-11-25 shard-5 red series). The PR-time
    baseline check above is the real gate; the post-merge regeneration workflow
    then bumps lastmod to the true merge date. A page first added by the merge
    has no date at the pre-merge ref, so None is returned and the freshness
    check skips it here (the PR run already verified it).
    """
    baseline = baseline or os.environ.get("SITEMAP_BASELINE") or None
    # Squash mode only applies when no baseline ref is in play: the PR-time
    # baseline check is the real gate, and a caller that already resolved a
    # baseline must not have its branch-history call rewritten to the
    # pre-merge ref (shard-2 red on 2026-11-25, test mocks with falsy blobs).
    squash_base = None if baseline else (os.environ.get("SITEMAP_SQUASH_BASE") or None)
    relative = str(path.relative_to(root))
    if git(root, "status", "--porcelain", "--", relative):
        return date.today().isoformat()
    if baseline:
        head_blob = blob_id(root, "HEAD", relative)
        base_blob = blob_id(root, baseline, relative)
        if head_blob is not None and head_blob == base_blob:
            changed = git(root, "log", "-1", "--format=%as", baseline, "--", relative)
            return changed or date.today().isoformat()
    if squash_base:
        return git(root, "log", "-1", "--format=%as", squash_base, "--", relative) or None
    changed = git(root, "log", "-1", "--format=%as", "--", relative)
    return changed or date.today().isoformat()


def entries(text):
    for match in ENTRY.finditer(text):
        found = LASTMOD.search(match.group(2))
        yield match, match.group(1), found.group(1) if found else None


def validate(root, text=None, baseline=None):
    """Structural checks always; freshness checks only with full git history."""
    text = text if text is not None else (root / "sitemap.xml").read_text(encoding="utf-8")
    errors = []
    today = date.today().isoformat()
    fresh = history_available(root)
    for _, url, lastmod in entries(text):
        if lastmod is None:
            errors.append(f"sitemap.xml: missing lastmod for {url}")
            continue
        if not DATE.match(lastmod):
            errors.append(f"sitemap.xml: lastmod must be YYYY-MM-DD for {url}: {lastmod}")
            continue
        if lastmod > today:
            errors.append(f"sitemap.xml: lastmod is in the future for {url}: {lastmod}")
        if fresh:
            try:
                changed = last_changed(root, source_for(root, url), baseline=baseline)
            except ValueError as error:
                errors.append(f"sitemap.xml: {error}")
                continue
            if changed is None:
                # Squash-base mode only: page first added by this merge. The PR
                # run verified its lastmod; nothing pre-merge to compare against.
                continue
            # A PR is dated when written; its squash commit lands later, often across a
            # UTC midnight. One day of skew is not staleness.
            if date.fromisoformat(lastmod) < date.fromisoformat(changed) - SKEW:
                errors.append(f"sitemap.xml: stale lastmod for {url}: {lastmod} < {changed}; "
                              "run python3 scripts/sitemap_lastmod.py")
    return errors


def update(root, baseline=None):
    path = root / "sitemap.xml"
    text = path.read_text(encoding="utf-8")

    def replace(match):
        url, body = match.group(1), match.group(2)
        changed = last_changed(root, source_for(root, url), baseline=baseline)
        if changed is None:
            # Squash-base mode never runs the generator; guard anyway.
            raise SystemExit("sitemap_lastmod.py update does not support SITEMAP_SQUASH_BASE mode")
        # lastmod is monotonic: squash rewrites and timezone edges can make the
        # recomputed date disagree with a newer committed value by a day, and
        # moving lastmod BACKWARD is never a real content change. Keeping the
        # newer committed date makes regeneration byte-stable on an unchanged
        # tree, so the post-merge regen bot stops opening churn PRs.
        existing = LASTMOD.search(body)
        # A committed value within one day of the recomputed date is also kept.
        # A PR is dated when written and its squash commit lands later, often
        # across a UTC midnight, so the recomputed date drifts forward by a day
        # with no content change. validate() already accepts one day of skew;
        # update() must agree with it or the post-merge regen opens a bot PR
        # (L-0118, 7th occurrence: #1046 -> #1047 on 2026-12-04). Only a value
        # more than SKEW behind the real change date moves forward.
        if existing and DATE.match(existing.group(1)):
            if date.fromisoformat(existing.group(1)) >= date.fromisoformat(changed) - SKEW:
                changed = existing.group(1)
        body = LASTMOD.sub("", body, count=1)
        return f"<url><loc>{url}</loc><lastmod>{changed}</lastmod>{body}</url>"

    updated = ENTRY.sub(replace, text)
    if updated != text:
        path.write_text(updated, encoding="utf-8")
    return updated != text


def restamp(text, urls, today):
    """Set lastmod to today for the given URLs when it is older than today.

    Used by the PR sync script on merge day: a PR that sat open for more than
    one day carries an old lastmod, and the squash commit will be dated later,
    so the post-merge regen would move it forward and open a bot PR (L-0118).
    Stamping the date at the last sync keeps the committed value within one day
    of the merge. Dates already today or later are left alone.
    """
    def replace(match):
        url, body = match.group(1), match.group(2)
        found = LASTMOD.search(body)
        if url in urls and found and DATE.match(found.group(1)) and found.group(1) < today:
            body = LASTMOD.sub("", body, count=1)
            return f"<url><loc>{url}</loc><lastmod>{today}</lastmod>{body}</url>"
        return match.group(0)
    return ENTRY.sub(replace, text)


def restamp_changed(root, base, head):
    """Restamp the sitemap entries of pages changed between base and head."""
    changed = set(git(root, "diff", "--name-only", base, head).split())
    path = root / "sitemap.xml"
    text = path.read_text(encoding="utf-8")
    urls = set()
    for _, url, _ in entries(text):
        try:
            if source_for(root, url).relative_to(root).as_posix() in changed:
                urls.add(url)
        except ValueError:
            continue
    updated = restamp(text, urls, date.today().isoformat())
    if updated != text:
        path.write_text(updated, encoding="utf-8")
    return updated != text


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--check", action="store_true")
    parser.add_argument("--baseline", default=None,
                        help="Git ref of the PR base; pages byte-identical to it keep "
                             "their baseline date (SITEMAP_BASELINE env var also works).")
    parser.add_argument("--restamp", nargs=2, metavar=("BASE", "HEAD"),
                        help="Stamp today's date on sitemap entries of pages changed between "
                             "BASE and HEAD whose lastmod is older (PR sync on merge day).")
    args = parser.parse_args()
    if args.restamp:
        print("sitemap.xml restamped" if restamp_changed(ROOT, *args.restamp) else "sitemap.xml restamp: nothing to do")
        return
    if not history_available(ROOT):
        sys.exit("Full git history is required (shallow clone detected); fetch with --unshallow.")
    if args.check:
        errors = validate(ROOT, baseline=args.baseline)
        for error in errors:
            print(error, file=sys.stderr)
        sys.exit(1 if errors else 0)
    print("sitemap.xml updated" if update(ROOT, baseline=args.baseline) else "sitemap.xml already current")


if __name__ == "__main__":
    main()
