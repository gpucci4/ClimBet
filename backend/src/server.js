import { config } from './config.js';
import { buildApp } from './app.js';
import { connectMongo } from './db/mongo.js';
import { connectRedis } from './events/redis.js';

const { client, db } = await connectMongo(config.mongoUrl);
const redis = connectRedis(config.redisUrl);
const app = buildApp({ db, redis });

const shutdown = async () => {
  await app.close();
  await client.close();
  redis.disconnect();
  process.exit(0);
};
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

await app.listen({ port: config.port, host: '0.0.0.0' });
