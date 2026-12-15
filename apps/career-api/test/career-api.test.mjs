import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { authenticateBearerToken, buildTokenMap, loadConfig } from '../src/config.mjs';
import { sha256Text } from '../src/contracts.mjs';
import { withTenantTransaction } from '../src/db.mjs';
import { createCareerApiRouter } from '../src/handlers.mjs';
import { createCareerApiServer } from '../src/server.mjs';

const UUID_1 = '11111111-1111-4111-8111-111111111111';
const UUID_2 = '22222222-2222-4222-8222-222222222222';
const UUID_3 = '33333333-3333-4333-8333-333333333333';

function makeMockPool(handler) {
  const queries = [];
  const client = {
    async query(sql, params = []) {
      queries.push({ sql: sql.trim(), params });
      return handler(sql.trim(), params, queries);
    },
    release() {}
  };
  return {
    queries,
    async connect() {
      return client;
    },
    async query(sql, params = []) {
      queries.push({ sql: sql.trim(), params });
      return handler(sql.trim(), params, queries);
    }
  };
}

test('buildTokenMap and authenticateBearerToken fail closed', () => {
  assert.equal(authenticateBearerToken('Bearer anything', []), null);
  const tokens = buildTokenMap({
    CAREER_API_TOKEN: 'tok-default',
    CAREER_API_TOKENS: JSON.stringify({ 'tok-alpha': 'tester-alpha' })
  });
  assert.equal(authenticateBearerToken(null, tokens), null);
  assert.equal(authenticateBearerToken('Basic abc', tokens), null);
  assert.equal(authenticateBearerToken('Bearer wrong', tokens), null);
  assert.deepEqual(authenticateBearerToken('Bearer tok-default', tokens), { tenantId: 'default' });
  assert.deepEqual(authenticateBearerToken('Bearer tok-alpha', tokens), { tenantId: 'tester-alpha' });
});

