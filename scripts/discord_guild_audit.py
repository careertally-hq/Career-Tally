#!/usr/bin/env python3
"""Reusable, inspect-first Discord REST API v10 guild auditor and spec reconciler.

Default mode is strictly READ-ONLY (--inspect).
--apply requires --confirm-guild-id matching --guild-id and only performs additive changes.
Never prints bot tokens, webhook tokens/URLs, or member PII.
"""
from __future__ import annotations

import argparse
import json
import os
import pathlib
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from typing import Any

API_BASE = "https://discord.com/api/v10"
DEFAULT_BWS_PROJECT_ID = "e691094b-cd32-4ecb-a4a5-1ccf666c89ca"
DEFAULT_OWNER_ID = "245695859868696579"
BOT_BWS_KEY_MAP = {
    "career_tally": "DISCORD_BOT_TOKEN_CAREER_TALLY",
    "dip_dip": "DISCORD_BOT_TOKEN_DIP_DIP",
}
FALLBACK_BWS_PATHS = [
    r"C:\Users\Dillon Porter\AppData\Local\hermes\tools\bws-2.0.0-win32-x64\bws.exe",
]
VIEW_CHANNEL_BIT = 1 << 10
SEND_MESSAGES_BIT = 1 << 11
READ_HISTORY_BIT = 1 << 16
CREATE_INVITE_BIT = 1 << 0
CREATE_PUBLIC_THREADS_BIT = 1 << 35
CREATE_PRIVATE_THREADS_BIT = 1 << 36
MENTION_EVERYONE_BIT = 1 << 17
ADMIN_BIT = 1 << 3

PERMS_ALL = {
    "CREATE_INSTANT_INVITE": 1 << 0,
    "KICK_MEMBERS": 1 << 1,
    "BAN_MEMBERS": 1 << 2,
    "ADMINISTRATOR": 1 << 3,
    "MANAGE_CHANNELS": 1 << 4,
    "MANAGE_GUILD": 1 << 5,
    "VIEW_AUDIT_LOG": 1 << 7,
    "VIEW_CHANNEL": 1 << 10,
    "SEND_MESSAGES": 1 << 11,
    "MANAGE_MESSAGES": 1 << 13,
    "READ_MESSAGE_HISTORY": 1 << 16,
    "MENTION_EVERYONE": 1 << 17,
    "MANAGE_ROLES": 1 << 28,
    "MANAGE_WEBHOOKS": 1 << 29,
    "MANAGE_THREADS": 1 << 34,
    "CREATE_PUBLIC_THREADS": 1 << 35,
    "CREATE_PRIVATE_THREADS": 1 << 36,
    "SEND_MESSAGES_IN_THREADS": 1 << 38,
    "MODERATE_MEMBERS": 1 << 40,
}
CHANNEL_TYPES = {
    0: "text",
    2: "voice",
    4: "category",
    5: "announcement",
    10: "announcement_thread",
    11: "public_thread",
    12: "private_thread",
    13: "stage",
    15: "forum",
    16: "media",
}
SPEC_CHANNEL_TYPE_MAP = {
    "text": 0,
    "voice": 2,
    "category": 4,
    "announcement": 5,
    "forum": 15,
}
DANGEROUS_PERMS = {
    "ADMINISTRATOR": 1 << 3,
    "MANAGE_CHANNELS": 1 << 4,
    "MANAGE_GUILD": 1 << 5,
    "MANAGE_ROLES": 1 << 28,
    "MANAGE_WEBHOOKS": 1 << 29,
    "MENTION_EVERYONE": 1 << 17,
}
# Minimal OAuth2 bot permissions: View Channels, Manage Channels, Manage Roles,
# Manage Webhooks, View Audit Log, Read Message History.
MINIMAL_BOT_PERMS = (
    (1 << 10)   # VIEW_CHANNEL
    | (1 << 4)  # MANAGE_CHANNELS
    | (1 << 28) # MANAGE_ROLES
    | (1 << 29) # MANAGE_WEBHOOKS
    | (1 << 7)  # VIEW_AUDIT_LOG
    | (1 << 16) # READ_MESSAGE_HISTORY
)


def find_bws_exe() -> str | None:
    on_path = shutil.which("bws") or shutil.which("bws.exe")
    if on_path:
        return on_path
    for cand in FALLBACK_BWS_PATHS:
        if pathlib.Path(cand).exists():
            return cand
    return None


