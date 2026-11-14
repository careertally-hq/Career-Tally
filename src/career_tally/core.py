"""Dependency-free, disk-backed private-review workflow. Local operator labels are not authentication."""
import contextlib,datetime,hashlib,json,os,sqlite3
from pathlib import Path
APP='career-tally-local-private-review';SCHEMA_VERSION='ct-local/1.1.0';LEGACY_SCHEMA_VERSION='ct-local/1.0.0'
BUSY_TIMEOUT_MS=5000
POLICY={'version':'ct-local-private-policy/1.0.0','external_use_eligible':False,'canonical_promotion':False,'activation':False,'scope':'PRIVATE_REVIEW_ONLY'}
def canonical(x):return json.dumps(x,sort_keys=True,ensure_ascii=True,separators=(',',':')).encode('utf-8')
def digest(b):return hashlib.sha256(b).hexdigest()
POLICY_SHA=digest(canonical(POLICY))
def now():return datetime.datetime.now(datetime.timezone.utc).isoformat()
def file_sha(p):
 d=hashlib.sha256()
 with Path(p).open('rb') as f:
  for b in iter(lambda:f.read(1048576),b''):d.update(b)
 return d.hexdigest()
def text(x,label):
 if not isinstance(x,str) or not x.strip() or len(x)>1000000:raise ValueError('INVALID_'+label)
 return x
def migrations_dir():return Path(__file__).parents[2]/'migrations/sqlite'
def schema_path():return migrations_dir()/'0001_local_foundation.sql'
def migrations():
 """Ordered (id, sha256, path) for NNNN_name.sql files. 0001 stays byte-identical; later files carry no BEGIN/COMMIT."""
 files=sorted(migrations_dir().glob('[0-9][0-9][0-9][0-9]_*.sql'))
 if not files or files[0].name!='0001_local_foundation.sql':raise ValueError('MIGRATION_0001_MISSING')
 return [(f.name,file_sha(f),f) for f in files]
def statements(sql):
 """Split a migration into complete SQL statements (trigger bodies included); refuse transaction control."""
 out=[];buf=''
 for part in sql.split(';'):
  buf+=part+';'
  if sqlite3.complete_statement(buf):
   s=buf.strip();code='\n'.join(l for l in s.splitlines() if not l.strip().startswith('--')).strip().strip(';').strip()
   if code:
    if code.split(None,1)[0].upper() in {'BEGIN','COMMIT','END','ROLLBACK','SAVEPOINT','RELEASE'}:raise ValueError('MIGRATION_MUST_NOT_CONTROL_TRANSACTIONS')
    out.append(s)
   buf=''
 if '\n'.join(l for l in buf.splitlines() if not l.strip().startswith('--')).strip(';').strip():raise ValueError('INCOMPLETE_MIGRATION_STATEMENT')
 return out
def migration_body(mid,path):
 sql=Path(path).read_text(encoding='utf-8')
 if mid=='0001_local_foundation.sql':
  sql=sql.strip();assert sql.startswith('BEGIN IMMEDIATE;') and sql.endswith('COMMIT;')
  sql=sql[len('BEGIN IMMEDIATE;'):-len('COMMIT;')]
 return statements(sql)
def _status(c):
 try:r=c.execute('SELECT app_id,schema_version,schema_sha256 FROM app_metadata').fetchall()
 except sqlite3.DatabaseError:raise ValueError('NOT_OWNED_CAREER_TALLY_DATABASE') from None
 files=migrations()
 if len(r)!=1 or r[0][0]!=APP or r[0][2]!=files[0][1]:raise ValueError('DATABASE_IDENTITY_OR_MIGRATION_HASH_MISMATCH')
 if c.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='schema_migrations'").fetchone() is None:
  if r[0][1]!=LEGACY_SCHEMA_VERSION:raise ValueError('DATABASE_IDENTITY_OR_MIGRATION_HASH_MISMATCH')
  return {'state':'LEGACY_V1','schema_version':r[0][1],'applied':[files[0][0]],'pending':[f[0] for f in files[1:]]}
 if r[0][1]!=SCHEMA_VERSION:raise ValueError('DATABASE_IDENTITY_OR_MIGRATION_HASH_MISMATCH')
 applied=c.execute('SELECT id,sha256 FROM schema_migrations ORDER BY id').fetchall();known={f[0]:f[1] for f in files}
 for mid,h in applied:
  if mid not in known:raise ValueError('DATABASE_NEWER_THAN_CODE')
  if h!=known[mid]:raise ValueError('MIGRATION_HASH_MISMATCH')
 if [a[0] for a in applied]!=[f[0] for f in files[:len(applied)]]:raise ValueError('MIGRATION_HISTORY_OUT_OF_ORDER')
 pending=[f[0] for f in files[len(applied):]]
 return {'state':'PENDING' if pending else 'CURRENT','schema_version':r[0][1],'applied':[a[0] for a in applied],'pending':pending}
