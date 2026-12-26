#!/usr/bin/env python3
"""Turn a Scorecard SARIF file into a job summary. The scan file is the artifact."""

from __future__ import annotations

import json
import os
import re
import sys
from pathlib import Path

SCORE_RE = re.compile(r"^score is (-?\d+):\s*(.*)$", re.IGNORECASE)


def parse_message(text):
    first = (text or "").splitlines()[0].strip() if text else ""
    match = SCORE_RE.match(first)
    if not match:
        return None, first
    return int(match.group(1)), match.group(2).strip()


def parse_sarif(data):
    checks = {}
    for run in data.get("runs") or []:
        for result in run.get("results") or []:
            rule_id = result.get("ruleId") or "unknown"
            score, detail = parse_message((result.get("message") or {}).get("text"))
            current = checks.get(rule_id)
            if current is None or (score is not None and (current["score"] is None or score < current["score"])):
                checks[rule_id] = {"id": rule_id, "score": score, "detail": detail}
    ordered = sorted(checks.values(), key=lambda item: ((item["score"] is None), item["score"] if item["score"] is not None else 0, item["id"]))
    return ordered


def format_markdown(checks, source):
    lines = ["## OpenSSF Scorecard", ""]
    lines.append("publish_results is false, so this run is not sent to the Scorecard API and there is no badge.")
    lines.append("The SARIF file is uploaded as an artifact. It is not sent to code scanning.")
    if source:
        lines.append(f"Source: `{source}`.")
    lines.append("")
    if not checks:
        lines.append("The SARIF file has no check results.")
        lines.append("")
        return "\n".join(lines)
    lines.append("| Check | Score | Detail |")
    lines.append("| --- | ---: | --- |")
    for check in checks:
        score = "—" if check["score"] is None else str(check["score"])
        detail = (check["detail"] or "").replace("|", "\\|")
        lines.append(f"| {check['id']} | {score} | {detail} |")
    lines.append("")
    return "\n".join(lines)


def main(argv):
    if len(argv) != 1:
        print("usage: scorecard_summary.py results.sarif", file=sys.stderr)
        return 0
    path = Path(argv[0])
    if not path.is_file():
        text = f"## OpenSSF Scorecard\n\nNo SARIF file at `{path}`.\n"
    else:
        try:
            checks = parse_sarif(json.loads(path.read_text(encoding="utf-8")))
            text = format_markdown(checks, str(path))
        except (OSError, json.JSONDecodeError, TypeError) as error:
            text = f"## OpenSSF Scorecard\n\nCould not read the SARIF file: {error}\n"
    print(text)
    summary = os.environ.get("GITHUB_STEP_SUMMARY")
    if summary:
        with open(summary, "a", encoding="utf-8") as handle:
            handle.write(text)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
