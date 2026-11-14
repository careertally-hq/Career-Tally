-- B1: versioned migration ledger plus the private_export_events immutability triggers.
-- No BEGIN/COMMIT here: core.py applies each migration and its ledger row in one transaction.
CREATE TABLE schema_migrations(id TEXT PRIMARY KEY, sha256 TEXT NOT NULL CHECK(length(sha256)=64), applied_at TEXT NOT NULL);
CREATE TRIGGER append_only_migration_ledger_update BEFORE UPDATE ON schema_migrations BEGIN SELECT RAISE(ABORT,'APPEND_ONLY_MIGRATION_LEDGER'); END;
CREATE TRIGGER append_only_migration_ledger_delete BEFORE DELETE ON schema_migrations BEGIN SELECT RAISE(ABORT,'APPEND_ONLY_MIGRATION_LEDGER'); END;
CREATE TRIGGER immutable_private_export_event_update BEFORE UPDATE ON private_export_events BEGIN SELECT RAISE(ABORT,'IMMUTABLE_PRIVATE_EXPORT_EVENT'); END;
CREATE TRIGGER immutable_private_export_event_delete BEFORE DELETE ON private_export_events BEGIN SELECT RAISE(ABORT,'IMMUTABLE_PRIVATE_EXPORT_EVENT'); END;
