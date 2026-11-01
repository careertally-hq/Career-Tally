import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateCkdDecision as check} from '../packages/contracts/ct3-decision.mjs';
const h='a'.repeat(64),m='b'.repeat(64),s='c'.repeat(64);
const claim={claim_id:'synthetic',review_stage:'DECIDED',evidence_status:'SUPPORTED',owner_decision:'APPROVED',record_status:'CANONICAL',policy_version:'p1',source_refs:['synthetic'],confidentiality:'public_safe',owner_level:'SUPPORTED',maximum_claim_strength:'coordinated',reviewed_by:'reviewer',reviewed_at:'2026-01-01T00:00:00Z',owner_id:'u1',tenant_id:'t1'};
const principal={id:'u1',tenant_id:'t1',authenticated:true};
const artifact={owner_id:'u1',tenant_id:'t1',policy_version:'p1',bytes_sha256:h,manifest_sha256:m,snapshot_sha256:s};
const approval={owner_id:'u1',policy_version:'p1',artifact_bytes_sha256:h,manifest_sha256:m,snapshot_sha256:s,decision:'APPROVED'};
const base={principal,claim,artifact,approval,purpose:'external_use'};
test('synthetic contract match',()=>assert.equal(check(base).valid,true));
for(const [name,change] of [
 ['unauthenticated',{principal:{...principal,authenticated:false}}],
 ['cross tenant',{principal:{...principal,tenant_id:'t2'}}],
 ['revocation',{claim:{...claim,owner_decision:'REVOKED'}}],
 ['contradicted',{claim:{...claim,evidence_status:'CONFLICTED'}}],
 ['private claim',{claim:{...claim,confidentiality:'private'}}],
 ['unapproved artifact',{approval:{...approval,decision:'PENDING'}}],
 ['changed bytes',{artifact:{...artifact,bytes_sha256:'d'.repeat(64)}}],
 ['changed manifest',{approval:{...approval,manifest_sha256:'d'.repeat(64)}}],
 ['changed snapshot',{approval:{...approval,snapshot_sha256:'d'.repeat(64)}}],
 ['different policy',{approval:{...approval,policy_version:'p0'}}],
 ['other tenant artifact',{artifact:{...artifact,tenant_id:'t2'}}],
 ['invalid digest',{artifact:{...artifact,bytes_sha256:'xyz'}}],
 ['wrong purpose',{purpose:'review'}]
]) test(name,()=>assert.equal(check({...base,...change}).valid,false));
