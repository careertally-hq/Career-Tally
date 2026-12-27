# Hermes-Agent Discord Bridge Specification

**Config Template:** [hermes-discord.example.json](./hermes-discord.example.json)
**Security Posture:** Read-and-draft-only, zero plaintext secrets, `GR-04` (`human_submit_required: true`).

---

## 1. Secret & Endpoint Contract
All endpoints and credentials are supplied via environment variables or `0600` read-only secret files (`*_FILE` / `bws run`). Never hardcode LAN IPs, Tailscale IPs, or tokens:

| Variable | Purpose |
| --- | --- |
| `HERMES_API_URL` | Internal Hermes-Agent API endpoint |
| `CAREER_API_URL` | Internal `career-api` endpoint (sole PostgreSQL write path) |
| `DISCORD_BOT_TOKEN_FILE` | Path to read-only `0600` file containing the Discord bot token |
| `CAREER_API_TOKEN_FILE` | Path to read-only `0600` file containing tenant Bearer token |
| `DISCORD_GUILD_ID` | Target `Career-Tally-HQ` guild ID |

## 2. Allowlisted Commands
Only the four commands below are registered. Any unrecognised command or direct submission request is rejected.

| Command | Channel Scope | Backend Action | Side Effects / Guardrail |
| --- | --- | --- | --- |
| `/sync-status` | `#hermes-commands`, `#sync-status-digests` | `GET ${CAREER_API_URL}/v1/system/sync-status` | Read-only. Posts redacted summary (`postgres`, `redis`, `litellm`, `nodered`, counts). |
| `/queue-digest` | `#hermes-commands`, `#queue-approvals` | `GET ${CAREER_API_URL}/v1/queue?limit=10` | Read-only. Posts counts & sanitized role titles with `human_submit_required: true`. |
| `/packet-draft <queue_id>` | `#hermes-commands`, `#queue-approvals` | Triggers draft preparation (`human_submit_required: true`) | Draft-only. **Never** marks `submitted` or submits externally. |
| `/doc-lookup <topic>` | `#hermes-commands`, `#self-host-troubleshooting` | Searches the 7-volume manual suite (`docs/manuals/`) | Read-only. Returns concise excerpt + manual link. |

## 3. Secret-Redaction & Allowlist Gate (Pre-Post Filter)
Before **every** outbound Discord message, the bridge executes:
1. **Channel Allowlist Check:** Target channel ID must exist in `allowed_channel_ids`; otherwise drop and log locally.
2. **Secret Redaction Scan:** Reject or redact any string matching `sk-*`, `ghp_*`, `github_pat_*`, `AKIA*`, `AIza*`, `BEGIN * PRIVATE KEY`, `Bearer <token>`, `bws` token literals, Discord webhook URLs, or private IPv4 ranges (`192.168.x.x`, `10.x.x.x`, `100.64.0.0/10`).
3. **Payload Size Cap:** Truncate safely to Discord's 2,000-character message limit (or structured embed fields).
4. **GR-04 Footer:** Append `human_submit_required: true` to all queue and packet messages.

## 4. Prohibited Actions
- No `/apply`, `/submit`, or unattended auto-submit commands.
- No direct PostgreSQL credentials in the Discord bot process (all writes go through `career-api`).
- No posting of raw resume text, cover letter bodies, email addresses, or private job-application links into public channels.
