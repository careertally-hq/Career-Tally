BEGIN IMMEDIATE;
CREATE TABLE app_metadata(app_id TEXT PRIMARY KEY, schema_version TEXT NOT NULL, schema_sha256 TEXT NOT NULL);
CREATE TABLE projects(tenant_id TEXT NOT NULL,project_id TEXT NOT NULL,name TEXT NOT NULL,PRIMARY KEY(tenant_id,project_id));
CREATE TABLE source_versions(
 import_seq INTEGER PRIMARY KEY AUTOINCREMENT, tenant_id TEXT NOT NULL, project_id TEXT NOT NULL,
 source_key TEXT NOT NULL,version_sha256 TEXT NOT NULL CHECK(length(version_sha256)=64),content_sha256 TEXT NOT NULL CHECK(length(content_sha256)=64),
 content TEXT NOT NULL,payload_json TEXT NOT NULL,source_role TEXT NOT NULL CHECK(source_role IN ('user','assistant','document','tool','unknown')),
 source_uri TEXT,source_observed_at TEXT,ingested_at TEXT NOT NULL,
 UNIQUE(tenant_id,project_id,source_key,version_sha256),FOREIGN KEY(tenant_id,project_id) REFERENCES projects);
CREATE TABLE source_ingest_events(
 tenant_id TEXT NOT NULL,project_id TEXT NOT NULL,input_sha256 TEXT NOT NULL,line_1based INTEGER NOT NULL CHECK(line_1based>0),raw_record BLOB NOT NULL,
 source_key TEXT NOT NULL,version_sha256 TEXT NOT NULL,PRIMARY KEY(tenant_id,project_id,input_sha256,line_1based),
 FOREIGN KEY(tenant_id,project_id,source_key,version_sha256) REFERENCES source_versions(tenant_id,project_id,source_key,version_sha256));
CREATE TABLE claims(
 tenant_id TEXT NOT NULL,project_id TEXT NOT NULL,claim_id TEXT NOT NULL,source_key TEXT NOT NULL,source_version_sha256 TEXT NOT NULL,claim_text TEXT NOT NULL,
 attribution TEXT NOT NULL CHECK(attribution IN ('USER_REPORTED','ASSISTANT_ASSERTION','DOCUMENT_REPORTED','TOOL_REPORTED','UNKNOWN')),
 canonical_promoted INTEGER NOT NULL DEFAULT 0 CHECK(canonical_promoted=0),
 PRIMARY KEY(tenant_id,project_id,claim_id),FOREIGN KEY(tenant_id,project_id,source_key,source_version_sha256) REFERENCES source_versions(tenant_id,project_id,source_key,version_sha256));
CREATE TABLE review_decisions(
 review_seq INTEGER PRIMARY KEY AUTOINCREMENT,tenant_id TEXT NOT NULL,project_id TEXT NOT NULL,claim_id TEXT NOT NULL,
 decision TEXT NOT NULL CHECK(decision IN ('eligible_for_private_draft','restricted','rejected')),
 actor_label TEXT NOT NULL,rationale TEXT NOT NULL,recorded_at TEXT NOT NULL,
 FOREIGN KEY(tenant_id,project_id,claim_id) REFERENCES claims);
CREATE TABLE artifacts(
 tenant_id TEXT NOT NULL,project_id TEXT NOT NULL,artifact_id TEXT NOT NULL,content TEXT NOT NULL,
 content_sha256 TEXT NOT NULL CHECK(length(content_sha256)=64),snapshot_json TEXT NOT NULL,snapshot_sha256 TEXT NOT NULL CHECK(length(snapshot_sha256)=64),policy_sha256 TEXT NOT NULL CHECK(length(policy_sha256)=64),
 PRIMARY KEY(tenant_id,project_id,artifact_id),FOREIGN KEY(tenant_id,project_id) REFERENCES projects);
CREATE TABLE artifact_reviews(
 tenant_id TEXT NOT NULL,project_id TEXT NOT NULL,artifact_id TEXT NOT NULL,content_sha256 TEXT NOT NULL,snapshot_sha256 TEXT NOT NULL,policy_sha256 TEXT NOT NULL,
 actor_label TEXT NOT NULL,recorded_at TEXT NOT NULL,PRIMARY KEY(tenant_id,project_id,artifact_id),FOREIGN KEY(tenant_id,project_id,artifact_id) REFERENCES artifacts);
CREATE TABLE private_export_events(event_seq INTEGER PRIMARY KEY AUTOINCREMENT,tenant_id TEXT NOT NULL,project_id TEXT NOT NULL,artifact_id TEXT NOT NULL,content_sha256 TEXT NOT NULL,recorded_at TEXT NOT NULL,FOREIGN KEY(tenant_id,project_id,artifact_id) REFERENCES artifacts);
CREATE TRIGGER immutable_sources_update BEFORE UPDATE ON source_versions BEGIN SELECT RAISE(ABORT,'IMMUTABLE_SOURCE_VERSION'); END;
CREATE TRIGGER immutable_sources_delete BEFORE DELETE ON source_versions BEGIN SELECT RAISE(ABORT,'IMMUTABLE_SOURCE_VERSION'); END;
CREATE TRIGGER immutable_claim_update BEFORE UPDATE ON claims BEGIN SELECT RAISE(ABORT,'IMMUTABLE_CLAIM'); END;
CREATE TRIGGER immutable_claim_delete BEFORE DELETE ON claims BEGIN SELECT RAISE(ABORT,'IMMUTABLE_CLAIM'); END;
CREATE TRIGGER immutable_decision_update BEFORE UPDATE ON review_decisions BEGIN SELECT RAISE(ABORT,'APPEND_ONLY_REVIEW'); END;
CREATE TRIGGER immutable_decision_delete BEFORE DELETE ON review_decisions BEGIN SELECT RAISE(ABORT,'APPEND_ONLY_REVIEW'); END;
CREATE TRIGGER immutable_artifact_update BEFORE UPDATE ON artifacts BEGIN SELECT RAISE(ABORT,'IMMUTABLE_ARTIFACT'); END;
CREATE TRIGGER immutable_artifact_delete BEFORE DELETE ON artifacts BEGIN SELECT RAISE(ABORT,'IMMUTABLE_ARTIFACT'); END;
CREATE TRIGGER immutable_review_update BEFORE UPDATE ON artifact_reviews BEGIN SELECT RAISE(ABORT,'IMMUTABLE_ARTIFACT_REVIEW'); END;
CREATE TRIGGER immutable_review_delete BEFORE DELETE ON artifact_reviews BEGIN SELECT RAISE(ABORT,'IMMUTABLE_ARTIFACT_REVIEW'); END;
COMMIT;
