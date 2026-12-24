import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ALLOWED_PORTALS, validateSearchProfile } from '../src/contracts.mjs';
import { createDatabasePool, withTenantTransaction } from '../src/db.mjs';
import { SEARCH_PREFS_CHANNEL, createCareerApiRouter } from '../src/handlers.mjs';

/**
 * In-memory tenant-scoped mock mirroring app.search_profile and app.search_watchlist RLS.
 */
function makeTenantScopedMockPool() {
  const profiles = new Map(); // tenant_id -> row
  const watchlist = []; // array of rows
  const queries = [];
  let currentTenant = null;
  let seq = 1;

  function requireTenant() {
    if (!currentTenant || !currentTenant.trim()) {
      const err = new Error('SECURITY_VIOLATION: app.current_tenant_id session setting is required');
      err.code = '42501';
      throw err;
    }
    return currentTenant;
  }

  const client = {
    async query(sql, params = []) {
      const trimmed = sql.trim();
      queries.push({ sql: trimmed, params });

      if (trimmed === 'BEGIN' || trimmed === 'COMMIT' || trimmed === 'ROLLBACK') {
        if (trimmed === 'COMMIT' || trimmed === 'ROLLBACK') currentTenant = null;
        return { rows: [] };
      }
      if (trimmed.includes("set_config('app.current_tenant_id'")) {
        currentTenant = params[0];
        return { rows: [{ set_config: currentTenant }] };
      }

      const activeTenant = requireTenant();

      if (trimmed.includes('FROM app.search_profile')) {
        const row = profiles.get(params[0]);
        return { rows: row && row.tenant_id === activeTenant ? [structuredClone(row)] : [] };
      }

      if (trimmed.startsWith('INSERT INTO app.search_profile')) {
        const now = new Date().toISOString();
        const row = {
          tenant_id: params[0],
          remote_enabled: params[1],
          remote_regions: [...params[2]],
          hybrid_enabled: params[3],
          onsite_enabled: params[4],
          home_city: params[5],
          home_state: params[6],
          home_postal_code: params[7],
          home_country: params[8],
          max_commute_minutes: params[9],
          max_radius_miles: params[10],
          allowed_states: [...params[11]],
          target_titles: [...params[12]],
          required_keywords: [...params[13]],
          excluded_keywords: [...params[14]],
          excluded_companies: [...params[15]],
          min_salary_remote: params[16],
          min_salary_hybrid: params[17],
          min_salary_onsite: params[18],
          min_fit_score: params[19],
          enabled_portals: [...params[20]],
          schedule_enabled: params[21],
          schedule_cron: params[22],
          schedule_timezone: params[23],
          human_submit_required: true,
          created_at: profiles.get(params[0])?.created_at ?? now,
          updated_at: now
        };
        if (row.tenant_id !== activeTenant) {
          const err = new Error('new row violates row-level security policy');
          err.code = '42501';
          throw err;
        }
        profiles.set(row.tenant_id, row);
        return { rows: [structuredClone(row)] };
      }

      if (trimmed.includes('FROM app.search_watchlist')) {
        const onlyEnabled = trimmed.includes('WHERE enabled = TRUE');
        const rows = watchlist
          .filter((r) => r.tenant_id === activeTenant && (!onlyEnabled || r.enabled))
          .sort((a, b) => a.display_name.localeCompare(b.display_name))
          .map((r) => structuredClone(r));
        return { rows };
      }

      if (trimmed.startsWith('INSERT INTO app.search_watchlist')) {
        const [tenant_id, company_key, display_name, careers_url, portal_hint, routing_mode, enabled] = params;
        if (tenant_id !== activeTenant) {
          const err = new Error('new row violates row-level security policy');
          err.code = '42501';
          throw err;
        }
        const now = new Date().toISOString();
        const existingIdx = watchlist.findIndex((r) => r.tenant_id === tenant_id && r.company_key === company_key);
        const row = {
          watchlist_id: existingIdx >= 0 ? watchlist[existingIdx].watchlist_id : `00000000-0000-4000-8000-${String(seq++).padStart(12, '0')}`,
          tenant_id,
          company_key,
          display_name,
          careers_url,
          portal_hint,
          routing_mode,
          enabled,
          created_at: existingIdx >= 0 ? watchlist[existingIdx].created_at : now,
          updated_at: now
        };
        if (existingIdx >= 0) {
          watchlist[existingIdx] = row;
        } else {
          watchlist.push(row);
        }
        return { rows: [structuredClone(row)] };
      }

      if (trimmed.startsWith('DELETE FROM app.search_watchlist')) {
        const key = params[0];
        const idx = watchlist.findIndex((r) => r.tenant_id === activeTenant && r.company_key === key);
        if (idx === -1) return { rows: [] };
        const [removed] = watchlist.splice(idx, 1);
        return { rows: [{ company_key: removed.company_key }] };
      }

      return { rows: [] };
    },
    release() {}
  };

  return {
    queries,
    async connect() {
      return client;
    },
    async query(sql, params = []) {
      return client.query(sql, params);
    }
  };
}

