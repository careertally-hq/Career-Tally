"""Independent stdlib-only tests of the ct-local private-review foundation.

Run: python tests/test_foundation.py --project-root . --output-dir <private-test-output>
Or set CAREER_TALLY_ROOT. Synthetic fixtures only; no live integration or approval.
"""
import argparse,datetime,hashlib,json,os,shutil,sqlite3,subprocess,sys,tempfile,time,unittest
from pathlib import Path
from unittest import mock
sys.dont_write_bytecode=True
ARGS=None;ROOT=None;OUT=None;core=None
def sha(p):
 d=hashlib.sha256()
 with Path(p).open('rb') as f:
  for b in iter(lambda:f.read(1048576),b''):d.update(b)
 return d.hexdigest()
def extended(p):
 p=Path(p).resolve()
 return Path('\\\\?\\'+str(p)) if os.name=='nt' and not str(p).startswith('\\\\?\\') else p
class FoundationTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory(prefix='ctt-',dir=OUT);self.p=extended(self.tmp.name);self.db=self.p/'x.sqlite';core.initialize(self.db);core.project(self.db,'T1','P','Synthetic one');core.project(self.db,'T2','P','Synthetic two')
 def tearDown(self):self.tmp.cleanup()
 def rows(self,table):
  with core.db(self.db) as c:return [dict(x) for x in c.execute('SELECT * FROM '+table)]
 def sourcefile(self,rows=None,name='in.jsonl',raw=None):
  p=self.p/name;p.write_bytes(raw if raw is not None else b''.join(json.dumps(x,ensure_ascii=False).encode()+b'\n' for x in (rows or [dict(source_key='S',content='SYNTHETIC contribution',role='user',source_uri=None,observed_at=None)])));return p
 def seed_claim(self,cid='C',key='S',role='user',claim_text='SYNTHETIC contribution'):
  f=self.sourcefile([dict(source_key=key,content='SYNTHETIC source '+key,role=role)]);core.import_sources(self.db,'T1','P',f);s=next(x for x in core.source_versions(self.db,'T1','P') if x['source_key']==key);core.add_claim(self.db,'T1','P',cid,key,s['version_sha256'],claim_text);return s
 def reviewed_artifact(self):
  self.seed_claim();core.review_claim(self.db,'T1','P','C','eligible_for_private_draft','SYNTHETIC_OPERATOR','Private readability only');core.create_artifact(self.db,'T1','P','A',['C']);core.review_artifact(self.db,'T1','P','A','SYNTHETIC_OPERATOR')
 def test_owned_database_guard_preserves_arbitrary_database(self):
  p=self.p/'other.sqlite';c=sqlite3.connect(p);c.execute('CREATE TABLE unrelated(x)');c.execute('INSERT INTO unrelated VALUES(7)');c.commit();c.close();before=sha(p)
  for f in [lambda:core.initialize(p),lambda:core.project(p,'T','P','bad'),lambda:core.source_versions(p,'T','P')]:
   with self.assertRaisesRegex(ValueError,'NOT_OWNED_CAREER_TALLY_DATABASE'):f()
  self.assertEqual(before,sha(p))
 def test_migration_hash_identity_guard(self):
  c=sqlite3.connect(self.db)
  try:c.execute("UPDATE app_metadata SET schema_sha256=?",('0'*64,));c.commit()
  finally:c.close()
  with self.assertRaisesRegex(ValueError,'DATABASE_IDENTITY_OR_MIGRATION_HASH_MISMATCH'):core.source_versions(self.db,'T1','P')
 def test_initialization_replay_preserves_database(self):
  before=sha(self.db);self.assertEqual(core.initialize(self.db)['status'],'ALREADY_INITIALIZED');self.assertEqual(before,sha(self.db))
 def test_project_foreign_key_and_scoped_reads(self):
  f=self.sourcefile();core.import_sources(self.db,'T1','P',f);self.assertEqual(core.source_versions(self.db,'T2','P'),[])
  with self.assertRaisesRegex(ValueError,'UNKNOWN_PROJECT_SCOPE'):core.import_sources(self.db,'T1','missing',f)
  with core.write(self.db) as c:
   with self.assertRaises(sqlite3.IntegrityError):c.execute("INSERT INTO source_versions(tenant_id,project_id,source_key,version_sha256,content_sha256,content,payload_json,source_role,ingested_at) VALUES('T9','P','X',?,?,?,?,'unknown','synthetic')",('a'*64,'b'*64,'SYNTHETIC','{}'))
 def test_stream_raw_line_locators_nulls_and_input_hash(self):
  x=dict(source_key='S',content='SYNTHETIC \u2603',role='user',source_uri=None,observed_at=None);raw=b'\n'+json.dumps(x,ensure_ascii=False).encode()+b'\r\n\n';f=self.sourcefile(raw=raw);r=core.import_sources(self.db,'T1','P',f)
  self.assertEqual(r['input_sha256'],hashlib.sha256(raw).hexdigest());self.assertEqual(r['records_scanned'],1);e=self.rows('source_ingest_events')[0];self.assertEqual(e['line_1based'],2);self.assertEqual(e['raw_record'],raw.splitlines(keepends=True)[1]);s=self.rows('source_versions')[0];self.assertIsNone(s['source_uri']);self.assertIsNone(s['source_observed_at']);self.assertEqual(json.loads(s['payload_json']),x)
 def test_all_source_roles_remain_attributed_and_unpromoted(self):
  for i,(role,attribution) in enumerate([('user','USER_REPORTED'),('assistant','ASSISTANT_ASSERTION'),('document','DOCUMENT_REPORTED'),('tool','TOOL_REPORTED'),('unknown','UNKNOWN')]):
   self.seed_claim('C'+str(i),'S'+str(i),role);r=self.rows('claims')[-1];self.assertEqual(r['attribution'],attribution);self.assertEqual(r['canonical_promoted'],0)
  r=core.review_claim(self.db,'T1','P','C1','eligible_for_private_draft','SYNTHETIC_LABEL','Private only');self.assertIn('NOT_AUTHENTICATED',r['actor_identity']);self.assertEqual(self.rows('claims')[1]['attribution'],'ASSISTANT_ASSERTION')
 def test_idempotent_replay_and_distinct_capture_events(self):
  f=self.sourcefile();a=core.import_sources(self.db,'T1','P',f);b=core.import_sources(self.db,'T1','P',f);self.assertEqual((a['new_source_versions'],b['new_source_versions']),(1,0));self.assertEqual(len(self.rows('source_ingest_events')),1)
  f2=self.sourcefile(name='other.jsonl',raw=f.read_bytes()+b'\n');c=core.import_sources(self.db,'T1','P',f2);self.assertEqual(c['new_source_versions'],0);self.assertEqual(len(self.rows('source_ingest_events')),2);self.assertEqual(len(self.rows('source_versions')),1)
 def test_content_and_metadata_variants_keep_one_source_key(self):
  f=self.sourcefile([dict(source_key='S',content='SYNTHETIC',role='user')]);core.import_sources(self.db,'T1','P',f);f=self.sourcefile([dict(source_key='S',content='SYNTHETIC',role='user',source_uri=None)]);core.import_sources(self.db,'T1','P',f);f=self.sourcefile([dict(source_key='S',content='SYNTHETIC changed',role='user')]);core.import_sources(self.db,'T1','P',f);s=self.rows('source_versions');self.assertEqual(len(s),3);self.assertEqual(len({x['version_sha256'] for x in s}),3);self.assertEqual(s[0]['content_sha256'],s[1]['content_sha256']);self.assertNotEqual(s[0]['content_sha256'],s[2]['content_sha256'])
 def test_expected_input_hash_tamper_rejected_before_write(self):
  f=self.sourcefile()
  with self.assertRaisesRegex(ValueError,'INPUT_HASH_MISMATCH'):core.import_sources(self.db,'T1','P',f,'0'*64)
  self.assertEqual(self.rows('source_versions'),[]);self.assertEqual(self.rows('source_ingest_events'),[])
 def test_late_malformed_record_rolls_back_whole_import(self):
  f=self.sourcefile(raw=json.dumps(dict(source_key='S',content='SYNTHETIC')).encode()+b'\n{not-json\n')
  with self.assertRaises(json.JSONDecodeError):core.import_sources(self.db,'T1','P',f)
  self.assertEqual(self.rows('source_versions'),[]);self.assertEqual(self.rows('source_ingest_events'),[])
 def test_exception_interruption_rolls_back_then_resumes(self):
  f=self.sourcefile([dict(source_key='S1',content='SYNTHETIC1'),dict(source_key='S2',content='SYNTHETIC2')])
  with self.assertRaises(InterruptedError):core.import_sources(self.db,'T1','P',f,interrupt_after=1)
  self.assertEqual(self.rows('source_versions'),[]);self.assertEqual(self.rows('source_ingest_events'),[]);r=core.import_sources(self.db,'T1','P',f);self.assertEqual(r['new_source_versions'],2)
 def test_actual_process_kill_during_import_rolls_back_then_resumes(self):
  f=self.sourcefile([dict(source_key='S1',content='SYNTHETIC1'),dict(source_key='S2',content='SYNTHETIC2')]);marker=self.p/'ready';script=self.p/'kill_probe.py'
  script.write_text("import sys,time\nfrom pathlib import Path\nfrom career_tally import core\noriginal=core.text\ncount=0\ndef pause(x,label):\n global count\n if label=='SOURCE_KEY':\n  count+=1\n  if count==2:\n   Path(sys.argv[3]).write_text('FIRST_RECORD_UNCOMMITTED',encoding='utf8')\n   time.sleep(30)\n return original(x,label)\ncore.text=pause\ncore.import_sources(sys.argv[1],'T1','P',sys.argv[2])\n",encoding='utf-8')
  env=dict(os.environ,PYTHONPATH=str(ROOT/'src'),PYTHONDONTWRITEBYTECODE='1');p=subprocess.Popen([sys.executable,'-X','utf8',str(script),str(self.db),str(f),str(marker)],env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE)
  try:
   until=time.monotonic()+12
   while time.monotonic()<until and not marker.exists() and p.poll() is None:time.sleep(.05)
   self.assertTrue(marker.exists(),'Actual child import must reach second source key after first uncommitted insert');p.kill();p.communicate(timeout=10);self.assertNotEqual(p.returncode,0)
  finally:
   if p.poll() is None:p.kill();p.communicate(timeout=10)
  self.assertEqual(self.rows('source_versions'),[]);self.assertEqual(self.rows('source_ingest_events'),[])
  with core.db(self.db) as c:self.assertEqual(c.execute('PRAGMA integrity_check').fetchone()[0],'ok')
  self.assertEqual(core.import_sources(self.db,'T1','P',f)['new_source_versions'],2)
 def test_cross_scope_claim_and_review_foreign_keys(self):
  s=self.seed_claim()
  with self.assertRaisesRegex(ValueError,'SOURCE_NOT_IN_PROJECT'):core.add_claim(self.db,'T2','P','X','S',s['version_sha256'],'SYNTHETIC')
  with self.assertRaises(sqlite3.IntegrityError):core.review_claim(self.db,'T2','P','C','eligible_for_private_draft','LABEL','Synthetic')
  with self.assertRaisesRegex(ValueError,'CLAIM_NOT_IN_PROJECT'):core.create_artifact(self.db,'T2','P','A',['C'])
 def test_unreviewed_or_restricted_claim_cannot_draft(self):
  self.seed_claim()
  with self.assertRaisesRegex(ValueError,'CLAIM_NOT_ELIGIBLE_FOR_PRIVATE_DRAFT'):core.create_artifact(self.db,'T1','P','A',['C'])
  core.review_claim(self.db,'T1','P','C','restricted','LABEL','Synthetic restriction')
  with self.assertRaisesRegex(ValueError,'CLAIM_NOT_ELIGIBLE_FOR_PRIVATE_DRAFT'):core.create_artifact(self.db,'T1','P','A',['C'])
 def test_exact_private_artifact_requires_local_review(self):
  self.seed_claim();core.review_claim(self.db,'T1','P','C','eligible_for_private_draft','LABEL','Private only');a=core.create_artifact(self.db,'T1','P','A',['C'])
  with self.assertRaisesRegex(ValueError,'LOCAL_ARTIFACT_REVIEW_REQUIRED'):core.private_export(self.db,'T1','P','A')
  r=core.review_artifact(self.db,'T1','P','A','LABEL');self.assertFalse(r['external_use_eligible']);self.assertEqual(r['human_authentication'],'NOT_IMPLEMENTED');x=core.private_export(self.db,'T1','P','A');self.assertFalse(x['external_use_eligible']);self.assertEqual(a['content_sha256'],hashlib.sha256(x['content'].encode()).hexdigest());self.assertIn('External use: INELIGIBLE',x['content']);self.assertEqual(len(self.rows('private_export_events')),1)
 def test_immutable_source_claim_artifact_and_review(self):
  self.reviewed_artifact()
  for table,assignment,expected in [('source_versions',"content='changed'",'IMMUTABLE_SOURCE_VERSION'),('claims',"claim_text='changed'",'IMMUTABLE_CLAIM'),('artifacts',"content='changed'",'IMMUTABLE_ARTIFACT'),('artifact_reviews',"actor_label='changed'",'IMMUTABLE_ARTIFACT_REVIEW'),('review_decisions',"actor_label='changed'",'APPEND_ONLY_REVIEW')]:
   with core.write(self.db) as c:
    with self.assertRaisesRegex(sqlite3.IntegrityError,expected):c.execute('UPDATE '+table+' SET '+assignment)
 def test_changed_review_even_same_decision_invalidates_old_artifact(self):
  self.reviewed_artifact();core.review_claim(self.db,'T1','P','C','eligible_for_private_draft','LABEL','New review version')
  with self.assertRaisesRegex(ValueError,'STALE_OR_CHANGED_ARTIFACT'):core.private_export(self.db,'T1','P','A')
  core.create_artifact(self.db,'T1','P','A2',['C']);core.review_artifact(self.db,'T1','P','A2','LABEL');self.assertFalse(core.private_export(self.db,'T1','P','A2')['external_use_eligible'])
 def test_restriction_blocks_future_private_copy(self):
  self.reviewed_artifact();core.review_claim(self.db,'T1','P','C','restricted','LABEL','Source now restricted')
  with self.assertRaisesRegex(ValueError,'CLAIM_NOT_ELIGIBLE_FOR_PRIVATE_DRAFT'):core.private_export(self.db,'T1','P','A')
  self.assertEqual(self.rows('private_export_events'),[])
 def test_source_supersession_invalidates_future_private_copy(self):
  self.reviewed_artifact();f=self.sourcefile([dict(source_key='S',content='SYNTHETIC revised source',role='user')]);core.import_sources(self.db,'T1','P',f)
  with self.assertRaisesRegex(ValueError,'SOURCE_VERSION_SUPERSEDED'):core.private_export(self.db,'T1','P','A')
  self.assertEqual(len(self.rows('source_versions')),2)
 def test_duplicate_claim_id_and_duplicate_selection_rejected(self):
  s=self.seed_claim()
  with self.assertRaises(sqlite3.IntegrityError):core.add_claim(self.db,'T1','P','C','S',s['version_sha256'],'SYNTHETIC overwrite')
  core.review_claim(self.db,'T1','P','C','eligible_for_private_draft','LABEL','Private only')
  for ids in [[],['C','C']]:
   with self.assertRaisesRegex(ValueError,'EMPTY_OR_DUPLICATE_CLAIM_SELECTION'):core.create_artifact(self.db,'T1','P','A',ids)
  self.assertEqual(len(self.rows('claims')),1)
 def test_artifact_identifier_replay_cannot_overwrite_bytes(self):
  self.reviewed_artifact();before=self.rows('artifacts')[0]
  with self.assertRaises(sqlite3.IntegrityError):core.create_artifact(self.db,'T1','P','A',['C'])
  self.assertEqual(before,self.rows('artifacts')[0])
 def test_source_text_is_data_not_sql(self):
  f=self.sourcefile([dict(source_key="S');DROP TABLE projects;--",content="SYNTHETIC');DROP TABLE claims;--",role='assistant')]);core.import_sources(self.db,'T1','P',f);self.assertEqual(len(self.rows('projects')),2);self.assertEqual(self.rows('claims'),[])
 def test_actual_backup_reopen_compare_and_restore_behavior(self):
  self.reviewed_artifact();dest=self.p/'restored.sqlite';r=core.backup(self.db,dest);core.owned(dest);self.assertEqual(r['sha256'],sha(dest))
  with core.db(dest) as c:
   for table in ['projects','source_versions','source_ingest_events','claims','review_decisions','artifacts','artifact_reviews']:
    self.assertEqual(self.rows(table),[dict(x) for x in c.execute('SELECT * FROM '+table)])
  self.assertFalse(core.private_export(dest,'T1','P','A')['external_use_eligible']);core.review_claim(dest,'T1','P','C','restricted','LABEL','Restored copy restriction')
  with self.assertRaisesRegex(ValueError,'CLAIM_NOT_ELIGIBLE_FOR_PRIVATE_DRAFT'):core.private_export(dest,'T1','P','A')
  self.assertFalse(core.private_export(self.db,'T1','P','A')['external_use_eligible'])
 def test_backup_cannot_overwrite_existing_destination(self):
  p=self.p/'must_preserve.txt';p.write_text('SYNTHETIC MUST PRESERVE',encoding='utf-8');before=sha(p)
  with self.assertRaisesRegex(ValueError,'BACKUP_DESTINATION_MUST_BE_NEW'):core.backup(self.db,p)
  self.assertEqual(before,sha(p))
 def test_dates_reject_empty_naive_and_preserve_offset(self):
  for value in ['', '2026-10-30T12:00:00',123]:
   f=self.sourcefile([dict(source_key='S',content='SYNTHETIC',observed_at=value)])
   with self.assertRaises((ValueError,TypeError)):core.import_sources(self.db,'T1','P',f)
   self.assertEqual(self.rows('source_versions'),[])
  value='2026-10-30T13:01:02-04:00';f=self.sourcefile([dict(source_key='S',content='SYNTHETIC',observed_at=value)]);core.import_sources(self.db,'T1','P',f);self.assertEqual(core.source_versions(self.db,'T1','P')[0]['source_observed_at'],value)
 def test_size_limits_before_unbounded_import(self):
  p=self.p/'large.jsonl'
  with p.open('wb') as f:f.truncate(8*1024*1024+1)
  with self.assertRaisesRegex(ValueError,'LOCAL_IMPORT_SIZE_LIMIT'):core.import_sources(self.db,'T1','P',p)
  p.write_bytes(json.dumps(dict(source_key='S',content='S'*1100000)).encode()+b'\n')
  with self.assertRaisesRegex(ValueError,'LOCAL_RECORD_SIZE_LIMIT'):core.import_sources(self.db,'T1','P',p)
  self.assertEqual(self.rows('source_versions'),[])
 def test_source_changed_between_hash_and_stream_rolls_back(self):
  f=self.sourcefile([dict(source_key='S',content='SYNTHETIC old')]);original=core.file_sha
  def change(p):
   d=original(p)
   if Path(p)==f:f.write_bytes(json.dumps(dict(source_key='S',content='SYNTHETIC new')).encode()+b'\n')
   return d
  with mock.patch.object(core,'file_sha',change):
   with self.assertRaisesRegex(ValueError,'SOURCE_CHANGED_DURING_IMPORT'):core.import_sources(self.db,'T1','P',f)
  self.assertEqual(self.rows('source_versions'),[]);self.assertEqual(self.rows('source_ingest_events'),[])
 def test_changed_policy_invalidates_future_private_copy(self):
  self.reviewed_artifact()
  with mock.patch.object(core,'POLICY_SHA','0'*64):
   with self.assertRaisesRegex(ValueError,'STALE_OR_CHANGED_ARTIFACT'):core.private_export(self.db,'T1','P','A')
 def test_extra_fields_roles_and_external_approval_decisions_rejected(self):
  for x in [dict(source_key='S',content='SYNTHETIC',external_use_eligible=True),dict(source_key='S',content='SYNTHETIC',role='system')]:
   with self.assertRaises(ValueError):core.import_sources(self.db,'T1','P',self.sourcefile([x]))
  self.seed_claim()
  for decision in ['approved','VERIFIED','external_use_eligible']:
   with self.assertRaisesRegex(ValueError,'PRIVATE_REVIEW_DECISION_ONLY'):core.review_claim(self.db,'T1','P','C',decision,'LABEL','Synthetic')
  self.assertTrue(all(x['canonical_promoted']==0 for x in self.rows('claims')))
 def test_actual_cli_end_to_end_and_error_exit(self):
  db=self.p/'cli.sqlite';env=dict(os.environ,PYTHONPATH=str(ROOT/'src'),PYTHONDONTWRITEBYTECODE='1')
  def cli(*args,ok=True):
   r=subprocess.run([sys.executable,'-X','utf8','-m','career_tally','--db',str(db),*map(str,args)],env=env,capture_output=True,text=True,encoding='utf-8',timeout=15)
   if ok:self.assertEqual(r.returncode,0,r.stderr);return json.loads(r.stdout)
   self.assertNotEqual(r.returncode,0);return r
  cli('init');cli('project','T','P','SYNTHETIC CLI');f=self.sourcefile();cli('import-sources','T','P',f,'--expected-sha256',sha(f));s=cli('sources','T','P')[0];cli('claim','T','P','C','S',s['version_sha256'],'SYNTHETIC CLI claim');cli('review-claim','T','P','C','eligible_for_private_draft','LABEL','Private only');cli('draft','T','P','A','C');cli('review-artifact','T','P','A','LABEL');x=cli('private-export','T','P','A');self.assertFalse(x['external_use_eligible']);cli('backup',self.p/'cli_backup.sqlite');bad=cli('import-sources','T','P',f,'--expected-sha256','0'*64,ok=False);self.assertIn('INPUT_HASH_MISMATCH',bad.stderr)
 # ---- B1: migration ledger, WAL/busy_timeout, export-event immutability, project return, receipt fields ----
 MIGRATION_0001_SHA='64ee985f0117b975085944a5838e95dd27d063f75c926e8bd7c426a954615adc'
 def migration_files(self,d=None):return sorted(Path(d or ROOT/'migrations/sqlite').glob('[0-9][0-9][0-9][0-9]_*.sql'))
 def make_v1(self,path):
  """Build a database exactly as clean slate v0.1 initialize() did (schema ct-local/1.0.0, no ledger), plus synthetic rows."""
  m=ROOT/'migrations/sqlite/0001_local_foundation.sql';script=m.read_text(encoding='utf-8').rstrip();c=sqlite3.connect(path)
  try:
   c.execute('PRAGMA foreign_keys=ON');c.executescript(script[:-len('COMMIT;')]);c.execute('INSERT INTO app_metadata VALUES(?,?,?)',('career-tally-local-private-review','ct-local/1.0.0',sha(m)))
   c.execute("INSERT INTO projects VALUES('T1','P','Synthetic v1 project')")
   c.execute("INSERT INTO source_versions(tenant_id,project_id,source_key,version_sha256,content_sha256,content,payload_json,source_role,ingested_at) VALUES('T1','P','SYNTHETIC-V1',?,?,'SYNTHETIC v1 source','{}','user','2026-10-30T00:00:00+00:00')",('a'*64,'b'*64));c.commit()
  finally:c.close()
  return path
 def dump(self,path):
  c=sqlite3.connect(Path(path).resolve().as_uri()+'?mode=ro',uri=True)
  try:return list(c.iterdump())
  finally:c.close()
 def ledger(self,path):
  c=sqlite3.connect(Path(path).resolve().as_uri()+'?mode=ro',uri=True)
  try:return [tuple(r) for r in c.execute('SELECT id,sha256 FROM schema_migrations ORDER BY id')]
  finally:c.close()
 def run_cli(self,db,*args):
  env=dict(os.environ,PYTHONPATH=str(ROOT/'src'),PYTHONDONTWRITEBYTECODE='1')
  return subprocess.run([sys.executable,'-X','utf8','-m','career_tally','--db',str(db),*map(str,args)],env=env,capture_output=True,text=True,encoding='utf-8',timeout=15)
 def test_b1_migration_0001_stays_byte_identical(self):
  self.assertEqual(sha(ROOT/'migrations/sqlite/0001_local_foundation.sql'),self.MIGRATION_0001_SHA)
 def test_b1_fresh_init_records_ledger_for_every_migration(self):
  files=self.migration_files();self.assertGreaterEqual(len(files),2);self.assertEqual(files[0].name,'0001_local_foundation.sql')
  with core.db(self.db) as c:
   cols=[r[1] for r in c.execute('PRAGMA table_info(schema_migrations)')];meta=tuple(c.execute('SELECT app_id,schema_version,schema_sha256 FROM app_metadata').fetchone())
   applied=[r[0] for r in c.execute('SELECT applied_at FROM schema_migrations')]
  self.assertEqual(cols,['id','sha256','applied_at']);self.assertEqual(self.ledger(self.db),[(f.name,sha(f)) for f in files])
  self.assertTrue(all(datetime.datetime.fromisoformat(a).tzinfo is not None for a in applied))
  self.assertEqual(meta,(core.APP,core.SCHEMA_VERSION,self.MIGRATION_0001_SHA));self.assertEqual(core.schema_status(self.db)['state'],'CURRENT')
 def test_b1_legacy_v1_requires_upgrade_before_use(self):
  v1=self.make_v1(self.p/'v1.sqlite');before=sha(v1)
  for f in [lambda:core.source_versions(v1,'T1','P'),lambda:core.project(v1,'T9','P','Synthetic'),lambda:core.initialize(v1),lambda:core.backup(v1,self.p/'plain-backup.sqlite')]:
   with self.assertRaisesRegex(ValueError,'SCHEMA_UPGRADE_REQUIRED'):f()
  s=core.schema_status(v1);self.assertEqual(s['state'],'LEGACY_V1');self.assertEqual(s['pending'],[f.name for f in self.migration_files()[1:]])
  self.assertEqual(before,sha(v1));self.assertFalse((self.p/'plain-backup.sqlite').exists())
 def test_b1_v1_database_upgrades_to_v2_after_backup(self):
  v1=self.make_v1(self.p/'v1.sqlite');old=self.dump(v1);bk=self.p/'pre-upgrade.sqlite';files=self.migration_files()
  r=core.upgrade(v1,bk)
  self.assertEqual(r['status'],'UPGRADED');self.assertEqual(r['applied'],[f.name for f in files[1:]]);self.assertEqual(r['backup']['path'],str(bk));self.assertEqual(r['backup']['sha256'],sha(bk))
  self.assertEqual(self.dump(bk),old);self.assertEqual(core.schema_status(bk)['state'],'LEGACY_V1')
  self.assertEqual(core.schema_status(v1)['state'],'CURRENT');self.assertEqual(self.ledger(v1),[(f.name,sha(f)) for f in files])
  self.assertEqual([x['source_key'] for x in core.source_versions(v1,'T1','P')],['SYNTHETIC-V1'])
  with core.db(v1) as c:self.assertEqual(tuple(c.execute('SELECT app_id,schema_version,schema_sha256 FROM app_metadata').fetchone()),(core.APP,core.SCHEMA_VERSION,self.MIGRATION_0001_SHA))
  core.project(v1,'T2','P','Synthetic after upgrade');self.assertEqual(core.source_versions(v1,'T2','P'),[])
 def test_b1_upgrade_is_idempotent(self):
  v1=self.make_v1(self.p/'v1.sqlite');core.upgrade(v1,self.p/'first.sqlite');after=self.dump(v1);second=self.p/'second.sqlite'
  r=core.upgrade(v1,second);self.assertEqual((r['status'],r['applied'],r['backup']),('ALREADY_CURRENT',[],None))
  self.assertEqual(self.dump(v1),after);self.assertFalse(second.exists())
  r=core.upgrade(self.db,self.p/'fresh.sqlite');self.assertEqual(r['status'],'ALREADY_CURRENT');self.assertFalse((self.p/'fresh.sqlite').exists())
 def test_b1_tampered_migration_refused_without_write(self):
  mdir=self.p/'mig';shutil.copytree(ROOT/'migrations/sqlite',mdir);before=self.dump(self.db);applied=self.migration_files(mdir)
  with mock.patch.object(core,'migrations_dir',lambda:mdir):
   applied[1].write_bytes(applied[1].read_bytes()+b'-- SYNTHETIC tamper\n')
   for f in [lambda:core.source_versions(self.db,'T1','P'),lambda:core.upgrade(self.db,self.p/'t1.sqlite'),lambda:core.schema_status(self.db)]:
    with self.assertRaisesRegex(ValueError,'MIGRATION_HASH_MISMATCH'):f()
   shutil.copyfile(ROOT/'migrations/sqlite'/applied[1].name,applied[1]);applied[0].write_bytes(applied[0].read_bytes()+b'\n')
   with self.assertRaisesRegex(ValueError,'DATABASE_IDENTITY_OR_MIGRATION_HASH_MISMATCH'):core.upgrade(self.db,self.p/'t2.sqlite')
  self.assertFalse((self.p/'t1.sqlite').exists());self.assertFalse((self.p/'t2.sqlite').exists());self.assertEqual(self.dump(self.db),before)
 def test_b1_database_newer_than_code_refused(self):
  with core.write(self.db) as c:c.execute("INSERT INTO schema_migrations VALUES('9999_synthetic_future.sql',?,?)",('c'*64,'2026-11-14T00:00:00+00:00'))
  before=self.dump(self.db)
  for f in [lambda:core.source_versions(self.db,'T1','P'),lambda:core.upgrade(self.db,self.p/'n.sqlite')]:
   with self.assertRaisesRegex(ValueError,'DATABASE_NEWER_THAN_CODE'):f()
  self.assertFalse((self.p/'n.sqlite').exists());self.assertEqual(self.dump(self.db),before)
 def test_b1_failed_migration_rolls_back_with_its_ledger_row(self):
  mdir=self.p/'mig';shutil.copytree(ROOT/'migrations/sqlite',mdir);bad=mdir/'0099_synthetic_bad.sql';bad.write_text('CREATE TABLE b1_synthetic_partial(x TEXT);\nINSERT INTO b1_synthetic_missing VALUES(1);\n',encoding='utf-8');before=self.dump(self.db)
  with mock.patch.object(core,'migrations_dir',lambda:mdir):
   with self.assertRaises(sqlite3.OperationalError):core.upgrade(self.db,self.p/'bk1.sqlite')
   self.assertTrue((self.p/'bk1.sqlite').exists());self.assertEqual(self.dump(self.db),before);self.assertEqual(core.schema_status(self.db)['pending'],['0099_synthetic_bad.sql'])
   bad.write_text('CREATE TABLE b1_synthetic_ok(x TEXT);\n',encoding='utf-8');r=core.upgrade(self.db,self.p/'bk2.sqlite');self.assertEqual(r['applied'],['0099_synthetic_bad.sql'])
   self.assertEqual(self.ledger(self.db)[-1],('0099_synthetic_bad.sql',sha(bad)))
   with core.db(self.db) as c:self.assertIsNotNone(c.execute("SELECT 1 FROM sqlite_master WHERE name='b1_synthetic_ok'").fetchone());self.assertIsNone(c.execute("SELECT 1 FROM sqlite_master WHERE name='b1_synthetic_partial'").fetchone())
 def test_b1_upgrade_refuses_without_new_backup_destination(self):
  v1=self.make_v1(self.p/'v1.sqlite');before=sha(v1);existing=self.p/'exists.txt';existing.write_text('SYNTHETIC MUST PRESERVE',encoding='utf-8');kept=sha(existing)
  with self.assertRaisesRegex(ValueError,'BACKUP_DESTINATION_MUST_BE_NEW'):core.upgrade(v1,existing)
  for missing in [None,'']:
   with self.assertRaisesRegex(ValueError,'UPGRADE_REQUIRES_BACKUP_DESTINATION'):core.upgrade(v1,missing)
  self.assertEqual(sha(v1),before);self.assertEqual(sha(existing),kept);self.assertEqual(core.schema_status(v1)['state'],'LEGACY_V1')
 def test_b1_ledger_rows_are_append_only(self):
  for stmt in ["UPDATE schema_migrations SET sha256='"+'d'*64+"'","DELETE FROM schema_migrations"]:
   with core.write(self.db) as c:
    with self.assertRaisesRegex(sqlite3.IntegrityError,'APPEND_ONLY_MIGRATION_LEDGER'):c.execute(stmt)
  self.assertEqual(self.ledger(self.db),[(f.name,sha(f)) for f in self.migration_files()])
 def test_b1_private_export_events_immutable(self):
  self.reviewed_artifact();core.private_export(self.db,'T1','P','A')
  for stmt in ["UPDATE private_export_events SET content_sha256='changed'","DELETE FROM private_export_events"]:
   with core.write(self.db) as c:
    with self.assertRaisesRegex(sqlite3.IntegrityError,'IMMUTABLE_PRIVATE_EXPORT_EVENT'):c.execute(stmt)
  self.assertEqual(len(self.rows('private_export_events')),1)
 def test_b1_wal_and_busy_timeout(self):
  with core.db(self.db) as c:self.assertEqual(c.execute('PRAGMA journal_mode').fetchone()[0],'wal');self.assertEqual(c.execute('PRAGMA busy_timeout').fetchone()[0],5000)
  v1=self.make_v1(self.p/'v1.sqlite');core.upgrade(v1,self.p/'w.sqlite')
  with core.db(v1) as c:self.assertEqual(c.execute('PRAGMA journal_mode').fetchone()[0],'wal')
 def test_b1_project_returns_created_object(self):
  self.assertEqual(core.project(self.db,'T3','P','Synthetic three'),{'status':'CREATED','tenant_id':'T3','project_id':'P'})
  db=self.p/'cli-project.sqlite';self.assertEqual(self.run_cli(db,'init').returncode,0);r=self.run_cli(db,'project','T','P','SYNTHETIC CLI');self.assertEqual(r.returncode,0,r.stderr)
  self.assertEqual(json.loads(r.stdout),{'status':'CREATED','tenant_id':'T','project_id':'P'})
 def test_b1_cli_upgrade_requires_backup_and_reports_status(self):
  v1=self.make_v1(self.p/'v1.sqlite');before=sha(v1)
  r=self.run_cli(v1,'upgrade');self.assertNotEqual(r.returncode,0);self.assertEqual(sha(v1),before)
  r=self.run_cli(v1,'schema-status');self.assertEqual(r.returncode,0,r.stderr);self.assertEqual(json.loads(r.stdout)['state'],'LEGACY_V1')
  bk=self.p/'cli-pre-upgrade.sqlite';r=self.run_cli(v1,'upgrade','--backup',bk);self.assertEqual(r.returncode,0,r.stderr);x=json.loads(r.stdout);self.assertEqual(x['status'],'UPGRADED');self.assertEqual(x['backup']['path'],str(bk))
  r=self.run_cli(v1,'schema-status');self.assertEqual(json.loads(r.stdout)['state'],'CURRENT')
 def test_b1_receipt_records_run_time_and_reviewer(self):
  """P6: receipt as_of/reviewer must describe the actual run, not hard-coded 2026-10-30 and /root/validation."""
  start=datetime.datetime.now(datetime.timezone.utc)
  with mock.patch.dict(os.environ,{'CT_REVIEWER':'SYNTHETIC_CI_REVIEWER'}):r=build_receipt(events=[],tests_run=0,failures=0,errors=0,source_hashes={},unchanged=True)
  self.assertEqual(r['reviewer'],'SYNTHETIC_CI_REVIEWER');when=datetime.datetime.fromisoformat(r['as_of']);self.assertIsNotNone(when.tzinfo);self.assertLess(abs((when-start).total_seconds()),300)
  env=dict(os.environ);env.pop('CT_REVIEWER',None)
  with mock.patch.dict(os.environ,env,clear=True):self.assertEqual(build_receipt(events=[],tests_run=0,failures=0,errors=0,source_hashes={},unchanged=True)['reviewer'],'local-operator')