def _readonly(path):
 path=Path(path)
 if not path.is_file():raise ValueError('MISSING_DATABASE')
 return sqlite3.connect(path.resolve().as_uri()+'?mode=ro',uri=True)
def schema_status(path):
 c=_readonly(path)
 try:return _status(c)
 finally:c.close()
def owned(path):
 s=schema_status(path)
 if s['pending']:raise ValueError('SCHEMA_UPGRADE_REQUIRED')
 return s
def _connect(path):
 c=sqlite3.connect(path,timeout=BUSY_TIMEOUT_MS/1000,isolation_level=None);c.execute('PRAGMA busy_timeout=%d'%BUSY_TIMEOUT_MS);c.execute('PRAGMA foreign_keys=ON');return c
def initialize(path):
 p=Path(path)
 if p.exists():owned(p);return {'status':'ALREADY_INITIALIZED','schema_version':SCHEMA_VERSION}
 files=migrations()
 if len(files)<2 or files[1][0]!='0002_migration_ledger.sql':raise ValueError('MIGRATION_LEDGER_MISSING')
 p.parent.mkdir(parents=True,exist_ok=True)
 # Exclusive creation prevents accidentally attaching to a concurrently supplied unrelated database.
 fd=os.open(p,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600);os.close(fd)
 c=_connect(p)
 try:
  # One transaction: every migration plus its ledger row, and the app identity row.
  c.execute('BEGIN IMMEDIATE')
  for mid,h,f in files:
   for s in migration_body(mid,f):c.execute(s)
   if mid=='0001_local_foundation.sql':c.execute('INSERT INTO app_metadata VALUES(?,?,?)',(APP,SCHEMA_VERSION,h))
  at=now()
  for mid,h,f in files:c.execute('INSERT INTO schema_migrations VALUES(?,?,?)',(mid,h,at))
  c.execute('COMMIT');c.execute('PRAGMA journal_mode=WAL')
 except BaseException:
  c.close();p.unlink(missing_ok=True);raise
 finally:c.close()
 owned(p)
 return {'status':'INITIALIZED','schema_version':SCHEMA_VERSION}
def _backup(path,destination):
 p=Path(destination)
 if p.exists():raise ValueError('BACKUP_DESTINATION_MUST_BE_NEW')
 expected=schema_status(path)
 p.parent.mkdir(parents=True,exist_ok=True);fd=os.open(p,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600);os.close(fd)
 try:
  src=_connect(path)
  try:
   dst=sqlite3.connect(p)
   try:src.backup(dst);assert dst.execute('PRAGMA integrity_check').fetchone()[0]=='ok'
   finally:dst.close()
  finally:src.close()
  if schema_status(p)!=expected:raise ValueError('BACKUP_VERIFICATION_FAILED')
 except BaseException:p.unlink(missing_ok=True);raise
 return {'path':str(p),'sha256':file_sha(p),'scope':'LOCAL_SQLITE_DATABASE_ONLY_NOT_OBJECT_KEY_OR_PRODUCTION_RESTORE'}
