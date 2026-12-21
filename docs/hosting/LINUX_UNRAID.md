# CareerTally Hosting Guide — Linux & Unraid

## Prerequisites
- **Container runtime:** Docker Engine + Docker Compose v2 plugin (`docker compose version`)
- **CLI tools:** `git`, `curl`, `sha256sum`

## Quickstart (Inspect-Then-Run with SHA-256 Verification)
```bash
git clone https://github.com/careertally-hq/Career-Tally.git
cd Career-Tally
(cd scripts && sha256sum -c bootstrap.sh.sha256)
./scripts/bootstrap.sh --mode public --runtime nodered --ai claude --dry-run
./scripts/bootstrap.sh --mode public --runtime nodered --ai claude
```

## Linux & Unraid Notes
- All services join the dedicated `career-intelligence-net` bridge network and bind exposed ports to `127.0.0.1` by default.
- On Unraid, map persistent appdata directories under your user share with explicit UID/GID ownership (`nobody:users` or `10000:10000`) when customizing bind mounts.
- Inject runtime credentials via `.env` (gitignored) or Bitwarden Secrets Manager (`bws`)—never commit secret values into the repository.
- Switch between orchestrators cleanly with `docker compose --profile nodered up -d` or `docker compose --profile n8n up -d`.
