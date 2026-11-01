import {test} from 'node:test';
import assert from 'node:assert/strict';
import {authorizeSyntheticClaim as check} from '../packages/security/authorize-claim.mjs';
const hash='a'.repeat(64);
const claim={claim_id:'synthetic-only',review_stage:'DECIDED',evidence_status:'SUPPORTED',
owner_decision:'APPROVED',record_status:'CANONICAL',policy_version:'p1',
source_refs:['synthetic-source'],confidentiality:'public_safe',owner_level:'Supported',
maximum_claim_strength:'coordinated',reviewed_by:'synthetic-reviewer',
reviewed_at:'2026-01-01T00:00:00Z',tenant_id:'tenant-a',owner_id:'candidate-a'};
const subject={id:'candidate-a',tenant_id:'tenant-a',role:'candidate'};
const request={purpose:'external_use',artifact_sha256:hash};
const approval={exact_artifact_approved:true,artifact_sha256:hash,policy_version:'p1',owner_id:'candidate-a'};
const evaluate=(c=claim,s=subject,r=request,a=approval)=>check({claim:c,subject:s,request:r,approval:a});
test('synthetic allowed only for matching owner, tenant, policy and exact artifact',()=>assert.equal(evaluate().allow,true));
for(const [name,c,s,r,a] of [
 ['deny cross tenant',{...claim,tenant_id:'tenant-b'},subject,request,approval],
 ['deny different owner',{...claim,owner_id:'candidate-b'},subject,request,approval],
 ['deny revoked',{...claim,owner_decision:'REVOKED'},subject,request,approval],
 ['deny superseded',{...claim,record_status:'SUPERSEDED'},subject,request,approval],
 ['deny unsupported',{...claim,evidence_status:'UNVERIFIED'},subject,request,approval],
 ['deny private claim',{...claim,confidentiality:'private'},subject,request,approval],
 ['deny restricted claim',{...claim,confidentiality:'restricted'},subject,request,approval],
 ['deny unknown tenant',{...claim,tenant_id:undefined},subject,request,approval],
 ['deny unknown purpose',claim,subject,{...request,purpose:'publish_without_review'},approval],
 ['deny stale artifact',claim,subject,{...request,artifact_sha256:'b'.repeat(64)},approval],
 ['deny unapproved exact artifact',claim,subject,request,{...approval,exact_artifact_approved:false}],
 ['deny wrong policy',claim,subject,request,{...approval,policy_version:'p0'}],
 ['deny wrong approval owner',claim,subject,request,{...approval,owner_id:'candidate-b'}],
 ['deny reviewer external',claim,{id:'reviewer-a',tenant_id:'tenant-a',role:'reviewer',assigned_owner_ids:['candidate-a']},request,approval],
 ['deny missing subject',claim,undefined,request,approval],
]) test(name,()=>assert.equal(evaluate(c,s,r,a).allow,false));
test('reviewer requires assignment',()=>{const s={id:'reviewer-a',tenant_id:'tenant-a',role:'reviewer',assigned_owner_ids:[]};assert.equal(evaluate(claim,s,{purpose:'review'},approval).allow,false);});
test('synthetic reviewer assigned may review but not publish',()=>{const s={id:'reviewer-a',tenant_id:'tenant-a',role:'reviewer',assigned_owner_ids:['candidate-a']};assert.equal(evaluate(claim,s,{purpose:'review'},approval).allow,true);});