function makeMockRedis() {
  const published = [];
  return {
    isOpen: true,
    published,
    async publish(channel, message) {
      published.push({ channel, message: JSON.parse(message) });
      return 1;
    }
  };
}

const VALID_PROFILE = {
  remote_enabled: true,
  remote_regions: ['US-Nationwide'],
  hybrid_enabled: true,
  onsite_enabled: false,
  home_city: 'Austin',
  home_state: 'TX',
  home_postal_code: '78701',
  home_country: 'US',
  max_commute_minutes: 45,
  max_radius_miles: 35,
  allowed_states: ['TX'],
  target_titles: ['Staff Software Engineer', 'Platform Engineer'],
  required_keywords: ['PostgreSQL'],
  excluded_keywords: ['unpaid'],
  excluded_companies: ['ExampleBadCorp'],
  min_salary_remote: 180000,
  min_salary_hybrid: 175000,
  min_salary_onsite: null,
  min_fit_score: 70,
  enabled_portals: ['workday', 'greenhouse', 'lever', 'ashby'],
  schedule_enabled: true,
  schedule_cron: '0 8 * * *',
  schedule_timezone: 'America/New_York',
  human_submit_required: true
};

test('1. validateSearchProfile and PUT /v1/search-preferences return 422 on GR-04 violation', async () => {
  const invalid = validateSearchProfile({ ...VALID_PROFILE, human_submit_required: false });
  assert.equal(invalid.ok, false);
  assert.equal(invalid.status, 422);
  assert.equal(invalid.error, 'GR04_HUMAN_SUBMIT_REQUIRED');

  const pool = makeTenantScopedMockPool();
  const router = createCareerApiRouter({
    pool,
    tokenEntries: [['tok-a', 'tenant-a']]
  });
  const res = await router.handle({
    method: 'PUT',
    path: '/v1/search-preferences',
    headers: { authorization: 'Bearer tok-a' },
    body: { ...VALID_PROFILE, human_submit_required: false }
  });
  assert.equal(res.status, 422);
  assert.equal(res.body.error, 'GR04_HUMAN_SUBMIT_REQUIRED');
  assert.equal(res.body.human_submit_required, true);
});

test('2. PUT /v1/search-preferences returns 422 when hybrid/onsite enabled without home_city or home_postal_code', async () => {
  const pool = makeTenantScopedMockPool();
  const router = createCareerApiRouter({
    pool,
    tokenEntries: [['tok-a', 'tenant-a']]
  });

  const resHybrid = await router.handle({
    method: 'PUT',
    path: '/v1/search-preferences',
    headers: { authorization: 'Bearer tok-a' },
    body: {
      ...VALID_PROFILE,
      hybrid_enabled: true,
      onsite_enabled: false,
      home_city: '',
      home_postal_code: ''
    }
  });
  assert.equal(resHybrid.status, 422);
  assert.equal(resHybrid.body.error, 'HOME_LOCATION_REQUIRED');

  const resOnsite = await router.handle({
    method: 'PUT',
    path: '/v1/search-preferences',
    headers: { authorization: 'Bearer tok-a' },
    body: {
      ...VALID_PROFILE,
      hybrid_enabled: false,
      onsite_enabled: true,
      home_city: '   ',
      home_postal_code: null
    }
  });
  assert.equal(resOnsite.status, 422);
  assert.equal(resOnsite.body.error, 'HOME_LOCATION_REQUIRED');

  // Verify ALLOWED_PORTALS exported and enforced
  assert.ok(ALLOWED_PORTALS.includes('monster'));
  const badPortal = validateSearchProfile({ ...VALID_PROFILE, enabled_portals: ['unknown_portal'] });
  assert.equal(badPortal.ok, false);
  assert.equal(badPortal.status, 422);
});

