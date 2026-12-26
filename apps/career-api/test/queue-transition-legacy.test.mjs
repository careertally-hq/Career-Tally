import assert from 'node:assert/strict';
import test from 'node:test';
import { createCareerApiRouter } from '../src/handlers.mjs';

const TOKEN_ENTRIES = [['tok-test', 'default']];
const QUEUE_ID = '11111111-1111-4111-8111-111111111111';

test('POST /v1/queue/:id/transition falls back to legacy career_tally_queue and records event', async () => {
  const executed = [];
  const fakeClient = {
    async query(sql, params) {
      executed.push({ sql, params });
      if (sql.includes('FROM ops.opportunity_queue')) return { rows: [] };
      if (sql.includes('FROM career_tally_queue q')) {
        return {
          rows: [{
            queue_id: QUEUE_ID,
            queue_state: 'audited',
            company_name: 'Example Corp',
            role_title: 'Program Manager'
          }]
        };
      }
      if (sql.includes('UPDATE career_tally_queue')) {
        return {
          rows: [{
            queue_id: QUEUE_ID,
            queue_state: 'queued_for_apply',
            queued_for_apply_at: '2026-12-26T17:00:00.000Z',
            updated_at: '2026-12-26T17:00:00.000Z'
          }]
        };
      }
      return { rows: [] };
    }
  };

  const router = createCareerApiRouter({
    pool: { dummy: true },
    tokenEntries: TOKEN_ENTRIES,
    withTenantTx: async (_pool, _tenantId, fn) => fn(fakeClient)
  });

  const res = await router.handle({
    method: 'POST',
    path: `/v1/queue/${QUEUE_ID}/transition`,
    headers: { authorization: 'Bearer tok-test' },
    body: {
      to_state: 'queued_for_apply',
      actor: 'human_select_apply',
      note: 'Promoted via NodeRed /career-tally/select-apply',
      human_submit_required: true
    }
  });

  assert.equal(res.status, 200);
  assert.equal(res.body.source, 'legacy_queue');
  assert.equal(res.body.item.company_name, 'Example Corp');
  assert.equal(res.body.item.role_title, 'Program Manager');
  assert.equal(res.body.transition.from_state, 'audited');
  assert.equal(res.body.transition.to_state, 'queued_for_apply');
  assert.equal(res.body.human_submit_required, true);
  assert.ok(executed.some((e) => e.sql.includes('INSERT INTO career_tally_queue_event')));
});

test('POST /v1/queue/:id/transition blocks submitted without human_confirmed on legacy path (GR-04)', async () => {
  const router = createCareerApiRouter({
    pool: { dummy: true },
    tokenEntries: TOKEN_ENTRIES,
    withTenantTx: async () => {
      throw new Error('Should not query DB when GR-04 blocks');
    }
  });

  const res = await router.handle({
    method: 'POST',
    path: `/v1/queue/${QUEUE_ID}/transition`,
    headers: { authorization: 'Bearer tok-test' },
    body: {
      to_state: 'submitted',
      actor: 'bot'
    }
  });
  assert.equal(res.status, 403);
  assert.equal(res.body.error, 'HUMAN_CONFIRMATION_REQUIRED');
  assert.equal(res.body.human_submit_required, true);
});
