import { config } from './config.js';
import { buildApp } from './app.js';
import { connectMongo } from './db/mongo.js';
import { seedQuestions } from './db/seed.js';
import { connectRedis } from './events/redis.js';
import { createMongoStore } from './store/mongoStore.js';

const { client, db } = await connectMongo(config.mongoUrl);
const redis = connectRedis(config.redisUrl);

const store = createMongoStore(db);
await store.init();
const added = await seedQuestions(store);

const app = buildApp({ db, redis, store });
app.log.info({ added }, 'banca domande: seed completato');

const shutdown = async () => {
  await app.close();
  await client.close();
  redis.disconnect();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

await app.listen({ port: config.port, host: '0.0.0.0' });
