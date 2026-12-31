import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildApp } from '../src/app.js';
import { loadSeedQuestions } from '../src/db/seed.js';
import { RULES } from '../src/game/rules.js';
import { createMemoryStore, fakeEvents } from './support/memoryStore.js';

async function setup({ planWaitMs = 0 } = {}) {
  const store = createMemoryStore({ questions: await loadSeedQuestions() });
  const events = fakeEvents();
  const app = buildApp({ store, events, logger: false, planWaitMs });
  const call = async (method, url, payload) => {
    const res = await app.inject({ method, url: `/api${url}`, payload });
    return { status: res.statusCode, body: res.json() };
  };
  return { store, events, call, game: app.game };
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

// ---- Piano dell'engine (QuestionPlanned) ----

const planned = (sessionId, payload) => ({
  eventId: 'e1', type: 'QuestionPlanned', version: 1, occurredAt: new Date().toISOString(),
  sessionId, playerId: 'p', payload,
});

test('QuestionPlanned: domanda, distrattori, posizione e timer decisi dall\'engine', async () => {
  const ctx = await setup();
  const { call, store, events, game } = ctx;
  const { sessionId } = (await call('POST', '/sessions')).body;
  await answer(ctx, sessionId, { right: true, stake: 1 }); // risposta n. 0

  const result = await game.applyPlan(planned(sessionId, {
    questionId: 'net-0002', afterIndex: 0,
    distractorIds: ['net-0002-b', 'net-0002-c'], correctPosition: 2,
    timeLimitMs: 12000, pressureLevel: 2, reason: 'flow',
  }));
  assert.equal(result, 'stored');

  const q = (await call('POST', `/sessions/${sessionId}/next-question`)).body;
  assert.equal(q.questionId, 'net-0002');
  assert.equal(q.options.length, 3);           // solo i distrattori scelti
  assert.equal(q.options[2].text, '32');       // risposta giusta in posizione 2
  assert.equal(q.timeLimitMs, 12000);

  const served = events.published.filter((e) => e.type === 'QuestionServed').at(-1).payload;
  assert.equal(served.source, 'engine');
  assert.equal(served.correctPosition, 2);
  assert.equal(served.pressureLevel, 2);
  assert.equal(store.sessions.get(sessionId).plannedNext, null); // usato una volta sola

  // reason del piano (stato del giocatore) salvato nella risposta, per l'export
  await answer(ctx, sessionId, { right: true, stake: 1 });
  assert.equal(store.answers.at(-1).planReason, 'flow');
  assert.equal(store.answers.at(-1).source, 'engine');
});

test('QuestionPlanned vecchio o con domanda inesistente → fallback', async () => {
  const ctx = await setup();
  const { call, events, game } = ctx;
  const { sessionId } = (await call('POST', '/sessions')).body;
  await answer(ctx, sessionId, { right: true, stake: 1 });

  assert.equal(await game.applyPlan(planned(sessionId, { questionId: 'net-0002', afterIndex: 5 })), 'stale');
  assert.equal(await game.applyPlan(planned('nessuna', { questionId: 'net-0002', afterIndex: 0 })), 'no_session');
  assert.equal(await game.applyPlan(planned(sessionId, { afterIndex: 0 })), 'invalid');
  assert.equal(await game.applyPlan(planned(sessionId, { questionId: 'non-esiste', afterIndex: 0 })), 'stored');

  await call('POST', `/sessions/${sessionId}/next-question`);
  assert.equal(events.published.filter((e) => e.type === 'QuestionServed').at(-1).payload.source, 'fallback');
  await answer(ctx, sessionId, { right: true, stake: 1 });
  assert.equal(ctx.store.answers.at(-1).planReason, null);
});

test('se l\'engine è attivo, next-question aspetta un po\' il suo piano', async () => {
  const ctx = await setup({ planWaitMs: 500 });
  const { call, game } = ctx;
  const { sessionId } = (await call('POST', '/sessions')).body;
  // un primo piano "segna" l'engine come attivo
  await game.applyPlan(planned(sessionId, { questionId: 'x', afterIndex: 99 }));
  await answer(ctx, sessionId, { right: true, stake: 1 });

  // il piano arriva 100 ms DOPO la richiesta della domanda
  setTimeout(() => game.applyPlan(planned(sessionId, { questionId: 'os-0003', afterIndex: 0 })), 100);
  const q = (await call('POST', `/sessions/${sessionId}/next-question`)).body;
  assert.equal(q.questionId, 'os-0003');
});

test('seed: aggiunge le domande nuove e toglie quelle non più nel file', async () => {
  const { seedQuestions } = await import('../src/db/seed.js');
  const store = createMemoryStore({ questions: [{ _id: 'old-0001', category: 'Vecchia', rating: 1000 }] });
  const { added, removed } = await seedQuestions(store);
  assert.equal(removed, 1);
  assert.equal(added, (await loadSeedQuestions()).length);
  assert.equal(store.qs.has('old-0001'), false);
  assert.deepEqual(await seedQuestions(store), { added: 0, removed: 0 });
});

test('seed: aggiorna testo e spiegazioni delle domande già presenti ma non il rating', async () => {
  const { seedQuestions } = await import('../src/db/seed.js');
  const [seeded] = await loadSeedQuestions();
  const stale = { ...structuredClone(seeded), text: 'testo vecchio', rating: 1234, timesServed: 7 };
  delete stale.explanation;
  const store = createMemoryStore({ questions: [stale] });
  await seedQuestions(store);
  const q = store.qs.get(seeded._id);
  assert.equal(q.text, seeded.text);
  assert.equal(q.explanation, seeded.explanation);
  assert.equal(q.rating, 1234);
  assert.equal(q.timesServed, 7);
});

test('risposta: spiegazione sempre, perché dell\'opzione scelta solo se sbagliata', async () => {
  const ctx = await setup();
  const { call, store } = ctx;
  const { sessionId } = (await call('POST', '/sessions')).body;

  const served = (await call('POST', `/sessions/${sessionId}/next-question`)).body;
  assert.ok(!JSON.stringify(served).includes('explanation'), 'la domanda servita non deve contenere la spiegazione');
  assert.ok(!JSON.stringify(served).includes('why'));
  const q = store.qs.get(served.questionId);
  const right = await call('POST', `/sessions/${sessionId}/answers`, {
    servedId: served.servedId, optionId: correctClientId(store, sessionId), stake: 1, responseTimeMs: 1500,
  });
  assert.equal(right.body.correct, true);
  assert.equal(right.body.explanation, q.explanation);
  assert.equal('chosenWhy' in right.body, false);

  const next = (await call('POST', `/sessions/${sessionId}/next-question`)).body;
  const { pending } = store.sessions.get(sessionId);
  const wrongClientId = next.options.find((o) => o.optionId !== correctClientId(store, sessionId)).optionId;
  const wrongRealId = pending.optionIds[pending.clientOptionIds.indexOf(wrongClientId)];
  const q2 = store.qs.get(next.questionId);
  const wrong = await call('POST', `/sessions/${sessionId}/answers`, {
    servedId: next.servedId, optionId: wrongClientId, stake: 1, responseTimeMs: 1500,
  });
  assert.equal(wrong.body.correct, false);
  assert.equal(wrong.body.explanation, q2.explanation);
  assert.equal(wrong.body.chosenWhy, q2.distractors.find((d) => d.optionId === wrongRealId).why);

  const third = (await call('POST', `/sessions/${sessionId}/next-question`)).body;
  const timeout = await call('POST', `/sessions/${sessionId}/answers`, {
    servedId: third.servedId, optionId: null, stake: 1, responseTimeMs: 30000,
  });
  assert.equal(timeout.body.correct, false);
  assert.ok(timeout.body.explanation);
  assert.equal('chosenWhy' in timeout.body, false);
});

test('domanda in attesa tolta dalla banca: next-question ne serve un\'altra', async () => {
  const { call, store } = await setup();
  const { body: s } = await call('POST', '/sessions', { nickname: 'pucci' });
  const first = (await call('POST', `/sessions/${s.sessionId}/next-question`)).body;
  store.qs.delete(first.questionId);
  const { status, body } = await call('POST', `/sessions/${s.sessionId}/next-question`);
  assert.equal(status, 200);
  assert.notEqual(body.servedId, first.servedId);
  assert.notEqual(body.questionId, first.questionId);
});

test('domanda in attesa tolta dalla banca: la risposta dà 409 e si può continuare', async () => {
  const { call, store } = await setup();
  const { body: s } = await call('POST', '/sessions', { nickname: 'pucci' });
  const q = (await call('POST', `/sessions/${s.sessionId}/next-question`)).body;
  store.qs.delete(q.questionId);
  const res = await call('POST', `/sessions/${s.sessionId}/answers`, {
    servedId: q.servedId, optionId: q.options[0].optionId, stake: 100, responseTimeMs: 1000,
  });
  assert.equal(res.status, 409);
  assert.equal(res.body.error, 'STALE_SERVED_ID');
  assert.equal(store.sessions.get(s.sessionId).pending, null);
  assert.equal((await call('POST', `/sessions/${s.sessionId}/next-question`)).status, 200);
});

// Engine finto: risponde a ogni AnswerSubmitted dopo `delayMs` con un QuestionPlanned (e prima, se serve,
// scrive sessions.finalRating come fa l'engine vero). decide(session) restituisce i campi extra del piano.
function fakeEngine({ store, events, game }, decide = () => ({}), { delayMs = 20 } = {}) {
  const publish = events.publish.bind(events);
  events.publish = async (type, ids, payload) => {
    await publish(type, ids, payload);
    if (type !== 'AnswerSubmitted') return;
    const s = store.sessions.get(ids.sessionId);
    const afterIndex = s.questionsAnswered - 1;
    const questionId = [...store.qs.keys()].find((id) => !s.askedQuestionIds.includes(id));
    const extra = decide(s);
    setTimeout(() => {
      if (extra.finalRating != null) store.sessions.get(ids.sessionId).finalRating = extra.finalRating;
      game.applyPlan(planned(ids.sessionId, { questionId, afterIndex, ...extra.plan }));
    }, delayMs);
  };
}

test('l\'engine può chiudere la calibrazione prima (QuestionPlanned.phase = playing)', async () => {
  const ctx = await setup({ planWaitMs: 500 });
  const { call, game } = ctx;
  await game.applyPlan(planned('nessuna', { questionId: 'x', afterIndex: 0 })); // engine "vivo"
  fakeEngine(ctx, (s) => ({
    plan: s.questionsAnswered >= RULES.calibrationMin ? { phase: 'playing', timeLimitMs: 30000 } : { phase: 'calibration' },
  }));
  const { sessionId } = (await call('POST', '/sessions')).body;
  let r;
  for (let i = 0; i < RULES.calibrationMin; i++) r = await answer(ctx, sessionId, { right: true, stake: 1 });
  assert.equal(r.body.phase, 'playing'); // dopo calibrationMin risposte, non calibrationTotal
  const q = (await call('POST', `/sessions/${sessionId}/next-question`)).body;
  assert.equal(q.phase, 'playing');
  assert.equal(q.timeLimitMs, 30000); // la prima domanda della partita ha il timer dell'engine
});

test('l\'engine può allungare la calibrazione, ma non oltre calibrationMax', async () => {
  const ctx = await setup({ planWaitMs: 500 });
  const { call, game } = ctx;
  await game.applyPlan(planned('nessuna', { questionId: 'x', afterIndex: 0 }));
  fakeEngine(ctx, () => ({ plan: { phase: 'calibration' } }));
  const { sessionId } = (await call('POST', '/sessions')).body;
  const phases = [];
  for (let i = 0; i < RULES.calibrationMax; i++) {
    phases.push((await answer(ctx, sessionId, { right: true, stake: 1 })).body.phase);
  }
  assert.deepEqual(phases.slice(RULES.calibrationTotal - 1), ['calibration', 'calibration', 'playing']);
});

test('saldo a zero: il risultato aspetta il finalRating dell\'ultima risposta', async () => {
  const ctx = await setup({ planWaitMs: 500 });
  const { call, game } = ctx;
  await game.applyPlan(planned('nessuna', { questionId: 'x', afterIndex: 0 }));
  fakeEngine(ctx, (s) => ({ finalRating: 1000 + s.questionsAnswered })); // cambia a ogni risposta
  const { sessionId } = (await call('POST', '/sessions')).body;
  for (let i = 0; i < RULES.calibrationTotal; i++) await answer(ctx, sessionId, { right: true, stake: 1 });
  const r = await answer(ctx, sessionId, { right: false, stake: RULES.startBalance });
  assert.equal(r.body.phase, 'ended');
  const res = (await call('GET', `/sessions/${sessionId}/result`)).body;
  assert.equal(res.rating, 1000 + RULES.calibrationTotal + 1); // quello scritto dopo l'ultima risposta
});

test('popolazione: solo partite con calibrazione finita, una per giocatore, esclusi i propri dati', async () => {
  const ctx = await setup();
  const { call, store } = ctx;
  const ended = (playerId, finalRating, questionsAnswered, day) => {
    const _id = `s-${playerId}-${day}`;
    store.sessions.set(_id, { _id, playerId, phase: 'ended', finalRating, questionsAnswered, endedAt: new Date(2026, 11, day) });
  };
  for (let i = 0; i < 5; i++) {
    ended(`p${i}`, 400, 20, 1);  // partita vecchia dello stesso giocatore: non conta
    ended(`p${i}`, 1200, 20, 2); // l'ultima: conta
  }
  ended('veloce', 300, 2, 3);    // chiusa prima di finire la calibrazione: non conta

  const { sessionId, playerId } = (await call('POST', '/sessions')).body;
  ended(playerId, 2000, 20, 1);  // partita precedente del giocatore stesso: non conta
  for (let i = 0; i < RULES.calibrationTotal; i++) await answer(ctx, sessionId, { right: true, stake: 1 });
  const res = (await call('POST', `/sessions/${sessionId}/end`)).body;
  assert.equal(res.population.mean, 1200);
  assert.equal(res.population.stdDev, 0);
});

test('rating stabile (ratingConverged): la partita si chiude con rating_converged', async () => {
  const ctx = await setup({ planWaitMs: 500 });
  const { call, game, events } = ctx;
  await game.applyPlan(planned('nessuna', { questionId: 'x', afterIndex: 0 }));
  // l'engine segnala la convergenza già in calibrazione (ignorata) e dalla 2ª risposta di partita
  fakeEngine(ctx, (s) => ({
    finalRating: 1100 + s.questionsAnswered,
    plan: { ratingConverged: s.questionsAnswered === 2 || s.questionsAnswered >= RULES.calibrationTotal + 2 },
  }));
  const { sessionId } = (await call('POST', '/sessions')).body;
  for (let i = 0; i < RULES.calibrationTotal; i++) {
    const r = await answer(ctx, sessionId, { right: true, stake: 1 });
    assert.equal(r.body.endReason, null);
  }
  let r = await answer(ctx, sessionId, { right: true, stake: 100 });
  assert.equal(r.body.phase, 'playing');
  r = await answer(ctx, sessionId, { right: false, stake: 100 });
  assert.equal(r.body.phase, 'ended');
  assert.equal(r.body.endReason, 'rating_converged');
  assert.equal(r.body.balance, 1000);

  const res = (await call('GET', `/sessions/${sessionId}/result`)).body;
  assert.equal(res.endReason, 'rating_converged');
  assert.equal(res.rating, 1100 + RULES.calibrationTotal + 2); // rating dopo l'ultima risposta
  assert.equal(events.published.find((e) => e.type === 'SessionEnded').payload.reason, 'rating_converged');
  assert.equal((await call('POST', `/sessions/${sessionId}/next-question`)).status, 409);
});

test('QuestionPlanned senza questionId: valido solo con ratingConverged', async () => {
  const ctx = await setup();
  const { call, game } = ctx;
  const { sessionId } = (await call('POST', '/sessions')).body;
  await answer(ctx, sessionId, { right: true, stake: 1 });
  assert.equal(await game.applyPlan(planned(sessionId, { afterIndex: 0 })), 'invalid');
  assert.equal(await game.applyPlan(planned(sessionId, { afterIndex: 0, ratingConverged: true })), 'stored');
  // in calibrazione è ignorato: la prossima domanda arriva dal fallback
  assert.equal((await call('POST', `/sessions/${sessionId}/next-question`)).status, 200);
});

test('partite abbandonate: chiuse con timeout_inactivity, quelle attive no', async () => {
  const ctx = await setup();
  const { call, store, game, events } = ctx;
  const idleMs = 30 * 60_000;
  const ago = (ms) => new Date(Date.now() - ms);

  // abbandonata: iniziata 2 ore fa, ultima risposta e ultima domanda servita 1 ora fa
  const old = (await call('POST', '/sessions')).body.sessionId;
  await answer(ctx, old, { right: true, stake: 1 });
  await call('POST', `/sessions/${old}/next-question`);
  store.sessions.get(old).startedAt = ago(2 * 3600_000);
  store.sessions.get(old).pending.servedAt = ago(3600_000);
  for (const a of store.answers) if (a.sessionId === old) a.answeredAt = ago(3600_000);

  // attiva: iniziata 2 ore fa ma ha appena risposto
  const active = (await call('POST', '/sessions')).body.sessionId;
  await answer(ctx, active, { right: true, stake: 1 });
  store.sessions.get(active).startedAt = ago(2 * 3600_000);

  // appena iniziata, ancora nessuna risposta
  const fresh = (await call('POST', '/sessions')).body.sessionId;

  assert.equal(await game.closeInactive({ idleMs }), 1);
  assert.equal(store.sessions.get(old).phase, 'ended');
  assert.equal(store.sessions.get(old).endReason, 'timeout_inactivity');
  assert.equal(store.sessions.get(active).phase, 'calibration');
  assert.equal(store.sessions.get(fresh).phase, 'calibration');
  assert.equal(events.published.filter((e) => e.type === 'SessionEnded').at(-1).payload.reason, 'timeout_inactivity');

  // chi torna dopo la chiusura riceve 409 SESSION_ENDED e può vedere il risultato
  assert.equal((await call('POST', `/sessions/${old}/next-question`)).body.error, 'SESSION_ENDED');
  const res = (await call('GET', `/sessions/${old}/result`)).body;
  assert.equal(res.endReason, 'timeout_inactivity');
  assert.equal(await game.closeInactive({ idleMs }), 0); // non la richiude
});

test('stato sessione: calibrationMin e calibrationMax per il tutorial "da 5 a 8"', async () => {
  const { call } = await setup();
  const { body } = await call('POST', '/sessions');
  assert.equal(body.calibrationMin, RULES.calibrationMin);
  assert.equal(body.calibrationMax, RULES.calibrationMax);
  const state = (await call('GET', `/sessions/${body.sessionId}`)).body;
  assert.equal(state.calibrationMin, RULES.calibrationMin);
  assert.equal(state.calibrationMax, RULES.calibrationMax);
});

test('risultato: categories dai rating per materia dell\'engine, assente senza dati', async () => {
  const ctx = await setup();
  const { call, store } = ctx;
  const { sessionId } = (await call('POST', '/sessions')).body;
  for (let i = 0; i < RULES.calibrationTotal; i++) await answer(ctx, sessionId, { right: true, stake: 1 }); // tutorial finito
  store.sessions.get(sessionId).finalRating = 1000;
  let res = (await call('POST', `/sessions/${sessionId}/end`)).body;
  assert.equal('categories' in res, false); // engine spento: niente sezione

  store.sessions.get(sessionId).categoryResults = {
    Fisica: { rating: 850, rd: 90, prudent: 670, answers: 3 },
    'Basi di dati': { rating: 1150, rd: 90, prudent: 970, answers: 4 },
  };
  res = (await call('GET', `/sessions/${sessionId}/result`)).body;
  assert.deepEqual(res.categories.map((c) => [c.category, c.strength]), [['Basi di dati', 'strong'], ['Fisica', 'weak']]);
});

test('domanda ripetuta (vendetta dell\'engine): repeated true solo al ritorno, anche se richiesta due volte', async () => {
  const ctx = await setup({ planWaitMs: 500 });
  const { call, game, store } = ctx;
  await game.applyPlan(planned('nessuna', { questionId: 'x', afterIndex: 0 }));
  // Dopo la 3ª risposta l'engine fa tornare la prima domanda della partita.
  fakeEngine(ctx, (s) => (s.questionsAnswered === 3
    ? { plan: { questionId: s.askedQuestionIds[0], reason: 'spaced_repetition' } } : {}));
  const { sessionId } = (await call('POST', '/sessions')).body;
  const first = (await call('POST', `/sessions/${sessionId}/next-question`)).body;
  assert.equal(first.repeated, false);
  await call('POST', `/sessions/${sessionId}/answers`, {
    servedId: first.servedId, optionId: first.options[0].optionId, stake: 1, responseTimeMs: 1000,
  });
  for (let i = 0; i < 2; i++) await answer(ctx, sessionId, { right: true, stake: 1 });
  const again = (await call('POST', `/sessions/${sessionId}/next-question`)).body;
  assert.equal(again.questionId, first.questionId);
  assert.equal(again.repeated, true);
  assert.equal((await call('POST', `/sessions/${sessionId}/next-question`)).body.repeated, true); // idempotente
  assert.equal(store.sessions.get(sessionId).pending.repeated, true);
});

test('repeated vale anche per le domande viste dallo stesso giocatore in una partita precedente', async () => {
  const ctx = await setup({ planWaitMs: 500 });
  const { call, game } = ctx;
  await game.applyPlan(planned('nessuna', { questionId: 'x', afterIndex: 0 }));
  const one = (await call('POST', '/sessions', { nickname: 'pucci' })).body;
  const old = (await call('POST', `/sessions/${one.sessionId}/next-question`)).body;
  await call('POST', `/sessions/${one.sessionId}/answers`, {
    servedId: old.servedId, optionId: old.options[0].optionId, stake: 1, responseTimeMs: 1000,
  });
  await call('POST', `/sessions/${one.sessionId}/end`);
  // Nuova partita dello stesso giocatore: l'engine fa tornare la domanda della partita prima.
  fakeEngine(ctx, () => ({}));
  const two = (await call('POST', '/sessions', { playerId: one.playerId })).body;
  await game.applyPlan(planned(two.sessionId, { questionId: old.questionId, afterIndex: -1 }));
  const q = (await call('POST', `/sessions/${two.sessionId}/next-question`)).body;
  assert.equal(q.questionId, old.questionId);
  assert.equal(q.repeated, true);
  // Un altro giocatore che vede la stessa domanda: non è un ritorno.
  const other = (await call('POST', '/sessions', { nickname: 'altro' })).body;
  await game.applyPlan(planned(other.sessionId, { questionId: old.questionId, afterIndex: -1 }));
  assert.equal((await call('POST', `/sessions/${other.sessionId}/next-question`)).body.repeated, false);
});

test('senza tutorial finito niente rating: rated false, rating e level null, fuori dalla popolazione', async () => {
  const ctx = await setup();
  const { call, store } = ctx;
  // Esce senza rispondere.
  const zero = (await call('POST', '/sessions')).body;
  let res = (await call('POST', `/sessions/${zero.sessionId}/end`)).body;
  assert.equal(res.rated, false);
  assert.equal(res.rating, null);
  assert.equal(res.level, null);
  assert.equal(res.population.percentile, null);
  assert.ok(res.population.histogram.length > 0); // la campana degli altri resta

  // Esce a metà tutorial, anche se l'engine aveva già scritto un rating e i rating per materia.
  const half = (await call('POST', '/sessions')).body;
  for (let i = 0; i < 3; i++) await answer(ctx, half.sessionId, { right: true, stake: 1 });
  Object.assign(store.sessions.get(half.sessionId), {
    finalRating: 1250, categoryResults: { Fisica: { rating: 1300, rd: 90, answers: 3 } },
  });
  res = (await call('POST', `/sessions/${half.sessionId}/end`)).body;
  assert.equal(res.rated, false);
  assert.equal(res.rating, null);
  assert.equal('categories' in res, false);
  assert.equal(store.sessions.get(half.sessionId).rated, false);
  assert.equal(store.sessions.get(half.sessionId).finalRating, 1250); // il dato resta per l'export

  // Tutorial finito: rating e posizione ci sono.
  const full = (await call('POST', '/sessions')).body;
  for (let i = 0; i < RULES.calibrationTotal; i++) await answer(ctx, full.sessionId, { right: true, stake: 1 });
  res = (await call('POST', `/sessions/${full.sessionId}/end`)).body;
  assert.equal(res.rated, true);
  assert.equal(typeof res.rating, 'number');
  assert.equal(typeof res.population.percentile, 'number');

  // Le partite senza rating non entrano nella popolazione degli altri.
  assert.deepEqual(await store.endedRatings({ minAnswers: 0 }), [store.sessions.get(full.sessionId).finalRating]);
});

test('fallback: prima le domande mai viste dal giocatore, poi le sbagliate, mai le azzeccate prima', async () => {
  const ctx = await setup();
  const { call } = ctx;
  const one = (await call('POST', '/sessions', { nickname: 'pucci' })).body;
  const first = (await call('POST', `/sessions/${one.sessionId}/next-question`)).body;
  await answer(ctx, one.sessionId, { right: true, stake: 1 }); // azzeccata
  const second = (await call('POST', `/sessions/${one.sessionId}/next-question`)).body;
  await answer(ctx, one.sessionId, { right: false, stake: 1 }); // sbagliata
  await call('POST', `/sessions/${one.sessionId}/end`);

  // Il memoryStore sceglie sempre la prima domanda libera della banca: senza la regola tornerebbe `first`.
  const two = (await call('POST', '/sessions', { playerId: one.playerId })).body;
  const q = (await call('POST', `/sessions/${two.sessionId}/next-question`)).body;
  assert.ok(![first.questionId, second.questionId].includes(q.questionId)); // una mai vista
  assert.equal(q.repeated, false);

  // Banca quasi esaurita: restano solo la sbagliata e l'azzeccata → torna la sbagliata, segnata come ritorno.
  for (const id of [...ctx.store.qs.keys()]) if (![first.questionId, second.questionId].includes(id)) ctx.store.qs.delete(id);
  const three = (await call('POST', '/sessions', { playerId: one.playerId })).body;
  const r = (await call('POST', `/sessions/${three.sessionId}/next-question`)).body;
  assert.equal(r.questionId, second.questionId);
  assert.equal(r.repeated, true);
  // Un altro giocatore non ha storia: gli tocca la prima della banca.
  const other = (await call('POST', '/sessions', { nickname: 'altro' })).body;
  assert.equal((await call('POST', `/sessions/${other.sessionId}/next-question`)).body.questionId, first.questionId);
});

test('risultato: accuracy conta tutte le risposte, tutorial compreso', async () => {
  const ctx = await setup();
  const { call } = ctx;
  const { sessionId } = (await call('POST', '/sessions')).body;
  for (let i = 0; i < RULES.calibrationTotal; i++) await answer(ctx, sessionId, { right: true, stake: 1 });
  await answer(ctx, sessionId, { right: true, stake: 100 });
  await answer(ctx, sessionId, { right: false, stake: 100 });
  await answer(ctx, sessionId, { right: false, stake: 100 });
  await answer(ctx, sessionId, { right: true, stake: 100 });
  const res = (await call('POST', `/sessions/${sessionId}/end`)).body;
  assert.equal(res.questionsAnswered, RULES.calibrationTotal + 4);
  assert.equal(res.accuracy, (RULES.calibrationTotal + 2) / (RULES.calibrationTotal + 4)); // tutorial compreso

  // Nessuna risposta: 0.
  const b = (await call('POST', '/sessions')).body;
  assert.equal((await call('POST', `/sessions/${b.sessionId}/end`)).body.accuracy, 0);
});

test('modalità a materia singola: GET /categories, domande solo di quella materia, evento con sessionCategory', async () => {
  const ctx = await setup();
  const { call, store, events } = ctx;
  const cats = (await call('GET', '/categories')).body;
  assert.equal(cats.length, 8);
  assert.ok(cats.every((c) => c.questions >= 100));
  const fisica = cats.find((c) => c.category === 'Fisica').category;

  assert.equal((await call('POST', '/sessions', { category: 'Storia' })).body.error, 'UNKNOWN_CATEGORY');
  assert.equal((await call('POST', '/sessions', { category: 3 })).status, 400);
  assert.equal((await call('POST', '/sessions')).body.category, null); // classica

  const s = (await call('POST', '/sessions', { category: fisica })).body;
  assert.equal(s.category, fisica);
  assert.equal((await call('GET', `/sessions/${s.sessionId}`)).body.category, fisica);
  for (let i = 0; i < RULES.calibrationTotal + 3; i++) await answer(ctx, s.sessionId, { right: i % 2 === 0, stake: 100 });
  const asked = store.sessions.get(s.sessionId).askedQuestionIds;
  assert.ok(asked.every((id) => store.qs.get(id).category === fisica));
  const sent = events.published.filter((e) => e.type === 'AnswerSubmitted' && e.sessionId === s.sessionId);
  assert.ok(sent.length && sent.every((e) => e.payload.sessionCategory === fisica));
  const res = (await call('POST', `/sessions/${s.sessionId}/end`)).body;
  assert.equal(res.category, fisica);
  assert.equal(res.categories, undefined); // niente "Le tue materie" con una materia sola
});

test('modalità a materia singola: la campana confronta solo con le partite della stessa modalità', async () => {
  const ctx = await setup();
  const { call, store } = ctx;
  const ended = (playerId, finalRating, category) => {
    const _id = `s-${playerId}`;
    store.sessions.set(_id, { _id, playerId, phase: 'ended', finalRating, questionsAnswered: 20, endedAt: new Date(2026, 11, 30), ...(category !== undefined ? { category } : {}) });
  };
  for (let i = 0; i < 5; i++) {
    ended(`classico${i}`, 1000);         // classiche di prima (senza campo)
    ended(`fis${i}`, 1400, 'Fisica');
    ended(`an${i}`, 600, 'Analisi matematica');
  }
  const play = async (body) => {
    const { sessionId } = (await call('POST', '/sessions', body)).body;
    for (let i = 0; i < RULES.calibrationTotal; i++) await answer(ctx, sessionId, { right: true, stake: 1 });
    return (await call('POST', `/sessions/${sessionId}/end`)).body.population.mean;
  };
  assert.equal(await play({ category: 'Fisica' }), 1400);
  assert.equal(await play({}), 1000);
});
