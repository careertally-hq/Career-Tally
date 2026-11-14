# Executed local validation

Independent reviewer /root/validation executed 30 semantic/CLI/backup tests against this exact source and schema on Python 3.14.7 and SQLite 3.50.4: 30 PASS, 0 failures/errors. The receipt records source hashes. Tests use synthetic data only; no global dependencies were installed. Other Python versions and deployed services were not tested.

The first run had29passing tests plus one test-fixture cleanup error caused by an unclosed test SQLite connection on Windows. The test connection was explicitly closed and the unchanged application was rerun successfully. The earlier receipt remains in the surrounding packet's validation history.

From the project directory, rerun with a private output location:

```powershell
$testOut = Join-Path $env:LOCALAPPDATA 'CareerTallyRecovery\clean_slate_validation'
python tests/test_foundation.py --project-root . --output-dir $testOut
```

Coverage includes actual CLI flow, original raw-line/source hashes, source metadata nulls, role attribution, source variants/replay, late-error and changed-input atomic rollback, test-hook interruption, actual forced process termination during an open import transaction, integrity/retry, scoped references, private artifact eligibility/immutable bytes/review/policy invalidation and SQLite backup/reopen comparisons.

These are local trusted-operator tests. No HTTP authentication, adversarial filesystem-owner isolation, PostgreSQL compatibility, native PorterDojo import/activation, career fact authentication, production deployment or coordinated object/key restoration is established. Private-export guard decisions apply at local transaction time; downstream copies are outside this implementation.

