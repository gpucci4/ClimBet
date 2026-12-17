import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.js';
import { loadSeedQuestions } from '../src/db/seed.js';
import { RULES } from '../src/game/rules.js';
import { createMemoryStore, fakeEvents } from './support/memoryStore.js';

async function setup() {
  const store = createMemoryStore({ questions: await loadSeedQuestions() });
  const events = fakeEvents();
  const app = buildApp({ store, events, logger: false });
  const call = async (method, url, payload) => {
    const res = await app.inject({ method, url: `/api${url}`, payload });
    return { status: res.statusCode, body: res.json() };
  };
  return { store, events, call };
}

// Id (lato client) della risposta giusta alla domanda in attesa.
function correctClientId(store, sessionId) {
  const { pending, } = store.sessions.get(sessionId);
  const realId = store.qs.get(pending.questionId).correct.optionId;
  return pending.clientOptionIds[pending.optionIds.indexOf(realId)];
}

// Risponde alla domanda corrente: giusta o sbagliata, con la puntata data.
async function answer({ store, call }, sessionId, { right, stake }) {
  const q = (await call('POST', `/sessions/${sessionId}/next-question`)).body;
  const correctId = correctClientId(store, sessionId);
  const optionId = right ? correctId : q.options.find((o) => o.optionId !== correctId).optionId;
  return call('POST', `/sessions/${sessionId}/answers`, { servedId: q.servedId, optionId, stake, responseTimeMs: 1500 });
}

test('POST /api/sessions crea giocatore e sessione in calibrazione', async () => {
  const { call, store } = await setup();
  const { status, body } = await call('POST', '/sessions', { nickname: 'pucci' });
  assert.equal(status, 201);
  assert.equal(body.phase, 'calibration');
  assert.equal(body.balance, RULES.startBalance);
  assert.equal(body.calibrationTotal, RULES.calibrationTotal);
  assert.equal(store.players.get(body.playerId).nickname, 'pucci');
});

test('next-question non rivela la risposta ed è idempotente', async () => {
  const { call, events } = await setup();
  const { sessionId } = (await call('POST', '/sessions')).body;
  const a = await call('POST', `/sessions/${sessionId}/next-question`);
  const b = await call('POST', `/sessions/${sessionId}/next-question`);
  assert.equal(a.status, 200);
  assert.equal(a.body.servedId, b.body.servedId);
  assert.equal(a.body.options.length, 4);
  assert.equal(a.body.timeLimitMs, null); // niente timer in calibrazione
  assert.ok(!JSON.stringify(a.body).includes('correct'));
  // Gli id mostrati al client non sono quelli della banca domande (che rivelerebbero la risposta)
  for (const o of a.body.options) assert.ok(!o.optionId.startsWith(a.body.questionId));
  assert.equal(events.published.filter((e) => e.type === 'QuestionServed').length, 1);
});

test('partita completa: calibrazione → playing → saldo zero → risultato', async () => {
  const ctx = await setup();
  const { call, events, store } = ctx;
  const { sessionId } = (await call('POST', '/sessions')).body;

  // Calibrazione: il saldo non cambia
  for (let i = 0; i < RULES.calibrationTotal; i++) {
    const r = await answer(ctx, sessionId, { right: i % 2 === 0, stake: 1 });
    assert.equal(r.status, 200);
    assert.equal(r.body.delta, 0);
  }
  assert.equal((await call('GET', `/sessions/${sessionId}`)).body.phase, 'playing');

  // Partita: vince 200, poi perde tutto
  let r = await answer(ctx, sessionId, { right: true, stake: 200 });
  assert.equal(r.body.balance, 1200);
  r = await answer(ctx, sessionId, { right: false, stake: 1200 });
  assert.equal(r.body.balance, 0);
  assert.equal(r.body.phase, 'ended');

  const res = await call('GET', `/sessions/${sessionId}/result`);
  assert.equal(res.status, 200);
  assert.equal(res.body.questionsAnswered, RULES.calibrationTotal + 2);
  assert.equal(typeof res.body.rating, 'number');
  assert.ok(res.body.population.histogram.length > 0);
  assert.equal(store.sessions.get(sessionId).endReason, 'balance_zero');
  assert.equal(store.answers.length, RULES.calibrationTotal + 2);

  const types = events.published.map((e) => e.type);
  assert.equal(types.filter((t) => t === 'AnswerSubmitted').length, RULES.calibrationTotal + 2);
  assert.equal(types.at(-1), 'SessionEnded');

  const again = await call('POST', `/sessions/${sessionId}/next-question`);
  assert.equal(again.status, 409);
  assert.equal(again.body.error, 'SESSION_ENDED');
});

