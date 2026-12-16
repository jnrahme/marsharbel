#!/usr/bin/env python3
"""Advisory ratchet for GitHub Actions hygiene.

Counts only move down. A count above the baseline is a new finding. A count
below the baseline fails until the baseline is lowered. --update-baseline
rewrites the baseline only when every measured count stays the same or drops.

The workflow that runs this check is advisory: merge automation treats every
check as blocking, so the job turns a ratchet failure into warnings and a
step-summary table and then exits 0. This script itself still exits 1.

Usage:
  python3 scripts/ci/check_workflow_hygiene.py [--root DIR] [--baseline FILE] [--report FILE]
      [--actionlint-json FILE] [--zizmor-json FILE] [--update-baseline]
  python3 scripts/ci/check_workflow_hygiene.py --github-summary
"""
import argparse
import json
import os
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
BASELINE_PATH = Path(__file__).resolve().parent / "workflow-hygiene-baseline.json"
REQUIRED_CONTEXTS = frozenset({"qa", "browser-quality", "dead-code"})
PR_EVENTS = ("pull_request", "pull_request_target", "merge_group")
STRUCTURAL_KINDS = (
    "unpinnedAction",
    "missingTimeout",
    "missingPermissions",
    "missingConcurrency",
    "requiredPathsFilter",
    "pullRequestTarget",
    "parseError",
)
LINTER_KINDS = ("actionlint", "zizmor")
KINDS = STRUCTURAL_KINDS + LINTER_KINDS
LABELS = {
    "unpinnedAction": "unpinned actions",
    "missingTimeout": "jobs missing timeout-minutes",
    "missingPermissions": "workflows missing top-level permissions",
    "missingConcurrency": "pull_request workflows missing concurrency",
    "requiredPathsFilter": "path filters on required-check workflows",
    "pullRequestTarget": "pull_request_target workflows",
    "parseError": "workflows the scanner could not read",
    "actionlint": "actionlint findings",
    "zizmor": "zizmor findings",
}
SEED_COMMENT = (
    "Seeded from stage on 2026-12-15. "
    "unpinnedAction counts third-party uses: values that are not a 40-character commit SHA. "
    "docker:// refs count unless they pin a sha256 digest. Local ./ actions are not counted. "
    "missingTimeout counts jobs without timeout-minutes. "
    "missingPermissions is 1 when the workflow has no top-level permissions. "
    "missingConcurrency is 1 when a pull_request or pull_request_target workflow has no top-level concurrency. "
    "requiredPathsFilter counts paths or paths-ignore filters on pull_request, pull_request_target, or merge_group "
    "in a workflow whose job check name is qa, browser-quality, or dead-code. "
    "pullRequestTarget is 1 when that event is used. "
    "parseError is 1 when the workflow could not be scanned. "
    "actionlint counts actionlint 1.7.12 findings per file and rule, with shellcheck 0.9.0. "
    "zizmor counts zizmor 1.33.1 offline regular-persona findings per file and audit id; ignore comments are not honored. "
    "A higher count is a new finding. A lower count fails until the baseline is lowered. The ratchet only shrinks."
)
GIT_SHA = re.compile(r"^[0-9a-fA-F]{40}$")
DOCKER_DIGEST = re.compile(r"^docker://.+@sha256:[0-9a-fA-F]{64}$")
BLOCK_INDICATOR = re.compile(r"^(?:[|>][+-]?[0-9]*|[|>][0-9]*[+-]?)$")
SHELLCHECK_CODE = re.compile(r"\bSC\d{4}\b")


class ScanError(Exception):
    def __init__(self, message, line):
        self.line = line
        super().__init__(f"line {line}: {message}")


class BaselineError(Exception):
    pass


class WorkflowFacts:
    def __init__(self, path):
        self.path = path
        self.unpinned = []
        self.jobs_missing_timeout = []
        self.missing_permissions = False
        self.missing_concurrency = False
        self.pull_request_target = False
        self.required_path_filters = []
        self.parse_error = None


