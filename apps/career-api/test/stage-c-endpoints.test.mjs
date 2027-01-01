import assert from 'node:assert/strict';
import test from 'node:test';
import { createCareerApiRouter } from '../src/handlers.mjs';

const TOKEN_ENTRIES = [['tok-a', 'tenant-a'], ['tok-b', 'tenant-b']];

test('Stage C: /v1/claims, /v1/artifacts, and /v1/linkedin fail closed (401)', async () => {
  const router = createCareerApiRouter({ pool: { dummy: true }, tokenEntries: TOKEN_ENTRIES });
  for (const [method, path] of [
    ['GET', '/v1/claims'],
    ['GET', '/v1/artifacts'],
    ['GET', '/v1/linkedin'],
    ['PUT', '/v1/linkedin/headline']
  ]) {
    const res = await router.handle({ method, path, headers: {}, body: {} });
    assert.equal(res.status, 401, `${method} ${path} should return 401`);
  }
});

test('Stage C: GET /v1/claims and /v1/artifacts return tenant-scoped lists and handle empty/missing cleanly', async () => {
  const fakeClient = {
    async query(sql) {
      if (sql.includes('FROM claim')) {
        return { rows: [{ claim_id: 'c1', canonical_text: 'Led API rollout', domain: 'payments', evidence_status: 'verified' }] };
      }
      if (sql.includes('FROM app.career_artifact')) {
        return { rows: [{ artifact_id: 'a1', artifact_type: 'RESUME', title: 'Tailored Resume', version_no: 1, print_audit_status: 'pass', is_synthetic: false }] };
      }
      return { rows: [] };
    }
  };
  const router = createCareerApiRouter({
    pool: { dummy: true },
    tokenEntries: TOKEN_ENTRIES,
    withTenantTx: async (_p, _t, fn) => fn(fakeClient)
  });

  const cRes = await router.handle({ method: 'GET', path: '/v1/claims', headers: { authorization: 'Bearer tok-a' } });
  assert.equal(cRes.status, 200);
  assert.equal(cRes.body.items.length, 1);
  assert.equal(cRes.body.human_submit_required, true);

  const aRes = await router.handle({ method: 'GET', path: '/v1/artifacts', headers: { authorization: 'Bearer tok-a' } });
  assert.equal(aRes.status, 200);
  assert.equal(aRes.body.items.length, 1);
  assert.equal(aRes.body.items[0].artifact_type, 'RESUME');
});

test('Stage C: PUT /v1/linkedin/:section validates section, enforces GR-04 422, and persists tenant-scoped text', async () => {
  let capturedTenant = null;
  const fakeClient = {
    async query(sql, params) {
      if (sql.includes('INSERT INTO app.linkedin_section')) {
        capturedTenant = params[0];
        return {
          rows: [{
            section_key: params[1],
            current_text: params[2],
            draft_text: params[3],
            updated_at: '2026-12-29T15:00:00.000Z'
          }]
        };
      }
      return { rows: [] };
    }
  };
  const router = createCareerApiRouter({
    pool: { dummy: true },
    tokenEntries: TOKEN_ENTRIES,
    withTenantTx: async (_p, tenantId, fn) => {
      capturedTenant = tenantId;
      return fn(fakeClient);
    }
  });

  const badSec = await router.handle({
    method: 'PUT',
    path: '/v1/linkedin/invalid',
    headers: { authorization: 'Bearer tok-a' },
    body: { current_text: 'x', draft_text: 'y' }
  });
  assert.equal(badSec.status, 400);
  assert.equal(badSec.body.error, 'INVALID_LINKEDIN_SECTION');

  const gr04 = await router.handle({
    method: 'PUT',
    path: '/v1/linkedin/headline',
    headers: { authorization: 'Bearer tok-a' },
    body: { current_text: 'x', draft_text: 'y', human_submit_required: false }
  });
  assert.equal(gr04.status, 422);
  assert.equal(gr04.body.error, 'GR04_VIOLATION');

  const ok = await router.handle({
    method: 'PUT',
    path: '/v1/linkedin/about',
    headers: { authorization: 'Bearer tok-b' },
    body: { current_text: 'Current about', draft_text: 'Draft about' }
  });
  assert.equal(ok.status, 200);
  assert.equal(capturedTenant, 'tenant-b');
  assert.equal(ok.body.section.section_key, 'about');
  assert.equal(ok.body.section.current_text, 'Current about');
  assert.equal(ok.body.human_submit_required, true);
});
