#!/usr/bin/env python3
"""Run the fast slice of `affected_tests.py` for advisory pull-request feedback.

The full `qa` workflow stays the admission suite. This helper never replaces
it. A full-suite signal, or a selection too large to finish in about two
minutes, writes the deferral note and exits 0 so the job does not occupy a
public runner beside the qa shards.
"""
import os
import shlex
import subprocess
import sys
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = ROOT / "scripts/qa/shard-manifest.tsv"

# A single locale selection is about 15 steps. Wider than this, or a
# full-suite signal, is a broad change and belongs on the qa shards.
HUGE_STEP_COUNT = 24
# Steps slower than this, and anything that is not a python unit test, stay on qa.
FAST_MAX_SECONDS = 20
FAST_BUDGET_SECONDS = 90
WALL_BUDGET_SECONDS = 100
PER_COMMAND_TIMEOUT = 40
DEFER_LINE = "Broad change — deferring to full `qa` workflow"


def load_weights(text):
    weights = {}
    for line in text.splitlines():
        if not line or line.startswith("#"):
            continue
        _idx, _shard, secs, cmd = line.split("\t", 3)
        weights[cmd] = int(secs)
    return weights


def is_fast_command(command):
    """Python unit tests only. Checks, browsers, npm, and shell need the qa image."""
    if command.startswith("python3 -m unittest "):
        return True
    if command.startswith("python3 scripts/qa/test_"):
        return True
    return False


def decide(commands, reasons, weights):
    """Return ('defer', detail) or ('run', fast, slow)."""
    if any("full suite" in reason for reason in reasons):
        return ("defer", "`affected_tests.py` returned a full-suite signal (%d steps)." % len(commands))
    if len(commands) > HUGE_STEP_COUNT:
        return (
            "defer",
            "`affected_tests.py` selected %d steps, over the advisory cap of %d."
            % (len(commands), HUGE_STEP_COUNT),
        )
    fast, slow = [], []
    for command in commands:
        seconds = weights.get(command)
        if seconds is not None and seconds <= FAST_MAX_SECONDS and is_fast_command(command):
            fast.append(command)
        else:
            slow.append(command)
    estimate = sum(weights[command] for command in fast)
    if estimate > FAST_BUDGET_SECONDS:
        return (
            "defer",
            "Affected fast checks estimate %ds, over the %ds advisory budget."
            % (estimate, FAST_BUDGET_SECONDS),
        )
    return ("run", fast, slow)


def execute(commands):
    """Run commands until the wall budget. Return (ran, failed, not_started)."""
    ran, failed, not_started = [], [], []
    started = time.monotonic()
    for command in commands:
        if time.monotonic() - started >= WALL_BUDGET_SECONDS:
            not_started.append(command)
            continue
        try:
            argv = shlex.split(command)
        except ValueError:
            not_started.append(command)
            continue
        try:
            result = subprocess.run(argv, cwd=ROOT, timeout=PER_COMMAND_TIMEOUT)
        except subprocess.TimeoutExpired:
            ran.append(command)
            failed.append(command)
            continue
        ran.append(command)
        if result.returncode != 0:
            failed.append(command)
    return ran, failed, not_started


def write_summary(text):
    print(text, end="" if text.endswith("\n") else "\n")
    path = os.environ.get("GITHUB_STEP_SUMMARY")
    if path:
        with open(path, "a", encoding="utf-8") as handle:
            handle.write(text if text.endswith("\n") else text + "\n")


def summary_for(decision, commands, reasons, ran=None, failed=None, not_started=None):
    lines = ["### Affected QA", ""]
    if decision[0] == "defer":
        lines.append(DEFER_LINE)
        lines.append("")
        lines.append(decision[1])
    else:
        fast, slow = decision[1], decision[2]
        passed = len(ran or []) - len(failed or [])
        if not fast:
            lines.append(
                "No fast unit checks in the affected set. %d slower step(s) stay on the full `qa` workflow."
                % len(slow)
            )
        else:
            lines.append(
                "Passed %d of %d fast unit check(s) from %d affected step(s). %d slower step(s) stay on the full `qa` workflow."
                % (passed, len(fast), len(commands), len(slow))
            )
        if failed:
            lines.append("")
            lines.append("Failed:")
            lines.extend("- `%s`" % command for command in failed)
        if not_started:
            lines.append("")
            lines.append(
                "Stopped before %d fast check(s) so this advisory job stays inside its time budget. The full `qa` workflow still runs them."
                % len(not_started)
            )
    if reasons:
        lines.append("")
        for reason in reasons[:8]:
            lines.append("- %s" % reason)
        if len(reasons) > 8:
            lines.append("- %d more selection notes" % (len(reasons) - 8))
    lines.append("")
    return "\n".join(lines)


def main(argv):
    if len(argv) != 2:
        sys.exit("usage: run_affected_fast.py BASE HEAD")
    proc = subprocess.run(
        ["python3", str(ROOT / "scripts/qa/affected_tests.py"), argv[0], argv[1]],
        cwd=ROOT,
        capture_output=True,
        text=True,
    )
    if proc.returncode != 0:
        sys.stderr.write(proc.stderr)
        sys.stderr.write(proc.stdout)
        write_summary("### Affected QA\n\n`affected_tests.py` failed; see the job log.\n")
        return proc.returncode
    commands = [line for line in proc.stdout.splitlines() if line.strip()]
    reasons = []
    for line in proc.stderr.splitlines():
        if line.startswith("# "):
            reasons.append(line[2:])
        elif line.strip():
            reasons.append(line.strip())
    weights = load_weights(MANIFEST.read_text(encoding="utf-8"))
    decision = decide(commands, reasons, weights)
    if decision[0] == "defer":
        write_summary(summary_for(decision, commands, reasons))
        return 0
    ran, failed, not_started = execute(decision[1])
    write_summary(summary_for(decision, commands, reasons, ran, failed, not_started))
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
