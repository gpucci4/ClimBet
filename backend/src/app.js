import Fastify from 'fastify';
import healthRoutes from './routes/health.js';
import sessionRoutes from './routes/sessions.js';
import { createEventPublisher } from './events/publisher.js';
import { createGameService, GameError } from './services/gameService.js';

// Costruisce l'app senza avviarla: così i test possono iniettare db/redis/store finti.
export function buildApp({ db, redis, logger = true, store, events, rng, planWaitMs }) {
  const app = Fastify({ logger });

  // Errori sempre nel formato { error, message } (schema Error dell'OpenAPI).
  app.setErrorHandler((err, req, reply) => {
    if (err instanceof GameError) {
      return reply.code(err.status).send({ error: err.code, message: err.message });
    }
    if (err.validation || err.statusCode === 400) {
      return reply.code(400).send({ error: 'VALIDATION_ERROR', message: err.message });
    }
    req.log.error(err);
    return reply.code(500).send({ error: 'INTERNAL_ERROR', message: 'Errore interno' });
  });

  app.register(healthRoutes, { db, redis });

  // Le route di gioco esistono solo se c'è uno store (server.js passa quello su MongoDB).
  if (store) {
    const game = createGameService({
      store,
      events: events ?? createEventPublisher({ redis, logger: app.log }),
      ...(rng ? { rng } : {}),
      ...(planWaitMs !== undefined ? { planWaitMs } : {}),
    });
    app.decorate('game', game); // usato da server.js per collegare il consumer dell'engine
    app.register(sessionRoutes, { prefix: '/api', game });
  }
  return app;
}
