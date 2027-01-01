import { authenticateBearerToken } from './config.mjs';
import {
  ARTIFACT_TYPES,
  DEFAULT_SEARCH_PROFILE,
  DISPATCH_STATUSES,
  HUMAN_SUBMIT_REQUIRED,
  QUEUE_STATES,
  SHA256_RE,
  WATCHLIST_PORTAL_HINTS,
  WATCHLIST_ROUTING_MODES,
  isClaimEligibleForArtifact,
  isNonEmptyString,
  isPlainObject,
  isUuid,
  normalizeCompanyKey,
  sha256Text,
  validateSearchProfile
} from './contracts.mjs';
import { checkPostgresHealth, withTenantTransaction } from './db.mjs';
import { previewJobPosting } from './job-preview.mjs';
import { checkRedisHealth } from './redis.mjs';
import { deriveCompanyName, normalizeJobUrl, parseImportInput } from './url-import.mjs';

function fail(status, error, extra = {}) {
  return {
    status,
    body: {
      error,
      human_submit_required: HUMAN_SUBMIT_REQUIRED,
      ...extra
    }
  };
}

function parseLimit(searchParams, fallback = 50, max = 200) {
  const raw = searchParams.get('limit');
  if (raw === null || raw === '') return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isInteger(parsed) || parsed < 1 || parsed > max) {
    return null;
  }
  return parsed;
}

function mapPgError(err) {
  if (!err || typeof err !== 'object') {
    return fail(500, 'INTERNAL_ERROR');
  }
  if (err.code === '42501') {
    return fail(403, 'SECURITY_VIOLATION');
  }
  if (err.code === '23505') {
    return fail(409, 'CONFLICT');
  }
  if (err.code === '23503' || err.code === '23514' || err.code === '22P02') {
    return fail(400, 'VALIDATION_FAILED');
  }
  return fail(500, 'INTERNAL_ERROR');
}

export const SEARCH_PREFS_CHANNEL = 'career:search_prefs:updated';

const PORTAL_SITE_MAP = Object.freeze({
  workday: 'myworkdayjobs.com',
  greenhouse: 'boards.greenhouse.io',
  lever: 'jobs.lever.co',
  ashby: 'jobs.ashbyhq.com',
  linkedin: 'linkedin.com/jobs',
  indeed: 'indeed.com',
  monster: 'monster.com'
});

function synthesizeDefaultProfile(tenantId) {
  return {
    tenant_id: tenantId,
    ...DEFAULT_SEARCH_PROFILE,
    remote_regions: [...DEFAULT_SEARCH_PROFILE.remote_regions],
    allowed_states: [...DEFAULT_SEARCH_PROFILE.allowed_states],
    target_titles: [...DEFAULT_SEARCH_PROFILE.target_titles],
    required_keywords: [...DEFAULT_SEARCH_PROFILE.required_keywords],
    excluded_keywords: [...DEFAULT_SEARCH_PROFILE.excluded_keywords],
    excluded_companies: [...DEFAULT_SEARCH_PROFILE.excluded_companies],
    enabled_portals: [...DEFAULT_SEARCH_PROFILE.enabled_portals],
    human_submit_required: HUMAN_SUBMIT_REQUIRED,
    created_at: null,
    updated_at: null
  };
}

function buildDryRunQueries(profile, watchlist = []) {
  const queries = [];
  const titles = Array.isArray(profile?.target_titles) && profile.target_titles.length > 0
    ? profile.target_titles
    : ['Software Engineer'];
  const portals = Array.isArray(profile?.enabled_portals) && profile.enabled_portals.length > 0
    ? profile.enabled_portals
    : DEFAULT_SEARCH_PROFILE.enabled_portals;
  const requiredClause = Array.isArray(profile?.required_keywords) && profile.required_keywords.length > 0
    ? profile.required_keywords.map((k) => `"${k}"`).join(' ')
    : '';
  const excludedClause = Array.isArray(profile?.excluded_keywords) && profile.excluded_keywords.length > 0
    ? profile.excluded_keywords.map((k) => `-"${k}"`).join(' ')
    : '';
  const portalSiteClause = portals
    .map((p) => PORTAL_SITE_MAP[p])
    .filter(Boolean)
    .map((site) => `site:${site}`)
    .join(' OR ');
  const siteFilter = portalSiteClause ? `(${portalSiteClause})` : '';

  const locationLabel = [profile?.home_city, profile?.home_state].filter(Boolean).join(', ') || profile?.home_postal_code || '';

  for (const title of titles.slice(0, 6)) {
    const titleClause = `"${title}"`;
    if (profile?.remote_enabled) {
      const region = Array.isArray(profile.remote_regions) && profile.remote_regions.length > 0
        ? profile.remote_regions[0]
        : 'US-Nationwide';
      queries.push({
        mode: 'remote',
        title,
        region,
        portals,
        query: [siteFilter, titleClause, 'remote', region, requiredClause, excludedClause].filter(Boolean).join(' ')
      });
    }
    if (profile?.hybrid_enabled && locationLabel) {
      queries.push({
        mode: 'hybrid',
        title,
        location: locationLabel,
        max_radius_miles: profile.max_radius_miles ?? 50,
        portals,
        query: [siteFilter, titleClause, 'hybrid', `"${locationLabel}"`, requiredClause, excludedClause].filter(Boolean).join(' ')
      });
    }
    if (profile?.onsite_enabled && locationLabel) {
      queries.push({
        mode: 'onsite',
        title,
        location: locationLabel,
        max_radius_miles: profile.max_radius_miles ?? 50,
        portals,
        query: [siteFilter, titleClause, 'onsite', `"${locationLabel}"`, requiredClause, excludedClause].filter(Boolean).join(' ')
      });
    }
  }

  for (const item of watchlist) {
    if (!item || item.enabled === false) continue;
    const hintSite = item.portal_hint && PORTAL_SITE_MAP[item.portal_hint] ? `site:${PORTAL_SITE_MAP[item.portal_hint]}` : '';
    const titleOrClause = titles.slice(0, 3).map((t) => `"${t}"`).join(' OR ');
    queries.push({
      mode: 'watchlist',
      company_key: item.company_key,
      display_name: item.display_name,
      routing_mode: item.routing_mode,
      careers_url: item.careers_url ?? null,
      query: [hintSite, `"${item.display_name}"`, titleOrClause ? `(${titleOrClause})` : '', 'careers']
        .filter(Boolean)
        .join(' ')
    });
  }

  return queries;
}

export async function handleGetSearchPreferences({ pool, tenantId, withTenantTx = withTenantTransaction }) {
  return await withTenantTx(pool, tenantId, async (client) => {
    const profileRes = await client.query(
      `SELECT tenant_id, remote_enabled, remote_regions, hybrid_enabled, onsite_enabled,
              home_city, home_state, home_postal_code, home_country,
              max_commute_minutes, max_radius_miles, allowed_states,
              target_titles, required_keywords, excluded_keywords, excluded_companies,
              min_salary_remote, min_salary_hybrid, min_salary_onsite, min_fit_score,
              enabled_portals, schedule_enabled, schedule_cron, schedule_timezone,
              human_submit_required, created_at, updated_at
       FROM app.search_profile
       WHERE tenant_id = $1`,
      [tenantId]
    );
    const watchlistRes = await client.query(
      `SELECT watchlist_id, tenant_id, company_key, display_name, careers_url,
              portal_hint, routing_mode, enabled, created_at, updated_at
       FROM app.search_watchlist
       ORDER BY display_name ASC`
    );

    const isDefault = profileRes.rows.length === 0;
    const profile = isDefault ? synthesizeDefaultProfile(tenantId) : profileRes.rows[0];
    return {
      status: 200,
      body: {
        profile,
        watchlist: watchlistRes.rows,
        is_default: isDefault,
        human_submit_required: HUMAN_SUBMIT_REQUIRED
      }
    };
  });
}

