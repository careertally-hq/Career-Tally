# Security and privacy

Report vulnerabilities privately to the repository owner; do not post secrets, sensitive examples or exploitation details in public issues.

Career evidence, contacts, personal applications, client/proprietary records and infrastructure credentials are protected. Never paste actual private CKD claims or source material into CI artifacts, Slack notifications, tests or synthetic examples. Use synthetic fixtures only.

Require least privilege for CKD readers; design for denied-by-default access, provenance authorization, tenant isolation, audit trail, secret injection from supported secret stores and explicit retention. No production access is implied.

Current status (2026-11-04): the draft CT4 tree contains synthetic authorization tests and disposable PostgreSQL security tests, with hosted success at `5470650e50ede355688a0e5d4d45a094b97bd43b`. These do not establish production authentication, deployed tenant isolation, private CKD access or a comprehensive secret/dependency audit. Main branch listings still report unprotected; complete administration configuration remains unverified. See [the current checkpoint](docs/09-recovery-and-migration/EXECUTION_CHECKPOINT_2026-11-04.md). This factual status update does not adopt or amend canonical CKD governance.