def empty_counts():
    return {kind: {} for kind in KINDS}


def workflow_files(root):
    directory = Path(root) / ".github" / "workflows"
    if not directory.is_dir():
        return []
    files = [path for path in directory.iterdir() if path.is_file() and path.suffix in (".yml", ".yaml")]
    return sorted(files, key=lambda path: path.name)


def is_unpinned(ref):
    ref = ref.strip()
    if not ref or ref.startswith("./"):
        return False
    if ref.startswith("docker://"):
        return DOCKER_DIGEST.fullmatch(ref) is None
    if "@" not in ref:
        return True
    _action, version = ref.rsplit("@", 1)
    return GIT_SHA.fullmatch(version) is None


def job_check_name(job_id, job):
    if isinstance(job, dict):
        name = job.get("name")
        if isinstance(name, str) and name.strip() and "${{" not in name:
            return name.strip()
    return job_id


def _event_names(on_node):
    if isinstance(on_node, str):
        return [on_node]
    if isinstance(on_node, list):
        return [item for item in on_node if isinstance(item, str)]
    if isinstance(on_node, dict):
        return list(on_node)
    return []


def _collect_uses(node, found):
    if isinstance(node, dict):
        ref = node.get("uses")
        if isinstance(ref, str):
            found.append(ref.strip())
        for value in node.values():
            _collect_uses(value, found)
    elif isinstance(node, list):
        for item in node:
            _collect_uses(item, found)


def facts_from_document(path, document):
    facts = WorkflowFacts(path)
    if not isinstance(document, dict):
        facts.parse_error = "workflow root is not a mapping"
        return facts
    events = _event_names(document.get("on"))
    on_node = document.get("on")
    jobs = document.get("jobs") if isinstance(document.get("jobs"), dict) else {}
    facts.missing_permissions = "permissions" not in document
    facts.pull_request_target = "pull_request_target" in events
    if ("pull_request" in events or "pull_request_target" in events) and "concurrency" not in document:
        facts.missing_concurrency = True
    produces_required = any(event in events for event in PR_EVENTS) and any(
        job_check_name(job_id, job) in REQUIRED_CONTEXTS for job_id, job in jobs.items()
    )
    if produces_required and isinstance(on_node, dict):
        for event in PR_EVENTS:
            body = on_node.get(event)
            if isinstance(body, dict) and ("paths" in body or "paths-ignore" in body):
                facts.required_path_filters.append(event)
    for job_id, job in jobs.items():
        if not isinstance(job, dict) or "timeout-minutes" not in job:
            facts.jobs_missing_timeout.append(job_id)
    found = []
    _collect_uses(document, found)
    for ref in found:
        if is_unpinned(ref):
            facts.unpinned.append(ref)
    return facts


def scan_workflow(text, path="workflow.yml"):
    facts = WorkflowFacts(path)
    try:
        document = Parser(text).parse()
    except ScanError as error:
        facts.parse_error = str(error)
        return facts
    return facts_from_document(path, document)


def _add(table, key, count):
    if count > 0:
        table[key] = count


def structural_counts(root):
    counts = empty_counts()
    details = []
    for path in workflow_files(root):
        relative = path.relative_to(root).as_posix()
        facts = scan_workflow(path.read_text(encoding="utf-8"), relative)
        _add(counts["unpinnedAction"], relative, len(facts.unpinned))
        _add(counts["missingTimeout"], relative, len(facts.jobs_missing_timeout))
        _add(counts["missingPermissions"], relative, 1 if facts.missing_permissions else 0)
        _add(counts["missingConcurrency"], relative, 1 if facts.missing_concurrency else 0)
        _add(counts["requiredPathsFilter"], relative, len(facts.required_path_filters))
        _add(counts["pullRequestTarget"], relative, 1 if facts.pull_request_target else 0)
        _add(counts["parseError"], relative, 1 if facts.parse_error else 0)
        if facts.parse_error:
            details.append(f"{relative}: {facts.parse_error}")
        for ref in facts.unpinned:
            details.append(f"{relative}: unpinned {ref}")
    return counts, details


