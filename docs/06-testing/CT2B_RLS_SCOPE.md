# CT2-B disposable PostgreSQL RLS acceptance scope

This test uses a GitHub-hosted disposable PostgreSQL 17.5 service and exclusively synthetic CT2 records. It creates non-login non-superuser runtime roles without BYPASSRLS, explicitly grants SELECT, enables FORCE ROW LEVEL SECURITY and checks expected read results under transaction-local settings, unscoped denial, absent write privilege and reset after rollback.

**Important:** the PostgreSQL superuser running the test creates and controls the session-scoped variables. This is an RLS **mechanism demonstration** only, not a secure tenant-identity binding: user-settable custom GUCs can be spoofed by a compromised runtime connection. An untrusted application that can execute arbitrary SQL could change them. Application role privilege separation and a trustworthy tenant/owner binding must be designed and independently tested before real CKD access.

Test acceptance requires actual CI success; until then NOT RUN. No historical CKD migration modified. No deployment, private evidence or production connection.
