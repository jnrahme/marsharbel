#!/usr/bin/env python3
"""Stage push reuses a pull_request suite only when the tested trees match.

Fail closed means the heavy jobs run. Admission still refuses a skipped suite
unless the push record cites a successful pull_request run of the same workflow
whose tested tree is this commit's tree.
"""

import importlib.util
import io
import json
import os
import subprocess
import sys
import tempfile
import unittest
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(Path(__file__).resolve().parent))
import test_deploy_admission as deployed

SHA = "a" * 40
TREE = "b" * 40
OTHER = "c" * 40
HEAD = "d" * 40
MERGE_COMMIT = "e" * 40
REPO = "jnrahme/marsharbel"
QA_WID = 241818046
QUALITY_WID = 361787853


def load_reuse():
    path = ROOT / "scripts/ci/stage_tree_reuse.py"
    spec = importlib.util.spec_from_file_location("stage_tree_reuse", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def stage_pr(number=1310, head=HEAD, merge=SHA):
    return {
        "number": number,
        "state": "closed",
        "merged_at": "2026-12-15T19:05:42Z",
        "merge_commit_sha": merge,
        "base": {"ref": "stage"},
        "head": {"ref": "cursor/example", "sha": head},
    }


def promote_pr():
    return {
        "number": 559,
        "state": "open",
        "merged_at": None,
        "merge_commit_sha": "f" * 40,
        "base": {"ref": "main"},
        "head": {"ref": "promote/stage-to-main", "sha": SHA},
    }


def pr_run(run_id, conclusion="success", status="completed", created="2026-12-15T18:00:00Z",
           head=HEAD, workflow="qa.yml"):
    return {
        "id": run_id,
        "event": "pull_request",
        "status": status,
        "conclusion": conclusion,
        "head_sha": head,
        "head_branch": "cursor/example",
        "path": ".github/workflows/" + workflow,
        "created_at": created,
        "repository": {"full_name": REPO},
        "head_repository": {"full_name": REPO},
    }


def artifact(tree=TREE, run_id=42, workflow="qa.yml"):
    return {
        "tree": tree,
        "commit": MERGE_COMMIT,
        "run_id": str(run_id),
        "run_attempt": "1",
        "event": "pull_request",
        "workflow": workflow,
        "covered_run": "",
    }


def zip_of(payload):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as archive:
        archive.writestr("tested-tree.json", json.dumps(payload))
    return buf.getvalue()


class Decide(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.mod = load_reuse()

    def test_identical_tree_reused(self):
        pulls = [promote_pr(), stage_pr()]
        runs = [
            pr_run(7, "failure", created="2026-12-15T17:00:00Z"),
            pr_run(42, "success", created="2026-12-15T18:00:00Z"),
        ]
        mode, covered = self.mod.decide(SHA, TREE, pulls, runs, artifact(), "qa.yml", REPO)
        self.assertEqual(mode, "skip-success")
        self.assertEqual(covered, "42")

    def test_different_tree_runs_full(self):
        mode, covered = self.mod.decide(
            SHA, TREE, [stage_pr()], [pr_run(42)], artifact(tree=OTHER), "qa.yml", REPO,
        )
        self.assertEqual((mode, covered), ("run", ""))

    def test_failed_pr_run_runs_full(self):
        runs = [
            pr_run(7, "success", created="2026-12-15T17:00:00Z"),
            pr_run(42, "failure", created="2026-12-15T18:00:00Z"),
        ]
        mode, covered = self.mod.decide(SHA, TREE, [stage_pr()], runs, artifact(), "qa.yml", REPO)
        self.assertEqual((mode, covered), ("run", ""))

    def test_checkout_mismatch_does_not_call_the_lookup(self):
        def lookup(sha, tree):
            raise AssertionError("lookup")
        self.assertEqual(self.mod.from_checkout("1" * 40, SHA, TREE, lookup), ("run", ""))


class Evaluate(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.mod = load_reuse()

    def fetch(self, pulls, runs, record, fail=False):
        def fetch_json(url):
            if fail:
                raise RuntimeError("HTTP 502")
            if "/pulls?" in url:
                self.assertIn("/commits/%s/pulls" % SHA, url)
                return pulls
            if "/commits/" in url:
                return {"sha": SHA, "commit": {"tree": {"sha": TREE}}}
            if "/actions/workflows/" in url and "/runs?" in url:
                self.assertIn("head_sha=" + HEAD, url)
                self.assertIn("event=pull_request", url)
                return {"total_count": len(runs), "workflow_runs": runs}
            if "/artifacts?" in url:
                return {"total_count": 1, "artifacts": [{"id": 7, "name": "tested-tree", "expired": False}]}
            raise AssertionError(url)

        def fetch_bytes(url):
            self.assertIn("/artifacts/7/zip", url)
            return zip_of(record)

        return fetch_json, fetch_bytes

    def test_identical_tree_reused(self):
        fetch_json, fetch_bytes = self.fetch(
            [promote_pr(), stage_pr()],
            [pr_run(42)],
            artifact(),
        )
        mode, covered = self.mod.evaluate(REPO, "qa.yml", SHA, TREE, fetch_json, fetch_bytes)
        self.assertEqual((mode, covered), ("skip-success", "42"))

    def test_different_tree_runs_full(self):
        fetch_json, fetch_bytes = self.fetch([stage_pr()], [pr_run(42)], artifact(tree=OTHER))
        mode, covered = self.mod.evaluate(REPO, "qa.yml", SHA, TREE, fetch_json, fetch_bytes)
        self.assertEqual((mode, covered), ("run", ""))

    def test_api_failure_runs_full(self):
        fetch_json, fetch_bytes = self.fetch([stage_pr()], [pr_run(42)], artifact(), fail=True)
        mode, covered = self.mod.evaluate(REPO, "qa.yml", SHA, TREE, fetch_json, fetch_bytes)
        self.assertEqual((mode, covered), ("run", ""))

    def test_failed_pr_run_runs_full(self):
        def fetch_bytes(url):
            raise AssertionError("artifact downloaded for a failed run")
        fetch_json, _bytes = self.fetch(
            [stage_pr()],
            [pr_run(7, "success", created="2026-12-15T17:00:00Z"),
             pr_run(42, "failure", created="2026-12-15T18:00:00Z")],
            artifact(),
        )
        mode, covered = self.mod.evaluate(REPO, "qa.yml", SHA, TREE, fetch_json, fetch_bytes)
        self.assertEqual((mode, covered), ("run", ""))


class RecordTree(unittest.TestCase):
    def test_records_head_tree(self):
        script = ROOT / "scripts/ci/record_tested_tree.py"
        with tempfile.TemporaryDirectory() as tmp:
            env = os.environ.copy()
            env.update({
                "GIT_AUTHOR_NAME": "Test",
                "GIT_AUTHOR_EMAIL": "test@example.com",
                "GIT_COMMITTER_NAME": "Test",
                "GIT_COMMITTER_EMAIL": "test@example.com",
                "TESTED_RUN_ID": "42",
                "TESTED_RUN_ATTEMPT": "1",
                "TESTED_EVENT": "pull_request",
                "TESTED_WORKFLOW": "qa.yml",
                "COVERED_RUN": "",
            })
            subprocess.check_call(["git", "init", "-q"], cwd=tmp, env=env)
            Path(tmp, "page.txt").write_text("hello\n")
            subprocess.check_call(["git", "add", "page.txt"], cwd=tmp, env=env)
            subprocess.check_call(["git", "commit", "-q", "-m", "page"], cwd=tmp, env=env)
            tree = subprocess.check_output(["git", "rev-parse", "HEAD^{tree}"], cwd=tmp, text=True, env=env).strip()
            out = Path(tmp, "tested-tree.json")
            subprocess.check_call([sys.executable, str(script), str(out)], cwd=tmp, env=env)
            written = json.loads(out.read_text())
            self.assertEqual(written["tree"], tree)
            self.assertEqual(written["event"], "pull_request")
            self.assertEqual(written["workflow"], "qa.yml")


def stage_tree_record(workflow, covered="4242", tree=TREE, run_id="9001"):
    return {
        "tree": tree,
        "commit": SHA,
        "run_id": run_id,
        "run_attempt": "1",
        "event": "push",
        "workflow": workflow,
        "covered_run": covered,
    }


def cited_run(workflow, conclusion="success"):
    return {
        "id": 4242,
        "status": "completed",
        "conclusion": conclusion,
        "event": "pull_request",
        "path": ".github/workflows/" + workflow,
        "repository": {"full_name": REPO},
        "head_repository": {"full_name": REPO},
    }


class ReuseAPI:
    def __init__(self, jobs, workflow, stage_payload, pr_payload, cited):
        self.jobs = jobs
        self.workflow = workflow
        self.stage_payload = stage_payload
        self.pr_payload = pr_payload
        self.cited = cited
        self.blobs = 0
        self.wid = QA_WID if workflow == "qa.yml" else QUALITY_WID

    def get(self, path):
        if path.startswith("/actions/workflows/"):
            return {"id": self.wid, "path": ".github/workflows/" + self.workflow, "state": "active"}
        if path in ("/actions/runs/9001", "/actions/runs/9001/attempts/1"):
            return deployed.run_record(9001, 1, "completed", "success", self.wid, ".github/workflows/" + self.workflow)
        if path == "/actions/runs/4242":
            return self.cited
        raise AssertionError(path)

    def pages(self, path, key):
        if key == "workflow_runs":
            return [deployed.run_record(9001, 1, "completed", "success", self.wid, ".github/workflows/" + self.workflow)]
        if key == "jobs":
            return self.jobs
        if key == "artifacts":
            artifact_id = 11 if "/runs/9001/" in path else 22
            return [{"id": artifact_id, "name": "tested-tree", "expired": False}]
        raise AssertionError(path)

    def blob(self, path):
        self.blobs += 1
        payload = self.stage_payload if path.endswith("/11/zip") else self.pr_payload
        return zip_of(payload)


class AdmissionReuse(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.adm = deployed.load_admission()
        cls.original = {key: list(value) for key, value in cls.adm.WORKFLOWS.items()}

    def names_for(self, workflow):
        return list(self.original[".github/workflows/" + workflow])

    def expected_for(self, workflow):
        path = ".github/workflows/" + workflow
        found = deployed.expected()
        found["sources"] = {path: {"blob": "c" * 40}}
        return found

    def jobs(self, workflow, conclusions):
        return [
            deployed.job_record(9001, 1, 7000 + index, name, conclusions[name])
            for index, name in enumerate(self.names_for(workflow))
        ]

    def admit(self, workflow, conclusions, stage_payload, pr_payload, cited):
        self.adm.WORKFLOWS = {".github/workflows/" + workflow: self.names_for(workflow)}
        api = ReuseAPI(self.jobs(workflow, conclusions), workflow, stage_payload, pr_payload, cited)
        return api, self.adm.snapshot(api, self.expected_for(workflow))

    def reuse_conclusions(self, workflow, aggregate):
        conclusions = {name: "skipped" for name in self.names_for(workflow)}
        conclusions["dispatch-gate"] = "success"
        conclusions[aggregate] = "success"
        if "dead-code-held" in conclusions:
            # That job always runs on a push. A skip is not this shape.
            conclusions["dead-code-held"] = "success"
        return conclusions

    def test_identical_tree_is_admitted_and_cites_the_run(self):
        self.assertIn("qa-freshness", self.names_for("qa.yml"))
        self.assertIn("dead-code-held", self.names_for("qa.yml"))
        conclusions = self.reuse_conclusions("qa.yml", "qa")
        api, result = self.admit(
            "qa.yml",
            conclusions,
            stage_tree_record("qa.yml"),
            artifact(run_id=4242),
            cited_run("qa.yml"),
        )
        self.assertEqual(result[0]["reused_run_id"], 4242)
        self.assertGreaterEqual(api.blobs, 2)
        self.assertIn("reused_run_id", self.adm.dependency_identity(result)[0])

    def test_quality_skip_cites_its_own_run(self):
        conclusions = self.reuse_conclusions("quality.yml", "browser-quality")
        _api, result = self.admit(
            "quality.yml",
            conclusions,
            stage_tree_record("quality.yml"),
            artifact(run_id=4242, workflow="quality.yml"),
            cited_run("quality.yml"),
        )
        self.assertEqual(result[0]["reused_run_id"], 4242)

    def test_different_tree_fails_closed(self):
        conclusions = self.reuse_conclusions("qa.yml", "qa")
        with self.assertRaises(self.adm.Closed) as ctx:
            self.admit(
                "qa.yml",
                conclusions,
                stage_tree_record("qa.yml"),
                artifact(tree=OTHER, run_id=4242),
                cited_run("qa.yml"),
            )
        self.assertIn("reused tree mismatch", str(ctx.exception))

    def test_failed_cited_run_fails_closed(self):
        conclusions = self.reuse_conclusions("qa.yml", "qa")
        with self.assertRaises(self.adm.Closed) as ctx:
            self.admit(
                "qa.yml",
                conclusions,
                stage_tree_record("qa.yml"),
                artifact(run_id=4242),
                cited_run("qa.yml", conclusion="failure"),
            )
        self.assertIn("reused run not successful", str(ctx.exception))

    def test_skipped_dead_code_held_fails_closed(self):
        conclusions = self.reuse_conclusions("qa.yml", "qa")
        conclusions["dead-code-held"] = "skipped"
        with self.assertRaises(self.adm.Closed) as ctx:
            self.admit(
                "qa.yml",
                conclusions,
                stage_tree_record("qa.yml"),
                artifact(run_id=4242),
                cited_run("qa.yml"),
            )
        self.assertIn("job not successful", str(ctx.exception))

    def test_partial_skip_fails_closed(self):
        conclusions = {name: "success" for name in self.names_for("qa.yml")}
        conclusions["qa-freshness"] = "skipped"
        with self.assertRaises(self.adm.Closed) as ctx:
            self.admit(
                "qa.yml",
                conclusions,
                stage_tree_record("qa.yml"),
                artifact(run_id=4242),
                cited_run("qa.yml"),
            )
        self.assertIn("job not successful", str(ctx.exception))

    def test_full_success_does_not_need_a_cited_run(self):
        conclusions = {name: "success" for name in self.names_for("qa.yml")}
        api = ReuseAPI(self.jobs("qa.yml", conclusions), "qa.yml", None, None, None)
        self.adm.WORKFLOWS = {".github/workflows/qa.yml": self.names_for("qa.yml")}
        expected = self.expected_for("qa.yml")

        def boom(path):
            raise AssertionError("artifact read on a full run")

        api.blob = boom
        result = self.adm.snapshot(api, expected)
        self.assertIsNone(result[0]["reused_run_id"])
        self.assertEqual(result[0]["run_id"], 9001)


class WorkflowWiring(unittest.TestCase):
    def test_stage_push_is_the_only_reuse_path(self):
        for path, workflow, aggregate in (
            (".github/workflows/qa.yml", "qa.yml", "\n  qa:\n"),
            (".github/workflows/quality.yml", "quality.yml", "\n  browser-quality:\n"),
        ):
            text = (ROOT / path).read_text(encoding="utf-8")
            self.assertIn("if: github.event_name != 'workflow_dispatch'", text)
            self.assertIn('GATE_REF" != "refs/heads/stage"', text)
            self.assertIn("python3 -u scripts/ci/stage_tree_reuse.py", text)
            self.assertIn("GATE_WORKFLOW: %s" % workflow, text)
            self.assertIn("python3 scripts/ci/record_tested_tree.py tested-tree.json", text)
            self.assertIn("name: tested-tree", text)
            self.assertIn(aggregate, text)
            self.assertIn("bash scripts/ci/finish_dispatch_gate.sh", text)
            self.assertNotIn('cat "$tmp" >> "$GITHUB_OUTPUT"', text)
            self.assertIn("needs.dispatch-gate.outputs.mode == 'run'", text)
        deploy = (ROOT / ".github/workflows/deploy-stage.yml").read_text(encoding="utf-8")
        self.assertIn("'qa-freshness'", deploy)
        self.assertIn("reused_run_id", deploy)
        self.assertIn("reused tree mismatch", deploy)
        self.assertIn("job not successful", deploy)
        regen = (ROOT / ".github/workflows/post-merge-regen.yml").read_text(encoding="utf-8")
        self.assertNotIn("stage_tree_reuse", regen)


if __name__ == "__main__":
    unittest.main()
