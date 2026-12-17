import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import audit_docker_compose as auditor


class Step13DockerComposeAuditTests(unittest.TestCase):
    def test_static_compose_and_env_audit_passes(self) -> None:
        result = auditor.audit_compose_and_env(
            ROOT / "docker-compose.yml",
            ROOT / ".env.example",
            require_docker=False,
        )
        self.assertEqual(result["status"], "PASS", result["errors"])
        self.assertEqual(result["error_count"], 0)
        for svc in ("career-postgres", "career-redis", "mcp-proxy", "nodered", "n8n"):
            self.assertIn(svc, result["services"])

    def test_dual_profile_isolation_and_mounts(self) -> None:
        services = auditor.extract_service_blocks((ROOT / "docker-compose.yml").read_text(encoding="utf-8"))
        self.assertIn('profiles: ["nodered"]', services["nodered"])
        self.assertIn("./orchestration/nodered/flows.json:/data/flows.json:ro", services["nodered"])
        self.assertIn('profiles: ["n8n"]', services["n8n"])
        self.assertIn("./orchestration/n8n/workflows.json:/home/node/workflows.json:ro", services["n8n"])
        self.assertNotIn("profiles:", services["career-postgres"])
        self.assertNotIn("profiles:", services["career-redis"])

    def test_model_agnostic_llm_routing_wired(self) -> None:
        env_map = auditor.parse_env_example((ROOT / ".env.example").read_text(encoding="utf-8"))
        self.assertEqual(env_map["LLM_BASE_URL"], "http://host.docker.internal:11434/v1")
        self.assertIn("replace_with", env_map["LLM_API_KEY"])
        self.assertTrue(env_map["LLM_MODEL"])

    def test_sanitization_scanner_rejects_private_ip_and_secrets(self) -> None:
        ip_errors = auditor.scan_sanitization("test", "LLM_BASE_URL=http://192.168.50.114:4000/v1")
        self.assertTrue(any("private LAN IP" in e for e in ip_errors))
        secret_errors = auditor.scan_sanitization("test", "LLM_API_KEY=sk-live-1234567890abcdef1234567890")
        self.assertTrue(any("forbidden secret" in e for e in secret_errors))


if __name__ == "__main__":
    unittest.main()
