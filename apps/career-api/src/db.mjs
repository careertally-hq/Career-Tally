import pg from 'pg';

const { Pool } = pg;

export function createDatabasePool(databaseUrl) {
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required');
  }
  return new Pool({
    connectionString: databaseUrl,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000
  });
}

/**
 * Executes a callback inside a transaction pinned to app.current_tenant_id (is_local = true).
 * Matches migrations/0006 + 0007 fail-closed RLS contract (ops.require_tenant_id()).
 */
export async function withTenantTransaction(pool, tenantId, fn) {
  if (typeof tenantId !== 'string' || !tenantId.trim()) {
    const err = new Error('SECURITY_VIOLATION: tenantId is required');
    err.statusCode = 401;
    err.code = 'UNAUTHENTICATED';
    throw err;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('app.current_tenant_id', $1, true)", [tenantId.trim()]);
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    try {
      await client.query('ROLLBACK');
    } catch {
      // ignore rollback failure
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function checkPostgresHealth(pool) {
  try {
    await pool.query('SELECT 1 AS ok');
    const extRes = await pool.query(
      "SELECT extversion FROM pg_extension WHERE extname = 'vector' LIMIT 1"
    );
    const hasVector = extRes.rows.length > 0;
    return {
      postgres: { status: 'ok' },
      pgvector: hasVector
        ? { status: 'ok', version: extRes.rows[0].extversion ?? null }
        : { status: 'missing', version: null }
    };
  } catch {
    return {
      postgres: { status: 'error' },
      pgvector: { status: 'error', version: null }
    };
  }
}