class RecordingResult(unittest.TextTestResult):
 def startTest(self,test):self.start=time.monotonic();super().startTest(test)
 def addSuccess(self,test):super().addSuccess(test);self.record(test,'PASS',None)
 def addFailure(self,test,err):super().addFailure(test,err);self.record(test,'FAIL',self._exc_info_to_string(err,test))
 def addError(self,test,err):super().addError(test,err);self.record(test,'ERROR',self._exc_info_to_string(err,test))
 def record(self,test,status,detail):self.events.append(dict(test=test.id(),status=status,seconds=round(time.monotonic()-self.start,4),detail=detail))
 def __init__(self,*args,**kwargs):super().__init__(*args,**kwargs);self.events=[]
def build_receipt(events,tests_run,failures,errors,source_hashes,unchanged):
 """as_of is the actual run time (UTC); reviewer comes from CT_REVIEWER, default 'local-operator' (P6)."""
 return dict(schema_version='ct-clean-foundation-independent-tests/1.0.0',as_of=datetime.datetime.now(datetime.timezone.utc).isoformat(),reviewer=os.environ.get('CT_REVIEWER','local-operator'),scope='Fresh ct-local/1.1.0 SQLite private-review prototype with synthetic data only',python=sys.version,sqlite=sqlite3.sqlite_version,project_root=str(ROOT),source_hashes=source_hashes,source_unchanged_during_tests=unchanged,tests_run=tests_run,passed=sum(x['status']=='PASS' for x in events),failures=failures,errors=errors,tests=events,actual_os_process_kill_executed=any('test_actual_process_kill' in x['test'] and x['status']=='PASS' for x in events),local_operator_labels='NOT_AUTHENTICATED_PRINCIPALS',canonical_adoption='NOT_RUN',live_import='NOT_RUN',external_use_eligibility=False,NOT_RUN=['HTTP/API/server authorization','Database RLS or adversarial filesystem-owner isolation','Native PorterDojo importer/activation','Production migration or PostgreSQL compatibility','Object/key/coordinated production restore','Career fact authentication or canonical adoption'])
