# CareerTally Hosting Guide — macOS (Apple Silicon & Intel)

## Prerequisites
- **Container runtime:** Docker Desktop for Mac, OrbStack, or Colima with Docker Compose v2 (`docker compose version`)
- **CLI tools:** Homebrew (`git`, `curl`, `jq`)

## Quickstart (Inspect-Then-Run with SHA-256 Verification)
```bash
git clone https://github.com/careertally-hq/Career-Tally.git
cd Career-Tally
(cd scripts && shasum -a 256 -c bootstrap.sh.sha256)
./scripts/bootstrap.sh --mode public --runtime nodered --ai gemini --dry-run
./scripts/bootstrap.sh --mode public --runtime nodered --ai gemini
```

## Dual-Runtime Profiles
- **Node-RED:** `docker compose --profile nodered up -d` (UI at `http://127.0.0.1:1880`)
- **n8n:** `docker compose --profile n8n up -d` (UI at `http://127.0.0.1:5678`)

## Local LLM Routing
Set `LLM_BASE_URL` in `.env` using `host.docker.internal`:
- Ollama: `http://host.docker.internal:11434/v1`
- LM Studio: `http://host.docker.internal:1234/v1`
- LiteLLM: `http://host.docker.internal:4000/v1`
