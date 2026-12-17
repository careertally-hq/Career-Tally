import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import audit_step14_bootstrap as auditor


class Step14CrossOsBootstrapTests(unittest.TestCase):
    def test_step14_audit_passes(self) -> None:
        result = auditor.audit_step14(ROOT)
        self.assertEqual(result["status"], "PASS", result["errors"])
        self.assertEqual(result["error_count"], 0)
        self.assertEqual(result["checked_files"], 7)

    def test_sha256_manifest_matches_bootstrap_sh(self) -> None:
        errors = auditor.verify_sha256(ROOT)
        self.assertEqual(errors, [])

    def test_hosting_guides_cover_all_three_os_targets(self) -> None:
        macos = (ROOT / "docs/hosting/MACOS.md").read_text(encoding="utf-8")
        linux = (ROOT / "docs/hosting/LINUX_UNRAID.md").read_text(encoding="utf-8")
        win = (ROOT / "docs/hosting/WINDOWS_WSL2.md").read_text(encoding="utf-8")
        self.assertIn("host.docker.internal", macos)
        self.assertIn("career-intelligence-net", linux)
        self.assertIn("bootstrap.ps1", win)
        self.assertIn("bootstrap.bat", win)

    def test_sanitization_regex_catches_private_ip(self) -> None:
        self.assertIsNotNone(auditor.PRIVATE_IP_RE.search("http://192.168.50.114:1880"))


if __name__ == "__main__":
    unittest.main()
