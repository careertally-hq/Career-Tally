import json
import sys
import threading
import unittest
import urllib.error
import urllib.request
from http.server import ThreadingHTTPServer
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "mcp-proxy"))

import server as mcp_server


class Step11MCPProxyTests(unittest.TestCase):
    def setUp(self) -> None:
        self.config = mcp_server.MCPProxyConfig(
            tester_tokens={
                "syn-token-alpha": "beta-tester-alpha",
                "syn-token-beta": "beta-tester-beta",
            },
            webhook_base_url="http://127.0.0.1:1880",
            daily_rate_limit=3,
            redis_url=None,
            synthetic_dry_run=True,
        )
        self.httpd = ThreadingHTTPServer(("127.0.0.1", 0), mcp_server.create_handler(self.config))
        self.port = self.httpd.server_address[1]
        self.thread = threading.Thread(target=self.httpd.serve_forever, daemon=True)
        self.thread.start()

    def tearDown(self) -> None:
        self.httpd.shutdown()
        self.httpd.server_close()

    def _request(self, method: str, path: str, token: str | None = None, payload: dict | None = None):
        url = f"http://127.0.0.1:{self.port}{path}"
        headers = {}
        data = None
        if token is not None:
            headers["Authorization"] = f"Bearer {token}"
        if payload is not None:
            headers["Content-Type"] = "application/json"
            data = json.dumps(payload).encode("utf-8")
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=5) as resp:
                return resp.status, resp.headers, resp.read().decode("utf-8")
        except urllib.error.HTTPError as exc:
            return exc.code, exc.headers, exc.read().decode("utf-8")

    def test_health_endpoint(self) -> None:
        status, _, body = self._request("GET", "/health")
        self.assertEqual(status, 200)
        parsed = json.loads(body)
        self.assertEqual(parsed["status"], "ok")
        self.assertIn("/mcp", parsed["endpoints"])
        self.assertIn("/sse", parsed["endpoints"])

    def test_auth_rejects_missing_and_invalid_tokens(self) -> None:
        status, _, _ = self._request("POST", "/mcp", payload={"jsonrpc": "2.0", "id": 1, "method": "tools/list"})
        self.assertEqual(status, 401)
        status2, _, _ = self._request("POST", "/mcp", token="wrong-token", payload={"jsonrpc": "2.0", "id": 1, "method": "tools/list"})
        self.assertEqual(status2, 401)

    def test_tools_list_and_call_and_schema_validation(self) -> None:
        status, _, body = self._request("POST", "/mcp", token="syn-token-alpha", payload={"jsonrpc": "2.0", "id": 1, "method": "tools/list"})
        self.assertEqual(status, 200)
        names = {t["name"] for t in json.loads(body)["result"]["tools"]}
        self.assertEqual(
            names,
            {"career_tally_intake", "career_tally_prepare", "career_tally_check", "career_tally_status", "career_tally_feedback"},
        )

        status_ok, _, body_ok = self._request(
            "POST",
            "/mcp",
            token="syn-token-alpha",
            payload={
                "jsonrpc": "2.0",
                "id": 2,
                "method": "tools/call",
                "params": {"name": "career_tally_intake", "arguments": {"job_title": "Systems Engineer", "company": "Northstar Synthetic"}},
            },
        )
        self.assertEqual(status_ok, 200)
        structured = json.loads(body_ok)["result"]["structuredContent"]
        self.assertTrue(structured["accepted"])
        self.assertEqual(structured["tester_id"], "beta-tester-alpha")

        status_bad, _, body_bad = self._request(
            "POST",
            "/mcp",
            token="syn-token-alpha",
            payload={"jsonrpc": "2.0", "id": 3, "method": "tools/call", "params": {"name": "career_tally_intake", "arguments": {}}},
        )
        self.assertEqual(status_bad, 200)
        self.assertEqual(json.loads(body_bad)["error"]["code"], -32602)

    def test_per_tester_rate_limit_isolation_and_sse(self) -> None:
        for idx in range(3):
            status, _, _ = self._request("POST", "/mcp", token="syn-token-alpha", payload={"jsonrpc": "2.0", "id": idx, "method": "initialize"})
            self.assertEqual(status, 200)

        status_429, _, _ = self._request("POST", "/mcp", token="syn-token-alpha", payload={"jsonrpc": "2.0", "id": 99, "method": "initialize"})
        self.assertEqual(status_429, 429)

        status_sse, headers_sse, body_sse = self._request("GET", "/sse", token="syn-token-beta")
        self.assertEqual(status_sse, 200)
        self.assertIn("text/event-stream", headers_sse.get("Content-Type", ""))
        self.assertIn("beta-tester-beta", body_sse)


if __name__ == "__main__":
    unittest.main()