import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import audit_step15_ai_onboarding as auditor


class Step15AiOnboardingTests(unittest.TestCase):
    def test_step15_audit_passes(self) -> None:
        result = auditor.audit_step15(ROOT)
        self.assertEqual(result["status"], "PASS", result["errors"])
        self.assertEqual(result["error_count"], 0)
        self.assertEqual(result["checked_files"], 6)

    def test_mcp_config_valid(self) -> None:
        raw = (ROOT / "mcp-config.example.json").read_text(encoding="utf-8")
        self.assertEqual(auditor.validate_mcp_config(raw), [])

    def test_skill_frontmatter_valid(self) -> None:
        raw = (ROOT / "skills/career-tally/SKILL.md").read_text(encoding="utf-8")
        self.assertEqual(auditor.validate_skill_frontmatter(raw), [])

    def test_sanitization_rejects_private_ip_and_token(self) -> None:
        errs = auditor.scan_text("test", "http://192.168.50.114:4000 sk-live-1234567890abcdef1234567890")
        self.assertGreaterEqual(len(errs), 2)


if __name__ == "__main__":
    unittest.main()
