import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.js';

const okDb = { command: async () => ({ ok: 1 }) };
const okRedis = { ping: async () => 'PONG' };

test('GET /health → 200 se Mongo e Redis rispondono', async () => {
  const app = buildApp({ db: okDb, redis: okRedis, logger: false });
  const res = await app.inject({ method: 'GET', url: '/health' });
  assert.equal(res.statusCode, 200);
  assert.deepEqual(res.json(), { status: 'ok', mongo: 'up', redis: 'up' });
});

test('GET /health → 503 se Mongo è giù', async () => {
  const badDb = { command: async () => { throw new Error('down'); } };
  const app = buildApp({ db: badDb, redis: okRedis, logger: false });
  const res = await app.inject({ method: 'GET', url: '/health' });
  assert.equal(res.statusCode, 503);
  assert.equal(res.json().mongo, 'down');
});
