# Security and privacy

Report vulnerabilities privately to the repository owner; do not post secrets, sensitive examples or exploitation details in public issues.

Career evidence, contacts, personal applications, client/proprietary records and infrastructure credentials are protected. Never paste actual private CKD claims or source material into CI artifacts, Slack notifications, tests or synthetic examples. Use synthetic fixtures only.

Require least privilege for CKD readers; design for denied-by-default access, provenance authorization, tenant isolation, audit trail, secret injection from supported secret stores and explicit retention. No production access is implied.

Current status: security policy documentation only. No verified comprehensive secret scan, branch protection, dependency auditing, access-control implementation or tenant security test. Do not mistake this file for those controls.
