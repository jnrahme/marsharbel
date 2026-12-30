#!/usr/bin/env python3
"""Required checks stay dispatchable after an autosync push.

GITHUB_TOKEN pushes do not start pull_request runs. autosync therefore
dispatches each workflow that produces a branch-protection context. The
context list is scripts/ci/required-checks.txt. A push-only job with the
same id (deploy-stage.yml's qa) is not a producer.
"""

import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WORKFLOWS = ROOT / ".github" / "workflows"
REQUIRED = ROOT / "scripts" / "ci" / "required-checks.txt"
AUTOSYNC = ROOT / "scripts" / "ci" / "autosync_open_prs.sh"
# fast-gates is aggregated by ci-ok. Branch protection still lists only
# qa, browser-quality, and dead-code until that switch.
EXPECTED = ("qa", "browser-quality", "dead-code", "fast-gates")


def load_required_checks(text):
    names = []
    for line in text.splitlines():
        line = line.split("#", 1)[0].strip()
        if line:
            names.append(line)
    return names


def top_block(text, key):
    marker = key if key.endswith(":") else key + ":"
    lines = text.splitlines()
    start = lines.index(marker)
    body = []
    for line in lines[start + 1:]:
        if line and not line.startswith(" ") and not line.startswith("#"):
            break
        body.append(line)
    return body


def trigger_keys(text):
    keys = []
    for line in top_block(text, "on"):
        if not line.startswith("  ") or line.startswith("   "):
            continue
        if line.lstrip().startswith("#"):
            continue
        key = line.strip().split(":", 1)[0]
        if key:
            keys.append(key)
    return keys


def jobs(text):
    lines = text.splitlines()
    try:
        start = lines.index("jobs:")
    except ValueError:
        return {}
    found = {}
    current = None
    body = []
    for line in lines[start + 1:]:
        if line and not line.startswith(" ") and not line.startswith("#"):
            break
        if (
            line.startswith("  ")
            and not line.startswith("   ")
            and line.rstrip().endswith(":")
            and not line.strip().startswith("#")
        ):
            if current is not None:
                found[current] = body
            current = line.strip()[:-1]
            body = []
            continue
        if current is not None:
            body.append(line)
    if current is not None:
        found[current] = body
    return found


def check_name(job_id, body):
    for line in body:
        if line.startswith("    steps:"):
            break
        if line.startswith("    name:"):
            value = line.split(":", 1)[1].strip()
            if len(value) >= 2 and value[0] == value[-1] and value[0] in "'\"":
                value = value[1:-1]
            return value
    return job_id


def producing_workflows(root, context):
    found = []
    directory = root / ".github" / "workflows"
    for path in sorted(directory.glob("*.yml")) + sorted(directory.glob("*.yaml")):
        text = path.read_text(encoding="utf-8")
        if "pull_request" not in trigger_keys(text):
            continue
        for job_id, body in jobs(text).items():
            if check_name(job_id, body) == context:
                found.append(path.name)
                break
    return found


def dispatch_block(script):
    start = script.index('if [ "${AUTOSYNC_DISPATCH:-0}" = "1" ]; then')
    rest = script[start:]
    end = rest.index("\n    fi")
    return rest[:end]


