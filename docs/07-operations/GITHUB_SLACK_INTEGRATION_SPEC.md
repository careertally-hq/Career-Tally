# GitHub → Stouter Slack integration specification — PROPOSED

Workspace ID T0CDT3KV5EG. Channels previously read: PMO C0CDXFZ48JY; development C0CDS5PJDM4; QA C0CDTUMLUFL; revisions C0CDVMXEF09. PMO List identifiers provided in task require separate read verification.

## Mapping
- Issue opened/updated: development; PMO only if blocking or decision required.
- PR opened/edited: revisions; link issue and change ID.
- Review requested/decision: QA; do not infer owner approval.
- CI conclusion: QA; failed/security-sensitive findings restricted to authorized parties.
- Release readiness: PMO; only after A10 review.
- Deployment: **never infer from merge**; require verified deployment event, scope and acceptance.

## Event contract
Maintain event ID, repo ID, issue/PR number, source SHA, event type, state transition, timestamp, approved destination, redaction level and reconciliation status. Deduplicate by (provider, delivery ID, event action, revision). Persist delivery state and retry safely; reconcile event ledger against PMO records with explicit human approval for consequential mutations.

Never sync claims, customer information, raw CI logs, secrets, approval tokens or private CKD content. Limit notification volume via grouping, severity thresholds and opt-in routes.

**Integration state:** NOT INSTALLED / NOT TESTED. No permissions, subscriptions, Slack messages or PMO List edits approved.
