import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCt4HttpHandler} from '../packages/service/ct4-http.mjs';

const validClaim = () => ({
  claim_id:'c1', tenant_id:'t1', owner_id:'u1', review_stage:'DECIDED',
  evidence_status:'SUPPORTED', record_status:'CANONICAL', owner_decision:'APPROVED',
  confidentiality:'public_safe', policy_version:'p1', source_refs:['synthetic'],
  owner_level:'SUPPORTED', maximum_claim_strength:'coordinated',
  reviewed_by:'fictional', reviewed_at:'2026-01-01T00:00:00Z'
});
const setup = (claim, principal={id:'u1',tenant_id:'t1'}) =>
  createCt4HttpHandler({sessions:[['s1',principal]],claims:[['c1',claim]]});
const draft = app => app.handle({method:'POST',path:'/v1/artifacts/draft',token:'s1',
  body:{claim_id:'c1',text:'synthetic'}});
const approve = (app, value) => app.handle({method:'POST',path:'/v1/artifacts/approve',
  token:'s1',body:{id:value.id,artifact_sha256:value.artifact_sha256}});
const approval = (app, value) => app.handle({method:'GET',
  path:`/v1/artifacts/${value.id}/approval`,token:'s1'});

for (const [name, change] of Object.entries({
  'missing source references':{source_refs:[]},
  'undecided review':{review_stage:'CANDIDATE'},
  'missing reviewer':{reviewed_by:null},
  'invalid review date':{reviewed_at:'not-a-date'},
  'missing policy':{policy_version:undefined},
  'missing ownership level':{owner_level:undefined},
  'missing claim strength':{maximum_claim_strength:undefined},
  'mismatched claim identity':{claim_id:'another-claim'}
})) {
  test(`draft rejects ${name}`, () => {
    const result=draft(setup({...validClaim(),...change}));
    assert.ok(result.status>=400, `unexpected draft status ${result.status}`);
    assert.equal(result.body.artifact_sha256,undefined);
  });
}

for (const principal of [{}, {id:'',tenant_id:''}, {id:' ',tenant_id:' '}]) {
  test(`missing identity scope denied: ${JSON.stringify(principal)}`, () => {
    const claim={...validClaim(),owner_id:principal.id,tenant_id:principal.tenant_id};
    const app=setup(claim,principal);
    assert.equal(draft(app).status,401);
    assert.equal(app.handle({method:'GET',path:'/v1/claims/c1',token:'s1'}).status,401);
  });
}

for (const [name, mutate] of Object.entries({
  revoked: c => {c.owner_decision='REVOKED';},
  restricted: c => {c.confidentiality='private';},
  'policy changed': c => {c.policy_version='p2';},
  'source changed': c => {c.source_refs.push('new-synthetic-source');},
  'review changed': c => {c.reviewed_by='different-fictional-reviewer';}
})) {
  test(`${name} evidence invalidates a pending draft and existing approval`, () => {
    const claim=validClaim(),app=setup(claim),value=draft(app).body;
    assert.equal(approve(app,value).status,200);
    assert.equal(approval(app,value).status,200);
    mutate(claim);
    assert.equal(approve(app,value).status,409);
    assert.equal(approval(app,value).status,409);
  });
}

test('unchanged valid evidence remains approvable and private to owner', () => {
  const app=setup(validClaim()),value=draft(app).body;
  assert.equal(approve(app,value).status,200);
  assert.equal(approval(app,value).status,200);
  assert.equal(app.handle({method:'GET',path:`/v1/artifacts/${value.id}/approval`,token:'unknown'}).status,401);
});

test('observed revocation cannot revive an approval when fixture values are restored', () => {
  const claim=validClaim(),app=setup(claim),value=draft(app).body;
  assert.equal(approve(app,value).status,200);
  claim.owner_decision='REVOKED';
  assert.equal(approval(app,value).status,409);
  claim.owner_decision='APPROVED';
  assert.equal(approval(app,value).status,409);
  assert.equal(approve(app,value).status,409);
  assert.equal(draft(app).status,409);
});

test('a new evidence version requires a distinct draft and fresh approval', () => {
  const claim=validClaim(),app=setup(claim),old=draft(app).body;
  assert.equal(approve(app,old).status,200);
  claim.policy_version='p2';
  assert.equal(approval(app,old).status,409);
  const replacement=draft(app);
  assert.equal(replacement.status,201);
  assert.notEqual(replacement.body.id,old.id);
  assert.equal(approval(app,replacement.body).status,404);
  assert.equal(approve(app,replacement.body).status,200);
  assert.equal(approval(app,replacement.body).status,200);
  assert.equal(approval(app,old).status,409);
});

test('claim scope missing independently of a valid principal is denied', () => {
  for (const change of [{owner_id:undefined},{tenant_id:undefined},{owner_id:''},{tenant_id:' '}]) {
    const app=setup({...validClaim(),...change});
    assert.equal(draft(app).status,404);
    assert.equal(app.handle({method:'GET',path:'/v1/claims/c1',token:'s1'}).status,404);
  }
});
