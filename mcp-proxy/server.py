#!/usr/bin/env python3
"""CareerTally Step 11 — Authenticated Streamable HTTP MCP Proxy.

Exposes:
  - GET  /health : Unauthenticated health & capability probe
  - POST /mcp    : Streamable HTTP JSON-RPC 2.0 MCP endpoint
  - GET  /sse    : Legacy SSE compatibility endpoint

Enforces:
  - Per-tester Bearer token authentication (MCP_TESTER_TOKENS JSON map)
  - Per-tester daily rate limiting (Redis INCR/EXPIRE or in-memory fallback)
  - Schema validation on canonical CareerTally MCP tools before webhook dispatch
"""

from __future__ import annotations

import datetime as dt
import json
import os
import threading
import urllib.error
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

TOOLS_CATALOG: dict[str, dict[str, Any]] = {
    "career_tally_intake": {
        "description": "Submit a job posting URL or job description into the CareerTally intake webhook.",
        "webhook_path": "/career-tally/intake",
        "required": ["job_title", "company"],
        "inputSchema": {
            "type": "object",
            "required": ["job_title", "company"],
            "properties": {
                "job_title": {"type": "string", "minLength": 1},
                "company": {"type": "string", "minLength": 1},
                "job_url": {"type": "string"},
                "job_description": {"type": "string"},
            },
        },
    },
    "career_tally_prepare": {
        "description": "Trigger evidence-grounded resume and cover letter packet preparation.",
        "webhook_path": "/career-tally/prepare",
        "required": ["application_id"],
        "inputSchema": {
            "type": "object",
            "required": ["application_id"],
            "properties": {
                "application_id": {"type": "string", "minLength": 1},
                "template_id": {"type": "string", "enum": ["onyx", "onyx-custom"]},
            },
        },
    },
    "career_tally_check": {
        "description": "Run deterministic submission-check and print-audit verification on an application packet.",
        "webhook_path": "/career-tally/submission-check",
        "required": ["application_id"],
        "inputSchema": {
            "type": "object",
            "required": ["application_id"],
            "properties": {
                "application_id": {"type": "string", "minLength": 1},
            },
        },
    },
    "career_tally_status": {
        "description": "Fetch current queue and pipeline stage status for the authenticated tester.",
        "webhook_path": "/career-tally/queue",
        "required": [],
        "inputSchema": {
            "type": "object",
            "properties": {
                "status_filter": {"type": "string"},
            },
        },
    },
    "career_tally_feedback": {
        "description": "Submit structured beta tester feedback scoped to the authenticated tester_id.",
        "webhook_path": "/career-tally/feedback",
        "required": ["category", "message"],
        "inputSchema": {
            "type": "object",
            "required": ["category", "message"],
            "properties": {
                "category": {"type": "string", "minLength": 1},
                "message": {"type": "string", "minLength": 1},
                "severity": {"type": "string", "enum": ["low", "medium", "high"]},
            },
        },
    },
}


class DailyRateLimiter:
    """Redis-backed daily per-tester rate limiter with automatic in-memory fallback."""

    def __init__(self, daily_limit: int, redis_url: str | None = None) -> None:
        self.daily_limit = max(1, daily_limit)
        self._lock = threading.Lock()
        self._counts: dict[str, int] = {}
        self._redis = None
        self.backend = "memory"

        if redis_url:
            try:
                import redis  # type: ignore

                client = redis.Redis.from_url(redis_url, decode_responses=True, socket_connect_timeout=2)
                client.ping()
                self._redis = client
                self.backend = "redis"
            except Exception:
                self._redis = None
                self.backend = "memory"

    def allow(self, tester_id: str) -> tuple[bool, int]:
        today = dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")
        key = f"ct:mcp:ratelimit:{tester_id}:{today}"

        if self._redis is not None:
            current = int(self._redis.incr(key))
            if current == 1:
                self._redis.expire(key, 86400)
            return current <= self.daily_limit, max(0, self.daily_limit - current)

        with self._lock:
            current = self._counts.get(key, 0) + 1
            self._counts[key] = current
            return current <= self.daily_limit, max(0, self.daily_limit - current)


