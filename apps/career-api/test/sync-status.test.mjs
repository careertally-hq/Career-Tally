import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { loadConfig } from '../src/config.mjs';
import { createCareerApiRouter } from '../src/handlers.mjs';

const TOKEN_ENTRIES = [['tok-alpha', 'tenant-alpha']];

test('GET /healthz reports migration_target 0008 and sync_endpoint', async () => {
  const router = createCareerApiRouter({
    pool: {},
    tokenEntries: TOKEN_ENTRIES,
    checkPgHealth: async () => ({
      postgres: { status: 'ok' },
      pgvector: { status: 'ok', version: '1.0.0' }
    }),
    checkRedis: async () => ({ status: 'ok' })
  });

  const res = await router.handle({ method: 'GET', path: '/healthz' });
  assert.equal(res.status, 200);
  assert.equal(res.body.human_submit_required, true);
  assert.equal(res.body.migration_target, '0008');
  assert.equal(res.body.sync_endpoint, '/v1/system/sync-status');
});

test('GET /v1/system/sync-status requires Bearer auth', async () => {
  const router = createCareerApiRouter({ pool: {}, tokenEntries: TOKEN_ENTRIES });
  const res = await router.handle({ method: 'GET', path: '/v1/system/sync-status' });
  assert.equal(res.status, 401);
});