export async function handlePutSearchPreferences({
  pool,
  tenantId,
  body,
  redisClient = null,
  withTenantTx = withTenantTransaction
}) {
  const validated = validateSearchProfile(body);
  if (!validated.ok) {
    return fail(validated.status ?? 422, validated.error, { message: validated.message });
  }
  const p = validated.value;

  const saved = await withTenantTx(pool, tenantId, async (client) => {
    const res = await client.query(
      `INSERT INTO app.search_profile (
         tenant_id, remote_enabled, remote_regions, hybrid_enabled, onsite_enabled,
         home_city, home_state, home_postal_code, home_country,
         max_commute_minutes, max_radius_miles, allowed_states,
         target_titles, required_keywords, excluded_keywords, excluded_companies,
         min_salary_remote, min_salary_hybrid, min_salary_onsite, min_fit_score,
         enabled_portals, schedule_enabled, schedule_cron, schedule_timezone,
         human_submit_required
       ) VALUES (
         $1, $2, $3::text[], $4, $5,
         $6, $7, $8, $9,
         $10, $11, $12::text[],
         $13::text[], $14::text[], $15::text[], $16::text[],
         $17, $18, $19, $20,
         $21::text[], $22, $23, $24,
         TRUE
       )
       ON CONFLICT (tenant_id) DO UPDATE SET
         remote_enabled = EXCLUDED.remote_enabled,
         remote_regions = EXCLUDED.remote_regions,
         hybrid_enabled = EXCLUDED.hybrid_enabled,
         onsite_enabled = EXCLUDED.onsite_enabled,
         home_city = EXCLUDED.home_city,
         home_state = EXCLUDED.home_state,
         home_postal_code = EXCLUDED.home_postal_code,
         home_country = EXCLUDED.home_country,
         max_commute_minutes = EXCLUDED.max_commute_minutes,
         max_radius_miles = EXCLUDED.max_radius_miles,
         allowed_states = EXCLUDED.allowed_states,
         target_titles = EXCLUDED.target_titles,
         required_keywords = EXCLUDED.required_keywords,
         excluded_keywords = EXCLUDED.excluded_keywords,
         excluded_companies = EXCLUDED.excluded_companies,
         min_salary_remote = EXCLUDED.min_salary_remote,
         min_salary_hybrid = EXCLUDED.min_salary_hybrid,
         min_salary_onsite = EXCLUDED.min_salary_onsite,
         min_fit_score = EXCLUDED.min_fit_score,
         enabled_portals = EXCLUDED.enabled_portals,
         schedule_enabled = EXCLUDED.schedule_enabled,
         schedule_cron = EXCLUDED.schedule_cron,
         schedule_timezone = EXCLUDED.schedule_timezone,
         human_submit_required = TRUE,
         updated_at = now()
       RETURNING tenant_id, remote_enabled, remote_regions, hybrid_enabled, onsite_enabled,
                 home_city, home_state, home_postal_code, home_country,
                 max_commute_minutes, max_radius_miles, allowed_states,
                 target_titles, required_keywords, excluded_keywords, excluded_companies,
                 min_salary_remote, min_salary_hybrid, min_salary_onsite, min_fit_score,
                 enabled_portals, schedule_enabled, schedule_cron, schedule_timezone,
                 human_submit_required, created_at, updated_at`,
      [
        tenantId,
        p.remote_enabled,
        p.remote_regions,
        p.hybrid_enabled,
        p.onsite_enabled,
        p.home_city,
        p.home_state,
        p.home_postal_code,
        p.home_country,
        p.max_commute_minutes,
        p.max_radius_miles,
        p.allowed_states,
        p.target_titles,
        p.required_keywords,
        p.excluded_keywords,
        p.excluded_companies,
        p.min_salary_remote,
        p.min_salary_hybrid,
        p.min_salary_onsite,
        p.min_fit_score,
        p.enabled_portals,
        p.schedule_enabled,
        p.schedule_cron,
        p.schedule_timezone
      ]
    );
    return res.rows[0];
  });

  if (redisClient && redisClient.isOpen && typeof redisClient.publish === 'function') {
    try {
      await redisClient.publish(
        SEARCH_PREFS_CHANNEL,
        JSON.stringify({
          tenant_id: tenantId,
          updated_at: saved?.updated_at ?? new Date().toISOString(),
          human_submit_required: HUMAN_SUBMIT_REQUIRED
        })
      );
    } catch {
      // Redis publish is best-effort; DB write already committed.
    }
  }

  return {
    status: 200,
    body: {
      profile: saved,
      human_submit_required: HUMAN_SUBMIT_REQUIRED
    }
  };
}

export async function handleUpsertWatchlist({ pool, tenantId, body, withTenantTx = withTenantTransaction }) {
  if (!isPlainObject(body)) {
    return fail(422, 'INVALID_BODY');
  }

  const displayName = typeof body.display_name === 'string' ? body.display_name.trim() : '';
  if (!displayName || displayName.length > 160) {
    return fail(422, 'INVALID_DISPLAY_NAME', { message: 'display_name is required (<= 160 chars).' });
  }

  const companyKey = normalizeCompanyKey(body.company_key ?? displayName);
  if (!companyKey) {
    return fail(422, 'INVALID_COMPANY_KEY', { message: 'Unable to derive a valid company_key slug.' });
  }

  let careersUrl = null;
  if (body.careers_url !== undefined && body.careers_url !== null && body.careers_url !== '') {
    if (typeof body.careers_url !== 'string' || body.careers_url.length > 500) {
      return fail(422, 'INVALID_CAREERS_URL');
    }
    const trimmed = body.careers_url.trim();
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        return fail(422, 'INVALID_CAREERS_URL', { message: 'careers_url must use http or https.' });
      }
      careersUrl = parsed.toString();
    } catch {
      return fail(422, 'INVALID_CAREERS_URL', { message: 'careers_url must be a valid URL.' });
    }
  }

  let portalHint = null;
  if (body.portal_hint !== undefined && body.portal_hint !== null && body.portal_hint !== '') {
    if (typeof body.portal_hint !== 'string' || !WATCHLIST_PORTAL_HINTS.includes(body.portal_hint.trim().toLowerCase())) {
      return fail(422, 'INVALID_PORTAL_HINT', {
        message: `portal_hint must be one of: ${WATCHLIST_PORTAL_HINTS.join(', ')}.`
      });
    }
    portalHint = body.portal_hint.trim().toLowerCase();
  }

  const routingMode = body.routing_mode ?? 'target_company_learning';
  if (typeof routingMode !== 'string' || !WATCHLIST_ROUTING_MODES.includes(routingMode)) {
    return fail(422, 'INVALID_ROUTING_MODE', {
      message: `routing_mode must be one of: ${WATCHLIST_ROUTING_MODES.join(', ')}.`
    });
  }

  const enabled = body.enabled === undefined ? true : body.enabled;
  if (typeof enabled !== 'boolean') {
    return fail(422, 'VALIDATION_FAILED', { message: 'enabled must be a boolean.' });
  }

  return await withTenantTx(pool, tenantId, async (client) => {
    const res = await client.query(
      `INSERT INTO app.search_watchlist (
         tenant_id, company_key, display_name, careers_url, portal_hint, routing_mode, enabled
       ) VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (tenant_id, company_key) DO UPDATE SET
         display_name = EXCLUDED.display_name,
         careers_url = EXCLUDED.careers_url,
         portal_hint = EXCLUDED.portal_hint,
         routing_mode = EXCLUDED.routing_mode,
         enabled = EXCLUDED.enabled,
         updated_at = now()
       RETURNING watchlist_id, tenant_id, company_key, display_name, careers_url,
                 portal_hint, routing_mode, enabled, created_at, updated_at`,
      [tenantId, companyKey, displayName, careersUrl, portalHint, routingMode, enabled]
    );
    return {
      status: 200,
      body: {
        item: res.rows[0],
        human_submit_required: HUMAN_SUBMIT_REQUIRED
      }
    };
  });
}

export async function handleDeleteWatchlist({ pool, tenantId, companyKey, withTenantTx = withTenantTransaction }) {
  const normalized = normalizeCompanyKey(companyKey);
  if (!normalized) {
    return fail(400, 'INVALID_COMPANY_KEY');
  }

  return await withTenantTx(pool, tenantId, async (client) => {
    const res = await client.query(
      `DELETE FROM app.search_watchlist
       WHERE company_key = $1
       RETURNING company_key`,
      [normalized]
    );
    if (res.rows.length === 0) {
      return fail(404, 'NOT_FOUND');
    }
    return {
      status: 200,
      body: {
        deleted: true,
        company_key: res.rows[0].company_key,
        human_submit_required: HUMAN_SUBMIT_REQUIRED
      }
    };
  });
}

export async function handlePreviewSearchQueries({ pool, tenantId, body, withTenantTx = withTenantTransaction }) {
  if (body !== undefined && body !== null && !isPlainObject(body)) {
    return fail(422, 'INVALID_BODY');
  }

  return await withTenantTx(pool, tenantId, async (client) => {
    const profileRes = await client.query(
      `SELECT tenant_id, remote_enabled, remote_regions, hybrid_enabled, onsite_enabled,
              home_city, home_state, home_postal_code, home_country,
              max_commute_minutes, max_radius_miles, allowed_states,
              target_titles, required_keywords, excluded_keywords, excluded_companies,
              min_salary_remote, min_salary_hybrid, min_salary_onsite, min_fit_score,
              enabled_portals, schedule_enabled, schedule_cron, schedule_timezone,
              human_submit_required
       FROM app.search_profile
       WHERE tenant_id = $1`,
      [tenantId]
    );
    const watchlistRes = await client.query(
      `SELECT company_key, display_name, careers_url, portal_hint, routing_mode, enabled
       FROM app.search_watchlist
       WHERE enabled = TRUE
       ORDER BY display_name ASC`
    );

    const baseProfile = profileRes.rows[0] ?? synthesizeDefaultProfile(tenantId);
    const previewProfile = body && isPlainObject(body) ? { ...baseProfile, ...body } : baseProfile;
    if (previewProfile.human_submit_required === false) {
      return fail(422, 'GR04_HUMAN_SUBMIT_REQUIRED', {
        message: 'GR-04 prohibits setting human_submit_required to false.'
      });
    }

    const queries = buildDryRunQueries(previewProfile, watchlistRes.rows);
    return {
      status: 200,
      body: {
        queries,
        human_submit_required: HUMAN_SUBMIT_REQUIRED
      }
    };
  });
}