def read_token_from_bws(bws_key: str, project_id: str | None) -> str:
    bws_exe = find_bws_exe()
    if not bws_exe:
        raise SystemExit("ERROR: bws CLI not found on PATH or fallback location.")
    cmd = [bws_exe, "secret", "list"]
    if project_id:
        cmd.append(project_id)
    cmd += ["--output", "json"]
    r = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8")
    if r.returncode != 0:
        raise SystemExit(f"ERROR: bws secret list failed (exit {r.returncode}).")
    secrets = json.loads(r.stdout)
    for item in secrets:
        if item.get("key") == bws_key:
            val = (item.get("value") or "").strip()
            if not val:
                raise SystemExit(f"ERROR: BWS secret {bws_key} is empty.")
            return val
    raise SystemExit(f"ERROR: BWS secret key not found: {bws_key}")


def read_token(
    token_file: str | None,
    bot_alias: str | None = None,
    bws_project_id: str | None = None,
) -> str:
    if token_file or os.environ.get("DISCORD_BOT_TOKEN_FILE"):
        path_str = token_file or os.environ.get("DISCORD_BOT_TOKEN_FILE", "")
        p = pathlib.Path(path_str)
        if not p.exists():
            raise SystemExit(f"ERROR: Token file not found: {p}")
        token = p.read_text(encoding="utf-8").strip()
        if not token:
            raise SystemExit("ERROR: Token file is empty.")
        return token
    if bot_alias:
        bws_key = BOT_BWS_KEY_MAP.get(bot_alias)
        if not bws_key:
            raise SystemExit(f"ERROR: Unknown --bot alias: {bot_alias}")
        return read_token_from_bws(bws_key, bws_project_id)
    raise SystemExit("ERROR: Provide --bot career_tally|dip_dip, --token-file, or DISCORD_BOT_TOKEN_FILE.")


def discord_request(
    method: str,
    endpoint: str,
    token: str,
    payload: dict[str, Any] | None = None,
    max_retries: int = 5,
) -> tuple[int, Any]:
    url = f"{API_BASE}{endpoint}"
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {
        "Authorization": f"Bot {token}",
        "User-Agent": "CareerTallyGuildAudit/1.0 (https://github.com/careertally-hq/Career-Tally)",
    }
    if data is not None:
        headers["Content-Type"] = "application/json"

    for attempt in range(max_retries):
        req = urllib.request.Request(url, data=data, headers=headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=20) as resp:
                raw = resp.read().decode("utf-8")
                return resp.status, (json.loads(raw) if raw else None)
        except urllib.error.HTTPError as err:
            raw = err.read().decode("utf-8", errors="ignore")
            try:
                body = json.loads(raw) if raw else {}
            except json.JSONDecodeError:
                body = {"message": raw[:200]}
            if err.code == 429 and attempt < max_retries - 1:
                hdr_retry = err.headers.get("Retry-After") if err.headers else None
                retry_after = float(body.get("retry_after") or hdr_retry or 1.5)
                time.sleep(min(retry_after + 0.15, 15.0))
                continue
            return err.code, body
    return 429, {"message": "Rate limit retries exhausted"}


def decode_dangerous_perms(perm_str: str | int) -> list[str]:
    val = int(perm_str or 0)
    return [name for name, bit in DANGEROUS_PERMS.items() if val & bit]


def decode_perms_all(perm_str: str | int) -> list[str]:
    val = int(perm_str or 0)
    return [name for name, bit in PERMS_ALL.items() if (val & bit) == bit]


