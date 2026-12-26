import { createHash } from 'node:crypto';

export const HUMAN_SUBMIT_REQUIRED = true;

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const SHA256_RE = /^[0-9a-f]{64}$/;

export const ARTIFACT_TYPES = Object.freeze([
  'RESUME',
  'CV',
  'COVER_LETTER',
  'AUDIT',
  'APPLICATION_ANSWERS',
  'INTERVIEW',
  'STAR',
  'PROFILE',
  'OTHER'
]);

export const QUEUE_STATES = Object.freeze([
  'discovered',
  'audited',
  'queued_for_apply',
  'target_company_learning',
  'apply_prepped',
  'submitted',
  'interview',
  'skipped'
]);

export const DISPATCH_STATUSES = Object.freeze([
  'QUEUED',
  'COMPILING',
  'VALIDATED',
  'DISPATCHED',
  'FAILED'
]);

export const ALLOWED_PORTALS = Object.freeze([
  'workday',
  'greenhouse',
  'lever',
  'ashby',
  'linkedin',
  'indeed',
  'monster'
]);

export const WATCHLIST_PORTAL_HINTS = Object.freeze([
  'workday',
  'greenhouse',
  'lever',
  'ashby',
  'icims',
  'other'
]);

export const WATCHLIST_ROUTING_MODES = Object.freeze([
  'audit_queue',
  'target_company_learning'
]);

export const DEFAULT_ENABLED_PORTALS = Object.freeze([
  'workday',
  'greenhouse',
  'lever',
  'ashby',
  'linkedin',
  'indeed'
]);

export const DEFAULT_SEARCH_PROFILE = Object.freeze({
  remote_enabled: true,
  remote_regions: ['US-Nationwide'],
  hybrid_enabled: true,
  onsite_enabled: false,
  home_city: '',
  home_state: '',
  home_postal_code: '',
  home_country: 'US',
  max_commute_minutes: 60,
  max_radius_miles: 50,
  allowed_states: [],
  target_titles: [],
  required_keywords: [],
  excluded_keywords: [],
  excluded_companies: [],
  min_salary_remote: null,
  min_salary_hybrid: null,
  min_salary_onsite: null,
  min_fit_score: 65,
  enabled_portals: [...DEFAULT_ENABLED_PORTALS],
  schedule_enabled: true,
  schedule_cron: '0 8 * * *',
  schedule_timezone: 'America/New_York',
  human_submit_required: HUMAN_SUBMIT_REQUIRED
});

export function normalizeCompanyKey(raw) {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function normalizeStringArray(value, fieldName, maxItems = 100, maxLen = 120) {
  if (value === undefined || value === null) return { ok: true, value: [] };
  if (!Array.isArray(value)) {
    return { ok: false, error: 'VALIDATION_FAILED', message: `${fieldName} must be an array of strings.` };
  }
  const out = [];
  const seen = new Set();
  for (const entry of value) {
    if (typeof entry !== 'string') {
      return { ok: false, error: 'VALIDATION_FAILED', message: `${fieldName} entries must be strings.` };
    }
    const trimmed = entry.trim();
    if (!trimmed) continue;
    if (trimmed.length > maxLen) {
      return { ok: false, error: 'VALIDATION_FAILED', message: `${fieldName} entries must be <= ${maxLen} characters.` };
    }
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(trimmed);
    }
  }
  if (out.length > maxItems) {
    return { ok: false, error: 'VALIDATION_FAILED', message: `${fieldName} cannot exceed ${maxItems} items.` };
  }
  return { ok: true, value: out };
}

function validateNullableSalary(value, fieldName) {
  if (value === undefined || value === null || value === '') {
    return { ok: true, value: null };
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
    return {
      ok: false,
      error: 'VALIDATION_FAILED',
      message: `${fieldName} must be null or a non-negative integer.`
    };
  }
  return { ok: true, value };
}

function validateBoundedInt(value, fallback, min, max, fieldName) {
  if (value === undefined || value === null) {
    return { ok: true, value: fallback };
  }
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    return {
      ok: false,
      error: 'VALIDATION_FAILED',
      message: `${fieldName} must be an integer between ${min} and ${max}.`
    };
  }
  return { ok: true, value };
}

