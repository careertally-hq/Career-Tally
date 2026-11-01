import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateClaimView, eligibleForProposedUse } from '../packages/contracts/validate-claim.mjs';
import fs from 'node:fs';
const schema = JSON.parse(fs.readFileSync(new URL('../packages/contracts/claim-review.schema.json', import.meta.url)));
const valid = {claim_id:'synthetic-001',review_stage:'DECIDED',evidence_status:'SUPPORTED',owner_decision:'APPROVED',record_status:'CANONICAL',policy_version:'synthetic-policy-1',source_refs:['synthetic-source'],confidentiality:'public_safe',owner_level:'Supported',maximum_claim_strength:'coordinated',reviewed_by:'synthetic-reviewer',reviewed_at:'2026-01-01T00:00:00Z'};
test('schema parses and required fields retained',()=>{assert.equal(schema.type,'object');assert.ok(schema.required.includes('evidence_status'));});
test('approved synthetic example validates',()=>assert.equal(validateClaimView(valid),true));
test('explicit authorization and artifact approval required',()=>{assert.equal(eligibleForProposedUse(valid),false);assert.equal(eligibleForProposedUse(valid,{authorized:true}),false);assert.equal(eligibleForProposedUse(valid,{authorized:true,humanOutputApproved:true}),true);});
for (const [name,change] of [
 ['unknown evidence status',{evidence_status:'candidate_confirmed'}],
 ['silent approval promotion',{owner_decision:'APPROVED',review_stage:'CANDIDATE'}],
 ['revoked decision',{owner_decision:'REVOKED'}],
 ['superseded source',{record_status:'SUPERSEDED'}],
 ['restricted confidentiality',{confidentiality:'restricted'}],
 ['missing provenance',{source_refs:[]}],
 ['unsupported claim',{evidence_status:'UNVERIFIED'}],
 ['missing human reviewer',{reviewed_by:null}]
]) test(name,()=>{const c={...valid,...change};assert.equal(eligibleForProposedUse(c,{authorized:true,humanOutputApproved:true}),false);});
test('unknown enum fails validation',()=>assert.equal(validateClaimView({...valid,evidence_status:'candidate_confirmed'}),false));