def upgrade(path,backup_destination):
 """Apply pending migrations only after a verified backup to a new path. Each migration commits atomically with its ledger row."""
 if not backup_destination:raise ValueError('UPGRADE_REQUIRES_BACKUP_DESTINATION')
 s=schema_status(path)
 if not s['pending']:return {'status':'ALREADY_CURRENT','applied':[],'backup':None,'schema_version':s['schema_version']}
 b=_backup(path,backup_destination);done=[];files={f[0]:f for f in migrations()}
 c=_connect(path)
 try:
  for mid in s['pending']:
   c.execute('BEGIN IMMEDIATE')
   try:
    now_state=_status(c)
    if not now_state['pending'] or now_state['pending'][0]!=mid:raise ValueError('CONCURRENT_SCHEMA_CHANGE')
    _,h,f=files[mid]
    for st in migration_body(mid,f):c.execute(st)
    at=now()
    if now_state['state']=='LEGACY_V1':
     if mid!='0002_migration_ledger.sql':raise ValueError('MIGRATION_LEDGER_MISSING')
     c.execute('INSERT INTO schema_migrations VALUES(?,?,?)',('0001_local_foundation.sql',files['0001_local_foundation.sql'][1],at))
     c.execute('UPDATE app_metadata SET schema_version=?',(SCHEMA_VERSION,))
    c.execute('INSERT INTO schema_migrations VALUES(?,?,?)',(mid,h,at));c.execute('COMMIT');done.append(mid)
   except BaseException:
    if c.in_transaction:c.execute('ROLLBACK')
    raise
  c.execute('PRAGMA journal_mode=WAL')
 finally:c.close()
 return {'status':'UPGRADED','applied':done,'backup':b,'schema_version':SCHEMA_VERSION}
@contextlib.contextmanager
def db(path):
 owned(path);c=sqlite3.connect(path,timeout=BUSY_TIMEOUT_MS/1000);c.row_factory=sqlite3.Row;c.execute('PRAGMA busy_timeout=%d'%BUSY_TIMEOUT_MS);c.execute('PRAGMA foreign_keys=ON')
 try:yield c
 finally:c.close()
@contextlib.contextmanager
def write(path):
 with db(path) as c:
  try:c.execute('BEGIN IMMEDIATE');yield c;c.commit()
  except BaseException:c.rollback();raise
def project(path,tenant,project_id,name):
 for v,l in [(tenant,'TENANT'),(project_id,'PROJECT'),(name,'NAME')]:text(v,l)
 with write(path) as c:c.execute('INSERT INTO projects VALUES(?,?,?)',(tenant,project_id,name))
 return {'status':'CREATED','tenant_id':tenant,'project_id':project_id}
def require_project(c,tenant,pid):
 if not c.execute('SELECT 1 FROM projects WHERE tenant_id=? AND project_id=?',(tenant,pid)).fetchone():raise ValueError('UNKNOWN_PROJECT_SCOPE')
def import_sources(path,tenant,pid,input_path,expected_sha256=None,interrupt_after=None):
 """Atomic bounded source JSONL import. interrupt_after is a test hook; no files or network are executed."""
 f=Path(input_path)
 if f.stat().st_size>8*1024*1024:raise ValueError('LOCAL_IMPORT_SIZE_LIMIT')
 input_sha=file_sha(f)
 if expected_sha256 is not None and input_sha!=expected_sha256:raise ValueError('INPUT_HASH_MISMATCH')
 inserted=0;processed=0;streamhash=hashlib.sha256()
 with write(path) as c:
  require_project(c,tenant,pid)
  with f.open('rb') as src:
   for no,raw in enumerate(src,1):
    streamhash.update(raw)
    if len(raw)>1048576:raise ValueError('LOCAL_RECORD_SIZE_LIMIT')
    if not raw.strip():continue
    x=json.loads(raw.decode('utf-8'))
    if not isinstance(x,dict) or set(x)-{'source_key','content','role','source_uri','observed_at'}:raise ValueError('SOURCE_FIELDS_MISMATCH')
    key=text(x.get('source_key'),'SOURCE_KEY');content=text(x.get('content'),'CONTENT');role=x.get('role','unknown')
    if role not in {'user','assistant','document','tool','unknown'}:raise ValueError('INVALID_ROLE')
    for k in ['source_uri','observed_at']:
     if x.get(k) is not None and not isinstance(x[k],str):raise ValueError('INVALID_'+k.upper())
    if x.get('observed_at') is not None:
     dt=datetime.datetime.fromisoformat(x['observed_at'].replace('Z','+00:00'))
     if dt.tzinfo is None:raise ValueError('SOURCE_DATE_REQUIRES_OFFSET')
    payload=canonical(x);version=digest(payload)
    cur=c.execute('INSERT OR IGNORE INTO source_versions(tenant_id,project_id,source_key,version_sha256,content_sha256,content,payload_json,source_role,source_uri,source_observed_at,ingested_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)',(tenant,pid,key,version,digest(content.encode()),content,payload.decode(),role,x.get('source_uri'),x.get('observed_at'),now()));inserted+=cur.rowcount
    c.execute('INSERT OR IGNORE INTO source_ingest_events VALUES(?,?,?,?,?,?,?)',(tenant,pid,input_sha,no,raw,key,version));processed+=1
    if interrupt_after is not None and processed==interrupt_after:raise InterruptedError('SYNTHETIC_INTERRUPTION_BEFORE_COMMIT')
  if streamhash.hexdigest()!=input_sha:raise ValueError('SOURCE_CHANGED_DURING_IMPORT')
 return {'input_sha256':input_sha,'records_scanned':processed,'new_source_versions':inserted,'mode':'QUARANTINED_SOURCE_REFERENCE_ONLY'}