class RequiredCheckDispatch(unittest.TestCase):
    def test_list_is_the_stage_protection_set(self):
        names = load_required_checks(REQUIRED.read_text(encoding="utf-8"))
        self.assertEqual(tuple(names), EXPECTED)
        self.assertEqual(len(names), len(set(names)))

    def test_each_producer_declares_workflow_dispatch_and_is_dispatched(self):
        names = load_required_checks(REQUIRED.read_text(encoding="utf-8"))
        script = AUTOSYNC.read_text(encoding="utf-8")
        block = dispatch_block(script)
        self.assertIn("checks dispatched", block)
        # dead-code is required, but its pull_request workflow is not what
        # autosync dispatches. See test_dispatched_dead_code_comes_from_qa.
        for context in names:
            if context == "dead-code":
                continue
            producers = producing_workflows(ROOT, context)
            self.assertEqual(len(producers), 1, "%s producers: %s" % (context, producers))
            filename = producers[0]
            text = (WORKFLOWS / filename).read_text(encoding="utf-8")
            self.assertIn("workflow_dispatch", trigger_keys(text), filename)
            line = 'gh workflow run %s --ref "$branch" || true' % filename
            self.assertIn(line, block, context)
            self.assertLess(block.index(line), block.index("checks dispatched"), context)

    def test_dispatched_dead_code_comes_from_qa(self):
        # GitHub reads workflow_dispatch from the default branch (main).
        # main's dead-code-check.yml has no workflow_dispatch, so dispatching
        # that file is HTTP 422. qa.yml is dispatchable; its job id is
        # dead-code and the check run is named dead-code only then.
        required = REQUIRED.read_text(encoding="utf-8")
        self.assertIn("dead-code", load_required_checks(required))
        self.assertIn("default branch", required)
        self.assertIn("main", required)
        script = AUTOSYNC.read_text(encoding="utf-8")
        block = dispatch_block(script)
        self.assertNotIn("\ngh workflow run dead-code-check.yml", "\n" + script)
        self.assertIn("default branch", block)
        self.assertIn("main", block)
        self.assertEqual(producing_workflows(ROOT, "dead-code"), ["dead-code-check.yml"])

        qa = (WORKFLOWS / "qa.yml").read_text(encoding="utf-8")
        self.assertIn("default branch", qa)
        job = jobs(qa)["dead-code"]
        before_steps = []
        for line in job:
            if line.startswith("    steps:"):
                break
            before_steps.append(line)
        self.assertFalse(any(line.startswith("    if:") for line in before_steps))
        self.assertIn(
            'name: "${{ github.event_name == \'workflow_dispatch\' && \'dead-code\' || \'dead-code-held\' }}"',
            "\n".join(before_steps),
        )
        body = "\n".join(job)
        self.assertIn("if: github.event_name == 'workflow_dispatch'", body)
        self.assertIn("uses: ./.github/actions/dead-code", body)
        self.assertNotIn("needs: dispatch-gate", body)
        self.assertNotIn("needs.dispatch-gate", body)

        action = (ROOT / ".github/actions/dead-code/action.yml").read_text(encoding="utf-8")
        self.assertIn("uses: actions/checkout@v4", action)
        self.assertIn("bash scripts/qa/dead_code_check.sh", action)
        self.assertEqual(action.count("bash scripts/qa/dead_code_check.sh"), 1)
        dead = (WORKFLOWS / "dead-code-check.yml").read_text(encoding="utf-8")
        self.assertIn("uses: ./.github/actions/dead-code", dead)
        self.assertNotIn("bash scripts/qa/dead_code_check.sh", dead)
        self.assertNotIn("bash scripts/qa/dead_code_check.sh", qa)

    def test_push_only_qa_job_is_not_the_producer(self):
        # deploy-stage.yml admits a stage push under a job id qa. It does not
        # run on pull_request, so it must not be the workflow autosync dispatches.
        self.assertEqual(producing_workflows(ROOT, "qa"), ["qa.yml"])
        deploy = (WORKFLOWS / "deploy-stage.yml").read_text(encoding="utf-8")
        self.assertIn("qa", jobs(deploy))
        self.assertNotIn("pull_request", trigger_keys(deploy))

    def test_dead_code_job_name_and_wiring_stay_exact(self):
        text = (WORKFLOWS / "dead-code-check.yml").read_text(encoding="utf-8")
        keys = trigger_keys(text)
        for key in ("pull_request", "merge_group", "push", "workflow_dispatch"):
            self.assertIn(key, keys)
        on_body = "\n".join(top_block(text, "on"))
        self.assertIn("- main", on_body)
        self.assertIn("- stage", on_body)
        self.assertIn(
            "group: ${{ github.workflow }}-${{ github.event.pull_request.number || github.sha }}",
            text,
        )
        self.assertIn("cancel-in-progress: ${{ github.event_name == 'pull_request' }}", text)
        self.assertNotIn("cancel-in-progress: true", text)
        perms = "\n".join(top_block(text, "permissions"))
        self.assertIn("contents: read", perms)
        self.assertNotIn("write", perms)
        job_map = jobs(text)
        self.assertEqual(list(job_map), ["dead-code", "ci-ok-report"])
        self.assertEqual(check_name("dead-code", job_map["dead-code"]), "dead-code")
        self.assertEqual(check_name("ci-ok-report", job_map["ci-ok-report"]), "ci-ok-report")
        report = "\n".join(job_map["ci-ok-report"])
        self.assertIn("needs: [dead-code]", report)
        self.assertIn("if: always()", report)
        self.assertIn("python3 -u scripts/ci/ci_ok.py", report)
        self.assertIn("uses: ./.github/actions/dead-code", "\n".join(job_map["dead-code"]))
        action = (ROOT / ".github/actions/dead-code/action.yml").read_text(encoding="utf-8")
        self.assertIn("bash scripts/qa/dead_code_check.sh", action)
        self.assertIn("uses: actions/checkout@v4", action)
        self.assertNotIn("dispatch-gate", text)
        self.assertNotIn("dispatch_duplicate_gate", text)

    def test_parser_ignores_comments_and_a_push_only_job(self):
        listed = load_required_checks(
            "# comment\nqa\n\n# dead-code\nbrowser-quality\ndead-code\n"
        )
        self.assertEqual(listed, ["qa", "browser-quality", "dead-code"])
        sample = """name: Example

on:
  # workflow_dispatch: not a trigger
  push:
    branches:
      - stage

jobs:
  dead-code:
    name: renamed
    steps:
      - name: workflow_dispatch decoy
        run: echo no
"""
        self.assertEqual(trigger_keys(sample), ["push"])
        self.assertNotIn("workflow_dispatch", trigger_keys(sample))
        self.assertEqual(check_name("dead-code", jobs(sample)["dead-code"]), "renamed")


if __name__ == "__main__":
    unittest.main()