def actionlint_rule(item):
    kind = str(item.get("kind") or "error")
    message = " ".join(str(item.get("message") or "").split())
    code = SHELLCHECK_CODE.search(message)
    if code:
        return f"{kind}:{code.group(0)}"
    return f"{kind}:{message}" if message else kind


def _repo_relative(path, root):
    text = str(path).replace("\\", "/")
    try:
        return Path(text).resolve().relative_to(Path(root).resolve()).as_posix()
    except (OSError, ValueError):
        marker = ".github/workflows/"
        index = text.find(marker)
        if index >= 0:
            return text[index:]
        return text


def actionlint_counts(items, root):
    table = {}
    for item in items:
        if not isinstance(item, dict):
            raise BaselineError("actionlint JSON: each finding must be an object")
        path = _repo_relative(item.get("filepath") or "actionlint", root)
        rule = actionlint_rule(item)
        rules = table.setdefault(path, {})
        rules[rule] = rules.get(rule, 0) + 1
    return table


def _zizmor_path(item):
    for location in item.get("locations") or []:
        symbolic = location.get("symbolic") or {}
        local = (symbolic.get("key") or {}).get("Local") or {}
        path = local.get("verbatim_path") or local.get("given_path")
        if path:
            return path
    return "zizmor"


def zizmor_counts(items, root):
    table = {}
    if isinstance(items, dict):
        # Some builds wrap the array. The v1 format this pin writes is a list.
        items = items.get("findings") or items.get("results") or []
    if not isinstance(items, list):
        raise BaselineError("zizmor JSON: expected a list of findings")
    for item in items:
        if not isinstance(item, dict):
            raise BaselineError("zizmor JSON: each finding must be an object")
        if item.get("ignored"):
            continue
        ident = str(item.get("ident") or "finding")
        path = _repo_relative(_zizmor_path(item), root)
        rules = table.setdefault(path, {})
        rules[ident] = rules.get(ident, 0) + 1
    return table


def load_json_file(path, label):
    try:
        data = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError) as error:
        raise BaselineError(f"{label}: {error}") from error
    if not isinstance(data, list) and label == "actionlint JSON":
        raise BaselineError("actionlint JSON: expected a list")
    return data


def measure(root, actionlint_json=None, zizmor_json=None):
    counts, details = structural_counts(root)
    measured = set(STRUCTURAL_KINDS)
    if actionlint_json is not None:
        counts["actionlint"] = actionlint_counts(load_json_file(actionlint_json, "actionlint JSON"), root)
        measured.add("actionlint")
    if zizmor_json is not None:
        counts["zizmor"] = zizmor_counts(load_json_file(zizmor_json, "zizmor JSON"), root)
        measured.add("zizmor")
    return counts, details, measured


def _positive_int(value, label):
    if isinstance(value, bool) or not isinstance(value, int) or value < 1:
        raise BaselineError(f"{label} must be a positive integer")
    return value


def _load_kind(kind, table):
    if not isinstance(table, dict):
        raise BaselineError(f"workflow hygiene baseline: {kind} must be an object")
    if kind in LINTER_KINDS:
        loaded = {}
        for file, rules in table.items():
            if not isinstance(rules, dict):
                raise BaselineError(f"workflow hygiene baseline: {kind} {file} must be an object of rule counts")
            loaded[file] = {
                str(rule): _positive_int(count, f"{kind} {file} {rule}")
                for rule, count in rules.items()
            }
        return loaded
    return {str(file): _positive_int(count, f"{kind} {file}") for file, count in table.items()}


