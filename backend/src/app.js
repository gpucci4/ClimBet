import Fastify from 'fastify';
import healthRoutes from './routes/health.js';

// Costruisce l'app senza avviarla: così i test possono iniettare db/redis finti.
export function buildApp({ db, redis, logger = true }) {
  const app = Fastify({ logger });
  app.register(healthRoutes, { db, redis });
  return app;
}