def source_versions(path,tenant,pid):
 with db(path) as c:return [dict(r) for r in c.execute('SELECT source_key,version_sha256,content_sha256,source_role,source_uri,source_observed_at FROM source_versions WHERE tenant_id=? AND project_id=? ORDER BY import_seq',(tenant,pid))]
def add_claim(path,tenant,pid,claim_id,source_key,version,claim_text):
 text(claim_id,'CLAIM_ID');text(claim_text,'CLAIM_TEXT')
 with write(path) as c:
  s=c.execute('SELECT source_role FROM source_versions WHERE tenant_id=? AND project_id=? AND source_key=? AND version_sha256=?',(tenant,pid,source_key,version)).fetchone()
  if s is None:raise ValueError('SOURCE_NOT_IN_PROJECT')
  attribution={'user':'USER_REPORTED','assistant':'ASSISTANT_ASSERTION','document':'DOCUMENT_REPORTED','tool':'TOOL_REPORTED','unknown':'UNKNOWN'}[s['source_role']]
  c.execute('INSERT INTO claims VALUES(?,?,?,?,?,?,?,0)',(tenant,pid,claim_id,source_key,version,claim_text,attribution))
 return {'claim_id':claim_id,'attribution':attribution,'canonical_promoted':False,'external_use_eligible':False}
def review_claim(path,tenant,pid,claim_id,decision,actor_label,rationale):
 text(actor_label,'ACTOR_LABEL');text(rationale,'RATIONALE')
 if decision not in {'eligible_for_private_draft','restricted','rejected'}:raise ValueError('PRIVATE_REVIEW_DECISION_ONLY')
 with write(path) as c:
  cur=c.execute('INSERT INTO review_decisions(tenant_id,project_id,claim_id,decision,actor_label,rationale,recorded_at) VALUES(?,?,?,?,?,?,?)',(tenant,pid,claim_id,decision,actor_label,rationale,now()));seq=cur.lastrowid
 return {'review_seq':seq,'scope':'PRIVATE_DRAFT_ONLY','actor_identity':'LOCAL_OPERATOR_LABEL_NOT_AUTHENTICATED_PRINCIPAL'}