export function validateSearchProfile(body) {
  if (!isPlainObject(body)) {
    return { ok: false, status: 422, error: 'INVALID_BODY', message: 'Request body must be a JSON object.' };
  }

  // GR-04 invariant: never allow disabling human submission requirement.
  if (body.human_submit_required === false) {
    return {
      ok: false,
      status: 422,
      error: 'GR04_HUMAN_SUBMIT_REQUIRED',
      message: 'GR-04 prohibits setting human_submit_required to false. Unattended auto-apply is forbidden.'
    };
  }
  if (body.human_submit_required !== undefined && body.human_submit_required !== null && body.human_submit_required !== true) {
    return {
      ok: false,
      status: 422,
      error: 'GR04_HUMAN_SUBMIT_REQUIRED',
      message: 'human_submit_required must be true.'
    };
  }

  const remoteEnabled = body.remote_enabled === undefined ? true : body.remote_enabled;
  const hybridEnabled = body.hybrid_enabled === undefined ? true : body.hybrid_enabled;
  const onsiteEnabled = body.onsite_enabled === undefined ? false : body.onsite_enabled;
  const scheduleEnabled = body.schedule_enabled === undefined ? true : body.schedule_enabled;

  for (const [name, flag] of [
    ['remote_enabled', remoteEnabled],
    ['hybrid_enabled', hybridEnabled],
    ['onsite_enabled', onsiteEnabled],
    ['schedule_enabled', scheduleEnabled]
  ]) {
    if (typeof flag !== 'boolean') {
      return { ok: false, status: 422, error: 'VALIDATION_FAILED', message: `${name} must be a boolean.` };
    }
  }

  if (!remoteEnabled && !hybridEnabled && !onsiteEnabled) {
    return {
      ok: false,
      status: 422,
      error: 'WORK_MODE_REQUIRED',
      message: 'At least one work mode (remote_enabled, hybrid_enabled, or onsite_enabled) must be enabled.'
    };
  }

  const homeCity = typeof body.home_city === 'string' ? body.home_city.trim() : body.home_city == null ? '' : null;
  const homeState = typeof body.home_state === 'string' ? body.home_state.trim() : body.home_state == null ? '' : null;
  const homePostalCode =
    typeof body.home_postal_code === 'string' ? body.home_postal_code.trim() : body.home_postal_code == null ? '' : null;
  const homeCountry =
    body.home_country === undefined || body.home_country === null || body.home_country === ''
      ? 'US'
      : typeof body.home_country === 'string'
        ? body.home_country.trim().toUpperCase()
        : null;

  if (homeCity === null || homeState === null || homePostalCode === null || homeCountry === null) {
    return { ok: false, status: 422, error: 'VALIDATION_FAILED', message: 'Location fields must be strings.' };
  }
  if (homeCity.length > 120 || homeState.length > 60 || homePostalCode.length > 20 || homeCountry.length > 10) {
    return { ok: false, status: 422, error: 'VALIDATION_FAILED', message: 'Location field exceeds maximum length.' };
  }

  if ((hybridEnabled || onsiteEnabled) && !homeCity && !homePostalCode) {
    return {
      ok: false,
      status: 422,
      error: 'HOME_LOCATION_REQUIRED',
      message: 'home_city or home_postal_code is required when hybrid_enabled or onsite_enabled is true.'
    };
  }

  const targetTitlesRes = normalizeStringArray(body.target_titles, 'target_titles', 50, 120);
  if (!targetTitlesRes.ok) return { ...targetTitlesRes, status: 422 };
  if (targetTitlesRes.value.length === 0) {
    return {
      ok: false,
      status: 422,
      error: 'TARGET_TITLES_REQUIRED',
      message: 'target_titles must contain at least one job title.'
    };
  }

  const remoteRegionsRes = normalizeStringArray(
    body.remote_regions === undefined ? ['US-Nationwide'] : body.remote_regions,
    'remote_regions',
    50,
    80
  );
  if (!remoteRegionsRes.ok) return { ...remoteRegionsRes, status: 422 };

  const allowedStatesRes = normalizeStringArray(body.allowed_states, 'allowed_states', 60, 20);
  if (!allowedStatesRes.ok) return { ...allowedStatesRes, status: 422 };

  const requiredKeywordsRes = normalizeStringArray(body.required_keywords, 'required_keywords', 100, 80);
  if (!requiredKeywordsRes.ok) return { ...requiredKeywordsRes, status: 422 };

  const excludedKeywordsRes = normalizeStringArray(body.excluded_keywords, 'excluded_keywords', 100, 80);
  if (!excludedKeywordsRes.ok) return { ...excludedKeywordsRes, status: 422 };

  const excludedCompaniesRes = normalizeStringArray(body.excluded_companies, 'excluded_companies', 200, 120);
  if (!excludedCompaniesRes.ok) return { ...excludedCompaniesRes, status: 422 };

  const rawPortals = body.enabled_portals === undefined ? [...DEFAULT_ENABLED_PORTALS] : body.enabled_portals;
  if (!Array.isArray(rawPortals)) {
    return { ok: false, status: 422, error: 'VALIDATION_FAILED', message: 'enabled_portals must be an array.' };
  }
  const enabledPortals = [];
  const portalSet = new Set();
  for (const p of rawPortals) {
    if (typeof p !== 'string') {
      return { ok: false, status: 422, error: 'INVALID_PORTAL', message: 'enabled_portals entries must be strings.' };
    }
    const norm = p.trim().toLowerCase();
    if (!ALLOWED_PORTALS.includes(norm)) {
      return {
        ok: false,
        status: 422,
        error: 'INVALID_PORTAL',
        message: `Unsupported portal "${norm}". Allowed: ${ALLOWED_PORTALS.join(', ')}.`
      };
    }
    if (!portalSet.has(norm)) {
      portalSet.add(norm);
      enabledPortals.push(norm);
    }
  }
  if (enabledPortals.length === 0) {
    return {
      ok: false,
      status: 422,
      error: 'PORTAL_REQUIRED',
      message: 'enabled_portals must include at least one supported portal.'
    };
  }

  const maxCommute = validateBoundedInt(body.max_commute_minutes, 60, 10, 180, 'max_commute_minutes');
  if (!maxCommute.ok) return { ...maxCommute, status: 422 };

  const maxRadius = validateBoundedInt(body.max_radius_miles, 50, 5, 150, 'max_radius_miles');
  if (!maxRadius.ok) return { ...maxRadius, status: 422 };

  const minFitScore = validateBoundedInt(body.min_fit_score, 65, 0, 100, 'min_fit_score');
  if (!minFitScore.ok) return { ...minFitScore, status: 422 };

  const minSalaryRemote = validateNullableSalary(body.min_salary_remote, 'min_salary_remote');
  if (!minSalaryRemote.ok) return { ...minSalaryRemote, status: 422 };

  const minSalaryHybrid = validateNullableSalary(body.min_salary_hybrid, 'min_salary_hybrid');
  if (!minSalaryHybrid.ok) return { ...minSalaryHybrid, status: 422 };

  const minSalaryOnsite = validateNullableSalary(body.min_salary_onsite, 'min_salary_onsite');
  if (!minSalaryOnsite.ok) return { ...minSalaryOnsite, status: 422 };

  const scheduleCron =
    body.schedule_cron === undefined || body.schedule_cron === null || body.schedule_cron === ''
      ? '0 8 * * *'
      : typeof body.schedule_cron === 'string'
        ? body.schedule_cron.trim()
        : null;
  if (!scheduleCron || scheduleCron.length > 80) {
    return { ok: false, status: 422, error: 'VALIDATION_FAILED', message: 'schedule_cron must be a non-empty string.' };
  }

  const scheduleTimezone =
    body.schedule_timezone === undefined || body.schedule_timezone === null || body.schedule_timezone === ''
      ? 'America/New_York'
      : typeof body.schedule_timezone === 'string'
        ? body.schedule_timezone.trim()
        : null;
  if (!scheduleTimezone || scheduleTimezone.length > 80) {
    return {
      ok: false,
      status: 422,
      error: 'VALIDATION_FAILED',
      message: 'schedule_timezone must be a non-empty string.'
    };
  }

  return {
    ok: true,
    value: {
      remote_enabled: remoteEnabled,
      remote_regions: remoteRegionsRes.value,
      hybrid_enabled: hybridEnabled,
      onsite_enabled: onsiteEnabled,
      home_city: homeCity || null,
      home_state: homeState || null,
      home_postal_code: homePostalCode || null,
      home_country: homeCountry,
      max_commute_minutes: maxCommute.value,
      max_radius_miles: maxRadius.value,
      allowed_states: allowedStatesRes.value,
      target_titles: targetTitlesRes.value,
      required_keywords: requiredKeywordsRes.value,
      excluded_keywords: excludedKeywordsRes.value,
      excluded_companies: excludedCompaniesRes.value,
      min_salary_remote: minSalaryRemote.value,
      min_salary_hybrid: minSalaryHybrid.value,
      min_salary_onsite: minSalaryOnsite.value,
      min_fit_score: minFitScore.value,
      enabled_portals: enabledPortals,
      schedule_enabled: scheduleEnabled,
      schedule_cron: scheduleCron,
      schedule_timezone: scheduleTimezone,
      human_submit_required: HUMAN_SUBMIT_REQUIRED
    }
  };
}

export function isNonEmptyString(value, maxLen = 500) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLen;
}

export function isUuid(value) {
  return typeof value === 'string' && UUID_RE.test(value);
}

export function sha256Text(value) {
  return createHash('sha256').update(Buffer.from(value, 'utf8')).digest('hex');
}

export function isPlainObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Mirrors packages/contracts/validate-claim.mjs eligibility rules for PostgreSQL app.claim rows.
 * Only approved + public_safe claims are eligible for external career artifact use.
 */
export function isClaimEligibleForArtifact(claim) {
  if (!claim || typeof claim !== 'object') return false;
  return claim.review_status === 'approved' && claim.confidentiality_level === 'public_safe';
}
