import { loadConfig } from './config.mjs';
import { createDatabasePool } from './db.mjs';
import { createCareerApiRouter } from './handlers.mjs';
import { createOptionalRedis } from './redis.mjs';
import { createCareerApiServer } from './server.mjs';

async function main() {
  const config = loadConfig();
  const pool = createDatabasePool(config.databaseUrl);
  const redisClient = await createOptionalRedis(config.redisUrl);

  const router = createCareerApiRouter({
    pool,
    tokenEntries: config.tokenEntries,
    redisClient,
    redisConfigured: Boolean(config.redisUrl),
    redisRequired: config.redisRequired
  });

  const server = createCareerApiServer(router);
  server.listen(config.port, config.host, () => {
    console.log(
      JSON.stringify({
        event: 'career_api_listening',
        host: config.host,
        port: config.port,
        redis_configured: Boolean(config.redisUrl),
        human_submit_required: true
      })
    );
  });

  const shutdown = async () => {
    server.close();
    if (redisClient?.isOpen) {
      await redisClient.quit().catch(() => {});
    }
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