def main():
 global ARGS,ROOT,OUT,core
 p=argparse.ArgumentParser();p.add_argument('--project-root',default=os.environ.get('CAREER_TALLY_ROOT'));p.add_argument('--output-dir');ARGS=p.parse_args();ROOT=extended(ARGS.project_root or Path(__file__).parents[1]);assert (ROOT/'src/career_tally/core.py').is_file(),'Set --project-root or CAREER_TALLY_ROOT to the delivered clean_slate project.';OUT=extended(ARGS.output_dir or Path(__file__).parent);OUT.mkdir(parents=True,exist_ok=True);sys.path.insert(0,str(ROOT/'src'));from career_tally import core as loaded;core=loaded
 files=[ROOT/'src/career_tally/core.py',ROOT/'src/career_tally/__main__.py',*sorted((ROOT/'migrations/sqlite').glob('[0-9][0-9][0-9][0-9]_*.sql'))];before={str(f.relative_to(ROOT)):sha(f) for f in files};suite=unittest.defaultTestLoader.loadTestsFromTestCase(FoundationTests);r=unittest.TextTestRunner(verbosity=2,resultclass=RecordingResult).run(suite);after={str(f.relative_to(ROOT)):sha(f) for f in files};unchanged=before==after
 receipt=build_receipt(events=r.events,tests_run=r.testsRun,failures=len(r.failures),errors=len(r.errors),source_hashes=before,unchanged=unchanged)
 (OUT/'test_receipt.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8');return 0 if r.wasSuccessful() and unchanged else 1
if __name__=='__main__':sys.exit(main())