test('GET /v1/system/sync-status returns full AI & Docker telemetry', async () => {
  const fakeClient = {
    async query(sql) {
      if (sql.includes('schema_migrations')) return { rows: [{ level: '0008' }] };
      if (sql.includes('public.applications')) return { rows: [{ cnt: 7 }] };
      if (sql.includes('app.career_artifact')) return { rows: [{ cnt: 12 }] };
      if (sql.includes('COUNT(*)::int AS cnt FROM ops.opportunity_queue')) return { rows: [{ cnt: 9 }] };
      if (sql.includes('app.search_profile')) return { rows: [{ cnt: 1 }] };
      if (sql.includes('app.search_watchlist')) return { rows: [{ cnt: 4 }] };
      if (sql.includes('last_search_runner_at')) {
        return {
          rows: [{
            last_search_runner_at: '2026-12-25T13:00:00.000Z',
            last_apply_runner_at: '2026-12-25T07:00:00.000Z'
          }]
        };
      }
      return { rows: [] };
    }
  };

  const router = createCareerApiRouter({
    pool: { dummy: true },
    tokenEntries: TOKEN_ENTRIES,
    redisConfigured: true,
    redisClient: {
      keys: async (pattern) => {
        assert.equal(pattern, 'lock:intake:*');
        return ['lock:intake:abc', 'lock:intake:def'];
      }
    },
    withTenantTx: async (_pool, tenantId, fn) => {
      assert.equal(tenantId, 'tenant-alpha');
      return fn(fakeClient);
    },
    checkPgHealth: async () => ({
      postgres: { status: 'ok' },
      pgvector: { status: 'ok', version: '1.0.0' }
    }),
    checkRedis: async () => ({ status: 'ok' }),
    litellmBaseUrl: 'http://litellm.test:4000',
    noderedBaseUrl: 'http://nodered.test:1880',
    fetchImpl: async () => ({ ok: true, status: 200 })
  });

  const res = await router.handle({
    method: 'GET',
    path: '/v1/system/sync-status',
    headers: { authorization: 'Bearer tok-alpha' }
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.human_submit_required, true);
  assert.equal(res.body.postgres.migration_level, '0008');
  assert.equal(res.body.postgres.counts.applications, 7);
  assert.equal(res.body.postgres.counts.career_artifact, 12);
  assert.equal(res.body.postgres.counts.opportunity_queue, 9);
  assert.equal(res.body.postgres.counts.search_profile, 1);
  assert.equal(res.body.postgres.counts.search_watchlist, 4);
  assert.equal(res.body.redis.active_intake_locks, 2);
  assert.equal(res.body.litellm.status, 'ok');
  assert.equal(res.body.nodered.status, 'ok');
  assert.equal(res.body.hermes.last_search_runner_at, '2026-12-25T13:00:00.000Z');
  assert.equal(res.body.hermes.last_apply_runner_at, '2026-12-25T07:00:00.000Z');
});

test('GET /v1/system/sync-status handles unreachable litellm/nodered gracefully without 500', async () => {
  const router = createCareerApiRouter({
    pool: { dummy: true },
    tokenEntries: TOKEN_ENTRIES,
    redisConfigured: true,
    redisClient: { keys: async () => [] },
    withTenantTx: async (_pool, _tenantId, fn) => fn({ async query() { return { rows: [] }; } }),
    checkPgHealth: async () => ({
      postgres: { status: 'ok' },
      pgvector: { status: 'ok', version: '1.0.0' }
    }),
    checkRedis: async () => ({ status: 'ok' }),
    litellmBaseUrl: 'http://litellm.offline:4000',
    noderedBaseUrl: 'http://nodered.offline:1880',
    fetchImpl: async () => { throw new Error('ECONNREFUSED'); }
  });

  const res = await router.handle({
    method: 'GET',
    path: '/v1/system/sync-status',
    headers: { authorization: 'Bearer tok-alpha' }
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.litellm.status, 'unreachable');
  assert.equal(res.body.litellm.models['ct-private'], 'unreachable');
  assert.equal(res.body.nodered.status, 'unreachable');
  assert.equal(res.body.nodered.webhooks.queue, 'unreachable');
});

test('loadConfig resolves LITELLM_API_KEY_FILE and telemetry URLs', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ct-cfg-'));
  try {
    const keyFile = join(dir, 'litellm_api_key');
    writeFileSync(keyFile, 'test-litellm-placeholder\n', 'utf8');
    const cfg = loadConfig({
      LITELLM_BASE_URL: 'http://litellm.local:4000/',
      LITELLM_API_KEY_FILE: keyFile,
      NODERED_BASE_URL: 'http://nodered.local:1880/'
    });
    assert.equal(cfg.litellmBaseUrl, 'http://litellm.local:4000');
    assert.equal(cfg.litellmApiKey, 'test-litellm-placeholder');
    assert.equal(cfg.noderedBaseUrl, 'http://nodered.local:1880');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('sync-status isolates failed table queries with SAVEPOINT so search_profile/watchlist still return', async () => {
  const seenSql = [];
  const fakeClient = {
    async query(sql) {
      seenSql.push(sql);
      if (sql.includes('schema_migrations')) throw new Error('relation "schema_migrations" does not exist');
      if (sql.includes('public.applications')) throw new Error('relation "public.applications" does not exist');
      if (sql.includes('app.search_profile')) return { rows: [{ cnt: 1 }] };
      if (sql.includes('app.search_watchlist')) return { rows: [{ cnt: 5 }] };
      return { rows: [{ cnt: 0 }] };
    }
  };
  const router = createCareerApiRouter({
    pool: { dummy: true },
    tokenEntries: TOKEN_ENTRIES,
    withTenantTx: async (_pool, _tenantId, fn) => fn(fakeClient),
    checkPgHealth: async () => ({
      postgres: { status: 'ok' },
      pgvector: { status: 'ok', version: '1.0.0' }
    }),
    checkRedis: async () => ({ status: 'ok' })
  });
  const res = await router.handle({
    method: 'GET',
    path: '/v1/system/sync-status',
    headers: { authorization: 'Bearer tok-alpha' }
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.postgres.counts.search_profile, 1);
  assert.equal(res.body.postgres.counts.search_watchlist, 5);
  assert.ok(seenSql.some((s) => s.startsWith('SAVEPOINT ')));
  assert.ok(seenSql.some((s) => s.startsWith('ROLLBACK TO SAVEPOINT ')));
});

test('sync-status falls back to public.career_tally_queue when ops.opportunity_queue is empty', async () => {
  const fakeClient = {
    async query(sql) {
      if (sql.includes('COUNT(*)::int AS cnt FROM ops.opportunity_queue')) return { rows: [{ cnt: 0 }] };
      if (sql.includes('COUNT(*)::int AS cnt FROM public.career_tally_queue')) return { rows: [{ cnt: 51 }] };
      if (sql.includes('FROM public.career_tally_queue')) {
        return {
          rows: [{
            last_search_runner_at: '2026-12-14T13:03:48.000Z',
            last_apply_runner_at: '2026-12-26T07:00:00.000Z'
          }]
        };
      }
      if (sql.includes("generic_purpose LIKE 'synthetic:%'")) return { rows: [{ cnt: 1 }] };
      if (sql.includes('app.career_artifact')) return { rows: [{ cnt: 12 }] };
      return { rows: [{ cnt: 0 }] };
    }
  };
  const router = createCareerApiRouter({
    pool: { dummy: true },
    tokenEntries: TOKEN_ENTRIES,
    withTenantTx: async (_pool, _tenantId, fn) => fn(fakeClient),
    checkPgHealth: async () => ({
      postgres: { status: 'ok' },
      pgvector: { status: 'ok', version: '1.0.0' }
    }),
    checkRedis: async () => ({ status: 'ok' })
  });
  const res = await router.handle({
    method: 'GET',
    path: '/v1/system/sync-status',
    headers: { authorization: 'Bearer tok-alpha' }
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.postgres.counts.opportunity_queue, 0);
  assert.equal(res.body.postgres.counts.legacy_queue, 51);
  assert.equal(res.body.postgres.counts.synthetic_artifacts, 1);
  assert.equal(res.body.hermes.last_search_runner_at, '2026-12-14T13:03:48.000Z');
  assert.equal(res.body.hermes.last_apply_runner_at, '2026-12-26T07:00:00.000Z');
  assert.equal(res.body.hermes.cron_source, 'postgres_queue');
});
