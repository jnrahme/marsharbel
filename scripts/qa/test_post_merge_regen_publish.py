#!/usr/bin/env python3
"""Execute the post-merge publish script without touching stage or main.

The script is the workflow step, not a copy. A temp repo and a fake gh
record the close, the dispatches, and the local push.
"""
import os
import stat
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
WF = ROOT / ".github" / "workflows" / "post-merge-regen.yml"

GENERATED = [
    "sitemap.xml",
    "feed.xml",
    "sitemap-images.xml",
    "sitemap-video.xml",
    "same-page-manifest.js",
    "locales/en/saint-of-the-day-master-bindings.json",
    "search-index/ar.json",
    "search-index/de.json",
    "search-index/en.json",
    "search-index/es.json",
    "search-index/fr.json",
    "search-index/hi.json",
    "search-index/it.json",
    "search-index/pl.json",
    "search-index/pt.json",
    "search-index/ru.json",
    "search-index/th.json",
    "search-index/zh-Hans.json",
]

CLOSE_COMMENT = (
    "stage already has no regeneration drift. "
    "Closing this stale bot/post-merge-regen pull request."
)


def publish_script():
    text = WF.read_text(encoding="utf-8")
    publish = text.split("Publish drift as an auto-merge PR", 1)[1]
    body = publish.split("run: |\n", 1)[1].split("\n      - name:", 1)[0]
    lines = []
    for line in body.splitlines():
        if line.startswith("          "):
            lines.append(line[10:])
        elif line.strip() == "":
            lines.append("")
        else:
            raise AssertionError("unexpected publish-script line: %r" % line)
    script = "\n".join(lines).strip() + "\n"
    if "git diff --quiet" not in script or "exit 0" not in script:
        raise AssertionError("publish script was not extracted")
    return script


def git(repo, *args):
    return subprocess.run(
        ["git", *args],
        cwd=repo,
        check=True,
        capture_output=True,
        text=True,
    )


def write_fake_gh(bindir):
    bindir.mkdir(parents=True, exist_ok=True)
    path = Path(bindir) / "gh"
    path.write_text(
        "#!/usr/bin/env bash\n"
        "printf '%s\\n' \"$*\" >> \"$GH_LOG\"\n"
        "if [ \"$1\" = \"pr\" ] && [ \"$2\" = \"list\" ]; then\n"
        "  if [ -n \"${FAKE_OPEN_PR:-}\" ]; then\n"
        "    printf '%s\\n' \"$FAKE_OPEN_PR\"\n"
        "  fi\n"
        "fi\n"
        "exit 0\n",
        encoding="utf-8",
    )
    path.chmod(path.stat().st_mode | stat.S_IEXEC)


def init_repo(root):
    bare = root / "origin.git"
    work = root / "work"
    subprocess.run(["git", "init", "--bare", "-q", str(bare)], check=True)
    subprocess.run(["git", "init", "-q", "-b", "stage", str(work)], check=True)
    git(work, "config", "user.email", "test@example.com")
    git(work, "config", "user.name", "test")
    git(work, "config", "commit.gpgsign", "false")
    for name in GENERATED:
        path = work / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text("current\n", encoding="utf-8")
    git(work, "add", "--", *GENERATED)
    git(work, "commit", "-qm", "base")
    git(work, "remote", "add", "origin", str(bare))
    git(work, "push", "-q", "origin", "stage")
    return work, bare


def run_publish(work, log_path, open_pr=""):
    script = work / "publish.sh"
    script.write_text(publish_script(), encoding="utf-8")
    env = os.environ.copy()
    bindir = work.parent / "bin"
    env["PATH"] = str(bindir) + os.pathsep + env.get("PATH", "")
    env["GH_LOG"] = str(log_path)
    env["GH_TOKEN"] = "dry-run"
    env["FAKE_OPEN_PR"] = open_pr
    env["GITHUB_SHA"] = "0123456789abcdef0123456789abcdef01234567"
    return subprocess.run(
        ["bash", "-eo", "pipefail", str(script)],
        cwd=work,
        capture_output=True,
        text=True,
        env=env,
    )


def calls(log_path):
    if not log_path.exists():
        return ""
    return log_path.read_text(encoding="utf-8")


def heads(bare):
    result = subprocess.run(
        ["git", "--git-dir", str(bare), "show-ref", "--heads"],
        capture_output=True,
        text=True,
        check=False,
    )
    return result.stdout


class PublishScriptDryRun(unittest.TestCase):
    def test_script_is_the_workflow_step(self):
        script = publish_script()
        self.assertIn("gh workflow run fast-gates.yml --ref bot/post-merge-regen || true", script)
        self.assertIn("gh pr close", script)
        self.assertIn(CLOSE_COMMENT, script)

    def test_no_drift_closes_open_regen_pr_and_does_not_publish(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            work, bare = init_repo(root)
            write_fake_gh(root / "bin")
            log_path = root / "gh.log"
            result = run_publish(work, log_path, open_pr="4242")
            self.assertEqual(result.returncode, 0, result.stderr)
            seen = calls(log_path)
            self.assertIn("pr close 4242 --comment " + CLOSE_COMMENT, seen)
            self.assertNotIn("workflow run", seen)
            self.assertNotIn("pr create", seen)
            self.assertNotIn("pr merge", seen)
            self.assertNotIn("bot/post-merge-regen", heads(bare))
            self.assertIn("Closed stale regen PR #4242", result.stdout)

    def test_no_drift_without_an_open_pr_exits_clean(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            work, bare = init_repo(root)
            write_fake_gh(root / "bin")
            log_path = root / "gh.log"
            result = run_publish(work, log_path, open_pr="")
            self.assertEqual(result.returncode, 0, result.stderr)
            seen = calls(log_path)
            self.assertIn("pr list --base stage --head bot/post-merge-regen --state open", seen)
            self.assertNotIn("pr close", seen)
            self.assertNotIn("workflow run", seen)
            self.assertNotIn("bot/post-merge-regen", heads(bare))

    def test_drift_dispatches_fast_gates_on_the_bot_branch(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            work, bare = init_repo(root)
            (work / "sitemap.xml").write_text("regenerated\n", encoding="utf-8")
            write_fake_gh(root / "bin")
            log_path = root / "gh.log"
            result = run_publish(work, log_path, open_pr="77")
            self.assertEqual(result.returncode, 0, result.stderr)
            seen = calls(log_path)
            self.assertIn("workflow run qa.yml --ref bot/post-merge-regen", seen)
            self.assertIn("workflow run quality.yml --ref bot/post-merge-regen", seen)
            self.assertIn("workflow run fast-gates.yml --ref bot/post-merge-regen", seen)
            self.assertNotIn("workflow run dead-code-check.yml", seen)
            self.assertNotIn("pr close", seen)
            self.assertNotIn("pr create", seen)
            self.assertIn("pr merge --auto --squash bot/post-merge-regen", seen)
            self.assertIn("refs/heads/bot/post-merge-regen", heads(bare))
            message = git(work, "log", "-1", "--format=%s", "bot/post-merge-regen").stdout
            self.assertIn("Regenerate derived files after stage push 0123456", message)


if __name__ == "__main__":
    unittest.main()