def _snapshot(c,tenant,pid,claim_ids):
 if not claim_ids or len(claim_ids)!=len(set(claim_ids)):raise ValueError('EMPTY_OR_DUPLICATE_CLAIM_SELECTION')
 items=[]
 for cid in sorted(claim_ids):
  row=c.execute('SELECT * FROM claims WHERE tenant_id=? AND project_id=? AND claim_id=?',(tenant,pid,cid)).fetchone()
  if row is None:raise ValueError('CLAIM_NOT_IN_PROJECT')
  review=c.execute('SELECT * FROM review_decisions WHERE tenant_id=? AND project_id=? AND claim_id=? ORDER BY review_seq DESC LIMIT 1',(tenant,pid,cid)).fetchone()
  if review is None or review['decision']!='eligible_for_private_draft':raise ValueError('CLAIM_NOT_ELIGIBLE_FOR_PRIVATE_DRAFT')
  latest=c.execute('SELECT version_sha256 FROM source_versions WHERE tenant_id=? AND project_id=? AND source_key=? ORDER BY import_seq DESC LIMIT 1',(tenant,pid,row['source_key'])).fetchone()
  if latest['version_sha256']!=row['source_version_sha256']:raise ValueError('SOURCE_VERSION_SUPERSEDED')
  items.append({'claim_id':cid,'claim_text':row['claim_text'],'attribution':row['attribution'],'source_key':row['source_key'],'source_version_sha256':row['source_version_sha256'],'review_seq':review['review_seq']})
 return items
def create_artifact(path,tenant,pid,artifact_id,claim_ids):
 text(artifact_id,'ARTIFACT_ID')
 with write(path) as c:
  items=_snapshot(c,tenant,pid,claim_ids);snap=canonical(items);content='# Career Tally — private review draft\n\nExternal use: INELIGIBLE. Canonical adoption: NOT_PERFORMED.\n\n'+'\n'.join('- '+x['claim_text']+' ['+x['attribution']+']' for x in items)+'\n'
  c.execute('INSERT INTO artifacts VALUES(?,?,?,?,?,?,?,?)',(tenant,pid,artifact_id,content,digest(content.encode()),snap.decode(),digest(snap),POLICY_SHA))
 return {'artifact_id':artifact_id,'content_sha256':digest(content.encode()),'private_review_only':True}
def _checked_artifact(c,tenant,pid,artifact_id):
 a=c.execute('SELECT * FROM artifacts WHERE tenant_id=? AND project_id=? AND artifact_id=?',(tenant,pid,artifact_id)).fetchone()
 if a is None:raise ValueError('ARTIFACT_NOT_IN_PROJECT')
 snap=canonical(_snapshot(c,tenant,pid,[x['claim_id'] for x in json.loads(a['snapshot_json'])]))
 if a['content_sha256']!=digest(a['content'].encode()) or a['snapshot_sha256']!=digest(snap) or a['policy_sha256']!=POLICY_SHA:raise ValueError('STALE_OR_CHANGED_ARTIFACT')
 return a
def review_artifact(path,tenant,pid,artifact_id,actor_label):
 text(actor_label,'ACTOR_LABEL')
 with write(path) as c:
  a=_checked_artifact(c,tenant,pid,artifact_id);c.execute('INSERT INTO artifact_reviews VALUES(?,?,?,?,?,?,?,?)',(tenant,pid,artifact_id,a['content_sha256'],a['snapshot_sha256'],a['policy_sha256'],actor_label,now()))
 return {'status':'LOCAL_PRIVATE_COPY_REVIEW_RECORDED','human_authentication':'NOT_IMPLEMENTED','external_use_eligible':False}
def private_export(path,tenant,pid,artifact_id):
 """Return guarded private bytes at transaction time; no external dispatch or cross-resource guarantee."""
 with write(path) as c:
  a=_checked_artifact(c,tenant,pid,artifact_id);r=c.execute('SELECT * FROM artifact_reviews WHERE tenant_id=? AND project_id=? AND artifact_id=?',(tenant,pid,artifact_id)).fetchone()
  if r is None or any(r[k]!=a[k] for k in ['content_sha256','snapshot_sha256','policy_sha256']):raise ValueError('LOCAL_ARTIFACT_REVIEW_REQUIRED')
  c.execute('INSERT INTO private_export_events(tenant_id,project_id,artifact_id,content_sha256,recorded_at) VALUES(?,?,?,?,?)',(tenant,pid,artifact_id,a['content_sha256'],now()));content=a['content']
 return {'content':content,'content_sha256':digest(content.encode()),'external_use_eligible':False,'scope':'PRIVATE_REVIEW_ONLY','limit':'Authorization check and local audit at transaction time; downstream copies and external dispatch are outside this foundation.'}
def backup(path,destination):
 owned(path);return _backup(path,destination)
