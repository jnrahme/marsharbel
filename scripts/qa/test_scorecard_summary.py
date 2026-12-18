import importlib.util
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]


def load_summary():
    path = ROOT / "scripts/ci/scorecard_summary.py"
    spec = importlib.util.spec_from_file_location("scorecard_summary", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


class ScorecardSummaryTests(unittest.TestCase):
    def test_table_keeps_the_lower_score_and_sorts_worst_first(self):
        summary = load_summary()
        data = {
            "runs": [
                {
                    "results": [
                        {"ruleId": "Maintained", "message": {"text": "score is 10: actively maintained\nClick Remediation"}},
                        {"ruleId": "Security-Policy", "message": {"text": "score is 0: security policy file not detected"}},
                        {"ruleId": "Security-Policy", "message": {"text": "score is 0: another detail"}},
                    ]
                },
                {"results": [{"ruleId": "Pinned-Dependencies", "message": {"text": "score is 5: some dependencies are not pinned"}}]},
            ]
        }
        checks = summary.parse_sarif(data)
        self.assertEqual([item["id"] for item in checks], ["Security-Policy", "Pinned-Dependencies", "Maintained"])
        self.assertEqual(checks[0]["score"], 0)
        text = summary.format_markdown(checks, "results.sarif")
        self.assertIn("publish_results is false", text)
        self.assertIn("Security-Policy", text)
        self.assertNotIn("Click Remediation", text)
        self.assertIn("some dependencies are not pinned", text)

    def test_missing_score_prefix_is_kept(self):
        summary = load_summary()
        checks = summary.parse_sarif({"runs": [{"results": [{"ruleId": "CI-Tests", "message": {"text": "no score line"}}]}]})
        self.assertIsNone(checks[0]["score"])
        self.assertEqual(checks[0]["detail"], "no score line")

    def test_round_trip_json(self):
        summary = load_summary()
        raw = json.dumps({"runs": []})
        self.assertIn("no check results", summary.format_markdown(summary.parse_sarif(json.loads(raw)), ""))


if __name__ == "__main__":
    unittest.main()
