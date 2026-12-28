#!/usr/bin/env python3
"""Strict offline --dry-run Discord spec reconciler (ZERO live API calls).

Compares discord/roles.json and discord/channels.json against a saved
Markdown audit snapshot (e.g. audit_career_tally_hq_post.md).
"""
from __future__ import annotations

import argparse
import json
import pathlib
import re
import sys


def parse_snapshot(md_text: str) -> dict[str, set[str] | str]:
    roles: set[str] = set()
    categories: set[str] = set()
    channels: set[str] = set()
    mfa = "unknown"
    verify = "unknown"

    m_mfa = re.search(r"2FA / MFA Level:\*\*\s*`(\d+)`", md_text)
    if m_mfa:
        mfa = m_mfa.group(1)
    m_ver = re.search(r"Verification Level:\*\*\s*`(\d+)`", md_text)
    if m_ver:
        verify = m_ver.group(1)

    in_roles = False
    in_channels = False
    for line in md_text.splitlines():
        if line.startswith("## Full Role Hierarchy"):
            in_roles, in_channels = True, False
            continue
        if line.startswith("## Live Channel Inventory"):
            in_roles, in_channels = False, True
            continue
        if line.startswith("## "):
            in_roles = in_channels = False
            continue

        if in_roles and line.startswith("|") and not line.startswith(("| Pos", "| ---")):
            parts = [p.strip() for p in line.strip("|").split("|")]
            if len(parts) >= 2:
                rname = parts[1].strip("`")
                if rname and rname != "@everyone":
                    roles.add(rname)
        elif in_channels and line.startswith("|") and not line.startswith(("| Channel", "| ---")):
            parts = [p.strip() for p in line.strip("|").split("|")]
            if len(parts) >= 2:
                cname = re.sub(r"\s*\(`\d+`\)$", "", parts[0]).strip("`")
                ctype = parts[1].strip("`")
                if ctype == "category":
                    categories.add(cname)
                else:
                    channels.add(cname)

    return {
        "mfa_level": mfa,
        "verification_level": verify,
        "roles": roles,
        "categories": categories,
        "channels": channels,
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Offline --dry-run Discord spec reconciler (no network calls)")
    parser.add_argument("--spec-dir", default="discord", help="Directory containing roles.json and channels.json")
    parser.add_argument("--snapshot", required=True, help="Path to saved audit Markdown snapshot")
    parser.add_argument("--dry-run", action="store_true", default=True, help="Dry-run only (enforced)")
    args = parser.parse_args()

    spec_dir = pathlib.Path(args.spec_dir)
    snap_path = pathlib.Path(args.snapshot)
    if not snap_path.exists():
        raise SystemExit(f"ERROR: Snapshot not found: {snap_path}")

    roles_spec = json.loads((spec_dir / "roles.json").read_text(encoding="utf-8"))
    chans_spec = json.loads((spec_dir / "channels.json").read_text(encoding="utf-8"))
    snap = parse_snapshot(snap_path.read_text(encoding="utf-8"))

    spec_roles = {r["name"] for r in roles_spec.get("roles", [])}
    spec_cats = {c["name"] for c in chans_spec.get("categories", [])}
    spec_chans = {ch["name"] for c in chans_spec.get("categories", []) for ch in c.get("channels", [])}

    live_roles = snap["roles"]
    live_cats = snap["categories"]
    live_chans = snap["channels"]

    print("MODE=OFFLINE_DRY_RUN (zero live Discord POST/PATCH/DELETE calls)")
    print(f"SECURITY_GATES: mfa_level={snap['mfa_level']} (target=1) verification_level={snap['verification_level']} (target>=2)")
    print("PENDING_MANUAL: Refresh PorterDojo /mnt/cache/appdata/career/secrets/discord_bot_token (HTTP 401 on live pull)")
    print(f"ROLES_MATCHED={len(spec_roles & live_roles)} MISSING={sorted(spec_roles - live_roles)} EXTRA={sorted(live_roles - spec_roles)}")
    print(f"CATS_MATCHED={len(spec_cats & live_cats)} MISSING={sorted(spec_cats - live_cats)} EXTRA={sorted(live_cats - spec_cats)}")
    print(f"CHANS_MATCHED={len(spec_chans & live_chans)} MISSING={sorted(spec_chans - live_chans)} EXTRA={sorted(live_chans - spec_chans)}")
    if "Contributor" in (live_roles - spec_roles) and "Contributor / Dev" in (spec_roles - live_roles):
        print("NAME_CHOICE_REQUIRED: Contributor (snapshot) vs Contributor / Dev (spec)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
