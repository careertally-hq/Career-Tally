# Proposed authorization decision model

The validator in packages/contracts/validate-claim.mjs performs conservative synthetic field checks; it is not authentication, authorization or evidence verification.

For production: establish authenticated subject and tenant ownership; purpose-scoped authorization; CKD policy and claim provenance; complete source and contradiction links; revocation freshness; response redaction; exact artifact/manifest hash; and separate human release approval. Deny if any component is missing or unknown. Log minimally without claim text. Do not rely on caller-supplied `authorized` or `humanOutputApproved` booleans in a live service; an authoritative policy engine must supply signed/verifiable decisions.
