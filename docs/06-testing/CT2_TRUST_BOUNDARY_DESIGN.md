# CT2 trusted-boundary demonstration — PROPOSED

The new in-memory fixture-based boundary accepts a minimal request (synthetic session token, claim identifier, purpose, artifact digest); retrieves subject, claim, and approval from closed-over in-memory fixtures; and calls the existing policy evaluator. Caller-supplied subject, claim, policy and approval fields are ignored.

This demonstrates a safer separation than the earlier caller-provided authorization booleans. **It does not authenticate a real user**: the session fixture is not a credential issuer; an actual stolen/guessed fixture token may be accepted. No tenant-scoped SQL query, row-level security, server-side identity provider, cryptographic record integrity, revoked-session lifetime, policy version archive, source contradiction check or artifact-byte review exists.

Security and privacy acceptance remain CONDITIONAL; this is NOT deployable CKD authorization. Preserve CT1 governance and ADR approval debts; no real CKD evidence or live system connected. Run node --test tests/trusted-boundary.test.mjs and validate GitHub Actions status before awarding PASS.
