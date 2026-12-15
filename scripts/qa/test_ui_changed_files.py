#!/usr/bin/env python3
"""Advisory UI workflows report even when no UI file changed.

`paths:` is gone, because a skipped workflow never creates the check.
The changed-file decision still skips the heavy steps, and the job exits 0.
"""

import importlib.util
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
HEAVY_IF = "steps.changes.outcome != 'success' || steps.changes.outputs.relevant == 'true'"
IMAGE = "mcr.microsoft.com/playwright:v1.63.0-noble@sha256:eff16c30e6f3f4af0a03fa4b706120d5e9b0891c344a27d64559aff5900a4a27"

WORKFLOWS = {
    "ui-layout": ".github/workflows/ui-layout.yml",
    "ui-visual": ".github/workflows/ui-visual.yml",
    "css-spacing": ".github/workflows/css-spacing.yml",
}


def load_module():
    path = ROOT / "scripts/ci/ui_changed_files.py"
    spec = importlib.util.spec_from_file_location("ui_changed_files", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def on_block(text):
    return text.split("\non:", 1)[1].split("\njobs:", 1)[0]


def job_ids(text):
    jobs = text.split("\njobs:", 1)[1]
    found = []
    for line in jobs.splitlines():
        if line.startswith("  ") and not line.startswith("   ") and line.rstrip().endswith(":"):
            found.append(line.strip()[:-1])
    return found


def steps(text, job_id):
    body = text.split("\n  %s:\n" % job_id, 1)[1]
    parts = []
    current = []
    for line in body.splitlines():
        if line.startswith("  ") and not line.startswith("   ") and line.rstrip().endswith(":"):
            break
        if line.startswith("      - "):
            if current:
                parts.append("\n".join(current))
            current = [line]
        elif current:
            current.append(line)
    if current:
        parts.append("\n".join(current))
    return parts


class Completed:
    def __init__(self, returncode, stdout="", stderr=""):
        self.returncode = returncode
        self.stdout = stdout
        self.stderr = stderr


class Patterns(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.mod = load_module()

    def test_patterns_are_the_old_path_filters(self):
        self.assertEqual(
            self.mod.PATTERNS["ui-layout"],
            (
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
        )
        self.assertEqual(
            self.mod.PATTERNS["ui-visual"],
            (
                "**/*.css",
                "partials/**",
                "templates/**",
                "nav.js",
                "home-*.js",
                "tests-ui/visual*",
                "playwright.visual.config.cjs",
                ".github/workflows/ui-visual.yml",
            ),
        )
        self.assertEqual(
            self.mod.PATTERNS["css-spacing"],
            (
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
        )

    def test_layout_matches_css_html_and_shared_assets_only(self):
        relevant = self.mod.files_are_relevant
        self.assertTrue(relevant("ui-layout", ["styles.css"]))
        self.assertTrue(relevant("ui-layout", ["dir/page.html"]))
        self.assertTrue(relevant("ui-layout", ["partials/nav.html"]))
        self.assertTrue(relevant("ui-layout", ["templates/a/b.html"]))
        self.assertTrue(relevant("ui-layout", ["nav.js"]))
        self.assertTrue(relevant("ui-layout", ["home-en.js"]))
        self.assertTrue(relevant("ui-layout", ["same-page-manifest.js"]))
        self.assertTrue(relevant("ui-layout", ["tests-ui/layout-invariants.spec.js"]))
        self.assertTrue(relevant("ui-layout", ["playwright.ui.config.cjs"]))
        self.assertTrue(relevant("ui-layout", [".github/workflows/ui-layout.yml"]))
        self.assertTrue(relevant("ui-layout", ["./.github/workflows/ui-layout.yml"]))
        self.assertFalse(relevant("ui-layout", ["src/home-en.js"]))
        self.assertFalse(relevant("ui-layout", ["README.md"]))
        self.assertFalse(relevant("ui-layout", []))

    def test_visual_does_not_match_html_or_unrelated_tests(self):
        relevant = self.mod.files_are_relevant
        self.assertTrue(relevant("ui-visual", ["styles.css"]))
        self.assertTrue(relevant("ui-visual", ["tests-ui/visual.spec.js"]))
        self.assertTrue(relevant("ui-visual", ["tests-ui/visual.css"]))
        self.assertFalse(relevant("ui-visual", ["index.html"]))
        self.assertFalse(relevant("ui-visual", ["tests-ui/layout-invariants.spec.js"]))
        self.assertFalse(relevant("ui-visual", ["tests-ui/visual/extra.js"]))

    def test_spacing_matches_its_tooling_and_not_prose(self):
        relevant = self.mod.files_are_relevant
        self.assertTrue(relevant("css-spacing", ["a.css", "README.md"]))
        self.assertTrue(relevant("css-spacing", ["package-lock.json"]))
        self.assertTrue(relevant("css-spacing", ["scripts/qa/check_css_spacing.mjs"]))
        self.assertFalse(relevant("css-spacing", ["docs/ci/qa-pathskip.md"]))

    def test_unknown_workflow_raises(self):
        with self.assertRaises(ValueError):
            self.mod.files_are_relevant("qa", ["styles.css"])


class Decision(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.mod = load_module()

    def test_docs_only_diff_is_not_relevant(self):
        base = "b" * 40

        def run(args):
            if args[:3] == ["git", "cat-file", "-e"]:
                return Completed(0)
            if args[:3] == ["git", "diff", "--name-only"]:
                self.assertEqual(args[-2:], [base, "HEAD"])
                self.assertIn("--no-renames", args)
                return Completed(0, "README.md\ndocs/note.md\n")
            return Completed(1, "", "unexpected %s" % args)

        relevant, got = self.mod.decide_relevance("ui-layout", base, run)
        self.assertEqual((relevant, got), ("false", base))

    def test_css_diff_is_relevant(self):
        base = "c" * 40

        def run(args):
            if args[:3] == ["git", "cat-file", "-e"]:
                return Completed(0)
            if args[:3] == ["git", "diff", "--name-only"]:
                return Completed(0, "home.css\n")
            return Completed(1, "", "unexpected")

        relevant, got = self.mod.decide_relevance("css-spacing", base, run)
        self.assertEqual((relevant, got), ("true", base))

    def test_unreadable_diff_runs_the_checks(self):
        base = "d" * 40

        def run(args):
            if args[:3] == ["git", "cat-file", "-e"]:
                return Completed(0)
            return Completed(1, "", "diff failed")

        relevant, got = self.mod.decide_relevance("ui-visual", base, run)
        self.assertEqual((relevant, got), ("true", base))

    def test_missing_base_runs_the_checks(self):
        def run(args):
            return Completed(1, "", "fetch failed")

        relevant, got = self.mod.decide_relevance("ui-layout", "e" * 40, run)
        self.assertEqual((relevant, got), ("true", ""))

    def test_empty_base_uses_origin_stage(self):
        stage = "f" * 40

        def run(args):
            if args[:5] == ["git", "fetch", "--no-tags", "--depth=1", "origin"] and args[-1] == "stage":
                return Completed(0)
            if args[:2] == ["git", "rev-parse"]:
                return Completed(0, stage + "\n")
            if args[:3] == ["git", "diff", "--name-only"]:
                self.assertEqual(args[-2], stage)
                return Completed(0, "README.md\n")
            return Completed(1, "", "unexpected %s" % args)

        relevant, got = self.mod.decide_relevance("ui-layout", "", run)
        self.assertEqual((relevant, got), ("false", stage))

    def test_a_non_sha_base_is_not_fetched(self):
        def run(args):
            raise AssertionError("git was called with %s" % args)

        with self.assertRaises(ValueError):
            self.mod.decide_relevance("not-a-workflow", "origin/stage", run)
        relevant, got = self.mod.decide_relevance("css-spacing", "origin/stage", run)
        self.assertEqual((relevant, got), ("true", ""))

    def test_real_git_diff_of_a_markdown_commit_is_not_relevant(self):
        with tempfile.TemporaryDirectory() as tmp:
            def git(*args):
                subprocess.run(
                    ["git", *args],
                    cwd=tmp,
                    check=True,
                    capture_output=True,
                    text=True,
                )

            git("init")
            git("-c", "user.email=t@example.com", "-c", "user.name=t", "commit", "--allow-empty", "-m", "base")
            base = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=tmp, text=True).strip()
            Path(tmp, "README.md").write_text("note\n", encoding="utf-8")
            git("add", "README.md")
            git("-c", "user.email=t@example.com", "-c", "user.name=t", "commit", "-m", "docs")

            def run(args):
                return subprocess.run(args, cwd=tmp, text=True, capture_output=True)

            relevant, got = self.mod.decide_relevance("ui-layout", base, run)
            self.assertEqual((relevant, got), ("false", base))
            Path(tmp, "styles.css").write_text("a{}\n", encoding="utf-8")
            git("add", "styles.css")
            git("-c", "user.email=t@example.com", "-c", "user.name=t", "commit", "-m", "css")
            relevant, got = self.mod.decide_relevance("ui-visual", base, run)
            self.assertEqual((relevant, got), ("true", base))


class Emit(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.mod = load_module()

    def test_main_writes_github_output_and_exits_zero(self):
        with tempfile.TemporaryDirectory() as tmp:
            output = Path(tmp, "output")
            old = os.environ.copy()
            try:
                os.environ["GITHUB_OUTPUT"] = str(output)
                os.environ["UI_WORKFLOW"] = "css-spacing"
                os.environ["UI_BASE"] = "not a sha"
                os.environ["UI_WORKDIR"] = tmp
                self.assertEqual(self.mod.main(), 0)
            finally:
                os.environ.clear()
                os.environ.update(old)
            self.assertEqual(output.read_text(encoding="utf-8"), "relevant=true\nbase_sha=\n")


class WorkflowShape(unittest.TestCase):
    def text(self, name):
        return (ROOT / WORKFLOWS[name]).read_text(encoding="utf-8")

    def test_no_paths_filter_and_the_new_triggers(self):
        for name in WORKFLOWS:
            text = self.text(name)
            block = on_block(text)
            self.assertNotIn("paths:", block, name)
            self.assertIn("pull_request:", block, name)
            self.assertIn("workflow_dispatch:", block, name)
            self.assertIn("types: [checks_requested]", block, name)
            self.assertIn("stage", block, name)
            self.assertEqual(job_ids(text), [name], name)
            self.assertIn("cancel-in-progress: ${{ github.event_name == 'pull_request' }}", text, name)
            self.assertNotIn("cancel-in-progress: true", text, name)
            self.assertIn("python3 scripts/ci/ui_changed_files.py", text, name)
            self.assertIn(HEAVY_IF, text, name)
            self.assertIn("if: always()", text, name)
            self.assertIn("this job exits 0.", text, name)

    def test_job_display_names_stay(self):
        self.assertIn("\n    name: UI layout (advisory)\n", self.text("ui-layout"))
        self.assertIn("\n    name: UI visual diff (advisory)\n", self.text("ui-visual"))
        self.assertIn("\n    name: css-spacing\n", self.text("css-spacing"))

    def test_heavy_steps_are_behind_the_changed_file_gate(self):
        layout = steps(self.text("ui-layout"), "ui-layout")
        heavy = [step for step in layout if "ui_layout_advisory.sh" in step]
        self.assertEqual(len(heavy), 1)
        self.assertIn(HEAVY_IF, heavy[0])
        self.assertIn("continue-on-error: true", heavy[0])
        history = [step for step in layout if "fetch-depth: 0" in step]
        self.assertEqual(len(history), 1)
        self.assertIn(HEAVY_IF, history[0])
        first = layout[0]
        self.assertIn("fetch-depth: 1", first)
        self.assertNotIn(HEAVY_IF, first)

        visual = steps(self.text("ui-visual"), "ui-visual")
        compare = [step for step in visual if "ui_visual_advisory.sh" in step]
        self.assertEqual(len(compare), 1)
        self.assertIn(HEAVY_IF, compare[0])
        base = [step for step in visual if "path: base" in step]
        self.assertEqual(len(base), 1)
        self.assertIn(HEAVY_IF, base[0])

        spacing = steps(self.text("css-spacing"), "css-spacing")
        install = [step for step in spacing if "npm ci" in step]
        ratchet = [step for step in spacing if "check_css_spacing.mjs --report" in step]
        summary = [step for step in spacing if "--github-summary" in step]
        self.assertEqual(len(install), 1)
        self.assertIn(HEAVY_IF, install[0])
        self.assertIn(HEAVY_IF, ratchet[0])
        self.assertIn(HEAVY_IF, summary[0])
        echo = spacing[-1]
        self.assertIn("if: always()", echo)
        self.assertNotIn("npm ci", echo)

    def test_playwright_image_stays_pinned_and_off_the_skip_path(self):
        for name in ("ui-layout", "ui-visual"):
            text = self.text(name)
            self.assertIn(IMAGE, text, name)
            self.assertNotIn("\n    container:", text, name)
        layout = (ROOT / "scripts/ci/ui_layout_advisory.sh").read_text(encoding="utf-8")
        visual = (ROOT / "scripts/ci/ui_visual_advisory.sh").read_text(encoding="utf-8")
        inner_layout = (ROOT / "scripts/ci/ui_layout_in_image.sh").read_text(encoding="utf-8")
        inner_visual = (ROOT / "scripts/ci/ui_visual_in_image.sh").read_text(encoding="utf-8")
        self.assertIn(IMAGE, layout)
        self.assertIn(IMAGE, visual)
        self.assertIn("npx playwright test -c playwright.ui.config.cjs", inner_layout)
        self.assertIn("tests-ui/select-pages.mjs", inner_layout)
        self.assertIn("tests-ui/annotate-report.mjs", inner_layout)
        self.assertIn("npx playwright test -c playwright.visual.config.cjs --update-snapshots", inner_visual)
        self.assertIn("UI_VISUAL_PORT=4176 npx playwright test -c playwright.visual.config.cjs", inner_visual)
        self.assertIn("tests-ui/visual-report.mjs", inner_visual)
        self.assertIn("--ipc=host --init", layout)
        self.assertIn("--ipc=host --init", visual)

    def test_pull_request_fields_fall_back_for_merge_group(self):
        for name in WORKFLOWS:
            text = self.text(name)
            for line in text.splitlines():
                if "github.event.pull_request." not in line:
                    continue
                self.assertIn("||", line, "%s: %s" % (name, line.strip()))


if __name__ == "__main__":
    unittest.main()
