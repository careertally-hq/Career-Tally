import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export async function runMigrations(
  pool,
  { migrationsDir = '/app/migrations', autoMigrate = true, logger = console } = {}
) {
  if (!autoMigrate) {
    logger.log(JSON.stringify({ event: 'migrations_skipped', reason: 'AUTO_MIGRATE=false' }));
    return { applied: [], skipped: [] };
  }

  if (!existsSync(migrationsDir)) {
    logger.log(JSON.stringify({ event: 'migrations_skipped', reason: 'DIR_NOT_FOUND', migrationsDir }));
    return { applied: [], skipped: [] };
  }

  const files = readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  await pool.query(`
    CREATE TABLE IF NOT EXISTS public.schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);

  const appliedRes = await pool.query('SELECT filename FROM public.schema_migrations');
  const alreadyApplied = new Set(appliedRes.rows.map((r) => r.filename));

  const applied = [];
  const skipped = [];

  for (const file of files) {
    if (alreadyApplied.has(file)) {
      skipped.push(file);
      continue;
    }

    const sql = readFileSync(join(migrationsDir, file), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO public.schema_migrations (filename) VALUES ($1)', [file]);
      await client.query('COMMIT');
      applied.push(file);
      logger.log(JSON.stringify({ event: 'migration_applied', file }));
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      throw new Error(`MIGRATION_FAILED:${file}:${err.message}`);
    } finally {
      client.release();
    }
  }

  logger.log(
    JSON.stringify({ event: 'migrations_complete', applied: applied.length, skipped: skipped.length })
  );
  return { applied, skipped };
}