def snowflake_to_utc(sf: str | None) -> str | None:
    if not sf:
        return None
    try:
        ms = (int(sf) >> 22) + 1420070400000
        return datetime.fromtimestamp(ms / 1000, tz=timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    except Exception:
        return None


def build_private_ai_lock_report(
    guild_id: str,
    owner_id: str,
    roles: list[dict[str, Any]],
    channels: list[dict[str, Any]],
    wh_by_channel: dict[str, int],
) -> list[dict[str, Any]]:
    roles_by_id = {r["id"]: r for r in roles}
    admin_roles = [
        {
            "name": r["name"],
            "id": r["id"],
            "managed": r.get("managed", False),
            "bot_id": (r.get("tags") or {}).get("bot_id"),
        }
        for r in sorted(roles, key=lambda x: x.get("position", 0), reverse=True)
        if int(r.get("permissions", 0)) & ADMIN_BIT
    ]
    ai_cats = [
        c for c in channels
        if c.get("type") == 4
        and any(tok in c.get("name", "").lower() for tok in ("porterdojo", "-ai", "agent-ops", "agent ops", "hermes"))
    ]
    results = []
    for cat in ai_cats:
        cat_ows = cat.get("permission_overwrites", [])
        cat_norm = sorted([(o["id"], o["type"], str(o["allow"]), str(o["deny"])) for o in cat_ows])

        def fmt_ow(ow: dict[str, Any]) -> dict[str, Any]:
            oid = ow["id"]
            otype = "role" if ow.get("type") == 0 else "member"
            name = roles_by_id.get(oid, {}).get("name", oid) if otype == "role" else ("OWNER_nubbz" if oid == owner_id else f"MEMBER_{oid}")
            return {
                "target_type": otype,
                "target_id": oid,
                "target_name": name,
                "allow": decode_perms_all(ow.get("allow", 0)),
                "deny": decode_perms_all(ow.get("deny", 0)),
            }

        children = sorted([c for c in channels if c.get("parent_id") == cat["id"]], key=lambda x: x.get("position", 0))
        child_rows = []
        for ch in children:
            ch_ows = ch.get("permission_overwrites", [])
            ch_norm = sorted([(o["id"], o["type"], str(o["allow"]), str(o["deny"])) for o in ch_ows])
            ev_ow = next((o for o in ch_ows if o["id"] == guild_id and o.get("type") == 0), None)
            ow_owner = next((o for o in ch_ows if o["id"] == owner_id and o.get("type") == 1), None)
            extra_allows = [
                fmt_ow(o) for o in ch_ows
                if not (o["id"] == guild_id and o.get("type") == 0)
                and not (o["id"] == owner_id and o.get("type") == 1)
                and (int(o.get("allow", 0)) & VIEW_CHANNEL_BIT)
            ]
            child_rows.append({
                "id": ch["id"],
                "name": ch["name"],
                "type": CHANNEL_TYPES.get(ch.get("type"), str(ch.get("type"))),
                "synced_with_category": (ch_norm == cat_norm),
                "everyone_view_denied": bool(ev_ow and (int(ev_ow.get("deny", 0)) & VIEW_CHANNEL_BIT)),
                "owner_explicit_view_allowed": bool(ow_owner and (int(ow_owner.get("allow", 0)) & VIEW_CHANNEL_BIT)),
                "other_explicit_view_allows": extra_allows,
                "webhook_count": wh_by_channel.get(ch["id"], 0),
                "overwrites": [fmt_ow(o) for o in ch_ows],
            })
        results.append({
            "category_id": cat["id"],
            "category_name": cat["name"],
            "category_overwrites": [fmt_ow(o) for o in cat_ows],
            "admin_bypass_roles": admin_roles,
            "children": child_rows,
        })
    return results


def normalize_name(name: str) -> str:
    return name.strip().lower().replace(" ", "-").replace("_", "-")


def load_specs(spec_dir: pathlib.Path) -> tuple[dict[str, Any], dict[str, Any]]:
    roles_path = spec_dir / "roles.json"
    channels_path = spec_dir / "channels.json"
    roles_spec = json.loads(roles_path.read_text(encoding="utf-8")) if roles_path.exists() else {"roles": []}
    channels_spec = json.loads(channels_path.read_text(encoding="utf-8")) if channels_path.exists() else {"categories": []}
    return roles_spec, channels_spec


def build_report(
    guild_id: str,
    guild: dict[str, Any],
    roles: list[dict[str, Any]],
    channels: list[dict[str, Any]],
    webhooks_status: int,
    webhooks: list[dict[str, Any]] | dict[str, Any],
    invites_status: int,
    invites: list[dict[str, Any]] | dict[str, Any],
    automod_status: int,
    automod: list[dict[str, Any]] | dict[str, Any],
    roles_spec: dict[str, Any],
    channels_spec: dict[str, Any],
    target_invite: str,
    owner_id: str = DEFAULT_OWNER_ID,
    bot_user: dict[str, Any] | None = None,
) -> dict[str, Any]:
    live_roles_by_norm = {normalize_name(r["name"]): r for r in roles}
    spec_role_norms = set()
    role_diff = {"matched": [], "missing": [], "extra": []}

    for sr in roles_spec.get("roles", []):
        nr = normalize_name(sr["name"])
        spec_role_norms.add(nr)
        if nr in live_roles_by_norm:
            lr = live_roles_by_norm[nr]
            role_diff["matched"].append({
                "name": lr["name"],
                "id": lr["id"],
                "position": lr["position"],
                "dangerous_perms": decode_dangerous_perms(lr.get("permissions", 0)),
            })
        else:
            role_diff["missing"].append({"name": sr["name"], "spec_perms": sr.get("permissions", [])})

    for r in sorted(roles, key=lambda x: x.get("position", 0), reverse=True):
        if r["name"] == "@everyone":
            continue
        if normalize_name(r["name"]) not in spec_role_norms:
            role_diff["extra"].append({
                "name": r["name"],
                "id": r["id"],
                "position": r["position"],
                "dangerous_perms": decode_dangerous_perms(r.get("permissions", 0)),
            })

    cat_by_id = {c["id"]: c["name"] for c in channels if c.get("type") == 4}
    live_cats_by_norm = {normalize_name(c["name"]): c for c in channels if c.get("type") == 4}
    live_ch_by_norm = {normalize_name(c["name"]): c for c in channels if c.get("type") != 4}

    spec_cat_norms = set()
    spec_ch_norms = set()
    cat_diff = {"matched": [], "missing": [], "extra": []}
    ch_diff = {"matched": [], "missing_or_hidden": [], "extra": [], "forum_tag_gaps": []}

    for sc in channels_spec.get("categories", []):
        nc = normalize_name(sc["name"])
        spec_cat_norms.add(nc)
        if nc in live_cats_by_norm:
            lc = live_cats_by_norm[nc]
            cat_diff["matched"].append({
                "name": lc["name"],
                "id": lc["id"],
                "overwrites_count": len(lc.get("permission_overwrites", [])),
            })
        else:
            cat_diff["missing"].append({"name": sc["name"]})

        for ch in sc.get("channels", []):
            nch = normalize_name(ch["name"])
            spec_ch_norms.add(nch)
            if nch in live_ch_by_norm:
                lch = live_ch_by_norm[nch]
                actual_type = CHANNEL_TYPES.get(lch.get("type"), str(lch.get("type")))
                parent_name = cat_by_id.get(lch.get("parent_id", ""), "NONE")
                ch_diff["matched"].append({
                    "name": lch["name"],
                    "id": lch["id"],
                    "actual_type": actual_type,
                    "expected_type": ch.get("type"),
                    "parent": parent_name,
                    "overwrites_count": len(lch.get("permission_overwrites", [])),
                })
                if ch.get("type") == "forum" and lch.get("type") == 15:
                    live_tags = {normalize_name(t.get("name", "")) for t in lch.get("available_tags", [])}
                    expected_tags = ch.get("tags", [])
                    missing_tags = [t for t in expected_tags if normalize_name(t) not in live_tags]
                    if missing_tags:
                        ch_diff["forum_tag_gaps"].append({"channel": lch["name"], "missing_tags": missing_tags})
            else:
                # Nov 2026 Discord API channel obfuscation: omitted != deleted
                ch_diff["missing_or_hidden"].append({
                    "name": ch["name"],
                    "expected_type": ch.get("type"),
                    "category": sc["name"],
                    "status": "hidden_or_missing_view_channel",
                })

    for c in sorted(channels, key=lambda x: (x.get("parent_id") or "", x.get("position", 0))):
        if c.get("type") == 4:
            if normalize_name(c["name"]) not in spec_cat_norms:
                cat_diff["extra"].append({"name": c["name"], "id": c["id"]})
        else:
            if normalize_name(c["name"]) not in spec_ch_norms:
                ch_diff["extra"].append({
                    "name": c["name"],
                    "id": c["id"],
                    "type": CHANNEL_TYPES.get(c.get("type"), str(c.get("type"))),
                    "parent": cat_by_id.get(c.get("parent_id", ""), "NONE"),
                    "overwrites_count": len(c.get("permission_overwrites", [])),
                })

    # Redacted webhooks summary (NEVER store tokens or URLs)
    wh_by_channel: dict[str, int] = {}
    if webhooks_status == 200 and isinstance(webhooks, list):
        for w in webhooks:
            cid = w.get("channel_id")
            if cid:
                wh_by_channel[cid] = wh_by_channel.get(cid, 0) + 1
        webhook_summary = {
            "status": "ok",
            "count": len(webhooks),
            "target_channel_ids": sorted(wh_by_channel.keys()),
            "items": [
                {
                    "id": w.get("id"),
                    "name": w.get("name"),
                    "type": w.get("type"),
                    "channel_id": w.get("channel_id"),
                    "created_utc": snowflake_to_utc(w.get("id")),
                }
                for w in webhooks
            ],
        }
    else:
        webhook_summary = {"status": f"http_{webhooks_status}", "count": None, "target_channel_ids": [], "items": []}

    # Invites summary (flag permanent / unlimited)
    invite_info: dict[str, Any] = {
        "status": f"http_{invites_status}",
        "count": None,
        "target_invite_found": False,
        "target_invite": None,
        "permanent_or_unlimited_count": 0,
        "items": [],
    }
    if invites_status == 200 and isinstance(invites, list):
        invite_info["status"] = "ok"
        invite_info["count"] = len(invites)
        perm_cnt = 0
        for inv in invites:
            is_perm = (inv.get("max_age", 0) == 0)
            is_unlim = (inv.get("max_uses", 0) == 0)
            if is_perm or is_unlim:
                perm_cnt += 1
            row = {
                "code": inv.get("code"),
                "channel": (inv.get("channel") or {}).get("name"),
                "max_age": inv.get("max_age"),
                "max_uses": inv.get("max_uses"),
                "uses": inv.get("uses"),
                "temporary": inv.get("temporary"),
                "expires_at": inv.get("expires_at"),
                "is_permanent": is_perm,
                "is_unlimited": is_unlim,
            }
            invite_info["items"].append(row)
            if inv.get("code") == target_invite:
                invite_info["target_invite_found"] = True
                invite_info["target_invite"] = row
        invite_info["permanent_or_unlimited_count"] = perm_cnt

    # @everyone default risk permissions + admin role list
    ev_role = next((r for r in roles if r["id"] == guild_id), None)
    ev_perms = decode_perms_all(ev_role.get("permissions", 0)) if ev_role else []
    ev_risks = [
        p for p in (
            "ADMINISTRATOR", "MANAGE_GUILD", "MANAGE_CHANNELS", "MANAGE_ROLES",
            "MANAGE_WEBHOOKS", "MENTION_EVERYONE", "CREATE_INSTANT_INVITE",
            "CREATE_PUBLIC_THREADS", "CREATE_PRIVATE_THREADS", "SEND_MESSAGES_IN_THREADS",
            "MANAGE_MESSAGES",
        )
        if p in ev_perms
    ]
    admin_roles = [
        {
            "name": r["name"],
            "id": r["id"],
            "position": r["position"],
            "managed": r.get("managed", False),
            "bot_id": (r.get("tags") or {}).get("bot_id"),
            "mentionable": r.get("mentionable", False),
        }
        for r in sorted(roles, key=lambda x: x.get("position", 0), reverse=True)
        if int(r.get("permissions", 0)) & ADMIN_BIT
    ]
    private_ai_lock = build_private_ai_lock_report(guild_id, owner_id, roles, channels, wh_by_channel)
    all_roles_sorted = [
        {
            "name": r["name"],
            "id": r["id"],
            "position": r["position"],
            "mentionable": r.get("mentionable", False),
            "managed": r.get("managed", False),
            "bot_id": (r.get("tags") or {}).get("bot_id"),
            "elevated_perms": [p for p in decode_perms_all(r.get("permissions", 0)) if p in DANGEROUS_PERMS or p in ("MANAGE_MESSAGES", "KICK_MEMBERS", "BAN_MEMBERS", "MODERATE_MEMBERS", "MANAGE_THREADS")],
        }
        for r in sorted(roles, key=lambda x: x.get("position", 0), reverse=True)
    ]
    all_channels_live = [
        {
            "id": c["id"],
            "name": c["name"],
            "type": CHANNEL_TYPES.get(c.get("type"), str(c.get("type"))),
            "parent": cat_by_id.get(c.get("parent_id", ""), "NONE") if c.get("type") != 4 else "CATEGORY",
            "slowmode": c.get("rate_limit_per_user", 0),
            "bitrate": c.get("bitrate"),
            "user_limit": c.get("user_limit"),
            "last_activity_utc": snowflake_to_utc(c.get("last_message_id")),
            "webhook_count": wh_by_channel.get(c["id"], 0),
            "overwrites_count": len(c.get("permission_overwrites", [])),
        }
        for c in sorted(channels, key=lambda x: (x.get("type") != 4, x.get("parent_id") or "", x.get("position", 0)))
    ]

    # AutoMod summary
    automod_summary = {"status": f"http_{automod_status}", "count": None, "rules": []}
    if automod_status == 200 and isinstance(automod, list):
        automod_summary["status"] = "ok"
        automod_summary["count"] = len(automod)
        for rule in automod:
            automod_summary["rules"].append({
                "name": rule.get("name"),
                "enabled": rule.get("enabled"),
                "trigger_type": rule.get("trigger_type"),
                "keyword_count": len(((rule.get("trigger_metadata") or {}).get("keyword_filter") or [])),
                "regex_count": len(((rule.get("trigger_metadata") or {}).get("regex_patterns") or [])),
            })

    return {
        "guild_id": guild_id,
        "guild_name": guild.get("name"),
        "bot_user": bot_user,
        "owner_id": owner_id,
        "verification_level": guild.get("verification_level"),
        "mfa_level": guild.get("mfa_level"),
        "default_message_notifications": guild.get("default_message_notifications"),
        "live_counts": {
            "roles": len(roles),
            "channels_total": len(channels),
            "categories": sum(1 for c in channels if c.get("type") == 4),
            "forums": sum(1 for c in channels if c.get("type") == 15),
        },
        "everyone_risk_perms": ev_risks,
        "admin_roles": admin_roles,
        "all_roles_hierarchy": all_roles_sorted,
        "all_channels_live": all_channels_live,
        "private_ai_lock_report": private_ai_lock,
        "roles": role_diff,
        "categories": cat_diff,
        "channels": ch_diff,
        "webhooks": webhook_summary,
        "invites": invite_info,
        "automod": automod_summary,
    }


def render_markdown(report: dict[str, Any]) -> str:
    lines = [
        f"# Discord Guild Audit Report — {report.get('guild_name')} (`{report['guild_id']}`)",
        "",
        f"- **Verification Level:** `{report['verification_level']}` (target: `>= 2` Medium)",
        f"- **2FA / MFA Level:** `{report['mfa_level']}` (target: `1` Required for Moderation)",
        f"- **Default Notifications:** `{report['default_message_notifications']}` (target: `1` Only @mentions)",
        f"- **Live Counts:** `{report['live_counts']['roles']}` roles, `{report['live_counts']['channels_total']}` channels (`{report['live_counts']['categories']}` categories, `{report['live_counts']['forums']}` forums)",
        f"- **Webhooks:** `{report['webhooks']['status']}` (count: `{report['webhooks']['count']}`, channels: `{report['webhooks']['target_channel_ids']}`)",
        f"- **AutoMod Rules:** `{report['automod']['status']}` (count: `{report['automod']['count']}`)",
        f"- **Invites:** `{report['invites']['status']}` (count: `{report['invites']['count']}`, target found: `{report['invites']['target_invite_found']}`)",
        "",
    ]
    if report["invites"].get("target_invite"):
        ti = report["invites"]["target_invite"]
        lines.append(
            f"  - Target invite `{ti['code']}` → `#{ti['channel']}` (`max_age={ti['max_age']}`, `max_uses={ti['max_uses']}`, `uses={ti['uses']}`, `temporary={ti['temporary']}`, `expires_at={ti['expires_at']}`)"
        )
        lines.append("")

    lines += ["## Roles Diff", "| Status | Role | Details |", "| --- | --- | --- |"]
    for r in report["roles"]["matched"]:
        lines.append(f"| MATCHED | `{r['name']}` | pos={r['position']}, perms={r['dangerous_perms']} |")
    for r in report["roles"]["missing"]:
        lines.append(f"| MISSING | `{r['name']}` | spec perms={r['spec_perms']} |")
    for r in report["roles"]["extra"]:
        lines.append(f"| EXTRA | `{r['name']}` | pos={r['position']}, perms={r['dangerous_perms']} |")

    lines += ["", "## Categories Diff", "| Status | Category | Details |", "| --- | --- | --- |"]
    for c in report["categories"]["matched"]:
        lines.append(f"| MATCHED | `{c['name']}` | overwrites={c['overwrites_count']} |")
    for c in report["categories"]["missing"]:
        lines.append(f"| MISSING | `{c['name']}` | not visible/present |")
    for c in report["categories"]["extra"]:
        lines.append(f"| EXTRA | `{c['name']}` | id=`{c['id']}` |")

    lines += ["", "## Channels Diff (Nov 2026 Obfuscation-Aware)", "| Status | Channel | Type / Parent / Notes |", "| --- | --- | --- |"]
    for ch in report["channels"]["matched"]:
        type_note = f"{ch['actual_type']}" if ch["actual_type"] == ch["expected_type"] else f"{ch['actual_type']} (expected {ch['expected_type']})"
        lines.append(f"| MATCHED | `#{ch['name']}` | {type_note} | parent=`{ch['parent']}` | overwrites={ch['overwrites_count']} |")
    for ch in report["channels"]["missing_or_hidden"]:
        lines.append(f"| HIDDEN/MISSING | `#{ch['name']}` | expected `{ch['expected_type']}` in `{ch['category']}` (`{ch['status']}`) |")
    for ch in report["channels"]["extra"]:
        lines.append(f"| EXTRA | `#{ch['name']}` | `{ch['type']}` | parent=`{ch['parent']}` | overwrites={ch['overwrites_count']} |")

    if report["channels"]["forum_tag_gaps"]:
        lines += ["", "## Forum Tag Gaps"]
        for gap in report["channels"]["forum_tag_gaps"]:
            lines.append(f"- `#{gap['channel']}` missing tags: `{gap['missing_tags']}`")

    if report["automod"]["rules"]:
        lines += ["", "## Live AutoMod Rules"]
        for rule in report["automod"]["rules"]:
            lines.append(f"- `{rule['name']}` (enabled={rule['enabled']}, trigger={rule['trigger_type']}, keywords={rule['keyword_count']}, regex={rule['regex_count']})")

    lines += ["", "## Security & Hygiene"]
    lines.append(f"- **`@everyone` Risk Flags:** `{report.get('everyone_risk_perms', [])}`")
    lines.append(f"- **`ADMINISTRATOR` Bypass Roles (`{len(report.get('admin_roles', []))}`):**")
    for ar in report.get("admin_roles", []):
        lines.append(f"  - `{ar['name']}` (`{ar['id']}`, managed={ar['managed']}, bot_id={ar.get('bot_id')})")
    if report["invites"].get("items"):
        lines.append(f"- **Active Invites (`{report['invites']['count']}`, permanent/unlimited: `{report['invites'].get('permanent_or_unlimited_count', 0)}`):**")
        for inv in report["invites"]["items"]:
            flag = " **[PERMANENT/UNLIMITED]**" if (inv["is_permanent"] or inv["is_unlimited"]) else ""
            lines.append(f"  - `{inv['code']}` -> `#{inv['channel']}` (`uses={inv['uses']}`, `max_uses={inv['max_uses']}`, `max_age={inv['max_age']}`, `expires={inv['expires_at']}`){flag}")
    if report["webhooks"].get("items"):
        lines.append(f"- **Webhooks (redacted, no URLs/tokens):**")
        for w in report["webhooks"]["items"]:
            lines.append(f"  - `{w['name']}` (`{w['id']}`) -> channel `{w['channel_id']}` (created {w['created_utc']})")

    lines += ["", "## Full Role Hierarchy (Top to Bottom)", "| Pos | Role | ID | Mentionable | Managed | Elevated Perms |", "| ---: | --- | --- | --- | --- | --- |"]
    for r in report.get("all_roles_hierarchy", []):
        lines.append(f"| {r['position']} | `{r['name']}` | `{r['id']}` | {r['mentionable']} | {r['managed']} | `{r['elevated_perms']}` |")

    lines += ["", "## Live Channel Inventory", "| Channel | Type | Parent | Slowmode | Bitrate/Limit | Last Activity (UTC) | Webhooks | OWs |", "| --- | --- | --- | ---: | --- | --- | ---: | ---: |"]
    for c in report.get("all_channels_live", []):
        bl = f"{c['bitrate']}/{c['user_limit']}" if c.get("bitrate") else "-"
        lines.append(f"| `{c['name']}` (`{c['id']}`) | `{c['type']}` | `{c['parent']}` | {c['slowmode']}s | {bl} | {c['last_activity_utc'] or '-'} | {c['webhook_count']} | {c['overwrites_count']} |")

    if report.get("private_ai_lock_report"):
        lines += ["", "## Private AI / Ops Category Lock Report"]
        for cat in report["private_ai_lock_report"]:
            lines.append(f"### Category: `{cat['category_name']}` (`{cat['category_id']}`)")
            lines.append(f"- **Category Overwrites:** `{cat['category_overwrites']}`")
            lines.append(f"- **Roles Holding `ADMINISTRATOR` (bypass channel DENY):** `{[r['name'] for r in cat['admin_bypass_roles']]}`")
            lines += ["| Child | Type | Synced | `@everyone` VIEW Deny | Owner Explicit VIEW Allow | Extra VIEW Allows | Webhooks |", "| --- | --- | --- | --- | --- | --- | ---: |"]
            for ch in cat["children"]:
                extra_names = [x["target_name"] for x in ch["other_explicit_view_allows"]]
                lines.append(f"| `#{ch['name']}` | `{ch['type']}` | {ch['synced_with_category']} | {ch['everyone_view_denied']} | {ch['owner_explicit_view_allowed']} | `{extra_names}` | {ch['webhook_count']} |")

    return "\n".join(lines) + "\n"


def print_missing_access_help(guild_id: str, client_id: str | None) -> None:
    cid = client_id or "<BOT_APPLICATION_CLIENT_ID>"
    invite_url = (
        f"https://discord.com/oauth2/authorize?client_id={cid}"
        f"&scope=bot%20applications.commands&permissions={MINIMAL_BOT_PERMS}"
        f"&guild_id={guild_id}&disable_guild_select=false"
    )
    print(f"MISSING_ACCESS: Bot cannot inspect guild {guild_id}.")
    print(f"MINIMAL_OAUTH2_URL={invite_url}")
    print("PERMISSIONS_INCLUDED=View Channels, Manage Channels, Manage Roles, Manage Webhooks, View Audit Log, Read Message History")
    print("GRANT_VIEW_CHANNEL_TO_BOT_ROLE_ON: Welcome & Rules, Community Forums, Product & Telemetry, Agent Ops (or any private categories).")


def main() -> int:
    parser = argparse.ArgumentParser(description="Inspect-first Discord REST API v10 guild auditor")
    parser.add_argument("--guild-id", required=True, help="Target Discord guild ID")
    parser.add_argument("--bot", choices=sorted(BOT_BWS_KEY_MAP.keys()), default=None, help="Bot alias to load token from BWS")
    parser.add_argument("--bws-project-id", default=DEFAULT_BWS_PROJECT_ID, help="BWS project ID for token lookup")
    parser.add_argument("--owner-id", default=DEFAULT_OWNER_ID, help="Sole owner/private-AI Discord user ID")
    parser.add_argument("--spec-dir", default="discord", help="Directory containing roles.json and channels.json")
    parser.add_argument("--token-file", default=None, help="Path to file containing Discord Bot token")
    parser.add_argument("--target-invite", default="RFBNPK7tXX", help="Invite code to inspect")
    parser.add_argument("--inspect", action="store_true", default=True, help="Read-only inspection (default)")
    parser.add_argument("--apply", action="store_true", help="Apply additive spec changes (requires --confirm-guild-id)")
    parser.add_argument("--confirm-guild-id", default=None, help="Safety latch matching --guild-id for --apply")
    parser.add_argument("--out", default=None, help="Output report path (.json or .md)")
    args = parser.parse_args()

    if args.apply and args.confirm_guild_id != args.guild_id:
        raise SystemExit("ERROR: --apply requires --confirm-guild-id matching --guild-id.")

    token = read_token(args.token_file, bot_alias=args.bot, bws_project_id=args.bws_project_id)
    me_status, me = discord_request("GET", "/users/@me", token)
    client_id = me.get("id") if me_status == 200 and isinstance(me, dict) else None
    bot_user = (
        {"id": me.get("id"), "username": me.get("username"), "discriminator": me.get("discriminator")}
        if me_status == 200 and isinstance(me, dict)
        else None
    )
    if me_status == 401:
        raise SystemExit("ERROR: HTTP 401 Unauthorized — bot token is invalid or revoked.")

    g_status, guild = discord_request("GET", f"/guilds/{args.guild_id}", token)
    if g_status in (403, 404) or (isinstance(guild, dict) and guild.get("code") == 50001):
        print_missing_access_help(args.guild_id, client_id)
        return 2
    if g_status != 200:
        raise SystemExit(f"ERROR: GET /guilds/{args.guild_id} returned HTTP {g_status}: {guild}")

    r_status, roles = discord_request("GET", f"/guilds/{args.guild_id}/roles", token)
    c_status, channels = discord_request("GET", f"/guilds/{args.guild_id}/channels", token)
    if r_status != 200 or c_status != 200:
        print_missing_access_help(args.guild_id, client_id)
        return 2

    w_status, webhooks = discord_request("GET", f"/guilds/{args.guild_id}/webhooks", token)
    i_status, invites = discord_request("GET", f"/guilds/{args.guild_id}/invites", token)
    a_status, automod = discord_request("GET", f"/guilds/{args.guild_id}/auto-moderation/rules", token)

    roles_spec, channels_spec = load_specs(pathlib.Path(args.spec_dir))
    report = build_report(
        guild_id=args.guild_id,
        guild=guild,
        roles=roles,
        channels=channels,
        webhooks_status=w_status,
        webhooks=webhooks,
        invites_status=i_status,
        invites=invites,
        automod_status=a_status,
        automod=automod,
        roles_spec=roles_spec,
        channels_spec=channels_spec,
        target_invite=args.target_invite,
        owner_id=args.owner_id,
        bot_user=bot_user,
    )

    md = render_markdown(report)
    if args.out:
        out_path = pathlib.Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        if out_path.suffix.lower() == ".json":
            out_path.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        else:
            out_path.write_text(md, encoding="utf-8")
        print(f"REPORT_WRITTEN={out_path}")

    print(md)
    if args.apply:
        print("APPLY_NOT_EXECUTED: Additive apply disabled pending explicit operator review of diff report.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