test('withTenantTransaction enforces BEGIN, local set_config, COMMIT and ROLLBACK on error', async () => {
  const pool = makeMockPool(async () => ({ rows: [{ ok: 1 }] }));
  const result = await withTenantTransaction(pool, 'tester-alpha', async (client) => {
    const res = await client.query('SELECT 1 AS ok');
    return res.rows[0].ok;
  });
  assert.equal(result, 1);
  assert.equal(pool.queries[0].sql, 'BEGIN');
  assert.match(pool.queries[1].sql, /set_config\('app\.current_tenant_id'/);
  assert.deepEqual(pool.queries[1].params, ['tester-alpha']);
  assert.equal(pool.queries[3].sql, 'COMMIT');

  const errPool = makeMockPool(async (sql) => {
    if (sql === 'BOOM') throw new Error('db failure');
    return { rows: [] };
  });
  await assert.rejects(
    () => withTenantTransaction(errPool, 'tester-alpha', async (client) => client.query('BOOM')),
    /db failure/
  );
  assert.equal(errPool.queries.at(-1).sql, 'ROLLBACK');
  await assert.rejects(() => withTenantTransaction(pool, '  ', async () => {}), /SECURITY_VIOLATION/);
});

test('GET /healthz reports PG, pgvector, and optional Redis cleanly', async () => {
  const healthyRouter = createCareerApiRouter({
    pool: null,
    redisConfigured: true,
    checkPgHealth: async () => ({
      postgres: { status: 'ok' },
      pgvector: { status: 'ok', version: '0.8.0' }
    }),
    checkRedis: async () => ({ status: 'ok', configured: true })
  });
  const okRes = await healthyRouter.handle({ method: 'GET', path: '/healthz' });
  assert.equal(okRes.status, 200);
  assert.equal(okRes.body.status, 'ok');
  assert.equal(okRes.body.human_submit_required, true);

  const degradedRouter = createCareerApiRouter({
    pool: null,
    redisConfigured: true,
    redisRequired: false,
    checkPgHealth: async () => ({
      postgres: { status: 'ok' },
      pgvector: { status: 'ok', version: '0.8.0' }
    }),
    checkRedis: async () => ({ status: 'error', configured: true })
  });
  const degRes = await degradedRouter.handle({ method: 'GET', path: '/healthz' });
  assert.equal(degRes.status, 200);
  assert.equal(degRes.body.status, 'degraded');

  const downRouter = createCareerApiRouter({
    pool: null,
    checkPgHealth: async () => ({
      postgres: { status: 'ok' },
      pgvector: { status: 'missing', version: null }
    }),
    checkRedis: async () => ({ status: 'skipped', configured: false })
  });
  const downRes = await downRouter.handle({ method: 'GET', path: '/healthz' });
  assert.equal(downRes.status, 503);
  assert.equal(downRes.body.status, 'unhealthy');
});

test('GET /v1/claims/:id enforces auth, UUID check, and tenant transaction', async () => {
  const tokenEntries = [['tok-alpha', 'tester-alpha']];
  const pool = makeMockPool(async (sql) => {
    if (sql.includes('FROM app.claim')) {
      return {
        rows: [
          {
            claim_id: UUID_1,
            approved_wording: 'Synthetic approved claim wording.',
            proposed_wording: 'Synthetic proposed wording.',
            ownership_level: 'led',
            maximum_claim_strength: 'led',
            confidentiality_level: 'public_safe',
            confidence: '0.950',
            review_status: 'approved'
          }
        ]
      };
    }
    return { rows: [] };
  });

  const router = createCareerApiRouter({ pool, tokenEntries });
  const unauth = await router.handle({ method: 'GET', path: `/v1/claims/${UUID_1}` });
  assert.equal(unauth.status, 401);

  const badId = await router.handle({
    method: 'GET',
    path: '/v1/claims/not-a-uuid',
    headers: { authorization: 'Bearer tok-alpha' }
  });
  assert.equal(badId.status, 400);

  const ok = await router.handle({
    method: 'GET',
    path: `/v1/claims/${UUID_1}`,
    headers: { authorization: 'Bearer tok-alpha' }
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.eligible_for_external_use, true);
  assert.equal(ok.body.human_submit_required, true);
  assert.equal(pool.queries[1].params[0], 'tester-alpha');
});

test('POST /v1/artifacts/draft, approve, and GET approval enforce append-only ledger and digest match', async () => {
  const tokenEntries = [['tok-alpha', 'tester-alpha']];
  const content = 'Synthetic tailored resume summary';
  const expectedSha = sha256Text(content);
  const stored = [];

  const pool = makeMockPool(async (sql, params) => {
    if (sql.includes('FROM app.claim')) {
      return {
        rows: [
          {
            claim_id: UUID_1,
            review_status: 'approved',
            confidentiality_level: 'public_safe',
            ownership_level: 'led',
            maximum_claim_strength: 'led',
            updated_at: '2026-12-15T00:00:00Z'
          }
        ]
      };
    }
    if (sql.startsWith('INSERT INTO app.career_artifact')) {
      const isApproved = sql.includes("'USER_APPROVED'");
      const row = isApproved
        ? {
            artifact_id: UUID_3,
            tenant_id: params[0],
            public_artifact_id: params[1],
            opportunity_id: params[2],
            queue_id: params[3],
            artifact_type: params[4],
            template_id: params[5],
            generic_purpose: params[6],
            lifecycle: 'USER_APPROVED',
            content_sha256: params[7],
            manifest_sha256: params[8],
            object_locator: params[9],
            claim_snapshot: JSON.parse(params[10]),
            is_synthetic: params[11],
            created_at: '2026-12-15T00:00:01Z'
          }
        : {
            artifact_id: UUID_2,
            tenant_id: params[0],
            opportunity_id: params[1],
            queue_id: params[2],
            artifact_type: params[3],
            template_id: params[4],
            generic_purpose: params[5],
            lifecycle: 'DRAFT',
            content_sha256: params[6],
            manifest_sha256: params[7],
            object_locator: params[8],
            claim_snapshot: JSON.parse(params[9]),
            is_synthetic: params[10],
            created_at: '2026-12-15T00:00:00Z'
          };
      stored.push(row);
      return { rows: [row] };
    }
    if (sql.includes('FROM app.career_artifact') && sql.includes('source_artifact_id')) {
      return { rows: [...stored].reverse() };
    }
    if (sql.includes('FROM app.career_artifact')) {
      return { rows: stored.filter((r) => r.artifact_id === params[0]) };
    }
    return { rows: [] };
  });

  const router = createCareerApiRouter({ pool, tokenEntries });
  const draftRes = await router.handle({
    method: 'POST',
    path: '/v1/artifacts/draft',
    headers: { authorization: 'Bearer tok-alpha' },
    body: {
      generic_purpose: 'synthetic-smoke-test',
      claim_id: UUID_1,
      content,
      is_synthetic: true
    }
  });
  assert.equal(draftRes.status, 201);
  assert.equal(draftRes.body.lifecycle, 'DRAFT');
  assert.equal(draftRes.body.content_sha256, expectedSha);
  assert.equal(draftRes.body.human_submit_required, true);

  // Unapproved yet -> 404 APPROVAL_NOT_FOUND
  const preApproval = await router.handle({
    method: 'GET',
    path: `/v1/artifacts/${UUID_2}/approval`,
    headers: { authorization: 'Bearer tok-alpha' }
  });
  assert.equal(preApproval.status, 404);
  assert.equal(preApproval.body.error, 'APPROVAL_NOT_FOUND');

  // Wrong sha -> 409 ARTIFACT_CHANGED
  const mismatch = await router.handle({
    method: 'POST',
    path: '/v1/artifacts/approve',
    headers: { authorization: 'Bearer tok-alpha' },
    body: {
      artifact_id: UUID_2,
      content_sha256: 'a'.repeat(64),
      approved_by: 'human-reviewer'
    }
  });
  assert.equal(mismatch.status, 409);
  assert.equal(mismatch.body.error, 'ARTIFACT_CHANGED');

  // Matching sha -> 200 USER_APPROVED append-only row
  const approveRes = await router.handle({
    method: 'POST',
    path: '/v1/artifacts/approve',
    headers: { authorization: 'Bearer tok-alpha' },
    body: {
      artifact_id: UUID_2,
      content_sha256: expectedSha,
      approved_by: 'human-reviewer'
    }
  });
  assert.equal(approveRes.status, 200);
  assert.equal(approveRes.body.lifecycle, 'USER_APPROVED');
  assert.equal(approveRes.body.human_submit_required, true);

  const checkRes = await router.handle({
    method: 'GET',
    path: `/v1/artifacts/${UUID_2}/approval`,
    headers: { authorization: 'Bearer tok-alpha' }
  });
  assert.equal(checkRes.status, 200);
  assert.equal(checkRes.body.approved_by, 'human-reviewer');
  assert.equal(checkRes.body.human_submit_required, true);
});

test('POST /v1/queue/:id/transition enforces GR-04 human_confirmed for submitted', async () => {
  const tokenEntries = [['tok-alpha', 'tester-alpha']];
  const pool = makeMockPool(async (sql, params) => {
    if (sql.includes('FROM ops.opportunity_queue') && sql.includes('FOR UPDATE')) {
      return { rows: [{ queue_id: UUID_1, queue_state: 'apply_prepped' }] };
    }
    if (sql.startsWith('UPDATE ops.opportunity_queue')) {
      return {
        rows: [
          {
            queue_id: UUID_1,
            company_name: 'Synthetic Labs',
            role_title: 'Staff Engineer',
            queue_state: params[1],
            submitted_at: '2026-12-15T00:00:00Z'
          }
        ]
      };
    }
    return { rows: [] };
  });

  const router = createCareerApiRouter({ pool, tokenEntries });

  const blocked = await router.handle({
    method: 'POST',
    path: `/v1/queue/${UUID_1}/transition`,
    headers: { authorization: 'Bearer tok-alpha' },
    body: { to_state: 'submitted', actor: 'automation' }
  });
  assert.equal(blocked.status, 403);
  assert.equal(blocked.body.error, 'HUMAN_CONFIRMATION_REQUIRED');
  assert.equal(blocked.body.human_submit_required, true);

  const allowed = await router.handle({
    method: 'POST',
    path: `/v1/queue/${UUID_1}/transition`,
    headers: { authorization: 'Bearer tok-alpha' },
    body: {
      to_state: 'submitted',
      actor: 'human-operator',
      human_confirmed: true,
      note: 'Manually submitted via ATS portal.'
    }
  });
  assert.equal(allowed.status, 200);
  assert.equal(allowed.body.item.queue_state, 'submitted');
  assert.equal(allowed.body.human_submit_required, true);
});

test('GET /v1/queue, /v1/dispatches, and POST /v1/feedback enforce tenant derivation', async () => {
  const tokenEntries = [['tok-beta', 'tester-beta']];
  const pool = makeMockPool(async (sql, params) => {
    if (sql.includes('FROM ops.opportunity_queue') && sql.includes('GROUP BY')) {
      return { rows: [{ queue_state: 'audited', count: 1 }] };
    }
    if (sql.includes('FROM ops.opportunity_queue')) {
      return { rows: [{ queue_id: UUID_1, company_name: 'Synthetic Corp', queue_state: 'audited' }] };
    }
    if (sql.includes('FROM ops.watchlist')) {
      return { rows: [{ company_key: 'syn', display_name: 'Synthetic Corp', enabled: true }] };
    }
    if (sql.includes('FROM ops.legacy_queue') && sql.includes('GROUP BY')) {
      return { rows: [{ queue_state: 'discovered', count: 2 }] };
    }
    if (sql.includes('FROM ops.legacy_queue')) {
      return { rows: [] };
    }
    if (sql.includes('FROM ops.packet_dispatch')) {
      return { rows: [{ dispatch_id: UUID_2, dispatch_status: 'VALIDATED', company_name: 'Synthetic Corp' }] };
    }
    if (sql.startsWith('INSERT INTO ops.beta_feedback')) {
      return {
        rows: [
          {
            feedback_id: UUID_3,
            tester_id: params[0],
            stage: params[1],
            rating: params[2],
            category: params[3],
            notes: params[4],
            metadata: JSON.parse(params[5]),
            created_at: '2026-12-15T00:00:00Z'
          }
        ]
      };
    }
    return { rows: [] };
  });

  const router = createCareerApiRouter({ pool, tokenEntries });

  const qRes = await router.handle({
    method: 'GET',
    path: '/v1/queue',
    headers: { authorization: 'Bearer tok-beta' }
  });
  assert.equal(qRes.status, 200);
  assert.equal(qRes.body.items.length, 1);
  assert.equal(qRes.body.legacy_queue.summary[0].count, 2);

  const dRes = await router.handle({
    method: 'GET',
    path: '/v1/dispatches',
    headers: { authorization: 'Bearer tok-beta' }
  });
  assert.equal(dRes.status, 200);
  assert.equal(dRes.body.items[0].dispatch_status, 'VALIDATED');

  // Even if request body tries to spoof tester_id: 'tester-alpha', token tenant 'tester-beta' is enforced
  const fRes = await router.handle({
    method: 'POST',
    path: '/v1/feedback',
    headers: { authorization: 'Bearer tok-beta' },
    body: {
      tester_id: 'tester-alpha',
      stage: 'review',
      rating: 5,
      category: 'ui',
      notes: 'Obsidian telemetry check passed.'
    }
  });
  assert.equal(fRes.status, 201);
  assert.equal(fRes.body.item.tester_id, 'tester-beta');
});

test('GET /v1/queue/:id resolves opportunity_queue and legacy_queue fallback, and GET /v1/feedback lists tenant feedback', async () => {
  const tokenEntries = [['tok-alpha', 'tester-alpha']];
  const pool = makeMockPool(async (sql, params) => {
    if (sql.includes('FROM ops.opportunity_queue') && sql.includes('WHERE queue_id = $1::uuid')) {
      if (params[0] === UUID_1) {
        return { rows: [{ queue_id: UUID_1, company_name: 'Alpha Labs', queue_state: 'audited' }] };
      }
      return { rows: [] };
    }
    if (sql.includes('FROM app.career_artifact') && sql.includes('WHERE queue_id = $1::uuid')) {
      return { rows: [{ artifact_id: UUID_2, lifecycle: 'DRAFT' }] };
    }
    if (sql.includes('FROM ops.packet_dispatch') && sql.includes('WHERE queue_id = $1::uuid')) {
      return { rows: [{ dispatch_id: UUID_3, dispatch_status: 'QUEUED' }] };
    }
    if (sql.includes('FROM ops.legacy_queue') && sql.includes('WHERE queue_id = $1::uuid')) {
      if (params[0] === UUID_2) {
        return { rows: [{ queue_id: UUID_2, dedupe_key: 'legacy-1', queue_state: 'discovered' }] };
      }
      return { rows: [] };
    }
    if (sql.includes('FROM ops.queue_event')) {
      return { rows: [{ event_id: UUID_3, queue_id: UUID_2, to_state: 'discovered' }] };
    }
    if (sql.includes('FROM ops.beta_feedback')) {
      return { rows: [{ feedback_id: UUID_3, tester_id: 'tester-alpha', stage: 'review', notes: 'ok' }] };
    }
    return { rows: [] };
  });

  const router = createCareerApiRouter({ pool, tokenEntries });
  const q1 = await router.handle({
    method: 'GET',
    path: `/v1/queue/${UUID_1}`,
    headers: { authorization: 'Bearer tok-alpha' }
  });
  assert.equal(q1.status, 200);
  assert.equal(q1.body.source, 'opportunity_queue');
  assert.equal(q1.body.artifacts.length, 1);
  assert.equal(q1.body.dispatches.length, 1);

  const q2 = await router.handle({
    method: 'GET',
    path: `/v1/queue/${UUID_2}`,
    headers: { authorization: 'Bearer tok-alpha' }
  });
  assert.equal(q2.status, 200);
  assert.equal(q2.body.source, 'legacy_queue');
  assert.equal(q2.body.events.length, 1);

  const fb = await router.handle({
    method: 'GET',
    path: '/v1/feedback',
    headers: { authorization: 'Bearer tok-alpha' }
  });
  assert.equal(fb.status, 200);
  assert.equal(fb.body.items.length, 1);
});

test('HTTP server transport enforces JSON, body size, method check, and security headers', async () => {
  const router = createCareerApiRouter({
    pool: makeMockPool(async () => ({ rows: [] })),
    tokenEntries: [['tok', 'default']],
    checkPgHealth: async () => ({
      postgres: { status: 'ok' },
      pgvector: { status: 'ok', version: '0.8.0' }
    }),
    checkRedis: async () => ({ status: 'skipped', configured: false })
  });
  const server = createCareerApiServer(router, { maxBodyBytes: 1024 });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

  try {
    const base = `http://127.0.0.1:${server.address().port}`;
    const health = await fetch(`${base}/healthz`);
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(health.headers.get('cache-control'), 'no-store');

    const badMethod = await fetch(`${base}/healthz`, { method: 'DELETE' });
    assert.equal(badMethod.status, 405);

    const badJson = await fetch(`${base}/v1/feedback`, {
      method: 'POST',
      headers: { authorization: 'Bearer tok', 'content-type': 'application/json' },
      body: '{not-json'
    });
    assert.equal(badJson.status, 400);

    const tooBig = await fetch(`${base}/v1/feedback`, {
      method: 'POST',
      headers: { authorization: 'Bearer tok' },
      body: 'x'.repeat(2048)
    });
    assert.equal(tooBig.status, 413);
  } finally {
    await new Promise((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
  }
});

test('loadConfig resolves *_FILE secrets and builds Postgres/Redis URLs cleanly', () => {
  const dir = mkdtempSync(join(tmpdir(), 'career-api-cfg-'));
  try {
    const dbPassFile = join(dir, 'db_pass');
    const apiTokFile = join(dir, 'api_tok');
    writeFileSync(dbPassFile, 'p@ss+word/1\n', 'utf8');
    writeFileSync(apiTokFile, 'tok/secret+2\n', 'utf8');

    const cfg = loadConfig({
      PGHOST: 'career-postgres',
      PGPORT: '5432',
      PGDATABASE: 'career_tally',
      PGUSER: 'career_tally_app',
      PGPASSWORD_FILE: dbPassFile,
      REDIS_HOST: 'career-redis',
      REDIS_PORT: '6379',
      REDIS_USERNAME: 'career_tally_app',
      REDIS_PASSWORD_FILE: apiTokFile,
      REDIS_REQUIRED: 'true',
      CAREER_API_TOKEN_FILE: apiTokFile,
      CAREER_DEFAULT_TENANT: 'default'
    });

    assert.equal(
      cfg.databaseUrl,
      'postgres://career_tally_app:p%40ss%2Bword%2F1@career-postgres:5432/career_tally'
    );
    assert.equal(
      cfg.redisUrl,
      'redis://career_tally_app:tok%2Fsecret%2B2@career-redis:6379'
    );
    assert.equal(cfg.redisRequired, true);
    assert.deepEqual(cfg.tokenEntries, [['tok/secret+2', 'default']]);
    assert.deepEqual(authenticateBearerToken('Bearer tok/secret+2', cfg.tokenEntries), {
      tenantId: 'default'
    });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