def load_baseline(text):
    try:
        data = json.loads(text)
    except ValueError as error:
        raise BaselineError(f"workflow hygiene baseline: {error}") from error
    if not isinstance(data, dict):
        raise BaselineError("workflow hygiene baseline: expected an object")
    counts = empty_counts()
    for kind in KINDS:
        if kind not in data:
            continue
        counts[kind] = _load_kind(kind, data[kind])
    unknown = sorted(set(data) - set(KINDS) - {"comment"})
    if unknown:
        raise BaselineError(f"workflow hygiene baseline: unknown keys {', '.join(unknown)}")
    comment = data.get("comment")
    if comment is not None and not isinstance(comment, str):
        raise BaselineError("workflow hygiene baseline: comment must be a string")
    return {"comment": comment or SEED_COMMENT, "counts": counts}


def _sorted_table(kind, table):
    if kind in LINTER_KINDS:
        return {
            file: {rule: table[file][rule] for rule in sorted(table[file])}
            for file in sorted(table)
            if table[file]
        }
    return {file: table[file] for file in sorted(table) if table[file] > 0}


def serialize_baseline(counts, comment):
    body = {"comment": comment}
    for kind in KINDS:
        body[kind] = _sorted_table(kind, counts.get(kind) or {})
    return json.dumps(body, indent=2) + "\n"


def _flatten(kind, table):
    flat = {}
    if kind in LINTER_KINDS:
        for file, rules in (table or {}).items():
            for rule, count in rules.items():
                flat[(file, rule)] = count
    else:
        for file, count in (table or {}).items():
            flat[(file, "")] = count
    return flat


def compare_counts(actual, baseline, kinds):
    findings = []
    for kind in kinds:
        actual_flat = _flatten(kind, actual.get(kind))
        base_flat = _flatten(kind, baseline.get(kind))
        for key in sorted(set(actual_flat) | set(base_flat)):
            got = actual_flat.get(key, 0)
            allowed = base_flat.get(key, 0)
            if got == allowed:
                continue
            file, rule = key
            direction = "new finding" if got > allowed else "lower the baseline (the ratchet only shrinks)"
            label = LABELS[kind]
            if rule:
                label = f"{label} ({rule})"
            findings.append({
                "kind": kind,
                "file": file,
                "rule": rule,
                "actual": got,
                "baseline": allowed,
                "message": f"{file}: {label} is {got}, baseline allows {allowed}; {direction}",
            })
    return findings


def totals(counts):
    summed = {}
    for kind in KINDS:
        table = counts.get(kind) or {}
        if kind in LINTER_KINDS:
            summed[kind] = sum(count for rules in table.values() for count in rules.values())
        else:
            summed[kind] = sum(table.values())
    return summed


def rule_totals(counts, kind):
    summed = {}
    for rules in (counts.get(kind) or {}).values():
        for rule, count in rules.items():
            summed[rule] = summed.get(rule, 0) + count
    return summed


def _workflow_value(value):
    return str(value).replace("%", "%25").replace("\r", "").replace("\n", " ")


def format_annotations(report, outcomes):
    lines = []
    for name, outcome in outcomes.items():
        if outcome and outcome not in ("success", "skipped"):
            lines.append(f"::warning title=Workflow hygiene::{name} failed")
    if report is None:
        lines.append("::warning title=Workflow hygiene::workflow hygiene check did not write a report")
        return lines
    for finding in report.get("findings") or []:
        file = _workflow_value(finding.get("file") or "").replace(",", "%2C")
        message = _workflow_value(finding.get("message") or "workflow hygiene ratchet failed")
        prefix = f"file={file}," if file else ""
        lines.append(f"::warning {prefix}title=Workflow hygiene::{message}")
    return lines


def _markdown_cell(value):
    return str(value).replace("|", "\\|").replace("\n", " ")


