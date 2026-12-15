import { timingSafeEqual } from 'node:crypto';
import { readFileSync } from 'node:fs';

/**
 * Read a configuration value directly from env[valueKey], or fall back to
 * reading a UTF-8 secret file specified by env[fileKey] (trimmed).
 */
export function resolveEnvOrFile(env, valueKey, fileKey) {
  if (typeof env[valueKey] === 'string' && env[valueKey].trim()) {
    return env[valueKey].trim();
  }
  if (fileKey && typeof env[fileKey] === 'string' && env[fileKey].trim()) {
    const filePath = env[fileKey].trim();
    const content = readFileSync(filePath, 'utf8').trim();
    if (!content) {
      throw new Error(`EMPTY_SECRET_FILE:${fileKey}`);
    }
    return content;
  }
  return '';
}

function buildDatabaseUrl(env) {
  const direct = resolveEnvOrFile(env, 'DATABASE_URL', 'DATABASE_URL_FILE');
  if (direct) {
    return direct;
  }
  const pgPassword =
    resolveEnvOrFile(env, 'PGPASSWORD', 'PGPASSWORD_FILE') ||
    resolveEnvOrFile(env, 'CAREER_APP_DB_PASSWORD', 'CAREER_APP_DB_PASSWORD_FILE');
  const pgHost = typeof env.PGHOST === 'string' ? env.PGHOST.trim() : '';
  if (!pgHost && !pgPassword) {
    return '';
  }
  const host = pgHost || 'career-postgres';
  const port = typeof env.PGPORT === 'string' && env.PGPORT.trim() ? env.PGPORT.trim() : '5432';
  const database =
    typeof env.PGDATABASE === 'string' && env.PGDATABASE.trim()
      ? env.PGDATABASE.trim()
      : 'career_tally';
  const user =
    typeof env.PGUSER === 'string' && env.PGUSER.trim() ? env.PGUSER.trim() : 'career_tally_app';
  const auth = pgPassword
    ? `${encodeURIComponent(user)}:${encodeURIComponent(pgPassword)}@`
    : `${encodeURIComponent(user)}@`;
  return `postgres://${auth}${host}:${port}/${encodeURIComponent(database)}`;
}

function buildRedisUrl(env) {
  const direct = resolveEnvOrFile(env, 'REDIS_URL', 'REDIS_URL_FILE');
  if (direct) {
    return direct;
  }
  const redisHost = typeof env.REDIS_HOST === 'string' ? env.REDIS_HOST.trim() : '';
  const redisPassword = resolveEnvOrFile(env, 'REDIS_PASSWORD', 'REDIS_PASSWORD_FILE');
  if (!redisHost && !redisPassword) {
    return '';
  }
  const host = redisHost || 'career-redis';
  const port =
    typeof env.REDIS_PORT === 'string' && env.REDIS_PORT.trim() ? env.REDIS_PORT.trim() : '6379';
  const user = typeof env.REDIS_USERNAME === 'string' ? env.REDIS_USERNAME.trim() : '';
  let auth = '';
  if (user && redisPassword) {
    auth = `${encodeURIComponent(user)}:${encodeURIComponent(redisPassword)}@`;
  } else if (redisPassword) {
    auth = `:${encodeURIComponent(redisPassword)}@`;
  }
  return `redis://${auth}${host}:${port}`;
}

/**
 * Parse token -> tenant_id map from environment variables or *_FILE paths.
 * Supports CAREER_API_TOKENS / CAREER_API_TOKENS_FILE (JSON object mapping token -> tenant_id)
 * and/or CAREER_API_TOKEN / CAREER_API_TOKEN_FILE mapped to CAREER_DEFAULT_TENANT (defaults to 'default').
 */
export function buildTokenMap(env = process.env) {
  const entries = [];

  const tokensJson = resolveEnvOrFile(env, 'CAREER_API_TOKENS', 'CAREER_API_TOKENS_FILE');
  if (tokensJson) {
    let parsed;
    try {
      parsed = JSON.parse(tokensJson);
    } catch {
      throw new Error('INVALID_CAREER_API_TOKENS_JSON');
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('INVALID_CAREER_API_TOKENS_TYPE');
    }
    for (const [token, tenantId] of Object.entries(parsed)) {
      if (typeof token === 'string' && token.trim() && typeof tenantId === 'string' && tenantId.trim()) {
        entries.push([token.trim(), tenantId.trim()]);
      }
    }
  }

  const singleToken = resolveEnvOrFile(env, 'CAREER_API_TOKEN', 'CAREER_API_TOKEN_FILE');
  if (singleToken) {
    const defaultTenant =
      typeof env.CAREER_DEFAULT_TENANT === 'string' && env.CAREER_DEFAULT_TENANT.trim()
        ? env.CAREER_DEFAULT_TENANT.trim()
        : 'default';
    entries.push([singleToken, defaultTenant]);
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
  const databaseUrl = buildDatabaseUrl(env);
  const redisUrl = buildRedisUrl(env);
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
