# Career-Tally-HQ Discord Setup Guide

Step-by-step checklist for provisioning the **Career-Tally-HQ** Discord server matching [roles.json](./roles.json) and [channels.json](./channels.json).

---

## 1. Server Safety & Verification
- Enable **Community Server** mode.
- Set **Verification Level** to **Medium** (verified email + registered > 5 minutes).
- Enable **2FA Requirement for Moderation** (`Core Maintainer` and `Operator`).
- Set default notifications to **Only @mentions**.

## 2. Roles & Permissions
1. Create roles in top-down order from [roles.json](./roles.json).
2. Confirm **`Hermes Agent`** does **not** have `ADMINISTRATOR`, `MANAGE_ROLES`, `MANAGE_WEBHOOKS`, or `MENTION_EVERYONE`.
3. Deny `VIEW_CHANNEL` for `@everyone` on the **Agent Ops** category (`#hermes-commands`, `#queue-approvals`), allowing only `Core Maintainer`, `Operator`, and `Hermes Agent`.
4. Set `#sync-status-digests` read-only for everyone except `Hermes Agent`.

## 3. AutoMod Leak-Prevention Rules
Configure Discord AutoMod **Block Message + Send Alert** rules for:
- API key prefixes: `sk-`, `ghp_`, `github_pat_`, `AKIA`, `AIza`
- Bitwarden Secrets Manager token patterns (`0.<uuid>.<secret>`)
- Discord webhook URLs (`discord.com/api/webhooks/`)
- Private key headers (`BEGIN PRIVATE KEY`, `BEGIN OPENSSH PRIVATE KEY`)
- Private network literals (`192.168.`, `10.0.`, Tailscale `100.64.`–`100.127.`)

## 4. Forum Tags & Pinned Templates
- Apply the tag presets from [channels.json](./channels.json) to each forum channel.
- Pin in `forum: resume-tear-downs`: *"Confirm all names, emails, phones, addresses, and private URLs are stripped before posting."*
- Pin in `#rules-and-gr04`: **"No Source, No Print"** and **`GR-04: human_submit_required: true`**.
- Pin in `#sync-status-digests`: *"Redacted telemetry digests only. Report any suspected secret leak immediately to a Core Maintainer."*

## 5. Invite & Environment Wiring
- Generate a non-expiring invite link after testing AutoMod and role gates.
- Set `DISCORD_INVITE_URL` in your deployment/docs environment when updating the placeholder `https://discord.gg/career-tally-hq`.
- Inject bot credentials exclusively via `DISCORD_BOT_TOKEN_FILE` (or `bws run`). Never commit tokens or webhook URLs to Git.