def format_step_summary(report, outcomes):
    lines = ["### Workflow hygiene (advisory)", ""]
    for name, outcome in outcomes.items():
        if outcome and outcome not in ("success", "skipped"):
            lines.append(f"{name} failed. This job stays green because the check is advisory.")
            lines.append("")
    if not report or "totals" not in report:
        lines.append("The hygiene check did not write a report.")
        lines.append("")
        lines.append("This job does not block merge.")
        lines.append("")
        return "\n".join(lines)
    if report.get("ok"):
        lines.append("Counts match the baseline.")
    else:
        lines.append(
            "Counts do not match the baseline. The ratchet only shrinks: "
            "remove the new finding, or lower the baseline after a real removal."
        )
    lines.append("")
    lines.append("| Finding type | Baseline | Actual |")
    lines.append("| --- | ---: | ---: |")
    baseline_totals = report.get("baselineTotals") or {}
    shown = report.get("measured") or list(KINDS)
    for kind in shown:
        lines.append(f"| {LABELS[kind]} | {baseline_totals.get(kind, 0)} | {report['totals'].get(kind, 0)} |")
    lines.append("")
    zizmor_rules = report.get("zizmorRules") or {}
    if zizmor_rules:
        lines.append("| zizmor audit | Actual |")
        lines.append("| --- | ---: |")
        for rule, count in sorted(zizmor_rules.items()):
            lines.append(f"| `{_markdown_cell(rule)}` | {count} |")
        lines.append("")
    findings = report.get("findings") or []
    if findings:
        lines.append("| File | Finding | Baseline | Actual | Result |")
        lines.append("| --- | --- | ---: | ---: | --- |")
        for finding in findings[:100]:
            result = "new finding" if finding["actual"] > finding["baseline"] else "lower the baseline"
            label = LABELS[finding["kind"]]
            if finding.get("rule"):
                label = f"{label} ({finding['rule']})"
            lines.append(
                f"| `{_markdown_cell(finding['file'])}` | {_markdown_cell(label)} | "
                f"{finding['baseline']} | {finding['actual']} | {result} |"
            )
        if len(findings) > 100:
            lines.append("")
            lines.append(f"And {len(findings) - 100} more.")
        lines.append("")
    lines.append("This job does not block merge.")
    lines.append("")
    return "\n".join(lines)


def build_report(counts, baseline_counts, findings, measured):
    return {
        "ok": not findings,
        "measured": [kind for kind in KINDS if kind in measured],
        "totals": totals(counts),
        "baselineTotals": totals(baseline_counts),
        "zizmorRules": rule_totals(counts, "zizmor") if "zizmor" in measured else {},
        "findings": findings,
    }


def apply_update(baseline_file, counts, measured, comment):
    baseline_file = Path(baseline_file)
    if not baseline_file.exists():
        baseline_file.parent.mkdir(parents=True, exist_ok=True)
        baseline_file.write_text(serialize_baseline(counts, comment), encoding="utf-8")
        print(f"updated {baseline_file}")
        return 0
    previous_text = baseline_file.read_text(encoding="utf-8")
    previous = load_baseline(previous_text)
    merged = empty_counts()
    for kind in KINDS:
        merged[kind] = counts[kind] if kind in measured else previous["counts"][kind]
    increases = [
        finding for finding in compare_counts(merged, previous["counts"], measured)
        if finding["actual"] > finding["baseline"]
    ]
    if increases:
        for finding in increases:
            print(finding["message"].replace("new finding", "refusing to raise the baseline (the ratchet only shrinks)"), file=sys.stderr)
        return 1
    next_text = serialize_baseline(merged, previous["comment"])
    if next_text == previous_text:
        print("baseline already matches")
        return 0
    baseline_file.write_text(next_text, encoding="utf-8")
    print(f"updated {baseline_file}")
    return 0


def write_report(path, report):
    if not path:
        return
    destination = Path(path)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")


def format_totals(counts):
    return "\n".join(f"{kind} {totals(counts)[kind]}" for kind in KINDS)


def _outcomes_from_env(env):
    return {
        "Unit tests": env.get("UNIT_OUTCOME") or "",
        "actionlint": env.get("ACTIONLINT_OUTCOME") or "",
        "zizmor": env.get("ZIZMOR_OUTCOME") or "",
        "Hygiene ratchet": env.get("RATCHET_OUTCOME") or "",
    }


