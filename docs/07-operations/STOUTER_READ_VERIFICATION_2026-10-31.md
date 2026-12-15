# Stouter integration baseline and proposal

Version 0.1; inspected 2026-10-31, America/New_York. **VERIFIED:** read access and identities below. **PROPOSED:** notification/reconciliation design. **UNKNOWN:** installed GitHub app, granted scopes, posting permissions and active subscriptions. No Slack writes, installation, subscriptions or end-to-end notification tests were performed.

Added on 2026-11-04 from the earlier independent A9 audit. These reads supplement the narrower November 1 session report; they are not a fresh November 4 Slack verification or permission to synchronize. Preserve the current List state and re-read before any separately approved write.

## Verified destinations

The connected Stouter account identifies workspace `T0CDT3KV5EG`. Live search and direct history reads verified these public, unarchived workspace channels:

| Purpose | Exact channel | ID |
|---|---|---|
| PMO | [career-tally-pmo](https://stoutertech.slack.com/archives/C0CDXFZ48JY) | C0CDXFZ48JY |
| Engineering | [career-tally-development](https://stoutertech.slack.com/archives/C0CDS5PJDM4) | C0CDS5PJDM4 |
| QA | [career-tally-qa](https://stoutertech.slack.com/archives/C0CDTUMLUFL) | C0CDTUMLUFL |
| Revisions | [career-tally-revision-updates](https://stoutertech.slack.com/archives/C0CDVMXEF09) | C0CDVMXEF09 |

Live reads also verified [Product Backlog F0CDNTG56ER](https://stoutertech.slack.com/lists/T0CDT3KV5EG/F0CDNTG56ER), [RAID F0CDCQXRE0P](https://stoutertech.slack.com/lists/T0CDT3KV5EG/F0CDCQXRE0P), and [Decisions F0CENHMF6TS](https://stoutertech.slack.com/lists/T0CDT3KV5EG/F0CENHMF6TS). Their existence does not establish approval of a sprint or historical baseline. Channel tabs/pinning remain unverified.

The [PMO Command Center](https://stoutertech.slack.com/docs/T0CDT3KV5EG/F0CDS556U6A), [draft operations runbook](https://stoutertech.slack.com/docs/T0CDT3KV5EG/F0CENH3F48Y), and [revision standard](https://stoutertech.slack.com/archives/C0CDVMXEF09/p1793469472746739) were read. They distinguish source-backed draft intake from commitments, and merged/tested/approved/released/deployed states. Existing notices describe integration as deferred; notices do not verify installed-app configuration. This document does not supersede CKD governance or those records.

## Proposed event handling

Allowlist immutable GitHub repository IDs `1441239513` (`Nubbz1992/Career-Tally`) and `1305072293` (`Nubbz1992/Career-Intelligence-Platform`), verified by the lead repository audit. Reverify repository identity and Work ID-to-List-record mapping before activation. Do not infer association from names alone.

| Event | Destination and filter |
|---|---|
| PR lifecycle and reviews | Development; one thread per repository/PR, sanitized status and links |
| Terminal CI result | QA; exact head SHA and run attempt, failure/recovery transitions, collapse repeated identical passes |
| Acceptance/release readiness | Revisions; separately approved summary with evidence, tested revision and remaining gates |
| Material blocker/decision | PMO; exact decision needed, without inferred owners/dates/commitments |
| Security finding | No default Slack destination; retain in authorized private security workflow |

All four channels are public within Stouter. Never post protected CKD records, credentials, logs, diffs, attachments, proprietary source content or sensitive infrastructure details. Review even titles for sensitive content. Use sanitized metadata and disable link unfurling for private sources. Verify destination audience before any publication.

Required metadata: repository ID, work ID, item/event ID, source URL, action, immutable SHA where relevant, event/verification time, check/review result, approval reference and explicit release/deployment state. Missing metadata or mapping enters reconciliation-needed state; do not guess.

Deduplicate durably by provider/delivery ID and semantic key `(repository_id, object_id, event_type, action, head_sha, run_attempt_or_review_id, destination)`. Store hashes and minimal audit metadata, not sensitive raw payloads. Track received, validated, pending-approval, publishing, confirmed, failed and reconciliation-needed states. Confirm publication only from a successful receipt. After ambiguous timeout, inspect the correlation marker before retrying; never blindly send twice. Use bounded backoff for transient failures, and halt a route on permission failures.

For stale/out-of-order events, re-read authoritative GitHub state; do not regress status or apply an old-head review to a new head. A merged PR is not deployed. Skipped/cancelled checks are not passes. A passing check is not acceptance or release approval.

PMO reconciliation is read-only by default: produce proposed field differences keyed by Work ID and List record ID. Require separate approval before any mutation, re-read for conflicts immediately before approved changes, and retain confirmation/failure evidence. Never auto-close items, infer acceptance from merge, assign owners, or set dates/sprints.

## Setup and approval gates

1. Read existing Stouter installed-app configuration: publisher, scopes, authorized repositories, channel membership and subscriptions. Capture actual settings; no changes are authorized by this document.
2. Choose native GitHub notifications or an approved custom bridge. Native notifications alone do not implement this PMO approval/reconciliation contract. Prepare exact repositories, events, destinations, sanitized samples, retention and rollback.
3. Present the actual requested permissions from the chosen integration, any webhook endpoint and event subscriptions for Dillon's explicit approval. Existing connector access does not grant installation or scope approval.
4. Obtain separate approval for installation if needed, scopes/webhooks/subscriptions, permitted Slack publications and PMO mutations. Configure only approved items.
5. With approval, test synthetic events for routing, duplicate delivery, stale head, cancelled/failed CI, missing mapping, redaction, denied permission, ambiguous timeout, merged-but-not-deployed and acceptance-not-proven. These tests have **NOT RUN**.
6. Capture receipts and independent review before claiming operational readiness. Rollback disables approved subscriptions/bridge, preserves audit/dedup state, inspects pending reconciliation and requests permission before revoking access or deleting anything. See the [current checkpoint](../09-recovery-and-migration/EXECUTION_CHECKPOINT_2026-11-04.md).
