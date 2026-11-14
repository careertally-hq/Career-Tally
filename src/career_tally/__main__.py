"""Explicit local CLI. No HTTP service, native PorterDojo call or executable source import."""
import argparse,json
from . import core
def main():
 p=argparse.ArgumentParser(description='Career Tally local private-review foundation');p.add_argument('--db',required=True);s=p.add_subparsers(dest='command',required=True)
 s.add_parser('init');q=s.add_parser('project');q.add_argument('tenant');q.add_argument('project_id');q.add_argument('name')
 q=s.add_parser('sources');q.add_argument('tenant');q.add_argument('project_id')
 q=s.add_parser('import-sources');q.add_argument('tenant');q.add_argument('project_id');q.add_argument('input');q.add_argument('--expected-sha256')
 q=s.add_parser('claim');q.add_argument('tenant');q.add_argument('project_id');q.add_argument('claim_id');q.add_argument('source_key');q.add_argument('version_sha256');q.add_argument('text')
 q=s.add_parser('review-claim');q.add_argument('tenant');q.add_argument('project_id');q.add_argument('claim_id');q.add_argument('decision',choices=['eligible_for_private_draft','restricted','rejected']);q.add_argument('actor_label');q.add_argument('rationale')
 q=s.add_parser('draft');q.add_argument('tenant');q.add_argument('project_id');q.add_argument('artifact_id');q.add_argument('claim_ids',nargs='+')
 q=s.add_parser('review-artifact');q.add_argument('tenant');q.add_argument('project_id');q.add_argument('artifact_id');q.add_argument('actor_label')
 q=s.add_parser('private-export');q.add_argument('tenant');q.add_argument('project_id');q.add_argument('artifact_id')
 q=s.add_parser('backup');q.add_argument('destination')
 q=s.add_parser('upgrade',help='Apply pending migrations after a verified backup to a new path');q.add_argument('--backup',required=True)
 s.add_parser('schema-status')
 a=p.parse_args();d=a.db;c=a.command
 try:
  if c=='init':r=core.initialize(d)
  elif c=='project':r=core.project(d,a.tenant,a.project_id,a.name)
  elif c=='sources':r=core.source_versions(d,a.tenant,a.project_id)
  elif c=='import-sources':r=core.import_sources(d,a.tenant,a.project_id,a.input,a.expected_sha256)
  elif c=='claim':r=core.add_claim(d,a.tenant,a.project_id,a.claim_id,a.source_key,a.version_sha256,a.text)
  elif c=='review-claim':r=core.review_claim(d,a.tenant,a.project_id,a.claim_id,a.decision,a.actor_label,a.rationale)
  elif c=='draft':r=core.create_artifact(d,a.tenant,a.project_id,a.artifact_id,a.claim_ids)
  elif c=='review-artifact':r=core.review_artifact(d,a.tenant,a.project_id,a.artifact_id,a.actor_label)
  elif c=='private-export':r=core.private_export(d,a.tenant,a.project_id,a.artifact_id)
  elif c=='backup':r=core.backup(d,a.destination)
  elif c=='upgrade':r=core.upgrade(d,a.backup)
  elif c=='schema-status':r=core.schema_status(d)
  print(json.dumps(r,ensure_ascii=False,indent=2))
 except Exception as e:p.exit(1,type(e).__name__+': '+str(e)+'\n')
if __name__=='__main__':main()