def write_github_summary(env):
    report = None
    report_path = env.get("WORKFLOW_HYGIENE_REPORT")
    if report_path and Path(report_path).is_file():
        try:
            report = json.loads(Path(report_path).read_text(encoding="utf-8"))
        except ValueError:
            report = None
    outcomes = _outcomes_from_env(env)
    for line in format_annotations(report, outcomes):
        print(line)
    summary = format_step_summary(report, outcomes)
    destination = env.get("GITHUB_STEP_SUMMARY")
    if destination:
        with open(destination, "a", encoding="utf-8") as handle:
            handle.write(summary)
    else:
        print(summary)
    return 0


def parse_args(argv):
    parser = argparse.ArgumentParser(description="Ratchet GitHub Actions workflow hygiene findings.")
    parser.add_argument("--root", type=Path, default=ROOT)
    parser.add_argument("--baseline", type=Path)
    parser.add_argument("--report", type=Path)
    parser.add_argument("--actionlint-json", type=Path)
    parser.add_argument("--zizmor-json", type=Path)
    parser.add_argument("--update-baseline", action="store_true")
    parser.add_argument("--github-summary", action="store_true")
    return parser.parse_args(argv)


def run(argv=None, env=None):
    args = parse_args(sys.argv[1:] if argv is None else argv)
    env = env if env is not None else os.environ
    try:
        if args.github_summary:
            return write_github_summary(env)
        root = args.root.resolve()
        baseline_file = (args.baseline or (root / "scripts/ci/workflow-hygiene-baseline.json")).resolve()
        counts, _details, measured = measure(root, args.actionlint_json, args.zizmor_json)
        if args.update_baseline:
            code = apply_update(baseline_file, counts, measured, SEED_COMMENT)
            if code != 0:
                return code
        if not baseline_file.is_file():
            raise BaselineError(f"workflow hygiene baseline: missing {baseline_file}")
        baseline = load_baseline(baseline_file.read_text(encoding="utf-8"))
        findings = compare_counts(counts, baseline["counts"], measured)
        report = build_report(counts, baseline["counts"], findings, measured)
        write_report(args.report, report)
        print(format_totals(counts))
        for finding in findings:
            print(finding["message"], file=sys.stderr)
        return 1 if findings else 0
    except BaselineError as error:
        print(str(error), file=sys.stderr)
        return 2