export async function handleGetSyncStatus({
  pool,
  tenantId,
  redisClient = null,
  redisConfigured = false,
  withTenantTx = withTenantTransaction,
  checkPgHealth = checkPostgresHealth,
  checkRedis = checkRedisHealth,
  litellmBaseUrl = process.env.LITELLM_BASE_URL || '',
  litellmApiKey = process.env.LITELLM_API_KEY || '',
  noderedBaseUrl = process.env.NODERED_BASE_URL || '',
  hermesCronJobsFile = process.env.HERMES_CRON_JOBS_FILE || '',
  fetchImpl = globalThis.fetch
}) {
  const [pgHealth, redisHealth] = await Promise.all([
    checkPgHealth(pool),
    checkRedis(redisClient, redisConfigured)
  ]);

  let migrationLevel = null;
  let queueSource = 'opportunity_queue';
  let counts = {
    applications: 0,
    career_artifact: 0,
    opportunity_queue: 0,
    legacy_queue: 0,
    synthetic_artifacts: 0,
    search_profile: 0,
    search_watchlist: 0
  };
  let hermes = {
    last_search_runner_at: null,
    last_apply_runner_at: null,
    cron_source: 'none'
  };

  if (pool && pgHealth.postgres.status === 'ok') {
    await withTenantTx(pool, tenantId, async (client) => {
      let spCounter = 0;
      const safeScalar = async (sql, params = []) => {
        const sp = `sp_sync_${++spCounter}`;
        try {
          await client.query(`SAVEPOINT ${sp}`);
          const r = await client.query(sql, params);
          await client.query(`RELEASE SAVEPOINT ${sp}`);
          return r.rows[0] ?? null;
        } catch {
          await client.query(`ROLLBACK TO SAVEPOINT ${sp}`).catch(() => {});
          await client.query(`RELEASE SAVEPOINT ${sp}`).catch(() => {});
          return null;
        }
      };

      const migRow =
        (await safeScalar(`SELECT MAX(version) AS level FROM schema_migrations`)) ||
        (await safeScalar(`SELECT MAX(name) AS level FROM schema_migrations`)) ||
        (await safeScalar(`SELECT MAX(filename) AS level FROM public.schema_migrations`));
      if (migRow?.level) {
        migrationLevel = String(migRow.level);
      }

      const appCnt = await safeScalar(`SELECT COUNT(*)::int AS cnt FROM public.applications`);
      const artCnt = await safeScalar(`SELECT COUNT(*)::int AS cnt FROM app.career_artifact`);
      const synthArtCnt =
        (await safeScalar(`SELECT COUNT(*)::int AS cnt FROM app.career_artifact WHERE generic_purpose LIKE 'synthetic:%'`)) ??
        { cnt: 0 };
      const qCnt = await safeScalar(`SELECT COUNT(*)::int AS cnt FROM ops.opportunity_queue`);
      const spCnt = await safeScalar(`SELECT COUNT(*)::int AS cnt FROM app.search_profile`);
      const wlCnt = await safeScalar(`SELECT COUNT(*)::int AS cnt FROM app.search_watchlist`);
      const hermesRow = await safeScalar(
        `SELECT
           MAX(created_at) AS last_search_runner_at,
           MAX(prepped_at) AS last_apply_runner_at
         FROM ops.opportunity_queue`
      );

      let legacyQueueCount = 0;
      let lastSearchAt = hermesRow?.last_search_runner_at ?? null;
      let lastApplyAt = hermesRow?.last_apply_runner_at ?? null;
      if ((qCnt?.cnt ?? 0) === 0) {
        const legacyCnt = await safeScalar(`SELECT COUNT(*)::int AS cnt FROM public.career_tally_queue`);
        legacyQueueCount = legacyCnt?.cnt ?? 0;
        if (legacyQueueCount > 0) {
          queueSource = 'legacy_queue';
          const legacyTs = await safeScalar(
            `SELECT
               MAX(created_at) AS last_search_runner_at,
               MAX(COALESCE(queued_for_apply_at, updated_at)) AS last_apply_runner_at
             FROM public.career_tally_queue`
          );
          if (!lastSearchAt && legacyTs?.last_search_runner_at) {
            lastSearchAt = legacyTs.last_search_runner_at;
          }
          if (!lastApplyAt && legacyTs?.last_apply_runner_at) {
            lastApplyAt = legacyTs.last_apply_runner_at;
          }
        }
      }

      counts = {
        applications: appCnt?.cnt ?? 0,
        career_artifact: artCnt?.cnt ?? 0,
        opportunity_queue: qCnt?.cnt ?? 0,
        legacy_queue: legacyQueueCount,
        synthetic_artifacts: synthArtCnt?.cnt ?? 0,
        search_profile: spCnt?.cnt ?? 0,
        search_watchlist: wlCnt?.cnt ?? 0
      };
      hermes = {
        last_search_runner_at: lastSearchAt,
        last_apply_runner_at: lastApplyAt,
        cron_source: lastSearchAt || lastApplyAt ? 'postgres_queue' : 'none'
      };
    }).catch(() => {
      // Keep graceful defaults when DB tables are partially migrated or mocked.
    });
  }

  // Optional read-only Hermes cron metadata when mounted/available (never fails if absent).
  if (hermesCronJobsFile) {
    try {
      const { readFileSync, existsSync } = await import('node:fs');
      if (existsSync(hermesCronJobsFile)) {
        const raw = JSON.parse(readFileSync(hermesCronJobsFile, 'utf8'));
        const jobs = Array.isArray(raw) ? raw : Array.isArray(raw?.jobs) ? raw.jobs : [];
        for (const job of jobs) {
          const name = String(job?.name ?? '');
          const lastRun = job?.last_run_at ?? job?.last_run ?? null;
          if (!lastRun) continue;
          if (name.includes('search-audit-8am')) {
            hermes.last_search_runner_at = String(lastRun);
            hermes.cron_source = 'hermes_jobs_json';
          } else if (name.includes('apply-runner-2am')) {
            hermes.last_apply_runner_at = String(lastRun);
            hermes.cron_source = 'hermes_jobs_json';
          }
        }
      }
    } catch {
      // Fail silently if cron metadata is unreadable.
    }
  }

  let activeIntakeLocks = 0;
  if (redisClient && redisHealth.status === 'ok') {
    try {
      if (typeof redisClient.keys === 'function') {
        const keys = await redisClient.keys('lock:intake:*');
        activeIntakeLocks = Array.isArray(keys) ? keys.length : 0;
      }
    } catch {
      activeIntakeLocks = 0;
    }
  }

  const probeJson = async (url, headers = {}) => {
    if (!url || typeof fetchImpl !== 'function') return { status: 'unconfigured' };
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 1500);
      const res = await fetchImpl(url, { method: 'GET', headers, signal: controller.signal });
      clearTimeout(timer);
      return { status: res.ok ? 'ok' : 'degraded', http_status: res.status };
    } catch {
      return { status: 'unreachable' };
    }
  };

  let litellm = { status: 'unconfigured', models: { 'ct-private': 'unknown', 'ct-embed': 'unknown' } };
  if (litellmBaseUrl) {
    const cleanBase = litellmBaseUrl.replace(/\/+$/, '');
    const authHeaders = litellmApiKey ? { authorization: `Bearer ${litellmApiKey}` } : {};
    const probe = await probeJson(`${cleanBase}/v1/models`, authHeaders);
    litellm = {
      status: probe.status,
      http_status: probe.http_status ?? null,
      models: {
        'ct-private': probe.status === 'ok' ? 'reachable' : probe.status,
        'ct-embed': probe.status === 'ok' ? 'reachable' : probe.status
      }
    };
  }

  let nodered = { status: 'unconfigured', webhooks: { queue: 'unknown', prepare: 'unknown' } };
  if (noderedBaseUrl) {
    const cleanBase = noderedBaseUrl.replace(/\/+$/, '');
    const qProbe = await probeJson(`${cleanBase}/career-tally/queue`);
    nodered = {
      status: qProbe.status,
      http_status: qProbe.http_status ?? null,
      webhooks: {
        queue: qProbe.status,
        prepare: qProbe.status === 'ok' ? 'ready' : qProbe.status
      }
    };
  }

  return {
    status: 200,
    body: {
      status: pgHealth.postgres.status === 'ok' ? 'ok' : 'degraded',
      service: 'career-api',
      human_submit_required: HUMAN_SUBMIT_REQUIRED,
      postgres: {
        ...pgHealth.postgres,
        pgvector: pgHealth.pgvector,
        migration_level: migrationLevel ?? '0008',
        counts
      },
      redis: {
        ...redisHealth,
        active_intake_locks: activeIntakeLocks
      },
      litellm,
      nodered,
      hermes,
      timestamp: new Date().toISOString()
    }
  };
}

