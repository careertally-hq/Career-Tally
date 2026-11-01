import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSyntheticBoundary} from '../packages/security/trusted-synthetic-boundary.mjs';
const digest='c'.repeat(64);
const claim={claim_id:'synthetic',review_stage:'DECIDED',evidence_status:'SUPPORTED',owner_decision:'APPROVED',record_status:'CANONICAL',policy_version:'p1',source_refs:['fabricated-fixture-source'],confidentiality:'public_safe',owner_level:'Supported',maximum_claim_strength:'coordinated',reviewed_by:'synthetic-reviewer',reviewed_at:'2026-01-01T00:00:00Z',tenant_id:'tenant-one',owner_id:'person-one'};
const candidate={id:'person-one',tenant_id:'tenant-one',role:'candidate'};
const fixture=()=>createSyntheticBoundary({sessions:[['valid-session',candidate],['other-tenant',{...candidate,tenant_id:'tenant-two'}]],claims:[['claim-one',claim]],approvals:[['claim-one',{exact_artifact_approved:true,artifact_sha256:digest,policy_version:'p1',owner_id:'person-one'}]]});
const request={session_token:'valid-session',claim_id:'claim-one',purpose:'external_use',artifact_sha256:digest};
test('server-side fixture subject and approval allows synthetic valid request',()=>assert.equal(fixture().evaluate(request).allow,true));
for(const [name,changes] of [
  ['reject unknown session',{session_token:'made-up'}],
  ['reject cross tenant',{session_token:'other-tenant'}],
  ['reject unknown claim',{claim_id:'other'}],
  ['reject unknown purpose',{purpose:'skip_approval'}],
  ['reject altered artifact',{artifact_sha256:'b'.repeat(64)}],
  ['reject missing session',{session_token:null}],
  ['reject caller injected principal',{session_token:'made-up',subject:candidate}],
  ['reject caller injected approval',{session_token:'valid-session',approval:{exact_artifact_approved:true},artifact_sha256:'b'.repeat(64)}]
]) test(name,()=>assert.equal(fixture().evaluate({...request,...changes}).allow,false));
test('untrusted request fields cannot override stored tenant or owner',()=>{const result=fixture().evaluate({...request,subject:{...candidate,tenant_id:'tenant-two'},claim:{...claim,owner_id:'person-two'}});assert.equal(result.allow,true);});
test('deny without trusted approval entry',()=>{const b=createSyntheticBoundary({sessions:[['s',candidate]],claims:[['claim-one',claim]],approvals:[]});assert.equal(b.evaluate({...request,session_token:'s'}).allow,false);});
test('deny unapproved stored claim',()=>{const b=createSyntheticBoundary({sessions:[['s',candidate]],claims:[['claim-one',{...claim,owner_decision:'REVOKED'}]],approvals:[['claim-one',{exact_artifact_approved:true,artifact_sha256:digest,policy_version:'p1',owner_id:'person-one'}]]});assert.equal(b.evaluate({...request,session_token:'s'}).allow,false);});