class Parser:
    """Indentation parser for the workflow subset this repo actually commits.

    Block scalars are kept as text so a `uses:` inside a `run:` script is not a step.
    `on` stays a string key; a general YAML 1.1 loader would turn it into True.
    """

    def __init__(self, text):
        self.lines = text.replace("\r\n", "\n").replace("\r", "\n").split("\n")
        self.n = len(self.lines)
        self.i = 0

    def parse(self):
        self._skip_noise()
        if self.i < self.n and self.lines[self.i].strip() == "---":
            self.i += 1
        document = self._parse_node(0)
        self._skip_noise()
        if self.i < self.n:
            raise ScanError("trailing content", self.i + 1)
        return {} if document is None else document

    def _parse_node(self, min_indent):
        self._skip_noise()
        if self.i >= self.n:
            return None
        indent = self._indent(self.lines[self.i])
        if indent < min_indent:
            return None
        content = self.lines[self.i][indent:]
        if content.startswith("-"):
            return self._parse_sequence(indent)
        return self._parse_mapping(indent)

    def _parse_mapping(self, indent):
        mapping = {}
        while True:
            self._skip_noise()
            if self.i >= self.n:
                return mapping
            line = self.lines[self.i]
            current = self._indent(line)
            if current < indent:
                return mapping
            if current > indent:
                raise ScanError("unexpected indent", self.i + 1)
            content = line[current:]
            if content.startswith("-"):
                return mapping
            line_no = self.i + 1
            self.i += 1
            self._store_key(mapping, content, current, line_no)

    def _parse_sequence(self, dash_indent):
        items = []
        while True:
            self._skip_noise()
            if self.i >= self.n:
                return items
            line = self.lines[self.i]
            current = self._indent(line)
            if current < dash_indent:
                return items
            if current > dash_indent:
                raise ScanError("unexpected indent in sequence", self.i + 1)
            content = line[current:]
            if not content.startswith("-"):
                return items
            line_no = self.i + 1
            self.i += 1
            rest = content[1:]
            if rest.startswith(" "):
                rest = rest[1:]
            if rest == "":
                items.append(self._parse_node(dash_indent + 1))
                continue
            if _looks_like_key(rest):
                key_indent = current + (len(content) - len(rest))
                items.append(self._mapping_from_first(rest, key_indent, line_no))
            else:
                items.append(self._parse_inline(rest))
        return items

    def _mapping_from_first(self, first, key_indent, line_no):
        mapping = {}
        self._store_key(mapping, first, key_indent, line_no)
        while True:
            self._skip_noise()
            if self.i >= self.n:
                return mapping
            line = self.lines[self.i]
            current = self._indent(line)
            if current != key_indent:
                return mapping
            content = line[current:]
            if content.startswith("-") or not _looks_like_key(content):
                return mapping
            line_no = self.i + 1
            self.i += 1
            self._store_key(mapping, content, key_indent, line_no)

    def _store_key(self, mapping, content, key_indent, line_no):
        key, raw, style = _split_key(content, line_no)
        if key in mapping:
            raise ScanError(f"duplicate key {key}", self.i)
        if style == "block":
            mapping[key] = self._consume_block(key_indent)
            return
        if raw == "":
            self._skip_noise()
            if self.i >= self.n or self._indent(self.lines[self.i]) <= key_indent:
                mapping[key] = None
            else:
                mapping[key] = self._parse_node(key_indent + 1)
            return
        mapping[key] = self._parse_inline(raw)

    def _consume_block(self, key_indent):
        chunks = []
        while self.i < self.n:
            line = self.lines[self.i]
            if line.strip() == "":
                chunks.append("")
                self.i += 1
                continue
            if self._indent(line) <= key_indent:
                break
            chunks.append(line.strip())
            self.i += 1
        return "\n".join(chunks)

    def _parse_inline(self, raw):
        text = raw.strip()
        if text == "" or text in ("~", "null", "Null", "NULL") or text.startswith("#"):
            return None
        if text.startswith("["):
            value, end = _flow_sequence(text, 0, self.i)
            _reject_trailing(text[end:], self.i)
            return value
        if text.startswith("{"):
            value, end = _flow_mapping(text, 0, self.i)
            _reject_trailing(text[end:], self.i)
            return value
        if text[0] in ("'", '"'):
            value, end = _quoted(text, 0, self.i)
            _reject_trailing(text[end:], self.i)
            return value
        return _plain(text)

    def _skip_noise(self):
        while self.i < self.n:
            stripped = self.lines[self.i].strip()
            if stripped == "" or stripped.startswith("#"):
                self.i += 1
                continue
            return

    def _indent(self, line):
        width = 0
        for char in line:
            if char == " ":
                width += 1
                continue
            if char == "\t":
                raise ScanError("tab indentation", self.i + 1)
            break
        return width


def _looks_like_key(text):
    if not text or text[0] in "'\"[{":
        return False
    for index, char in enumerate(text):
        if char == "#":
            return False
        if char != ":":
            continue
        after = text[index + 1:index + 2]
        return after in ("", " ", "#", "'", '"', "[", "{", "|", ">")
    return False


