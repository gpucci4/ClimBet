export const config = {
  port: Number(process.env.PORT ?? 3000),
  mongoUrl: process.env.MONGO_URL ?? 'mongodb://localhost:27017/climbetter',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
};
