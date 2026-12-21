import { createClient } from 'redis';

export async function createOptionalRedis(redisUrl) {
  if (!redisUrl) {
    return null;
  }
  const client = createClient({
    url: redisUrl,
    socket: {
      connectTimeout: 2_000,
      reconnectStrategy: (retries) => Math.min(retries * 250, 5_000)
    }
  });
  client.on('error', () => {
    // Health endpoint reports Redis degradation gracefully without crashing API
  });
  try {
    await client.connect();
  } catch {
    // Allow lazy reconnect / graceful /healthz reporting
  }
  return client;
}

export async function checkRedisHealth(redisClient, configured) {
  if (!configured || !redisClient) {
    return { status: 'skipped', configured: false };
  }
  try {
    if (!redisClient.isOpen) {
      await redisClient.connect();
    }
    const pong = await Promise.race([
      redisClient.ping(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('REDIS_TIMEOUT')), 1_500))
    ]);
    return { status: pong === 'PONG' ? 'ok' : 'error', configured: true };
  } catch {
    return { status: 'error', configured: true };
  }
}
