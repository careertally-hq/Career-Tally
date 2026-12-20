#!/usr/bin/env bash
set -euo pipefail

MODE="public"
RUNTIME="nodered"
AI_CLIENT="gemini"
DRY_RUN="false"
SKIP_START="false"

usage() {
  cat <<'USAGE'
CareerTally Cross-OS Bootstrap (macOS / Linux / Unraid / WSL2)

Usage:
  ./scripts/bootstrap.sh [options]

Options:
  --mode <private|public>                         Target mode (default: public)
  --runtime <nodered|n8n>                         Orchestrator profile (default: nodered)
  --ai <gemini|claude|antigravity|hermes|ollama>  AI onboarding hint (default: gemini)
  --dry-run                                       Validate inputs and print planned steps only
  --skip-start                                    Prepare .env without starting Docker Compose
  -h, --help                                      Show this help message
USAGE
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --mode)
      MODE="${2:-}"
      shift 2
      ;;
    --runtime)
      RUNTIME="${2:-}"
      shift 2
      ;;
    --ai)
      AI_CLIENT="${2:-}"
      shift 2
      ;;
    --dry-run)
      DRY_RUN="true"
      shift
      ;;
    --skip-start)
      SKIP_START="true"
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      printf 'ERROR: Unknown argument: %s
' "$1" >&2
      usage >&2
      exit 2
      ;;
  esac
done

case "$MODE" in
  private|public) ;;
  *) printf 'ERROR: Invalid --mode "%s" (expected private or public)
' "$MODE" >&2; exit 2 ;;
esac

case "$RUNTIME" in
  nodered|n8n) ;;
  *) printf 'ERROR: Invalid --runtime "%s" (expected nodered or n8n)
' "$RUNTIME" >&2; exit 2 ;;
esac

case "$AI_CLIENT" in
  gemini|claude|antigravity|hermes|ollama) ;;
  *) printf 'ERROR: Invalid --ai "%s"
' "$AI_CLIENT" >&2; exit 2 ;;
esac

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/.." && pwd)"

printf '=== CareerTally Bootstrap ===
'
printf 'Repo Root : %s
' "$REPO_ROOT"
printf 'Mode      : %s
' "$MODE"
printf 'Runtime   : %s
' "$RUNTIME"
printf 'AI Client : %s
' "$AI_CLIENT"
printf 'Dry Run   : %s
' "$DRY_RUN"

if [[ "$DRY_RUN" == "true" ]]; then
  printf '[DRY-RUN] Would verify git, docker, and docker compose v2.
'
  printf '[DRY-RUN] Would scaffold %s/.env from .env.example if absent.
' "$REPO_ROOT"
  printf '[DRY-RUN] Would run: docker compose --profile %s up -d
' "$RUNTIME"
  printf '[DRY-RUN] Would verify MCP proxy health at http://127.0.0.1:8787/health.
'
  exit 0
fi

for cmd in git docker; do
  if ! command -v "$cmd" >/dev/null 2>&1; then
    printf 'ERROR: Required tool "%s" is not installed or not in PATH.
' "$cmd" >&2
    exit 1
  fi
done

if ! docker compose version >/dev/null 2>&1; then
  printf 'ERROR: Docker Compose v2 plugin is required ("docker compose version" failed).
' >&2
  exit 1
fi

if [[ ! -f "${REPO_ROOT}/.env" && -f "${REPO_ROOT}/.env.example" ]]; then
  cp "${REPO_ROOT}/.env.example" "${REPO_ROOT}/.env"
  printf '[INFO] Created .env from .env.example. Update placeholder secrets before production use.
'
fi

if [[ "$SKIP_START" == "true" ]]; then
  printf '[INFO] --skip-start enabled; skipping container startup.
'
  exit 0
fi

(
  cd "$REPO_ROOT"
  docker compose --profile "$RUNTIME" up -d
)

printf '[PASS] CareerTally stack started with profile "%s".
' "$RUNTIME"
