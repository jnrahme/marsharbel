import importlib.util
import io
import json
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FIXTURE = ROOT / "scripts/qa/fixtures/workflow-hygiene/unpinned-uses.yml"
spec = importlib.util.spec_from_file_location("hygiene", ROOT / "scripts/ci/check_workflow_hygiene.py")
hygiene = importlib.util.module_from_spec(spec)
spec.loader.exec_module(hygiene)


PINNED = "actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683"
DIGEST = "docker://alpine@sha256:" + ("ab" * 32)


def tree_with(name, text):
    root = Path(tempfile.mkdtemp())
    destination = root / ".github" / "workflows"
    destination.mkdir(parents=True)
    (destination / name).write_text(text, encoding="utf-8")
    return root


def clean_workflow(extra_steps="", job_id="fixture", events="  pull_request:", job_name=""):
    name_line = f"    name: {job_name}\n" if job_name else ""
    return f"""name: Example
on:
{events}
permissions:
  contents: read
concurrency:
  group: example
  cancel-in-progress: true
jobs:
  {job_id}:
{name_line}    runs-on: ubuntu-24.04
    timeout-minutes: 5
    steps:
      - name: Pinned
        uses: {PINNED}
{extra_steps}"""


class WorkflowHygieneTests(unittest.TestCase):
    def test_seeded_unpinned_uses_is_detected(self):
        text = FIXTURE.read_text(encoding="utf-8")
        facts = hygiene.scan_workflow(text, "unpinned-uses.yml")
        self.assertIsNone(facts.parse_error)
        self.assertEqual(facts.unpinned, ["actions/checkout@v4"])
        self.assertEqual(facts.jobs_missing_timeout, [])
        self.assertFalse(facts.missing_permissions)
        self.assertFalse(facts.missing_concurrency)
        root = tree_with("unpinned-uses.yml", text)
        counts, details, measured = hygiene.measure(root)
        self.assertEqual(counts["unpinnedAction"], {".github/workflows/unpinned-uses.yml": 1})
        self.assertTrue(any("actions/checkout@v4" in line for line in details))
        self.assertFalse(any(PINNED in line or "@v9" in line for line in details))
        findings = hygiene.compare_counts(counts, hygiene.empty_counts(), measured)
        self.assertEqual([item["kind"] for item in findings], ["unpinnedAction"])
        self.assertEqual(findings[0]["actual"], 1)
        self.assertEqual(findings[0]["baseline"], 0)
        self.assertIn("new finding", findings[0]["message"])

    def test_pin_rules(self):
        text = clean_workflow(
            "      - uses: actions/checkout@v4\n"
            "      - uses: actions/checkout\n"
            f"      - uses: {DIGEST}\n"
            "      - uses: docker://alpine:3.20\n"
            "      - uses: ./.github/actions/local\n"
        )
        facts = hygiene.scan_workflow(text, "pins.yml")
        self.assertEqual(facts.unpinned, ["actions/checkout@v4", "actions/checkout", "docker://alpine:3.20"])

    def test_script_block_is_not_a_step(self):
        text = clean_workflow('      - run: |\n          echo "uses: actions/checkout@v9"\n')
        facts = hygiene.scan_workflow(text, "script.yml")
        self.assertIsNone(facts.parse_error)
        self.assertEqual(facts.unpinned, [])

    def test_missing_timeout_permissions_and_concurrency(self):
        text = """name: Gaps
on:
  pull_request:
jobs:
  one:
    runs-on: ubuntu-24.04
    steps:
      - run: "true"
  two:
    runs-on: ubuntu-24.04
    timeout-minutes: 1
    steps:
      - run: "true"
"""
        facts = hygiene.scan_workflow(text, "gaps.yml")
        self.assertEqual(facts.jobs_missing_timeout, ["one"])
        self.assertTrue(facts.missing_permissions)
        self.assertTrue(facts.missing_concurrency)
        self.assertFalse(facts.pull_request_target)

    def test_push_only_workflow_may_omit_concurrency(self):
        text = """name: Push
on:
  push:
permissions:
  contents: read
jobs:
  ship:
    runs-on: ubuntu-24.04
    timeout-minutes: 5
    steps:
      - run: "true"
"""
        facts = hygiene.scan_workflow(text, "push.yml")
        self.assertFalse(facts.missing_concurrency)
        self.assertFalse(facts.missing_permissions)

    def test_path_filter_on_required_check_is_a_finding(self):
        filtered = clean_workflow(
            job_id="qa",
            events="  pull_request:\n    paths:\n      - 'docs/**'\n  merge_group:\n    paths-ignore:\n      - 'README.md'",
        )
        facts = hygiene.scan_workflow(filtered, "qa.yml")
        self.assertEqual(facts.required_path_filters, ["pull_request", "merge_group"])
        advisory = clean_workflow(
            job_id="ui-layout",
            events="  pull_request:\n    paths:\n      - '**/*.css'",
        )
        self.assertEqual(hygiene.scan_workflow(advisory, "ui.yml").required_path_filters, [])
        push_only = """name: Deploy
on:
  push:
    paths:
      - 'site/**'
permissions:
  contents: read
concurrency:
  group: deploy
  cancel-in-progress: true
jobs:
  qa:
    runs-on: ubuntu-24.04
    timeout-minutes: 5
    steps:
      - run: "true"
"""
        self.assertEqual(hygiene.scan_workflow(push_only, "deploy.yml").required_path_filters, [])

    def test_pull_request_target_is_a_finding(self):
        text = clean_workflow(events="  pull_request_target:", job_id="preview")
        facts = hygiene.scan_workflow(text, "target.yml")
        self.assertTrue(facts.pull_request_target)
        self.assertFalse(facts.missing_concurrency)

    def test_ratchet_rejects_a_rise_and_a_drop(self):
        root = tree_with("unpinned-uses.yml", FIXTURE.read_text(encoding="utf-8"))
        counts, _details, measured = hygiene.measure(root)
        baseline = hygiene.empty_counts()
        baseline["unpinnedAction"] = {".github/workflows/unpinned-uses.yml": 1}
        self.assertEqual(hygiene.compare_counts(counts, baseline, measured), [])
        high = hygiene.empty_counts()
        high["unpinnedAction"] = {".github/workflows/unpinned-uses.yml": 2}
        risen = hygiene.compare_counts(counts, hygiene.empty_counts(), measured)
        dropped = hygiene.compare_counts(counts, high, measured)
        self.assertIn("new finding", risen[0]["message"])
        self.assertIn("lower the baseline", dropped[0]["message"])

    def test_update_baseline_only_shrinks(self):
        root = tree_with("unpinned-uses.yml", FIXTURE.read_text(encoding="utf-8"))
        counts, _details, measured = hygiene.measure(root)
        baseline_file = root / "baseline.json"
        self.assertEqual(hygiene.apply_update(baseline_file, counts, measured, hygiene.SEED_COMMENT), 0)
        seeded = hygiene.load_baseline(baseline_file.read_text(encoding="utf-8"))["counts"]
        self.assertEqual(seeded["unpinnedAction"][".github/workflows/unpinned-uses.yml"], 1)
        raised = json.loads(json.dumps(counts))
        raised["unpinnedAction"] = {".github/workflows/unpinned-uses.yml": 2}
        self.assertEqual(hygiene.apply_update(baseline_file, raised, measured, hygiene.SEED_COMMENT), 1)
        self.assertEqual(
            hygiene.load_baseline(baseline_file.read_text(encoding="utf-8"))["counts"]["unpinnedAction"],
            {".github/workflows/unpinned-uses.yml": 1},
        )
        lowered = json.loads(json.dumps(counts))
        lowered["unpinnedAction"] = {}
        self.assertEqual(hygiene.apply_update(baseline_file, lowered, {"unpinnedAction"}, hygiene.SEED_COMMENT), 0)
        self.assertEqual(
            hygiene.load_baseline(baseline_file.read_text(encoding="utf-8"))["counts"]["unpinnedAction"],
            {},
        )
        self.assertEqual(
            hygiene.load_baseline(baseline_file.read_text(encoding="utf-8"))["counts"]["missingTimeout"],
            {},
        )

    def test_linter_findings_ratchet(self):
        root = tree_with("clean.yml", clean_workflow())
        actionlint = root / "actionlint.json"
        zizmor = root / "zizmor.json"
        actionlint.write_text(json.dumps([{
            "message": "shellcheck reported issue SC2086:info: Double quote",
            "filepath": str(root / ".github/workflows/clean.yml"),
            "kind": "shellcheck",
        }]), encoding="utf-8")
        zizmor.write_text(json.dumps([{
            "ident": "artipacked",
            "ignored": False,
            "locations": [{
                "symbolic": {
                    "key": {"Local": {"verbatim_path": ".github/workflows/clean.yml"}},
                    "kind": "Primary",
                }
            }],
        }]), encoding="utf-8")
        counts, _details, measured = hygiene.measure(root, actionlint, zizmor)
        self.assertEqual(counts["actionlint"], {".github/workflows/clean.yml": {"shellcheck:SC2086": 1}})
        self.assertEqual(counts["zizmor"], {".github/workflows/clean.yml": {"artipacked": 1}})
        findings = hygiene.compare_counts(counts, hygiene.empty_counts(), measured)
        self.assertEqual({item["kind"] for item in findings}, {"actionlint", "zizmor"})
        allowed = hygiene.empty_counts()
        allowed["actionlint"] = counts["actionlint"]
        allowed["zizmor"] = counts["zizmor"]
        self.assertEqual(hygiene.compare_counts(counts, allowed, measured), [])
        empty_linters = root / "empty.json"
        empty_linters.write_text("[]", encoding="utf-8")
        cleared, _details, measured_again = hygiene.measure(root, empty_linters, empty_linters)
        dropped = hygiene.compare_counts(cleared, allowed, measured_again)
        self.assertTrue(dropped)
        self.assertTrue(all("lower the baseline" in item["message"] for item in dropped))

    def test_summary_table_on_ratchet_failure(self):
        report = hygiene.build_report(
            {"unpinnedAction": {".github/workflows/qa.yml": 2}, "zizmor": {}},
            {"unpinnedAction": {".github/workflows/qa.yml": 1}, "zizmor": {}},
            [{
                "kind": "unpinnedAction",
                "file": ".github/workflows/qa.yml",
                "rule": "",
                "actual": 2,
                "baseline": 1,
                "message": "new finding",
            }],
            {"unpinnedAction"},
        )
        summary = hygiene.format_step_summary(report, {})
        self.assertIn("| Finding type | Baseline | Actual |", summary)
        self.assertIn("| File | Finding | Baseline | Actual | Result |", summary)
        self.assertIn("new finding", summary)
        self.assertIn("does not block merge", summary)
        annotations = hygiene.format_annotations(report, {})
        self.assertTrue(annotations[0].startswith("::warning file=.github/workflows/qa.yml,"))
        # Captured so the assertion does not emit a workflow annotation while the tests run.
        with redirect_stdout(io.StringIO()) as captured:
            self.assertEqual(hygiene.write_github_summary({}), 0)
        self.assertIn("does not block merge", captured.getvalue())

    def test_live_workflows_match_the_structural_baseline(self):
        counts, details, measured = hygiene.measure(ROOT)
        self.assertFalse(any("could not" in line or line.endswith("line ") for line in details))
        baseline = hygiene.load_baseline((ROOT / "scripts/ci/workflow-hygiene-baseline.json").read_text(encoding="utf-8"))
        findings = hygiene.compare_counts(counts, baseline["counts"], measured)
        self.assertEqual(findings, [])
        for path in hygiene.workflow_files(ROOT):
            facts = hygiene.scan_workflow(path.read_text(encoding="utf-8"), path.name)
            self.assertIsNone(facts.parse_error, path.name)

    def test_fast_gates_keep_hygiene_advisory_and_structurally_clean(self):
        workflows = ROOT / ".github" / "workflows"
        text = (workflows / "fast-gates.yml").read_text(encoding="utf-8")
        facts = hygiene.scan_workflow(text, ".github/workflows/fast-gates.yml")
        self.assertIsNone(facts.parse_error)
        self.assertEqual(facts.unpinned, [])
        self.assertEqual(facts.jobs_missing_timeout, [])
        self.assertFalse(facts.missing_permissions)
        self.assertFalse(facts.missing_concurrency)
        self.assertFalse(facts.pull_request_target)
        self.assertEqual(facts.required_path_filters, [])
        self.assertEqual(text.count("\njobs:\n"), 1)
        self.assertEqual(text.count("timeout-minutes:"), 2)
        self.assertIn("\n  ci-ok-report:\n", text)
        self.assertIn("name: fast-gates\n", text)
        # The pin is read from the workflow, so an update to it needs no hand edit here.
        self.assertRegex(text, r"uses: actions/checkout@[0-9a-f]{40} # v\d")
        quality = (workflows / "quality.yml").read_text(encoding="utf-8")
        checkouts = [line.strip().removeprefix("- ") for line in text.splitlines() if "uses: actions/checkout@" in line]
        for line in checkouts:
            self.assertIn(line, quality)
        self.assertEqual(facts.unpinned, [])
        self.assertIn("persist-credentials: false", text)
        self.assertIn("cancel-in-progress: ${{ github.event_name == 'pull_request' }}", text)
        self.assertNotIn("cancel-in-progress: true", text)
        self.assertIn("contents: read", text)
        self.assertIn("timeout-minutes: 10", text)
        self.assertIn("continue-on-error: true", text)
        self.assertIn("--github-summary", text)
        self.assertIn("--no-ignores", text)
        self.assertIn("--offline", text)
        self.assertNotIn("uses: actions/checkout@v4", text)
        guard = text.split("- name: Deploy secret guard\n", 1)[1].split("- name: Deploy secret guard tests\n", 1)[0]
        self.assertIn("python3 scripts/ci/check_no_deploy_secrets.py", guard)
        self.assertNotIn("continue-on-error", guard)
        tests = text.split("- name: Deploy secret guard tests\n", 1)[1].split("- name: Install pinned actionlint and ruff\n", 1)[0]
        self.assertIn("python3 -m unittest discover -s scripts/qa -p test_no_deploy_secrets_guard.py", tests)
        self.assertNotIn("continue-on-error", tests)
        for gone in (
            "workflow-hygiene.yml",
            "static-fast.yml",
            "deploy-secret-guard.yml",
            "css-spacing.yml",
            "qa-affected.yml",
        ):
            self.assertFalse((workflows / gone).exists(), gone)
        self.assertTrue((workflows / "shop-link-contract.yml").exists())
        self.assertTrue((workflows / "post-merge-regen.yml").exists())
        self.assertTrue((workflows / "dead-code-check.yml").exists())

    def test_dependabot_targets_stage_and_skips_joeys_workflow(self):
        text = (ROOT / ".github/dependabot.yml").read_text(encoding="utf-8")
        self.assertEqual(text.count("target-branch: stage"), 2)
        self.assertIn('package-ecosystem: github-actions', text)
        self.assertIn("interval: weekly", text)
        self.assertIn("interval: monthly", text)
        self.assertIn("open-pull-requests-limit: 2", text)
        self.assertIn("dependency-type: development", text)
        self.assertIn('".github/workflows/post-merge-regen.yml"', text)
        doc = (ROOT / "docs/ci/workflow-hygiene.md").read_text(encoding="utf-8")
        self.assertIn("post-merge-regen.yml", doc)
        self.assertIn("Joey", doc)


if __name__ == "__main__":
    unittest.main()
