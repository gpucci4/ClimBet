import { config } from './config.js';
import { buildApp } from './app.js';
import { connectMongo } from './db/mongo.js';
import { seedQuestions } from './db/seed.js';
import { applyValidators } from './db/validators.js';
import { connectRedis } from './events/redis.js';
import { createEngineConsumer } from './events/consumer.js';
import { createMongoStore } from './store/mongoStore.js';

const { client, db } = await connectMongo(config.mongoUrl);
const redis = connectRedis(config.redisUrl);

const validation = await applyValidators(db, { action: config.mongoValidation });
const store = createMongoStore(db);
await store.init();
const { added, removed } = await seedQuestions(store);

const app = buildApp({ db, redis, store });
app.log.info(validation, 'validatori Mongo dai contratti');
app.log.info({ added, removed }, 'banca domande: seed completato');

// Seconda connessione Redis, dedicata alla lettura bloccante dello stream dell'engine.
const engineConsumer = createEngineConsumer({
  redis: connectRedis(config.redisUrl),
  handle: (envelope) => app.game.applyPlan(envelope),
  logger: app.log,
});
await engineConsumer.start();

// Ogni minuto chiude le partite abbandonate (nessuna attività da config.inactivityMinutes).
const sweep = config.inactivityMinutes > 0
  ? setInterval(async () => {
    try {
      const closed = await app.game.closeInactive({ idleMs: config.inactivityMinutes * 60_000 });
      if (closed) app.log.info({ closed }, 'partite chiuse per inattività');
    } catch (err) {
      app.log.warn({ err }, 'chiusura partite inattive fallita');
    }
  }, 60_000)
  : null;

const shutdown = async () => {
  clearInterval(sweep);
  await engineConsumer.stop();
  await app.close();
  await client.close();
  redis.disconnect();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

await app.listen({ port: config.port, host: '0.0.0.0' });