export function createCareerApiRouter({
  pool,
  tokenEntries = [],
  redisClient = null,
  redisConfigured = false,
  redisRequired = false,
  withTenantTx = withTenantTransaction,
  checkPgHealth = checkPostgresHealth,
  checkRedis = checkRedisHealth,
  litellmBaseUrl = process.env.LITELLM_BASE_URL || '',
  litellmApiKey = process.env.LITELLM_API_KEY || '',
  noderedBaseUrl = process.env.NODERED_BASE_URL || '',
  obscuraBaseUrl = process.env.OBSCURA_BASE_URL || '',
  fetchImpl = globalThis.fetch
}) {
  return Object.freeze({
    async handle({ method, path, searchParams = new URLSearchParams(), headers = {}, body } = {}) {
      if (method === 'GET' && path === '/healthz') {
        const [pgHealth, redisHealth] = await Promise.all([
          checkPgHealth(pool),
          checkRedis(redisClient, redisConfigured)
        ]);

        const pgOk = pgHealth.postgres.status === 'ok' && pgHealth.pgvector.status === 'ok';
        const redisFailed = redisConfigured && redisHealth.status !== 'ok';
        const healthy = pgOk && (!redisRequired || !redisFailed);
        const statusLabel = !pgOk || (redisRequired && redisFailed)
          ? 'unhealthy'
          : redisFailed
            ? 'degraded'
            : 'ok';

        return {
          status: healthy ? 200 : 503,
          body: {
            status: statusLabel,
            service: 'career-api',
            human_submit_required: HUMAN_SUBMIT_REQUIRED,
            migration_target: '0008',
            sync_endpoint: '/v1/system/sync-status',
            checks: {
              postgres: pgHealth.postgres,
              pgvector: pgHealth.pgvector,
              redis: redisHealth
            },
            timestamp: new Date().toISOString()
          }
        };
      }

      const authHeader = headers.authorization ?? headers.Authorization ?? null;
      const principal = authenticateBearerToken(authHeader, tokenEntries);
      if (!principal) {
        return fail(401, 'UNAUTHENTICATED');
      }
      const { tenantId } = principal;

      try {
        // GET /v1/system/sync-status
        if (method === 'GET' && path === '/v1/system/sync-status') {
          return await handleGetSyncStatus({
            pool,
            tenantId,
            redisClient,
            redisConfigured,
            withTenantTx,
            checkPgHealth,
            checkRedis,
            litellmBaseUrl,
            litellmApiKey,
            noderedBaseUrl,
            fetchImpl
          });
        }

        // GET /v1/search-preferences
        if (method === 'GET' && path === '/v1/search-preferences') {
          return await handleGetSearchPreferences({ pool, tenantId, withTenantTx });
        }

        // PUT /v1/search-preferences
        if (method === 'PUT' && path === '/v1/search-preferences') {
          return await handlePutSearchPreferences({ pool, tenantId, body, redisClient, withTenantTx });
        }

        // POST /v1/search-preferences/watchlist
        if (method === 'POST' && path === '/v1/search-preferences/watchlist') {
          return await handleUpsertWatchlist({ pool, tenantId, body, withTenantTx });
        }

        // DELETE /v1/search-preferences/watchlist/:companyKey
        if (method === 'DELETE' && /^\/v1\/search-preferences\/watchlist\/[^/]+$/.test(path)) {
          const companyKey = decodeURIComponent(path.slice('/v1/search-preferences/watchlist/'.length));
          return await handleDeleteWatchlist({ pool, tenantId, companyKey, withTenantTx });
        }

        // POST /v1/search-preferences/preview-queries
        if (method === 'POST' && path === '/v1/search-preferences/preview-queries') {
          return await handlePreviewSearchQueries({ pool, tenantId, body, withTenantTx });
        }

        // POST /v1/queue/import
        if (method === 'POST' && path === '/v1/queue/import') {
          if (!isPlainObject(body)) {
            return fail(400, 'INVALID_BODY');
          }

          const candidates = parseImportInput(body);
          if (candidates.length === 0) {
            return fail(400, 'INVALID_URLS');
          }
          if (candidates.length > 100) {
            return fail(400, 'TOO_MANY_URLS', { max: 100, received: candidates.length });
          }

          const validWorkModes = new Set(['remote', 'hybrid', 'onsite', 'unknown']);
          const workMode = body.work_mode ?? 'unknown';
          if (typeof workMode !== 'string' || !validWorkModes.has(workMode)) {
            return fail(400, 'INVALID_WORK_MODE');
          }

          const companyOverride = body.company_name ?? null;
          if (companyOverride !== null && !isNonEmptyString(companyOverride, 200)) {
            return fail(400, 'INVALID_COMPANY_NAME');
          }

          const roleTitle = body.role_title ?? 'Pending enrichment';
          if (!isNonEmptyString(roleTitle, 250)) {
            return fail(400, 'INVALID_ROLE_TITLE');
          }

          const sourceChannel = body.source_channel ?? 'web_import';
          if (!isNonEmptyString(sourceChannel, 80)) {
            return fail(400, 'INVALID_SOURCE_CHANNEL');
          }

          const notes = body.notes ?? null;
          if (notes !== null && (typeof notes !== 'string' || notes.length > 5_000)) {
            return fail(400, 'INVALID_NOTES');
          }

          const rawJd = body.raw_jd ?? null;
          if (rawJd !== null && (typeof rawJd !== 'string' || rawJd.length > 50_000)) {
            return fail(400, 'INVALID_RAW_JD');
          }

          const invalid = [];
          const duplicates = [];
          const toInsert = [];
          const seenKeys = new Set();

          for (const rawUrl of candidates) {
            const norm = normalizeJobUrl(rawUrl);
            if (!norm.ok) {
              invalid.push({ url: rawUrl, reason: norm.reason });
              continue;
            }
            const dedupeKey = sha256Text(norm.url);
            if (seenKeys.has(dedupeKey)) {
              duplicates.push({ url: norm.url, dedupe_key: dedupeKey });
              continue;
            }
            seenKeys.add(dedupeKey);
            toInsert.push({
              url: norm.url,
              dedupeKey,
              companyName: companyOverride ? companyOverride.trim() : deriveCompanyName(norm.url)
            });
          }

          const imported = [];
          if (toInsert.length > 0) {
            const importedAt = new Date().toISOString();
            const auditSummary = JSON.stringify({
              import_notes: notes && notes.trim() ? notes.trim() : null,
              imported_at: importedAt
            });

            await withTenantTx(pool, tenantId, async (client) => {
              for (const item of toInsert) {
                const res = await client.query(
                  `INSERT INTO ops.opportunity_queue (
                     tenant_id, dedupe_key, company_name, role_title,
                     work_mode, source_channel, posting_url, posting_text,
                     queue_state, audit_summary
                   ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'discovered', $9::jsonb)
                   ON CONFLICT (tenant_id, dedupe_key) DO NOTHING
                   RETURNING queue_id, posting_url, company_name, role_title, queue_state, dedupe_key`,
                  [
                    tenantId,
                    item.dedupeKey,
                    item.companyName,
                    roleTitle.trim(),
                    workMode,
                    sourceChannel.trim(),
                    item.url,
                    rawJd && rawJd.trim() ? rawJd.trim() : null,
                    auditSummary
                  ]
                );
                if (res.rows.length > 0) {
                  imported.push(res.rows[0]);
                } else {
                  duplicates.push({ url: item.url, dedupe_key: item.dedupeKey });
                }
              }
            });
          }

          return {
            status: imported.length > 0 ? 201 : 200,
            body: {
              imported,
              duplicates,
              invalid,
              counts: {
                imported: imported.length,
                duplicates: duplicates.length,
                invalid: invalid.length
              },
              human_submit_required: HUMAN_SUBMIT_REQUIRED
            }
          };
        }
        // GET /v1/claims (tenant-scoped verified evidence ledger read for /ingest & /linkedin)
        if (method === 'GET' && path === '/v1/claims') {
          const limit = parseLimit(searchParams, 100, 300);
          if (limit === null) return fail(400, 'INVALID_LIMIT');
          return await withTenantTx(pool, tenantId, async (client) => {
            let rows = [];
            try {
              await client.query('SAVEPOINT sp_claims_list');
              const res = await client.query(
                `SELECT claim_id, canonical_text, domain, evidence_status, created_at
                 FROM claim
                 WHERE evidence_status IN ('verified', 'approved', 'confirmed')
                 ORDER BY created_at DESC
                 LIMIT $1`,
                [limit]
              );
              rows = res.rows;
              await client.query('RELEASE SAVEPOINT sp_claims_list');
            } catch {
              await client.query('ROLLBACK TO SAVEPOINT sp_claims_list').catch(() => {});
              await client.query('RELEASE SAVEPOINT sp_claims_list').catch(() => {});
            }
            return {
              status: 200,
              body: {
                items: rows,
                total: rows.length,
                human_submit_required: HUMAN_SUBMIT_REQUIRED
              }
            };
          });
        }

        // GET /v1/artifacts (tenant-scoped career_artifact list for /resumes)
        if (method === 'GET' && path === '/v1/artifacts') {
          const limit = parseLimit(searchParams, 100, 200);
          if (limit === null) return fail(400, 'INVALID_LIMIT');
          const artifactType = searchParams.get('type');
          if (artifactType && !ARTIFACT_TYPES.includes(artifactType)) {
            return fail(400, 'INVALID_ARTIFACT_TYPE');
          }
          return await withTenantTx(pool, tenantId, async (client) => {
            let rows = [];
            try {
              await client.query('SAVEPOINT sp_artifacts_list');
              const res = artifactType
                ? await client.query(
                    `SELECT artifact_id, queue_id, artifact_type, version_no, title, content_sha256,
                            print_audit_status, ats_score, is_synthetic, created_at, updated_at
                     FROM app.career_artifact
                     WHERE artifact_type = $1
                     ORDER BY created_at DESC
                     LIMIT $2`,
                    [artifactType, limit]
                  )
                : await client.query(
                    `SELECT artifact_id, queue_id, artifact_type, version_no, title, content_sha256,
                            print_audit_status, ats_score, is_synthetic, created_at, updated_at
                     FROM app.career_artifact
                     ORDER BY created_at DESC
                     LIMIT $1`,
                    [limit]
                  );
              rows = res.rows;
              await client.query('RELEASE SAVEPOINT sp_artifacts_list');
            } catch {
              await client.query('ROLLBACK TO SAVEPOINT sp_artifacts_list').catch(() => {});
              await client.query('RELEASE SAVEPOINT sp_artifacts_list').catch(() => {});
            }
            return {
              status: 200,
              body: {
                items: rows,
                total: rows.length,
                human_submit_required: HUMAN_SUBMIT_REQUIRED
              }
            };
          });
        }

        // GET /v1/linkedin (per-tenant headline/about/experience sections)
        if (method === 'GET' && path === '/v1/linkedin') {
          return await withTenantTx(pool, tenantId, async (client) => {
            const sections = {
              headline: { current_text: '', draft_text: '', updated_at: null },
              about: { current_text: '', draft_text: '', updated_at: null },
              experience: { current_text: '', draft_text: '', updated_at: null }
            };
            let persisted = true;
            try {
              await client.query('SAVEPOINT sp_linkedin_get');
              const res = await client.query(
                `SELECT section_key, current_text, draft_text, updated_at
                 FROM app.linkedin_section`
              );
              for (const row of res.rows) {
                if (sections[row.section_key]) {
                  sections[row.section_key] = {
                    current_text: row.current_text ?? '',
                    draft_text: row.draft_text ?? '',
                    updated_at: row.updated_at ?? null
                  };
                }
              }
              await client.query('RELEASE SAVEPOINT sp_linkedin_get');
            } catch {
              await client.query('ROLLBACK TO SAVEPOINT sp_linkedin_get').catch(() => {});
              await client.query('RELEASE SAVEPOINT sp_linkedin_get').catch(() => {});
              persisted = false;
            }
            return {
              status: 200,
              body: {
                sections,
                persisted,
                human_submit_required: HUMAN_SUBMIT_REQUIRED
              }
            };
          });
        }

        // PUT /v1/linkedin/:section (upsert tenant headline/about/experience)
        if (method === 'PUT' && /^\/v1\/linkedin\/[^/]+$/.test(path)) {
          const sectionKey = decodeURIComponent(path.split('/')[3]);
          if (!['headline', 'about', 'experience'].includes(sectionKey)) {
            return fail(400, 'INVALID_LINKEDIN_SECTION');
          }
          if (!isPlainObject(body)) {
            return fail(400, 'INVALID_BODY');
          }
          if (body.human_submit_required === false) {
            return fail(422, 'GR04_VIOLATION');
          }
          const currentText = typeof body.current_text === 'string' ? body.current_text : '';
          const draftText = typeof body.draft_text === 'string' ? body.draft_text : '';
          if (currentText.length > 10_000 || draftText.length > 10_000) {
            return fail(400, 'TEXT_TOO_LONG');
          }
          return await withTenantTx(pool, tenantId, async (client) => {
            const res = await client.query(
              `INSERT INTO app.linkedin_section (tenant_id, section_key, current_text, draft_text, updated_at)
               VALUES ($1, $2, $3, $4, now())
               ON CONFLICT (tenant_id, section_key) DO UPDATE
               SET current_text = EXCLUDED.current_text,
                   draft_text = EXCLUDED.draft_text,
                   updated_at = now()
               RETURNING section_key, current_text, draft_text, updated_at`,
              [tenantId, sectionKey, currentText, draftText]
            );
            return {
              status: 200,
              body: {
                section: res.rows[0],
                human_submit_required: HUMAN_SUBMIT_REQUIRED
              }
            };
          });
        }

        // GET /v1/claims/:id
        if (method === 'GET' && /^\/v1\/claims\/[^/]+$/.test(path)) {
          const claimId = decodeURIComponent(path.slice('/v1/claims/'.length));
          if (!isUuid(claimId)) {
            return fail(400, 'INVALID_CLAIM_ID');
          }
          const claim = await withTenantTx(pool, tenantId, async (client) => {
            const res = await client.query(
              `SELECT claim_id,
                      approved_wording,
                      CASE WHEN confidentiality_level = 'restricted' THEN NULL ELSE proposed_wording END AS proposed_wording,
                      ownership_level,
                      maximum_claim_strength,
                      confidentiality_level,
                      confidence,
                      review_status,
                      reviewed_by,
                      reviewed_at,
                      supersedes_id,
                      created_at,
                      updated_at
               FROM app.claim
               WHERE claim_id = $1::uuid`,
              [claimId]
            );
            return res.rows[0] ?? null;
          });
          if (!claim) {
            return fail(404, 'NOT_FOUND');
          }
          return {
            status: 200,
            body: {
              claim,
              eligible_for_external_use: isClaimEligibleForArtifact(claim),
              human_submit_required: HUMAN_SUBMIT_REQUIRED
            }
          };
        }

        // POST /v1/artifacts/draft
        if (method === 'POST' && path === '/v1/artifacts/draft') {
          if (!isPlainObject(body)) {
            return fail(400, 'INVALID_BODY');
          }

          const content = typeof body.content === 'string' ? body.content : body.text;
          if (!isNonEmptyString(content, 50_000)) {
            return fail(400, 'INVALID_CONTENT');
          }

          const artifactType = body.artifact_type ?? 'RESUME';
          if (!ARTIFACT_TYPES.includes(artifactType)) {
            return fail(400, 'INVALID_ARTIFACT_TYPE');
          }

          const templateId = body.template_id ?? 'ct:onyx-v1';
          if (!isNonEmptyString(templateId, 120)) {
            return fail(400, 'INVALID_TEMPLATE_ID');
          }

          const queueId = body.queue_id ?? null;
          const opportunityId = body.opportunity_id ?? null;
          const genericPurpose = body.generic_purpose ?? null;

          if (queueId !== null && !isUuid(queueId)) {
            return fail(400, 'INVALID_QUEUE_ID');
          }
          if (opportunityId !== null && !isUuid(opportunityId)) {
            return fail(400, 'INVALID_OPPORTUNITY_ID');
          }

          const hasScopedRef = queueId !== null || opportunityId !== null;
          if (hasScopedRef && genericPurpose !== null) {
            return fail(400, 'AMBIGUOUS_ARTIFACT_SCOPE');
          }
          if (!hasScopedRef && !isNonEmptyString(genericPurpose, 200)) {
            return fail(400, 'MISSING_ARTIFACT_SCOPE');
          }

          if (body.object_locator !== undefined && body.object_locator !== null && !isNonEmptyString(body.object_locator, 500)) {
            return fail(400, 'INVALID_OBJECT_LOCATOR');
          }

          const rawClaimIds = [];
          if (body.claim_id !== undefined && body.claim_id !== null) {
            rawClaimIds.push(body.claim_id);
          }
          if (body.claim_ids !== undefined && body.claim_ids !== null) {
            if (!Array.isArray(body.claim_ids)) {
              return fail(400, 'INVALID_CLAIM_IDS');
            }
            rawClaimIds.push(...body.claim_ids);
          }
          const claimIds = [...new Set(rawClaimIds)];
          if (!claimIds.every(isUuid)) {
            return fail(400, 'INVALID_CLAIM_ID');
          }

          const contentSha256 = sha256Text(content);
          const manifestObj = {
            tenant_id: tenantId,
            artifact_type: artifactType,
            template_id: templateId.trim(),
            queue_id: queueId,
            opportunity_id: opportunityId,
            generic_purpose: genericPurpose ? genericPurpose.trim() : null,
            claim_ids: claimIds,
            content_sha256: contentSha256
          };
          const manifestSha256 = sha256Text(JSON.stringify(manifestObj));

          const outcome = await withTenantTx(pool, tenantId, async (client) => {
            if (queueId) {
              const qRes = await client.query(
                'SELECT queue_id FROM ops.opportunity_queue WHERE queue_id = $1::uuid',
                [queueId]
              );
              if (qRes.rows.length === 0) {
                return fail(404, 'QUEUE_NOT_FOUND');
              }
            }
            if (opportunityId) {
              const oRes = await client.query(
                'SELECT opportunity_id FROM app.opportunity WHERE opportunity_id = $1::uuid',
                [opportunityId]
              );
              if (oRes.rows.length === 0) {
                return fail(404, 'OPPORTUNITY_NOT_FOUND');
              }
            }

            let claimSummaries = [];
            if (claimIds.length > 0) {
              const cRes = await client.query(
                `SELECT claim_id, review_status, confidentiality_level, ownership_level, maximum_claim_strength, updated_at
                 FROM app.claim
                 WHERE claim_id = ANY($1::uuid[])`,
                [claimIds]
              );
              if (cRes.rows.length !== claimIds.length) {
                return fail(404, 'CLAIM_NOT_FOUND');
              }
              const ineligible = cRes.rows.filter((c) => !isClaimEligibleForArtifact(c));
              if (ineligible.length > 0) {
                return fail(403, 'CLAIM_INELIGIBLE', {
                  ineligible_claim_ids: ineligible.map((c) => c.claim_id)
                });
              }
              claimSummaries = cRes.rows.map((c) => ({
                claim_id: c.claim_id,
                review_status: c.review_status,
                confidentiality_level: c.confidentiality_level,
                updated_at: c.updated_at
              }));
            }

            const snapshot = {
              status: 'DRAFT',
              claim_ids: claimIds,
              claims: claimSummaries,
              content_length: content.length,
              content_preview: content.slice(0, 280),
              human_submit_required: HUMAN_SUBMIT_REQUIRED
            };

            const ins = await client.query(
              `INSERT INTO app.career_artifact (
                 tenant_id, opportunity_id, queue_id, artifact_type, template_id,
                 generic_purpose, lifecycle, content_sha256, manifest_sha256,
                 object_locator, claim_snapshot, is_synthetic
               )
               VALUES ($1, $2, $3, $4, $5, $6, 'DRAFT', $7, $8, $9, $10::jsonb, $11)
               RETURNING artifact_id, tenant_id, opportunity_id, queue_id, artifact_type,
                         template_id, generic_purpose, lifecycle, content_sha256,
                         manifest_sha256, object_locator, is_synthetic, created_at`,
              [
                tenantId,
                opportunityId,
                queueId,
                artifactType,
                templateId.trim(),
                genericPurpose ? genericPurpose.trim() : null,
                contentSha256,
                manifestSha256,
                body.object_locator ? body.object_locator.trim() : null,
                JSON.stringify(snapshot),
                Boolean(body.is_synthetic)
              ]
            );
            const row = ins.rows[0];
            return {
              status: 201,
              body: {
                ...row,
                id: row.artifact_id,
                status: 'DRAFT',
                human_submit_required: HUMAN_SUBMIT_REQUIRED
              }
            };
          });

          return outcome;
        }

        // POST /v1/artifacts/approve
        if (method === 'POST' && path === '/v1/artifacts/approve') {
          if (!isPlainObject(body)) {
            return fail(400, 'INVALID_BODY');
          }
          const artifactId = body.artifact_id ?? body.id;
          const contentSha256 = body.content_sha256 ?? body.artifact_sha256;
          const approvedBy = body.approved_by;
          const intendedUse = body.intended_use ?? 'external_submission';
          const note = body.note ?? null;

          if (!isUuid(artifactId)) {
            return fail(400, 'INVALID_ARTIFACT_ID');
          }
          if (typeof contentSha256 !== 'string' || !SHA256_RE.test(contentSha256)) {
            return fail(400, 'INVALID_SHA256');
          }
          if (!isNonEmptyString(approvedBy, 120)) {
            return fail(400, 'APPROVED_BY_REQUIRED');
          }
          if (!isNonEmptyString(intendedUse, 240)) {
            return fail(400, 'INVALID_INTENDED_USE');
          }
          if (note !== null && !isNonEmptyString(note, 1000)) {
            return fail(400, 'INVALID_NOTE');
          }

          return await withTenantTx(pool, tenantId, async (client) => {
            const baseRes = await client.query(
              `SELECT artifact_id, tenant_id, public_artifact_id, opportunity_id, queue_id,
                      artifact_type, template_id, generic_purpose, lifecycle, content_sha256,
                      manifest_sha256, object_locator, claim_snapshot, is_synthetic, created_at
               FROM app.career_artifact
               WHERE artifact_id = $1::uuid`,
              [artifactId]
            );
            if (baseRes.rows.length === 0) {
              return fail(404, 'NOT_FOUND');
            }
            const base = baseRes.rows[0];
            if (base.content_sha256 !== contentSha256) {
              return fail(409, 'ARTIFACT_CHANGED');
            }

            const lineageRes = await client.query(
              `SELECT artifact_id, lifecycle, content_sha256, manifest_sha256, claim_snapshot, created_at
               FROM app.career_artifact
               WHERE artifact_id = $1::uuid OR claim_snapshot->>'source_artifact_id' = $2
               ORDER BY created_at DESC`,
              [artifactId, artifactId]
            );
            if (lineageRes.rows.some((r) => r.lifecycle === 'SUPERSEDED')) {
              return fail(409, 'ARTIFACT_SUPERSEDED');
            }

            const snapshot = isPlainObject(base.claim_snapshot) ? base.claim_snapshot : {};
            const claimIds = Array.isArray(snapshot.claim_ids) ? snapshot.claim_ids.filter(isUuid) : [];
            if (claimIds.length > 0) {
              const cRes = await client.query(
                `SELECT claim_id, review_status, confidentiality_level
                 FROM app.claim
                 WHERE claim_id = ANY($1::uuid[])`,
                [claimIds]
              );
              if (cRes.rows.length !== claimIds.length || cRes.rows.some((c) => !isClaimEligibleForArtifact(c))) {
                return fail(409, 'EVIDENCE_CHANGED');
              }
            }

            const existingApproved = lineageRes.rows.find(
              (r) => r.lifecycle === 'USER_APPROVED' && r.content_sha256 === contentSha256
            );
            if (existingApproved) {
              const existingSnap = isPlainObject(existingApproved.claim_snapshot)
                ? existingApproved.claim_snapshot
                : {};
              return {
                status: 200,
                body: {
                  artifact_id: existingApproved.artifact_id,
                  source_artifact_id: base.artifact_id,
                  lifecycle: existingApproved.lifecycle,
                  status: existingApproved.lifecycle,
                  content_sha256: existingApproved.content_sha256,
                  manifest_sha256: existingApproved.manifest_sha256,
                  approved_by: existingSnap.approved_by ?? approvedBy.trim(),
                  intended_use: existingSnap.intended_use ?? intendedUse.trim(),
                  approved_at: existingSnap.approved_at ?? existingApproved.created_at,
                  human_submit_required: HUMAN_SUBMIT_REQUIRED
                }
              };
            }

            const approvedAt = new Date().toISOString();
            const nextSnapshot = {
              ...snapshot,
              status: 'USER_APPROVED',
              source_artifact_id: base.artifact_id,
              approved_by: approvedBy.trim(),
              intended_use: intendedUse.trim(),
              approval_note: note ? note.trim() : null,
              approved_at: approvedAt,
              human_submit_required: HUMAN_SUBMIT_REQUIRED
            };

            const ins = await client.query(
              `INSERT INTO app.career_artifact (
                 tenant_id, public_artifact_id, opportunity_id, queue_id, artifact_type,
                 template_id, generic_purpose, lifecycle, content_sha256, manifest_sha256,
                 object_locator, claim_snapshot, is_synthetic
               )
               VALUES ($1, $2, $3, $4, $5, $6, $7, 'USER_APPROVED', $8, $9, $10, $11::jsonb, $12)
               RETURNING artifact_id, lifecycle, content_sha256, manifest_sha256, created_at`,
              [
                tenantId,
                base.public_artifact_id,
                base.opportunity_id,
                base.queue_id,
                base.artifact_type,
                base.template_id,
                base.generic_purpose,
                base.content_sha256,
                base.manifest_sha256,
                base.object_locator,
                JSON.stringify(nextSnapshot),
                base.is_synthetic
              ]
            );
            const approved = ins.rows[0];
            return {
              status: 200,
              body: {
                artifact_id: approved.artifact_id,
                source_artifact_id: base.artifact_id,
                lifecycle: approved.lifecycle,
                status: approved.lifecycle,
                content_sha256: approved.content_sha256,
                manifest_sha256: approved.manifest_sha256,
                approved_by: nextSnapshot.approved_by,
                intended_use: nextSnapshot.intended_use,
                approved_at: approvedAt,
                human_submit_required: HUMAN_SUBMIT_REQUIRED
              }
            };
          });
        }

        // GET /v1/artifacts/:id/approval
        if (method === 'GET' && /^\/v1\/artifacts\/[^/]+\/approval$/.test(path)) {
          const artifactId = decodeURIComponent(path.split('/')[3]);
          if (!isUuid(artifactId)) {
            return fail(400, 'INVALID_ARTIFACT_ID');
          }

          return await withTenantTx(pool, tenantId, async (client) => {
            const res = await client.query(
              `SELECT artifact_id, lifecycle, content_sha256, manifest_sha256, claim_snapshot, created_at
               FROM app.career_artifact
               WHERE artifact_id = $1::uuid OR claim_snapshot->>'source_artifact_id' = $2
               ORDER BY created_at DESC`,
              [artifactId, artifactId]
            );
            if (res.rows.length === 0) {
              return fail(404, 'NOT_FOUND');
            }
            if (res.rows[0].lifecycle === 'SUPERSEDED') {
              return fail(409, 'ARTIFACT_SUPERSEDED');
            }
            const approved = res.rows.find((r) => ['USER_APPROVED', 'USED'].includes(r.lifecycle));
            if (!approved) {
              return fail(404, 'APPROVAL_NOT_FOUND', { lifecycle: res.rows[0].lifecycle });
            }

            const snapshot = isPlainObject(approved.claim_snapshot) ? approved.claim_snapshot : {};
            const claimIds = Array.isArray(snapshot.claim_ids) ? snapshot.claim_ids.filter(isUuid) : [];
            if (claimIds.length > 0) {
              const cRes = await client.query(
                `SELECT claim_id, review_status, confidentiality_level
                 FROM app.claim
                 WHERE claim_id = ANY($1::uuid[])`,
                [claimIds]
              );
              if (cRes.rows.length !== claimIds.length || cRes.rows.some((c) => !isClaimEligibleForArtifact(c))) {
                return fail(409, 'EVIDENCE_CHANGED');
              }
            }

            return {
              status: 200,
              body: {
                artifact_id: approved.artifact_id,
                source_artifact_id: snapshot.source_artifact_id ?? approved.artifact_id,
                lifecycle: approved.lifecycle,
                status: approved.lifecycle,
                content_sha256: approved.content_sha256,
                manifest_sha256: approved.manifest_sha256,
                approved_by: snapshot.approved_by ?? null,
                intended_use: snapshot.intended_use ?? null,
                approved_at: snapshot.approved_at ?? approved.created_at,
                human_submit_required: HUMAN_SUBMIT_REQUIRED
              }
            };
          });
        }

        // GET /v1/queue
        if (method === 'GET' && path === '/v1/queue') {
          const stateFilter = searchParams.get('state');
          if (stateFilter && !QUEUE_STATES.includes(stateFilter)) {
            return fail(400, 'INVALID_QUEUE_STATE');
          }
          const limit = parseLimit(searchParams, 50, 200);
          if (limit === null) {
            return fail(400, 'INVALID_LIMIT');
          }

          return await withTenantTx(pool, tenantId, async (client) => {
            const params = stateFilter ? [stateFilter, limit] : [limit];
            const whereClause = stateFilter ? 'WHERE queue_state = $1' : '';
            const limitParam = stateFilter ? '$2' : '$1';

            const itemsRes = await client.query(
              `SELECT queue_id, job_posting_id, opportunity_id, dedupe_key, company_name,
                      role_title, normalized_title, location_text, work_mode, source_channel,
                      posting_url, target_company_tag, queue_state, fit_score, readiness_score,
                      audit_summary, evidence_debt, debt_resolved_at, packet_summary,
                      portal_type, is_synthetic, queued_for_apply_at, prepped_at,
                      submitted_at, created_at, updated_at
               FROM ops.opportunity_queue
               ${whereClause}
               ORDER BY updated_at DESC, created_at DESC
               LIMIT ${limitParam}`,
              params
            );

            const countsRes = await client.query(
              `SELECT queue_state, count(*)::int AS count
               FROM ops.opportunity_queue
               GROUP BY queue_state`
            );

            const watchlistRes = await client.query(
              `SELECT company_key, display_name, career_url, ats_type, enabled, created_at
               FROM ops.watchlist
               ORDER BY display_name ASC`
            );

            const legacySummaryRes = await client.query(
              `SELECT queue_state, count(*)::int AS count
               FROM ops.legacy_queue
               GROUP BY queue_state`
            );

            const legacyItemsRes = await client.query(
              `SELECT queue_id, dedupe_key, work_mode, source_channel, posting_url,
                      target_company_tag, queue_state, fit_score, portal_type,
                      is_synthetic, created_at, updated_at
               FROM ops.legacy_queue
               ORDER BY updated_at DESC, created_at DESC
               LIMIT 25`
            );

            return {
              status: 200,
              body: {
                items: itemsRes.rows,
                state_counts: countsRes.rows,
                watchlist: watchlistRes.rows,
                legacy_queue: {
                  summary: legacySummaryRes.rows,
                  items: legacyItemsRes.rows
                },
                human_submit_required: HUMAN_SUBMIT_REQUIRED
              }
            };
          });
        }

        // GET /v1/queue/:id
        if (method === 'GET' && /^\/v1\/queue\/[^/]+$/.test(path)) {
          const queueId = decodeURIComponent(path.slice('/v1/queue/'.length));
          if (!isUuid(queueId)) {
            return fail(400, 'INVALID_QUEUE_ID');
          }

          return await withTenantTx(pool, tenantId, async (client) => {
            const qRes = await client.query(
              `SELECT queue_id, job_posting_id, opportunity_id, dedupe_key, company_name,
                      role_title, normalized_title, location_text, work_mode, source_channel,
                      posting_url, posting_text, target_company_tag, queue_state, fit_score,
                      readiness_score, audit_summary, evidence_debt, debt_resolved_at,
                      packet_summary, portal_type, is_synthetic, queued_for_apply_at,
                      prepped_at, submitted_at, created_at, updated_at
               FROM ops.opportunity_queue
               WHERE queue_id = $1::uuid`,
              [queueId]
            );

            if (qRes.rows.length > 0) {
              const [artRes, dispRes] = await Promise.all([
                client.query(
                  `SELECT artifact_id, artifact_type, template_id, lifecycle,
                          content_sha256, manifest_sha256, object_locator,
                          claim_snapshot, is_synthetic, created_at
                   FROM app.career_artifact
                   WHERE queue_id = $1::uuid
                   ORDER BY created_at DESC`,
                  [queueId]
                ),
                client.query(
                  `SELECT dispatch_id, artifact_id, template_id, dispatch_status,
                          delivery_channel, pdf_sha256, receipt_sha256,
                          pdftotext_verified, ntfy_notified, error_message,
                          is_synthetic, created_at, updated_at, dispatched_at
                   FROM ops.packet_dispatch
                   WHERE queue_id = $1::uuid
                   ORDER BY created_at DESC`,
                  [queueId]
                )
              ]);

              return {
                status: 200,
                body: {
                  source: 'opportunity_queue',
                  item: qRes.rows[0],
                  artifacts: artRes.rows,
                  dispatches: dispRes.rows,
                  events: [],
                  human_submit_required: HUMAN_SUBMIT_REQUIRED
                }
              };
            }

            const legRes = await client.query(
              `SELECT queue_id, job_posting_id, dedupe_key, work_mode, source_channel,
                      posting_url, target_company_tag, queue_state, fit_score,
                      audit_summary, packet_path, packet_summary, portal_type,
                      is_synthetic, queued_for_apply_at, prepped_at, submitted_at,
                      created_at, updated_at
               FROM ops.legacy_queue
               WHERE queue_id = $1::uuid`,
              [queueId]
            );
            if (legRes.rows.length === 0) {
              return fail(404, 'NOT_FOUND');
            }
            const evRes = await client.query(
              `SELECT event_id, queue_id, from_state, to_state, actor, note, created_at
               FROM ops.queue_event
               WHERE queue_id = $1::uuid
               ORDER BY created_at DESC`,
              [queueId]
            );
            return {
              status: 200,
              body: {
                source: 'legacy_queue',
                item: legRes.rows[0],
                artifacts: [],
                dispatches: [],
                events: evRes.rows,
                human_submit_required: HUMAN_SUBMIT_REQUIRED
              }
            };
          });
        }

        // POST /v1/queue/:id/transition
        if (method === 'POST' && /^\/v1\/queue\/[^/]+\/transition$/.test(path)) {
          const queueId = decodeURIComponent(path.split('/')[3]);
          if (!isUuid(queueId)) {
            return fail(400, 'INVALID_QUEUE_ID');
          }
          if (!isPlainObject(body)) {
            return fail(400, 'INVALID_BODY');
          }

          const toState = body.to_state;
          const actor = body.actor;
          const note = body.note ?? null;
          const humanConfirmed = body.human_confirmed === true;

          if (!QUEUE_STATES.includes(toState)) {
            return fail(400, 'INVALID_QUEUE_STATE');
          }
          if (!isNonEmptyString(actor, 120)) {
            return fail(400, 'ACTOR_REQUIRED');
          }
          if (note !== null && !isNonEmptyString(note, 1000)) {
            return fail(400, 'INVALID_NOTE');
          }

          // CT-04 / GR-04: Explicit opt-in circuit-breaker guards (backwards-compatible with NodeRed).
          if (body.human_submit_required === false || body.auto_submit === true) {
            return fail(422, 'GR04_VIOLATION', {
              message: 'GR-04 prohibits unattended auto-submit or setting human_submit_required to false.'
            });
          }
          if (body.loop_count !== undefined) {
            if (!Number.isInteger(body.loop_count) || body.loop_count < 0 || body.loop_count > 3) {
              return fail(422, 'LOOP_CAP_EXCEEDED', {
                message: 'Resume refinement loop_count must be an integer between 0 and 3.'
              });
            }
          }
          if (body.evidence_atom_ids !== undefined) {
            const cited = Array.isArray(body.evidence_atom_ids)
              ? body.evidence_atom_ids.map((a) => String(a ?? '').trim()).filter(Boolean)
              : [];
            if (cited.length === 0) {
              return fail(422, 'PROVENANCE_REQUIRED', {
                message: 'No Source, No Print: evidence_atom_ids must contain at least one verified atom ID.'
              });
            }
            if (Array.isArray(body.verified_atom_ids)) {
              const verifiedSet = new Set(body.verified_atom_ids.map((a) => String(a ?? '').trim()).filter(Boolean));
              const unknown = cited.filter((a) => !verifiedSet.has(a));
              if (unknown.length > 0) {
                return fail(422, 'UNVERIFIED_EVIDENCE_ATOM', {
                  message: `Evidence atom(s) not verified in tenant vault: ${unknown.join(', ')}.`
                });
              }
            }
          }

          // GR-04: Never allow unattended auto-apply / submission without explicit human confirmation.
          if (toState === 'submitted' && !humanConfirmed) {
            return fail(403, 'HUMAN_CONFIRMATION_REQUIRED', {
              message: 'GR-04 requires human_confirmed: true and an explicit human actor to mark an opportunity as submitted.'
            });
          }

          return await withTenantTx(pool, tenantId, async (client) => {
            const curRes = await client.query(
              `SELECT queue_id, queue_state
               FROM ops.opportunity_queue
               WHERE queue_id = $1::uuid
               FOR UPDATE`,
              [queueId]
            );
            if (curRes.rows.length === 0) {
              let legacyCur = { rows: [] };
              try {
                await client.query('SAVEPOINT sp_legacy_transition');
                legacyCur = await client.query(
                  `SELECT q.queue_id, q.queue_state,
                          jp.employer_name AS company_name,
                          jp.advertised_title AS role_title
                   FROM career_tally_queue q
                   LEFT JOIN job_posting jp ON jp.job_posting_id = q.job_posting_id
                   WHERE q.queue_id = $1::uuid
                   FOR UPDATE OF q`,
                  [queueId]
                );
                await client.query('RELEASE SAVEPOINT sp_legacy_transition');
              } catch {
                await client.query('ROLLBACK TO SAVEPOINT sp_legacy_transition').catch(() => {});
                await client.query('RELEASE SAVEPOINT sp_legacy_transition').catch(() => {});
                return fail(404, 'NOT_FOUND');
              }
              if (legacyCur.rows.length === 0) {
                return fail(404, 'NOT_FOUND');
              }
              const legacyCurrent = legacyCur.rows[0];
              const legacyTransition = {
                from_state: legacyCurrent.queue_state,
                to_state: toState,
                actor: actor.trim(),
                note: note ? note.trim() : null,
                human_confirmed: humanConfirmed,
                transitioned_at: new Date().toISOString()
              };
              const legacyUpd = await client.query(
                `UPDATE career_tally_queue
                 SET queue_state = $2,
                     queued_for_apply_at = CASE WHEN $2 = 'queued_for_apply' THEN COALESCE(queued_for_apply_at, now()) ELSE queued_for_apply_at END,
                     updated_at = now()
                 WHERE queue_id = $1::uuid
                 RETURNING queue_id, queue_state, queued_for_apply_at, updated_at`,
                [queueId, toState]
              );
              await client.query(
                `INSERT INTO career_tally_queue_event (queue_id, from_state, to_state, actor, note)
                 VALUES ($1::uuid, $2, $3, $4, $5)`,
                [queueId, legacyCurrent.queue_state, toState, actor.trim(), note ? note.trim() : null]
              );
              return {
                status: 200,
                body: {
                  source: 'legacy_queue',
                  item: {
                    ...legacyUpd.rows[0],
                    company_name: legacyCurrent.company_name ?? null,
                    role_title: legacyCurrent.role_title ?? null
                  },
                  transition: legacyTransition,
                  human_submit_required: HUMAN_SUBMIT_REQUIRED
                }
              };
            }

            const current = curRes.rows[0];
            const transition = {
              from_state: current.queue_state,
              to_state: toState,
              actor: actor.trim(),
              note: note ? note.trim() : null,
              human_confirmed: humanConfirmed,
              transitioned_at: new Date().toISOString()
            };

            const updRes = await client.query(
              `UPDATE ops.opportunity_queue
               SET queue_state = $2,
                   queued_for_apply_at = CASE WHEN $2 = 'queued_for_apply' THEN COALESCE(queued_for_apply_at, now()) ELSE queued_for_apply_at END,
                   prepped_at = CASE WHEN $2 = 'apply_prepped' THEN COALESCE(prepped_at, now()) ELSE prepped_at END,
                   submitted_at = CASE WHEN $2 = 'submitted' THEN COALESCE(submitted_at, now()) ELSE submitted_at END,
                   audit_summary = jsonb_set(
                     COALESCE(audit_summary, '{}'::jsonb),
                     '{transitions}',
                     COALESCE(audit_summary->'transitions', '[]'::jsonb) || $3::jsonb,
                     true
                   )
               WHERE queue_id = $1::uuid
               RETURNING queue_id, company_name, role_title, queue_state,
                         queued_for_apply_at, prepped_at, submitted_at, audit_summary, updated_at`,
              [queueId, toState, JSON.stringify([transition])]
            );

            return {
              status: 200,
              body: {
                item: updRes.rows[0],
                transition,
                human_submit_required: HUMAN_SUBMIT_REQUIRED
              }
            };
          });
        }

        // GET /v1/dispatches
        if (method === 'GET' && path === '/v1/dispatches') {
          const statusFilter = searchParams.get('status');
          if (statusFilter && !DISPATCH_STATUSES.includes(statusFilter)) {
            return fail(400, 'INVALID_DISPATCH_STATUS');
          }
          const queueFilter = searchParams.get('queue_id');
          if (queueFilter && !isUuid(queueFilter)) {
            return fail(400, 'INVALID_QUEUE_ID');
          }
          const limit = parseLimit(searchParams, 50, 200);
          if (limit === null) {
            return fail(400, 'INVALID_LIMIT');
          }

          return await withTenantTx(pool, tenantId, async (client) => {
            const conditions = [];
            const params = [];
            if (statusFilter) {
              params.push(statusFilter);
              conditions.push(`d.dispatch_status = $${params.length}`);
            }
            if (queueFilter) {
              params.push(queueFilter);
              conditions.push(`d.queue_id = $${params.length}::uuid`);
            }
            params.push(limit);
            const whereSql = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

            const res = await client.query(
              `SELECT d.dispatch_id, d.queue_id, d.artifact_id, d.template_id,
                      d.dispatch_status, d.delivery_channel, d.provider_message_id,
                      d.pdf_sha256, d.receipt_sha256, d.pdftotext_verified,
                      d.ntfy_notified, d.error_message, d.is_synthetic,
                      d.created_at, d.updated_at, d.dispatched_at,
                      q.company_name, q.role_title, q.queue_state
               FROM ops.packet_dispatch d
               LEFT JOIN ops.opportunity_queue q ON q.queue_id = d.queue_id
               ${whereSql}
               ORDER BY d.created_at DESC
               LIMIT $${params.length}`,
              params
            );

            return {
              status: 200,
              body: {
                items: res.rows,
                total: res.rows.length,
                human_submit_required: HUMAN_SUBMIT_REQUIRED
              }
            };
          });
        }

        // POST /v1/jobs/preview-url (read-only Obscura + ct-private metadata extraction; GR-04 intact)
        if (method === 'POST' && path === '/v1/jobs/preview-url') {
          if (!isPlainObject(body)) {
            return fail(400, 'INVALID_BODY');
          }
          const url = typeof body.url === 'string' ? body.url.trim() : '';
          const jdText = typeof body.jd_text === 'string' ? body.jd_text.trim() : '';
          if (!url && !jdText) {
            return fail(400, 'INPUT_REQUIRED', {
              message: 'Provide either url or jd_text to preview job metadata.'
            });
          }
          if (jdText.length > 50_000) {
            return fail(400, 'JD_TOO_LARGE');
          }
          return await previewJobPosting({
            url,
            jdText,
            obscuraBaseUrl,
            litellmBaseUrl,
            litellmApiKey,
            fetchImpl
          });
        }

        // GET /v1/feedback
        if (method === 'GET' && path === '/v1/feedback') {
          const limit = parseLimit(searchParams, 50, 200);
          if (limit === null) {
            return fail(400, 'INVALID_LIMIT');
          }
          return await withTenantTx(pool, tenantId, async (client) => {
            const res = await client.query(
              `SELECT feedback_id, tester_id, stage, rating, category, notes, metadata, created_at
               FROM ops.beta_feedback
               ORDER BY created_at DESC
               LIMIT $1`,
              [limit]
            );
            return {
              status: 200,
              body: {
                items: res.rows,
                human_submit_required: HUMAN_SUBMIT_REQUIRED
              }
            };
          });
        }

        // POST /v1/feedback
        if (method === 'POST' && path === '/v1/feedback') {
          if (!isPlainObject(body)) {
            return fail(400, 'INVALID_BODY');
          }
          const stage = body.stage;
          const notes = body.notes;
          const category = body.category ?? 'general';
          const rating = body.rating ?? null;
          const metadata = body.metadata ?? {};

          if (!isNonEmptyString(stage, 80)) {
            return fail(400, 'INVALID_STAGE');
          }
          if (!isNonEmptyString(notes, 4_000)) {
            return fail(400, 'INVALID_NOTES');
          }
          if (!isNonEmptyString(category, 80)) {
            return fail(400, 'INVALID_CATEGORY');
          }
          if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
            return fail(400, 'INVALID_RATING');
          }
          if (!isPlainObject(metadata)) {
            return fail(400, 'INVALID_METADATA');
          }

          return await withTenantTx(pool, tenantId, async (client) => {
            const res = await client.query(
              `INSERT INTO ops.beta_feedback (tester_id, stage, rating, category, notes, metadata)
               VALUES ($1, $2, $3, $4, $5, $6::jsonb)
               RETURNING feedback_id, tester_id, stage, rating, category, notes, metadata, created_at`,
              [tenantId, stage.trim(), rating, category.trim(), notes.trim(), JSON.stringify(metadata)]
            );
            return {
              status: 201,
              body: {
                item: res.rows[0],
                human_submit_required: HUMAN_SUBMIT_REQUIRED
              }
            };
          });
        }

        return fail(404, 'NOT_FOUND');
      } catch (err) {
        return mapPgError(err);
      }
    }
  });
}
