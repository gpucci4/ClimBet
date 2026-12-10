export default async function healthRoutes(app, { db, redis }) {
  app.get('/health', async (_req, reply) => {
    const status = { mongo: 'down', redis: 'down' };
    try {
      await db.command({ ping: 1 });
      status.mongo = 'up';
    } catch { /* resta down */ }
    try {
      if ((await redis.ping()) === 'PONG') status.redis = 'up';
    } catch { /* resta down */ }

    const ok = status.mongo === 'up' && status.redis === 'up';
    return reply.code(ok ? 200 : 503).send({ status: ok ? 'ok' : 'degraded', ...status });
  });
}
