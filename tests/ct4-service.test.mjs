import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSyntheticCkdService} from '../packages/service/synthetic-ckd-service.mjs';
const claim={claim_id:'a',review_stage:'DECIDED',evidence_status:'SUPPORTED',owner_decision:'APPROVED',record_status:'CANONICAL',policy_version:'p1',source_refs:['invented-fixture'],confidentiality:'public_safe',owner_level:'SUPPORTED',maximum_claim_strength:'coordinated',reviewed_by:'fictional',reviewed_at:'2026-01-01T00:00:00Z',tenant_id:'t1',owner_id:'u1'};
const principal={id:'u1',tenant_id:'t1',role:'candidate'};
const approval={exact_artifact_approved:false}; // draft does not authorize external use
const setup=(c=claim)=>createSyntheticCkdService({sessions:[['trusted',principal],['other',{id:'u2',tenant_id:'t2',role:'candidate'}]],claims:[['a',c]],approvals:[['a',approval]]});
test('known synthetic principal can resolve minimal view',()=>{const r=setup().resolve({session_token:'trusted',claim_id:'a'});assert.equal(r.ok,true);assert.equal(Object.keys(r.claim).length,3)});
test('unknown principal denied',()=>assert.equal(setup().resolve({session_token:'forged',claim_id:'a'}).ok,false));
test('caller principal fields ignored',()=>assert.equal(setup().resolve({session_token:'forged',claim_id:'a',principal}).ok,false));
test('cross tenant fails closed',()=>assert.equal(setup().resolve({session_token:'other',claim_id:'a'}).ok,false));
test('draft hashes computed from serialized bytes',()=>{const x=setup().draft({session_token:'trusted',claim_id:'a',text:'synthetic draft'});assert.equal(x.ok,true);assert.match(x.artifact_bytes_sha256,/^[a-f0-9]{64}$/);assert.equal(x.status,'DRAFT_NOT_APPROVED');});
test('different artifact text changes hash',()=>{const a=setup().draft({session_token:'trusted',claim_id:'a',text:'alpha'});const b=setup().draft({session_token:'trusted',claim_id:'a',text:'beta'});assert.notEqual(a.artifact_bytes_sha256,b.artifact_bytes_sha256)});
test('revocation prevents draft',()=>assert.equal(setup({...claim,owner_decision:'REVOKED'}).draft({session_token:'trusted',claim_id:'a',text:'x'}).ok,false));
test('restricted source prevents draft',()=>assert.equal(setup({...claim,confidentiality:'private'}).draft({session_token:'trusted',claim_id:'a',text:'x'}).ok,false));
test('draft never claims release authorization',()=>assert.equal('released' in setup().draft({session_token:'trusted',claim_id:'a',text:'text'}),false));
