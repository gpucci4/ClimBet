export const config = {
  port: Number(process.env.PORT ?? 3000),
  mongoUrl: process.env.MONGO_URL ?? 'mongodb://localhost:27017/climbetter',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  // Validatori Mongo dai contratti: 'error' (default), 'warn' oppure 'off'.
  mongoValidation: process.env.MONGO_VALIDATION ?? 'error',
  // Partite senza attività da questi minuti vengono chiuse (timeout_inactivity); 0 = mai.
  inactivityMinutes: Number(process.env.INACTIVITY_TIMEOUT_MIN ?? 30),
};
