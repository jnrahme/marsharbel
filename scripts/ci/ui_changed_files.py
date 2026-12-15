#!/usr/bin/env python3
"""Decide whether an advisory UI workflow has relevant file changes.

The workflows used to filter with `paths:`. A path-skipped workflow never
reports a check, so it cannot become required: the check stays Pending.
This writes `relevant=true|false` for $GITHUB_OUTPUT and exits 0. Heavy
steps run only when relevant is true. When the diff cannot be read,
relevant is true so the checks still run.
"""

import os
import re
import subprocess
import sys

# These are the path filters the workflows used before the in-job gate.
# GitHub's rules: * does not match /, ** matches across directories, and a
# pattern without / matches only in the repository root.
PATTERNS = {
    "ui-layout": (
        "**/*.css",
        "**/*.html",
        "partials/**",
        "templates/**",
        "nav.js",
        "home-*.js",
        "same-page-*.js",
        "tests-ui/**",
        "playwright.ui.config.cjs",
        ".github/workflows/ui-layout.yml",
    ),
    "ui-visual": (
        "**/*.css",
        "partials/**",
        "templates/**",
        "nav.js",
        "home-*.js",
        "tests-ui/visual*",
        "playwright.visual.config.cjs",
        ".github/workflows/ui-visual.yml",
    ),
    "css-spacing": (
        "**/*.css",
        "**/*.html",
        "scripts/qa/check_css_spacing.mjs",
        "scripts/qa/check_css_spacing.test.mjs",
        "scripts/qa/css-spacing-baseline.json",
        "stylelint.config.cjs",
        ".github/workflows/css-spacing.yml",
        "package.json",
        "package-lock.json",
    ),
}

SHA_RE = re.compile(r"[0-9a-f]{40}")
_COMPILED = {}


def _pattern_regex(pattern):
    cached = _COMPILED.get(pattern)
    if cached is not None:
        return cached
    parts = []
    index = 0
    while index < len(pattern):
        if pattern.startswith("**/", index):
            parts.append("(?:.*/)?")
            index += 3
            continue
        if pattern.startswith("**", index):
            parts.append(".*")
            index += 2
            continue
        char = pattern[index]
        if char == "*":
            parts.append("[^/]*")
        elif char == "?":
            parts.append("[^/]")
        else:
            parts.append(re.escape(char))
        index += 1
    compiled = re.compile("".join(parts) + r"\Z")
    _COMPILED[pattern] = compiled
    return compiled


def normalize_path(path):
    """Repo-relative path. lstrip would also eat the dot in `.github`."""
    normalized = str(path or "").replace("\\", "/")
    while normalized.startswith("./"):
        normalized = normalized[2:]
    return normalized[1:] if normalized.startswith("/") else normalized


def path_matches(path, pattern):
    normalized = normalize_path(path)
    if not normalized:
        return False
    return _pattern_regex(pattern).fullmatch(normalized) is not None


def files_are_relevant(workflow, files):
    patterns = PATTERNS.get(workflow)
    if patterns is None:
        raise ValueError("unknown UI workflow %s" % workflow)
    for path in files:
        for pattern in patterns:
            if path_matches(path, pattern):
                return True
    return False


def _ok(result):
    return getattr(result, "returncode", 1) == 0


def _text(result):
    return getattr(result, "stdout", "") or ""


def ensure_commit(sha, run):
    if not SHA_RE.fullmatch(sha or ""):
        return False
    probe = run(["git", "cat-file", "-e", "%s^{commit}" % sha])
    if _ok(probe):
        return True
    fetched = run(["git", "fetch", "--no-tags", "--depth=1", "origin", sha])
    if not _ok(fetched):
        return False
    return _ok(run(["git", "cat-file", "-e", "%s^{commit}" % sha]))


def fetch_stage_sha(run):
    """SHA of origin/stage at depth 1. Empty when the fetch fails."""
    fetched = run(["git", "fetch", "--no-tags", "--depth=1", "origin", "stage"])
    if not _ok(fetched):
        return ""
    rev = run(["git", "rev-parse", "FETCH_HEAD"])
    if not _ok(rev):
        return ""
    sha = _text(rev).strip()
    if SHA_RE.fullmatch(sha):
        return sha
    return ""


def resolve_base(explicit, run):
    """Base commit for the diff. A non-SHA value is rejected, not fetched."""
    explicit = (explicit or "").strip()
    if explicit:
        if not ensure_commit(explicit, run):
            return ""
        return explicit
    return fetch_stage_sha(run)


def list_changed(base, run, head="HEAD"):
    """Names changed between the base tree and head. None when git fails.

    Two-dot diff of the two trees. On a shallow checkout this is the file
    list GitHub's path filter would have used for a merge commit, without
    needing a merge-base that shallow history cannot see. --no-renames
    lists both sides of a rename so a css file renamed away still matches.
    """
    if not SHA_RE.fullmatch(base or ""):
        return None
    result = run(["git", "diff", "--name-only", "--no-renames", base, head])
    if not _ok(result):
        return None
    return [line.strip() for line in _text(result).splitlines() if line.strip()]


def decide_relevance(workflow, explicit_base, run):
    """Return (relevant, base_sha). relevant is the string true or false.

    Unknown workflow names raise. An unreadable diff returns true so the
    heavy steps still run.
    """
    if workflow not in PATTERNS:
        raise ValueError("unknown UI workflow %s" % workflow)
    base = resolve_base(explicit_base, run)
    if not base:
        return "true", ""
    files = list_changed(base, run)
    if files is None:
        return "true", base
    if files_are_relevant(workflow, files):
        return "true", base
    return "false", base


def emit(relevant, base_sha):
    lines = "relevant=%s\nbase_sha=%s\n" % (relevant, base_sha or "")
    path = os.environ.get("GITHUB_OUTPUT")
    if path:
        with open(path, "a", encoding="utf-8") as handle:
            handle.write(lines)
    sys.stdout.write(lines)


def git_run(args, cwd):
    return subprocess.run(
        args,
        cwd=cwd,
        text=True,
        capture_output=True,
        timeout=120,
    )


def main(argv=None):
    del argv
    workflow = os.environ.get("UI_WORKFLOW", "")
    explicit = os.environ.get("UI_BASE", "")
    workdir = os.environ.get("UI_WORKDIR", ".")
    try:
        relevant, base = decide_relevance(
            workflow,
            explicit,
            lambda args: git_run(args, workdir),
        )
    except Exception as exc:
        # A decision bug must not skip the checks. The workflow treats a
        # failed step as relevant; exiting 0 with relevant=true does the
        # same when this process is still able to write the output.
        print("ui-changed-files: %s; running the checks" % exc, file=sys.stderr)
        relevant, base = "true", ""
    emit(relevant, base)
    print(
        "ui-changed-files: workflow=%s relevant=%s base=%s"
        % (workflow or "-", relevant, base or "-"),
        file=sys.stderr,
        flush=True,
    )
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except Exception as exc:
        print("ui-changed-files: %s" % exc, file=sys.stderr)
        sys.exit(1)
