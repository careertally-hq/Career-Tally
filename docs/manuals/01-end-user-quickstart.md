# Volume 01: End-User Quickstart

**Audience:** Job seekers and beta testers using the Career Tally web interface.

---

## 1. Sign In & Workspace Sandbox
1. Open your Career Tally web URL (self-hosted or managed).
2. Enter your tenant Bearer access token on the Sign-In screen. Tokens are stored strictly in `sessionStorage` (`career_tally_token`) and cleared on Sign Out or tab close.
3. For a risk-free tour, explore the `/demo` sandbox powered by the synthetic **Jordan Vance** profile (read-only; no real personal data).

## 2. Build Your Evidence Vault
Every tailored resume and cover letter follows **"No Source, No Print"**:
- Add verified roles, dates, metrics, certifications, and recommendation quotes.
- Career Tally selects at most `K <= 4` Evidence Atoms on local models (`ct-private`) or `K <= 6` on frontier models per generation pass.
- Unverified claims are flagged and blocked from export.

## 3. Configure Search Preferences (`/search-preferences`)
Navigate to **Toolkit → Search Preferences** to configure tenant-scoped automated discovery:
- **Work Mode & Location:** Choose `remote`, `hybrid`, or `onsite`. Hybrid/onsite requires a `home_city` or `home_postal_code`.
- **Target Titles & Compensation:** Enter target roles and optional non-negative salary floors.
- **Portals & Watchlist:** Toggle supported job portals and add high-priority company watchlists.
- **Query Preview:** Click preview to inspect dry-run search queries before scheduling discovery runs.

## 4. The 3-Check Human Gate (GR-04)
Career Tally **never** auto-submits job applications (`human_submit_required: true`). Before marking any application submitted, complete all 3 checks:
1. **Evidence Grounding:** Confirm every bullet and metric matches your vault.
2. **Layout & Print Audit:** Verify zero pipe (`|`) artifacts and strict 1-page cover letter bounds.
3. **Explicit Approval:** Toggle human sign-off and submit through the employer portal yourself.

## 5. Community & Discord (`Career-Tally-HQ`)
Need peer critique on a **sanitized** resume or help configuring Search Preferences? Join **Career-Tally-HQ** (`DISCORD_INVITE_URL`, placeholder `https://discord.gg/career-tally-hq`) and see [Discord Blueprint](../../discord/README.md). Strip all PII and never post real tokens or private URLs.

---

Next: [Volume 02: Applications & Packets](./02-end-user-applications-and-packets.md) | [Docs Hub](../README.md)