class MCPProxyConfig:
    def __init__(
        self,
        tester_tokens: dict[str, str],
        webhook_base_url: str = "http://nodered:1880",
        daily_rate_limit: int = 100,
        redis_url: str | None = None,
        synthetic_dry_run: bool = False,
    ) -> None:
        self.tester_tokens = tester_tokens
        self.webhook_base_url = webhook_base_url.rstrip("/")
        self.limiter = DailyRateLimiter(daily_limit=daily_rate_limit, redis_url=redis_url)
        self.synthetic_dry_run = synthetic_dry_run

    @classmethod
    def from_env(cls) -> "MCPProxyConfig":
        raw_tokens = os.environ.get("MCP_TESTER_TOKENS", "{}")
        tokens = json.loads(raw_tokens)
        if not isinstance(tokens, dict):
            raise ValueError("MCP_TESTER_TOKENS must be a JSON object mapping token -> tester_id.")
        return cls(
            tester_tokens={str(k): str(v) for k, v in tokens.items()},
            webhook_base_url=os.environ.get("CAREERTALLY_WEBHOOK_BASE_URL", "http://nodered:1880"),
            daily_rate_limit=int(os.environ.get("MCP_DAILY_RATE_LIMIT", "100")),
            redis_url=os.environ.get("REDIS_URL") or None,
            synthetic_dry_run=os.environ.get("SYNTHETIC_DRY_RUN", "false").lower() in ("1", "true", "yes"),
        )


