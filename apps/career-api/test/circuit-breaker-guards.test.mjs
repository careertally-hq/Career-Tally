import assert from 'node:assert/strict';
import test from 'node:test';
import { createCareerApiRouter } from '../src/handlers.mjs';

const TOKEN_ENTRIES = [['tok-test', 'default']];
const QUEUE_ID = '11111111-1111-4111-8111-111111111111';

function makeRouter() {
  const fakeClient = { async query() { return { rows: [] }; } };
  return createCareerApiRouter({
    pool: { dummy: true },
    tokenEntries: TOKEN_ENTRIES,
    withTenantTx: async (_pool, _tenantId, fn) => fn(fakeClient)
  });
}

async function postTransition(router, body) {
  return router.handle({
    method: 'POST',
    path: `/v1/queue/${QUEUE_ID}/transition`,
    headers: { authorization: 'Bearer tok-test' },
    body
  });
}

test('CT-04: rejects explicit human_submit_required=false or auto_submit=true with 422', async () => {
  const router = makeRouter();
  const r1 = await postTransition(router, { to_state: 'submitted', actor: 'qa', human_submit_required: false });
  assert.equal(r1.status, 422);
  assert.equal(r1.body.error, 'GR04_VIOLATION');
  assert.equal(r1.body.human_submit_required, true);

  const r2 = await postTransition(router, { to_state: 'queued_for_apply', actor: 'qa', auto_submit: true });
  assert.equal(r2.status, 422);
  assert.equal(r2.body.error, 'GR04_VIOLATION');
});

test('CT-04: enforces loop_count <= 3 cap with 422 LOOP_CAP_EXCEEDED', async () => {
  const router = makeRouter();
  const r = await postTransition(router, { to_state: 'apply_prepped', actor: 'qa', loop_count: 4 });
  assert.equal(r.status, 422);
  assert.equal(r.body.error, 'LOOP_CAP_EXCEEDED');
  assert.equal(r.body.human_submit_required, true);
});

test('CT-04: enforces evidence_atom_ids provenance with 422', async () => {
  const router = makeRouter();
  const rEmpty = await postTransition(router, { to_state: 'apply_prepped', actor: 'qa', evidence_atom_ids: [] });
  assert.equal(rEmpty.status, 422);
  assert.equal(rEmpty.body.error, 'PROVENANCE_REQUIRED');

  const rUnknown = await postTransition(router, {
    to_state: 'apply_prepped',
    actor: 'qa',
    evidence_atom_ids: ['atom:valid', 'atom:bogus'],
    verified_atom_ids: ['atom:valid']
  });
  assert.equal(rUnknown.status, 422);
  assert.equal(rUnknown.body.error, 'UNVERIFIED_EVIDENCE_ATOM');
});
