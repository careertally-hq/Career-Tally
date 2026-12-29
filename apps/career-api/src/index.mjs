import { loadConfig } from './config.mjs';
import { createDatabasePool } from './db.mjs';
import { createCareerApiRouter } from './handlers.mjs';
import { runMigrations } from './migrate.mjs';
import { createOptionalRedis } from './redis.mjs';
import { createCareerApiServer } from './server.mjs';

async function main() {
  const config = loadConfig();
  const pool = createDatabasePool(config.databaseUrl);
  await runMigrations(pool, {
    migrationsDir: config.migrationsDir,
    autoMigrate: config.autoMigrate
  });

  const redisClient = await createOptionalRedis(config.redisUrl);
  const router = createCareerApiRouter({
    pool,
    tokenEntries: config.tokenEntries,
    redisClient,
    redisConfigured: Boolean(config.redisUrl),
    redisRequired: config.redisRequired,
    litellmBaseUrl: config.litellmBaseUrl,
    litellmApiKey: config.litellmApiKey,
    noderedBaseUrl: config.noderedBaseUrl,
    obscuraBaseUrl: config.obscuraBaseUrl
  });

  const server = createCareerApiServer(router, {
    corsAllowedOrigins: config.corsAllowedOrigins,
    trustProxy: config.trustProxy
  });

  server.listen(config.port, config.host, () => {
    console.log(
      JSON.stringify({
        event: 'career_api_listening',
        host: config.host,
        port: config.port,
        redis_configured: Boolean(config.redisUrl),
        cors_origins: config.corsAllowedOrigins.length,
        trust_proxy: config.trustProxy,
        auto_migrate: config.autoMigrate,
        human_submit_required: true
      })
    );
  });

  const shutdown = async () => {
    server.close();
    if (redisClient?.isOpen) await redisClient.quit().catch(() => {});
    await pool.end().catch(() => {});
    process.exit(0);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((err) => {
  console.error(JSON.stringify({ event: 'career_api_fatal', error: err.message }));
  process.exit(1);
});