def dispatch_webhook(config: MCPProxyConfig, tester_id: str, tool_name: str, arguments: dict[str, Any]) -> dict[str, Any]:
    spec = TOOLS_CATALOG[tool_name]
    target_url = f"{config.webhook_base_url}{spec['webhook_path']}"
    payload = {"tester_id": tester_id, "tool": tool_name, "arguments": arguments}

    if config.synthetic_dry_run:
        return {
            "accepted": True,
            "mode": "synthetic_dry_run",
            "tester_id": tester_id,
            "tool": tool_name,
            "target_url": target_url,
            "received_keys": sorted(arguments.keys()),
        }

    req = urllib.request.Request(
        target_url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "X-CareerTally-Tester-Id": tester_id,
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = resp.read().decode("utf-8")
            return {"accepted": resp.status in (200, 201, 202), "http_status": resp.status, "body": raw}
    except urllib.error.URLError as exc:
        return {"accepted": False, "error": f"webhook_unreachable: {exc.reason}", "target_url": target_url}


def create_handler(config: MCPProxyConfig):
    class CareerTallyMCPHandler(BaseHTTPRequestHandler):
        def log_message(self, format: str, *args: Any) -> None:
            return

        def _send_json(self, status: int, body: dict[str, Any], extra_headers: dict[str, str] | None = None) -> None:
            encoded = json.dumps(body).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(encoded)))
            if extra_headers:
                for k, v in extra_headers.items():
                    self.send_header(k, v)
            self.end_headers()
            self.wfile.write(encoded)

        def _authenticate(self) -> str | None:
            auth = self.headers.get("Authorization", "")
            if not auth.startswith("Bearer "):
                self._send_json(401, {"error": "unauthorized", "message": "Missing Bearer token."})
                return None
            token = auth[len("Bearer ") :].strip()
            tester_id = config.tester_tokens.get(token)
            if not tester_id:
                self._send_json(401, {"error": "unauthorized", "message": "Invalid Bearer token."})
                return None
            allowed, remaining = config.limiter.allow(tester_id)
            if not allowed:
                self._send_json(
                    429,
                    {"error": "rate_limit_exceeded", "message": "Daily per-tester MCP limit reached."},
                    extra_headers={"X-RateLimit-Remaining": "0"},
                )
                return None
            self._rate_limit_remaining = remaining
            return tester_id

        def do_GET(self) -> None:
            if self.path == "/health":
                self._send_json(
                    200,
                    {
                        "status": "ok",
                        "service": "career-tally-mcp-proxy",
                        "endpoints": ["/mcp", "/sse", "/health"],
                        "rate_limit_backend": config.limiter.backend,
                    },
                )
                return

            if self.path == "/sse":
                tester_id = self._authenticate()
                if not tester_id:
                    return
                frame = f"event: endpoint\ndata: {json.dumps({'url': '/mcp', 'tester_id': tester_id})}\n\n".encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "text/event-stream")
                self.send_header("Cache-Control", "no-cache")
                self.send_header("Content-Length", str(len(frame)))
                self.end_headers()
                self.wfile.write(frame)
                return

            self._send_json(404, {"error": "not_found"})

        def do_POST(self) -> None:
            if self.path != "/mcp":
                self._send_json(404, {"error": "not_found"})
                return

            tester_id = self._authenticate()
            if not tester_id:
                return

            length = int(self.headers.get("Content-Length", "0"))
            try:
                req_body = json.loads(self.rfile.read(length).decode("utf-8"))
            except json.JSONDecodeError:
                self._send_json(400, {"jsonrpc": "2.0", "id": None, "error": {"code": -32700, "message": "Parse error"}})
                return

            req_id = req_body.get("id")
            method = req_body.get("method")
            params = req_body.get("params") or {}
            headers = {"X-RateLimit-Remaining": str(getattr(self, "_rate_limit_remaining", 0))}

            if method == "initialize":
                self._send_json(
                    200,
                    {
                        "jsonrpc": "2.0",
                        "id": req_id,
                        "result": {
                            "protocolVersion": "2025-03-26",
                            "serverInfo": {"name": "career-tally-mcp-proxy", "version": "0.9.0-dev"},
                            "capabilities": {"tools": {}},
                        },
                    },
                    extra_headers=headers,
                )
                return

            if method == "tools/list":
                tools = [
                    {"name": name, "description": meta["description"], "inputSchema": meta["inputSchema"]}
                    for name, meta in TOOLS_CATALOG.items()
                ]
                self._send_json(200, {"jsonrpc": "2.0", "id": req_id, "result": {"tools": tools}}, extra_headers=headers)
                return

            if method == "tools/call":
                tool_name = params.get("name")
                arguments = params.get("arguments") or {}
                if tool_name not in TOOLS_CATALOG:
                    self._send_json(
                        200,
                        {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Unknown tool: {tool_name}"}},
                        extra_headers=headers,
                    )
                    return
                if not isinstance(arguments, dict):
                    self._send_json(
                        200,
                        {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32602, "message": "arguments must be an object"}},
                        extra_headers=headers,
                    )
                    return
                missing = [f for f in TOOLS_CATALOG[tool_name]["required"] if not arguments.get(f)]
                if missing:
                    self._send_json(
                        200,
                        {
                            "jsonrpc": "2.0",
                            "id": req_id,
                            "error": {"code": -32602, "message": f"Missing required arguments: {', '.join(missing)}"},
                        },
                        extra_headers=headers,
                    )
                    return

                outcome = dispatch_webhook(config, tester_id, tool_name, arguments)
                self._send_json(
                    200,
                    {
                        "jsonrpc": "2.0",
                        "id": req_id,
                        "result": {"content": [{"type": "text", "text": json.dumps(outcome)}], "structuredContent": outcome},
                    },
                    extra_headers=headers,
                )
                return

            self._send_json(
                200,
                {"jsonrpc": "2.0", "id": req_id, "error": {"code": -32601, "message": f"Method not found: {method}"}},
                extra_headers=headers,
            )

    return CareerTallyMCPHandler


def main() -> None:
    host = os.environ.get("MCP_BIND_HOST", "0.0.0.0")
    port = int(os.environ.get("MCP_BIND_PORT", "8088"))
    config = MCPProxyConfig.from_env()
    server = ThreadingHTTPServer((host, port), create_handler(config))
    print(f"CareerTally MCP Proxy listening on http://{host}:{port} (backend={config.limiter.backend})", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()