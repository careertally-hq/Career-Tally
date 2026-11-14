import importlib.util
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

MODULE = Path(__file__).resolve().parents[1] / "runner.py"
spec = importlib.util.spec_from_file_location("runner", MODULE)
runner = importlib.util.module_from_spec(spec)
spec.loader.exec_module(runner)
FIXTURE = Path(__file__).resolve().parents[1] / "fixtures" / "synthetic_case.json"


class PilotTests(unittest.TestCase):
    def case(self):
        return json.loads(FIXTURE.read_text(encoding="utf-8"))

    def test_valid_synthetic_case(self):
        self.assertEqual(runner.validate_case(self.case())["case_id"], "SYNTHETIC-CT-001")

    def test_reject_real_or_missing_scope(self):
        for bad in [dict(self.case(), synthetic=False), dict(self.case(), case_id="REAL-CASE")]:
            with self.assertRaises(runner.PilotPolicyError):
                runner.validate_case(bad)

    def test_reject_unverified_or_duplicate_evidence(self):
        bad = self.case()
        bad["evidence"][0]["status"] = "VERIFIED"
        with self.assertRaises(runner.PilotPolicyError):
            runner.validate_case(bad)
        bad = self.case()
        bad["evidence"][1]["source_id"] = "SYNTHETIC-E1"
        with self.assertRaises(runner.PilotPolicyError):
            runner.validate_case(bad)

    def test_reject_missing_provenance(self):
        bad = self.case()
        bad["evidence"][0].pop("source_id")
        with self.assertRaises(runner.PilotPolicyError):
            runner.validate_case(bad)

    def test_loopback_provider(self):
        self.assertEqual(runner.local_ollama_url("http://127.0.0.1:11434"),
                         "http://127.0.0.1:11434")
        for url in ["https://localhost:11434", "http://192.168.1.5:11434",
                    "http://evil.test:11434", "http://localhost:11434/v1",
                    "http://localhost:11434@evil.test:11434"]:
            with self.assertRaises(runner.PilotPolicyError):
                runner.local_ollama_url(url)

    def test_graph_plan_is_code_only_and_no_hooks(self):
        with tempfile.TemporaryDirectory() as temp:
            repo = Path(temp)
            (repo / ".git").mkdir()
            plan = runner.build_graph(repo)
            self.assertEqual(plan[0][:4], ["graphify", "extract", ".", "--code-only"])
            self.assertIn("--no-label", plan[1])
            self.assertNotIn("install", str(plan))

    def test_graph_requires_worktree_root(self):
        with tempfile.TemporaryDirectory() as temp:
            with self.assertRaises(runner.PilotPolicyError):
                runner.graph_plan(Path(temp))

    def test_crewai_disabled_by_default(self):
        with patch.dict(os.environ, {"CREWAI_ENABLE_LOCAL_PILOT": "0"}):
            with self.assertRaises(runner.PilotPolicyError):
                runner._llm()

    def test_graph_exec_requires_installed_cli(self):
        with tempfile.TemporaryDirectory() as temp:
            repo = Path(temp)
            (repo / ".git").mkdir()
            with patch.object(runner.shutil, "which", return_value=None):
                with self.assertRaises(runner.PilotPolicyError):
                    runner.build_graph(repo, execute=True)

    def test_case_size_cap(self):
        bad = self.case()
        bad["posting"]["description"] = "x" * 33000
        with self.assertRaises(runner.PilotPolicyError):
            runner.validate_case(bad)


if __name__ == "__main__":
    unittest.main()