test('errori: servedId vecchio, opzione inesistente, puntata troppo bassa', async () => {
  const ctx = await setup();
  const { call, store } = ctx;
  const { sessionId } = (await call('POST', '/sessions')).body;
  store.sessions.get(sessionId).phase = 'playing';

  const q = (await call('POST', `/sessions/${sessionId}/next-question`)).body;
  const base = { servedId: q.servedId, optionId: q.options[0].optionId, stake: 200, responseTimeMs: 1000 };

  let r = await call('POST', `/sessions/${sessionId}/answers`, { ...base, servedId: 'vecchio' });
  assert.deepEqual([r.status, r.body.error], [409, 'STALE_SERVED_ID']);
  r = await call('POST', `/sessions/${sessionId}/answers`, { ...base, optionId: 'boh' });
  assert.deepEqual([r.status, r.body.error], [400, 'UNKNOWN_OPTION']);
  r = await call('POST', `/sessions/${sessionId}/answers`, { ...base, stake: 99 });
  assert.deepEqual([r.status, r.body.error], [400, 'STAKE_TOO_LOW']);
  r = await call('POST', `/sessions/${sessionId}/answers`, { ...base, stake: 250 });
  assert.deepEqual([r.status, r.body.error], [400, 'STAKE_NOT_MULTIPLE']);
  r = await call('POST', `/sessions/${sessionId}/answers`, { ...base, stake: 'tanto' });
  assert.deepEqual([r.status, r.body.error], [400, 'VALIDATION_ERROR']);

  // Risposta valida, poi la stessa di nuovo → rifiutata
  r = await call('POST', `/sessions/${sessionId}/answers`, base);
  assert.equal(r.status, 200);
  r = await call('POST', `/sessions/${sessionId}/answers`, base);
  assert.deepEqual([r.status, r.body.error], [409, 'NO_PENDING_QUESTION']);
});

test('timeout (optionId null) = risposta sbagliata', async () => {
  const { call, store } = await setup();
  const { sessionId } = (await call('POST', '/sessions')).body;
  store.sessions.get(sessionId).phase = 'playing';
  const q = (await call('POST', `/sessions/${sessionId}/next-question`)).body;
  const r = await call('POST', `/sessions/${sessionId}/answers`, { servedId: q.servedId, optionId: null, stake: 200, responseTimeMs: 20000 });
  assert.equal(r.body.correct, false);
  assert.equal(r.body.balance, 800);
  assert.equal(store.answers[0].timedOut, true);
});

test('risposta giusta: correctOptionId è l\'id lato client, lo storico ha l\'id vero', async () => {
  const { call, store } = await setup();
  const { sessionId } = (await call('POST', '/sessions')).body;
  const q = (await call('POST', `/sessions/${sessionId}/next-question`)).body;
  const clientId = correctClientId(store, sessionId);
  const r = await call('POST', `/sessions/${sessionId}/answers`, { servedId: q.servedId, optionId: clientId, stake: 1, responseTimeMs: 1 });
  assert.equal(r.body.correct, true);
  assert.equal(r.body.correctOptionId, clientId);
  assert.equal(store.answers[0].optionId, store.qs.get(q.questionId).correct.optionId);
});

test('end e result: 404 sessione inesistente, 409 se non finita', async () => {
  const { call } = await setup();
  assert.equal((await call('GET', '/sessions/nope')).status, 404);
  const { sessionId } = (await call('POST', '/sessions')).body;
  assert.equal((await call('GET', `/sessions/${sessionId}/result`)).body.error, 'SESSION_NOT_ENDED');
  const end = await call('POST', `/sessions/${sessionId}/end`);
  assert.equal(end.status, 200);
  assert.equal(end.body.questionsAnswered, 0);
  assert.equal((await call('GET', `/sessions/${sessionId}/result`)).status, 200);
});

test('le domande non si ripetono finché la banca non è esaurita', async () => {
  const ctx = await setup();
  const { call } = ctx;
  const { sessionId } = (await call('POST', '/sessions')).body;
  const seen = new Set();
  for (let i = 0; i < RULES.calibrationTotal; i++) {
    const q = (await call('POST', `/sessions/${sessionId}/next-question`)).body;
    seen.add(q.questionId);
    await call('POST', `/sessions/${sessionId}/answers`, { servedId: q.servedId, optionId: q.options[0].optionId, stake: 1, responseTimeMs: 1 });
  }
  assert.equal(seen.size, RULES.calibrationTotal);
});
