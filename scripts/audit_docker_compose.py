#!/usr/bin/env python3
"""Step 13 auditor for dual-profile docker-compose.yml and .env.example."""

from __future__ import annotations

import argparse
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Dict, List, Set, Tuple

PRIVATE_IP_RE = re.compile(
    r"\b(?:192\.168\.\d{1,3}\.\d{1,3}|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|"
    r"172\.(?:1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})\b"
)
SECRET_PATTERNS = [
    re.compile(r"\bsk-[A-Za-z0-9_-]{16,}\b"),
    re.compile(r"\bghp_[A-Za-z0-9]{20,}\b"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\bbws\.[A-Za-z0-9._-]{16,}\b"),
    re.compile(r"(?i)\b(?:porterdojo|gimal1992|dillon\s+porter)\b"),
]
ENV_REF_RE = re.compile(r"\$\{([A-Z0-9_]+)(?::-[^}]*)?\}")

REQUIRED_SERVICES = ("career-postgres", "career-redis", "mcp-proxy", "nodered", "n8n")
REQUIRED_LLM_VARS = ("LLM_BASE_URL", "LLM_API_KEY", "LLM_MODEL")


def parse_env_example(text: str) -> Dict[str, str]:
    env_map: Dict[str, str] = {}
    for raw_line in text.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if "=" in line:
            key, val = line.split("=", 1)
            env_map[key.strip()] = val.strip()
    return env_map


def scan_sanitization(label: str, text: str) -> List[str]:
    errors: List[str] = []
    if PRIVATE_IP_RE.search(text):
        errors.append(f"{label}: contains hardcoded private LAN IP address")
    for pattern in SECRET_PATTERNS:
        if pattern.search(text):
            errors.append(f"{label}: matched forbidden secret or personal identifier pattern {pattern.pattern}")
    return errors


def extract_service_blocks(compose_text: str) -> Dict[str, str]:
    """Lightweight stdlib parser for top-level service blocks in docker-compose.yml."""
    lines = compose_text.splitlines()
    in_services = False
    current_service = None
    blocks: Dict[str, List[str]] = {}

    for line in lines:
        if re.match(r"^services:\s*$", line):
            in_services = True
            current_service = None
            continue
        if in_services and re.match(r"^[a-zA-Z0-9_-]+:\s*", line):
            in_services = False
            current_service = None
            continue
        if not in_services:
            continue
        svc_match = re.match(r"^  ([a-zA-Z0-9_-]+):\s*$", line)
        if svc_match:
            current_service = svc_match.group(1)
            blocks[current_service] = []
        elif current_service is not None:
            blocks[current_service].append(line)

    return {name: "\n".join(body) for name, body in blocks.items()}


def run_docker_compose_config(compose_path: Path, env_path: Path, profile: str) -> Tuple[bool, str]:
    cmd = [
        "docker",
        "compose",
        "-f",
        str(compose_path),
        "--env-file",
        str(env_path),
        "--profile",
        profile,
        "config",
        "--quiet",
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True)
    if proc.returncode == 0:
        return True, "PASS"
    detail = (proc.stderr or proc.stdout or f"exit code {proc.returncode}").strip()
    return False, detail


def audit_compose_and_env(
    compose_path: Path,
    env_path: Path,
    require_docker: bool = False,
) -> Dict[str, object]:
    errors: List[str] = []
    docker_results: Dict[str, str] = {}

    if not compose_path.is_file():
        errors.append(f"Missing compose file: {compose_path}")
        return {"status": "FAIL", "error_count": len(errors), "errors": errors, "docker_compose_cli": docker_results}
    if not env_path.is_file():
        errors.append(f"Missing env template: {env_path}")
        return {"status": "FAIL", "error_count": len(errors), "errors": errors, "docker_compose_cli": docker_results}

    compose_text = compose_path.read_text(encoding="utf-8")
    env_text = env_path.read_text(encoding="utf-8")

    errors.extend(scan_sanitization("docker-compose.yml", compose_text))
    errors.extend(scan_sanitization(".env.example", env_text))

    env_vars = parse_env_example(env_text)
    for var in REQUIRED_LLM_VARS:
        if var not in env_vars:
            errors.append(f".env.example: missing required model-agnostic variable {var}")

    referenced_vars: Set[str] = set(ENV_REF_RE.findall(compose_text))
    missing_from_env = sorted(v for v in referenced_vars if v not in env_vars)
    if missing_from_env:
        errors.append(f".env.example: missing variables referenced by docker-compose.yml: {', '.join(missing_from_env)}")

    services = extract_service_blocks(compose_text)
    for svc in REQUIRED_SERVICES:
        if svc not in services:
            errors.append(f"docker-compose.yml: missing required service '{svc}'")

    if "nodered" in services:
        if not re.search(r'profiles:\s*\[\s*["\']?nodered["\']?\s*\]', services["nodered"]):
            errors.append("docker-compose.yml: service 'nodered' must declare profiles: [\"nodered\"]")
        for var in REQUIRED_LLM_VARS:
            if var not in services["nodered"]:
                errors.append(f"docker-compose.yml: service 'nodered' missing {var}")

    if "n8n" in services:
        if not re.search(r'profiles:\s*\[\s*["\']?n8n["\']?\s*\]', services["n8n"]):
            errors.append("docker-compose.yml: service 'n8n' must declare profiles: [\"n8n\"]")
        for var in REQUIRED_LLM_VARS:
            if var not in services["n8n"]:
                errors.append(f"docker-compose.yml: service 'n8n' missing {var}")

    if "mcp-proxy" in services:
        for var in REQUIRED_LLM_VARS:
            if var not in services["mcp-proxy"]:
                errors.append(f"docker-compose.yml: service 'mcp-proxy' missing {var}")

    has_docker = shutil.which("docker") is not None
    if has_docker:
        for profile in ("nodered", "n8n"):
            ok, msg = run_docker_compose_config(compose_path, env_path, profile)
            docker_results[profile] = msg
            if not ok:
                errors.append(f"docker compose --profile {profile} config failed: {msg}")
    else:
        docker_results["nodered"] = "SKIPPED_NO_DOCKER"
        docker_results["n8n"] = "SKIPPED_NO_DOCKER"
        if require_docker:
            errors.append("docker CLI not found in PATH (--require-docker enabled)")

    return {
        "status": "PASS" if not errors else "FAIL",
        "services": sorted(services.keys()),
        "env_var_count": len(env_vars),
        "referenced_var_count": len(referenced_vars),
        "docker_compose_cli": docker_results,
        "error_count": len(errors),
        "errors": errors,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Audit dual-profile docker-compose.yml and .env.example")
    parser.add_argument("--compose", default="docker-compose.yml", help="Path to docker-compose.yml")
    parser.add_argument("--env-example", default=".env.example", help="Path to .env.example")
    parser.add_argument("--require-docker", action="store_true", help="Fail if docker CLI is unavailable")
    args = parser.parse_args()

    result = audit_compose_and_env(
        Path(args.compose),
        Path(args.env_example),
        require_docker=args.require_docker,
    )
    print(json.dumps(result, indent=2))
    return 0 if result["status"] == "PASS" else 1


if __name__ == "__main__":
    sys.exit(main())
