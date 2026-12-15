import { timingSafeEqual } from 'node:crypto';

/**
 * Parse token -> tenant_id map from environment variables.
 * Supports CAREER_API_TOKENS (JSON object mapping token -> tenant_id)
 * and/or CAREER_API_TOKEN mapped to CAREER_DEFAULT_TENANT (defaults to 'default').
 */
export function buildTokenMap(env = process.env) {
  const entries = [];

  if (typeof env.CAREER_API_TOKENS === 'string' && env.CAREER_API_TOKENS.trim()) {
    let parsed;
    try {
      parsed = JSON.parse(env.CAREER_API_TOKENS);
    } catch {
      throw new Error('INVALID_CAREER_API_TOKENS_JSON');
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('INVALID_CAREER_API_TOKENS_TYPE');
    }
    for (const [token, tenantId] of Object.entries(parsed)) {
      if (typeof token === 'string' && token.trim() && typeof tenantId === 'string' && tenantId.trim()) {
        entries.push([token, tenantId.trim()]);
      }
    }
  }

  if (typeof env.CAREER_API_TOKEN === 'string' && env.CAREER_API_TOKEN.trim()) {
    const defaultTenant =
      typeof env.CAREER_DEFAULT_TENANT === 'string' && env.CAREER_DEFAULT_TENANT.trim()
        ? env.CAREER_DEFAULT_TENANT.trim()
        : 'default';
    entries.push([env.CAREER_API_TOKEN.trim(), defaultTenant]);
  }

  return entries;
}

/**
 * Constant-time token lookup returning { tenantId } or null.
 * Fails closed when no tokens are configured or token does not match.
 */
export function authenticateBearerToken(authHeader, tokenEntries) {
  if (!Array.isArray(tokenEntries) || tokenEntries.length === 0) {
    return null;
  }
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const presented = authHeader.slice(7).trim();
  if (!presented) {
    return null;
  }

  const presentedBuf = Buffer.from(presented, 'utf8');
  let matchedTenant = null;

  for (const [configuredToken, tenantId] of tokenEntries) {
    const expectedBuf = Buffer.from(configuredToken, 'utf8');
    if (presentedBuf.length === expectedBuf.length && timingSafeEqual(presentedBuf, expectedBuf)) {
      matchedTenant = tenantId;
    }
  }

  return matchedTenant ? { tenantId: matchedTenant } : null;
}

export function loadConfig(env = process.env) {
  const port = Number.parseInt(env.PORT ?? '8000', 10);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('INVALID_PORT');
  }

  const host = typeof env.HOST === 'string' && env.HOST.trim() ? env.HOST.trim() : '0.0.0.0';
  const databaseUrl = typeof env.DATABASE_URL === 'string' ? env.DATABASE_URL.trim() : '';
  const redisUrl = typeof env.REDIS_URL === 'string' ? env.REDIS_URL.trim() : '';
  const redisRequired = env.REDIS_REQUIRED === 'true';
  const tokenEntries = buildTokenMap(env);

  return Object.freeze({
    port,
    host,
    databaseUrl,
    redisUrl,
    redisRequired,
    tokenEntries
  });
}