def _split_key(content, line):
    quote = None
    for index, char in enumerate(content):
        if quote:
            if char == quote:
                quote = None
            continue
        if char in ("'", '"'):
            quote = char
            continue
        if char != ":":
            continue
        key = content[:index].strip()
        if not key:
            raise ScanError("empty key", line)
        if key[0] in ("'", '"') and key[-1] == key[0]:
            key = key[1:-1]
        raw = content[index + 1:].lstrip(" ")
        indicator = raw.split(" #", 1)[0].strip()
        if BLOCK_INDICATOR.fullmatch(indicator or ""):
            return key, raw, "block"
        return key, raw, "plain"
    raise ScanError("expected a key", line)


def _plain(text):
    comment = text.find(" #")
    if comment >= 0:
        text = text[:comment]
    return text.strip()


def _reject_trailing(rest, line):
    rest = rest.strip()
    if rest.startswith("#") or rest == "":
        return
    if rest.startswith(" #"):
        return
    plain = _plain(rest) if rest else ""
    if plain:
        raise ScanError(f"trailing {plain!r}", line)


def _flow_sequence(text, start, line):
    if text[start] != "[":
        raise ScanError("expected a flow sequence", line)
    index = start + 1
    items = []
    while True:
        index = _skip_ws(text, index)
        if index >= len(text):
            raise ScanError("unclosed flow sequence", line)
        if text[index] == "]":
            return items, index + 1
        value, index = _flow_value(text, index, line)
        items.append(value)
        index = _skip_ws(text, index)
        if index < len(text) and text[index] == ",":
            index += 1
            continue
        if index < len(text) and text[index] == "]":
            return items, index + 1
        raise ScanError("unclosed flow sequence", line)


def _flow_mapping(text, start, line):
    if text[start] != "{":
        raise ScanError("expected a flow mapping", line)
    index = start + 1
    mapping = {}
    while True:
        index = _skip_ws(text, index)
        if index >= len(text):
            raise ScanError("unclosed flow mapping", line)
        if text[index] == "}":
            return mapping, index + 1
        key, index = _flow_scalar(text, index, line, stops=":,}]")
        if not isinstance(key, str) or not key:
            raise ScanError("flow mapping key must be a string", line)
        index = _skip_ws(text, index)
        if index >= len(text) or text[index] != ":":
            raise ScanError("flow mapping entry needs a colon", line)
        index = _skip_ws(text, index + 1)
        value, index = _flow_value(text, index, line)
        mapping[key] = value
        index = _skip_ws(text, index)
        if index < len(text) and text[index] == ",":
            index += 1
            continue
        if index < len(text) and text[index] == "}":
            return mapping, index + 1
        raise ScanError("unclosed flow mapping", line)


def _flow_value(text, index, line):
    index = _skip_ws(text, index)
    if index >= len(text):
        raise ScanError("missing flow value", line)
    if text[index] == "[":
        return _flow_sequence(text, index, line)
    if text[index] == "{":
        return _flow_mapping(text, index, line)
    return _flow_scalar(text, index, line, stops=",}]")


def _flow_scalar(text, index, line, stops):
    index = _skip_ws(text, index)
    if index >= len(text):
        raise ScanError("missing flow scalar", line)
    if text[index] in ("'", '"'):
        return _quoted(text, index, line)
    end = index
    while end < len(text) and text[end] not in stops:
        end += 1
    return _plain(text[index:end].strip()), end


def _quoted(text, start, line):
    quote = text[start]
    index = start + 1
    chars = []
    while index < len(text):
        char = text[index]
        if quote == "'" and char == "'" and index + 1 < len(text) and text[index + 1] == "'":
            chars.append("'")
            index += 2
            continue
        if char == quote:
            return "".join(chars), index + 1
        if quote == '"' and char == "\\":
            if index + 1 >= len(text):
                raise ScanError("unclosed string", line)
            chars.append(text[index + 1])
            index += 2
            continue
        chars.append(char)
        index += 1
    raise ScanError("unclosed string", line)


def _skip_ws(text, index):
    while index < len(text) and text[index] in " \t":
        index += 1
    return index


if __name__ == "__main__":
    sys.exit(run())