test('3. GET /v1/search-preferences synthesizes defaults before first save', async () => {
  const pool = makeTenantScopedMockPool();
  const router = createCareerApiRouter({
    pool,
    tokenEntries: [['tok-a', 'tenant-a']]
  });

  const res = await router.handle({
    method: 'GET',
    path: '/v1/search-preferences',
    headers: { authorization: 'Bearer tok-a' }
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.is_default, true);
  assert.equal(res.body.profile.tenant_id, 'tenant-a');
  assert.equal(res.body.profile.human_submit_required, true);
  assert.equal(res.body.profile.remote_enabled, true);
  assert.deepEqual(res.body.watchlist, []);
});

test('4. PUT upserts profile, publishes Redis event, and isolates tenants', async () => {
  const pool = makeTenantScopedMockPool();
  const redisClient = makeMockRedis();
  const router = createCareerApiRouter({
    pool,
    redisClient,
    tokenEntries: [
      ['tok-a', 'tenant-a'],
      ['tok-b', 'tenant-b']
    ]
  });

  const putRes = await router.handle({
    method: 'PUT',
    path: '/v1/search-preferences',
    headers: { authorization: 'Bearer tok-a' },
    body: VALID_PROFILE
  });
  assert.equal(putRes.status, 200);
  assert.equal(putRes.body.profile.tenant_id, 'tenant-a');
  assert.equal(putRes.body.profile.human_submit_required, true);
  assert.equal(redisClient.published.length, 1);
  assert.equal(redisClient.published[0].channel, SEARCH_PREFS_CHANNEL);
  assert.equal(redisClient.published[0].message.tenant_id, 'tenant-a');

  // Tenant B must not see Tenant A's saved profile
  const getB = await router.handle({
    method: 'GET',
    path: '/v1/search-preferences',
    headers: { authorization: 'Bearer tok-b' }
  });
  assert.equal(getB.status, 200);
  assert.equal(getB.body.is_default, true);
  assert.equal(getB.body.profile.tenant_id, 'tenant-b');
  assert.deepEqual(getB.body.profile.target_titles, []);
});

test('5. Watchlist upsert, cross-tenant delete isolation (404), query preview, and owner delete (200)', async () => {
  const pool = makeTenantScopedMockPool();
  const router = createCareerApiRouter({
    pool,
    tokenEntries: [
      ['tok-a', 'tenant-a'],
      ['tok-b', 'tenant-b']
    ]
  });

  await router.handle({
    method: 'PUT',
    path: '/v1/search-preferences',
    headers: { authorization: 'Bearer tok-a' },
    body: VALID_PROFILE
  });

  const addRes = await router.handle({
    method: 'POST',
    path: '/v1/search-preferences/watchlist',
    headers: { authorization: 'Bearer tok-a' },
    body: {
      display_name: 'Synthetic Cloud Labs',
      careers_url: 'https://boards.greenhouse.io/synthetic-cloud-labs',
      portal_hint: 'greenhouse',
      routing_mode: 'audit_queue'
    }
  });
  assert.equal(addRes.status, 200);
  assert.equal(addRes.body.item.company_key, 'synthetic-cloud-labs');
  assert.equal(addRes.body.item.routing_mode, 'audit_queue');

  // Tenant B cannot delete Tenant A's watchlist item
  const delB = await router.handle({
    method: 'DELETE',
    path: '/v1/search-preferences/watchlist/synthetic-cloud-labs',
    headers: { authorization: 'Bearer tok-b' }
  });
  assert.equal(delB.status, 404);

  // Preview queries includes Remote, Hybrid, and active Watchlist entry (not Onsite since disabled)
  const previewRes = await router.handle({
    method: 'POST',
    path: '/v1/search-preferences/preview-queries',
    headers: { authorization: 'Bearer tok-a' },
    body: {}
  });
  assert.equal(previewRes.status, 200);
  assert.equal(previewRes.body.human_submit_required, true);
  assert.ok(previewRes.body.queries.some((q) => q.mode === 'remote'));
  assert.ok(previewRes.body.queries.some((q) => q.mode === 'hybrid'));
  assert.ok(!previewRes.body.queries.some((q) => q.mode === 'onsite'));
  assert.ok(previewRes.body.queries.some((q) => q.mode === 'watchlist' && q.company_key === 'synthetic-cloud-labs'));

  // Owner Tenant A deletes watchlist entry
  const delA = await router.handle({
    method: 'DELETE',
    path: '/v1/search-preferences/watchlist/synthetic-cloud-labs',
    headers: { authorization: 'Bearer tok-a' }
  });
  assert.equal(delA.status, 200);
  assert.equal(delA.body.deleted, true);
  assert.equal(delA.body.company_key, 'synthetic-cloud-labs');
});

test('6. Fail-closed DB query rejects when app.current_tenant_id is unset', async () => {
  const mockPool = makeTenantScopedMockPool();
  await assert.rejects(
    () => mockPool.query('SELECT * FROM app.search_profile WHERE tenant_id = $1', ['tenant-a']),
    (err) => err.code === '42501'
  );
  await assert.rejects(
    () => withTenantTransaction(mockPool, '', async () => {}),
    /SECURITY_VIOLATION/
  );

  // Live PostgreSQL RLS test when TEST_DATABASE_URL is configured
  const testDbUrl = process.env.TEST_DATABASE_URL;
  if (testDbUrl) {
    const realPool = createDatabasePool(testDbUrl);
    try {
      await assert.rejects(
        () => realPool.query('SELECT * FROM app.search_profile'),
        (err) => err.code === '42501'
      );
      await assert.rejects(
        () => realPool.query('SELECT * FROM app.search_watchlist'),
        (err) => err.code === '42501'
      );
    } finally {
      await realPool.end();
    }
  }
});
