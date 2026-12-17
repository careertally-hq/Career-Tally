# CT4 synthetic HTTP-style service foundation — checkpoint

**Date:** 2026-11-01. **Verdict:** CONDITIONAL — non-networked handler verified; persistent HTTP service and authenticated API remain outstanding.

## Work performed
- Added `packages/service/ct4-http.mjs`: in-process request handler for GET /v1/claims/:id, POST /v1/artifacts/draft, POST /v1/artifacts/approve, and GET /v1/artifacts/:id/approval.
- Added `tests/ct4-http.test.mjs`: synthetic unknown principal, cross-tenant, caller identity spoofing, artifact hash determinism, restrictive claims, exact hash check, cross-tenant approval, unknown routes.
- Existing in-memory session, claim, draft and approval maps are fixture-driven. **No real HTTP listener, no production auth, and no durable persistent database**. Approval is a simulated record; do not equate it with a candidate's or Project Lead's actual approval.

## Exact evidence
- Tested commit `47ba2a751fd629dd6ba00e6141d9646dd227aef4`.
- CT4 workflow [41350327219](https://github.com/Nubbz1992/Career-Tally/actions/runs/41350327219): SUCCESS.
- Synthetic security [41350327312](https://github.com/Nubbz1992/Career-Tally/actions/runs/41350327312): SUCCESS.
- CKD contract [41350327220](https://github.com/Nubbz1992/Career-Tally/actions/runs/41350327220): SUCCESS.
- Docs [41350327322](https://github.com/Nubbz1992/Career-Tally/actions/runs/41350327322): SUCCESS.
- PostgreSQL and CT3 workflows triggered; check their current conclusions separately.

## Technical limitations / risks
1. Session token and principal stored in an in-memory fixture map; not externally validated or expiring.
2. Claim scope only compares synthetic principal and claim owner/tenant values; no CKD schema adapter.
3. Hash matches serialized in-process object, not final document bytes or signed immutable evidence snapshot.
4. Approval records persist only for the lifetime of the handler object, and no human identity verification exists.
5. No real HTTP parsing, body-size limit at transport layer, rate limiting, CSRF, persistent audit, role system, migration, or network threat testing.
6. Drafting from caller-supplied text does not prove source grounding, allowed wording, contradiction checks or prompt-injection safety.
7. No QA by a separate agent/human.

## Required next CT4 work
- Ratify exact CT3 runtime/identity and storage technology choices.
- Implement a real networked API strictly in isolated synthetic tests, with server-side authentication simulation and negative input/transport tests.
- Add disposable PostgreSQL schema for session/approval records, non-owner runtime roles and revocation tests.
- Compute and validate final rendered artifact bytes, claim manifest and snapshot from trusted source.
- Complete independent security review before private CKD connection.

No merge, deployment, actual CKD access, self-hosted runtime changes or Slack publication.
