import { randomUUID } from 'node:crypto';
import { RULES, stakeError, stakeDelta, phaseAfterAnswer, shuffle, pick, levelLabel } from '../game/rules.js';
import { provisionalRating } from '../game/elo.js';
import { populationStats } from '../game/population.js';
import { categoryStrengths } from '../game/categories.js';

export class GameError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

const STAKE_MESSAGES = {
  INVALID_STAKE: 'Puntata non valida',
  STAKE_TOO_HIGH: 'Puntata superiore al saldo',
  STAKE_TOO_LOW: 'Puntata sotto il minimo',
  STAKE_NOT_MULTIPLE: 'La puntata deve essere un multiplo di 100',
};

// Logica di una partita. La prossima domanda viene dal piano dell'engine (QuestionPlanned, salvato in
// session.plannedNext) se è arrivato in tempo; altrimenti è scelta a caso (source = fallback).
// planWaitMs: dopo una risposta, quanto aspettare al massimo il QuestionPlanned dell'engine prima del
// fallback. Si aspetta solo se l'engine si è fatto vivo di recente (altrimenti nessun ritardo).
export function createGameService({
  store,
  events,
  rules = RULES,
  rng = Math.random,
  now = () => new Date(),
  planWaitMs = 400,
  engineAliveMs = 10 * 60 * 1000,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
}) {
  let engineSeenAt = 0; // ultimo QuestionPlanned ricevuto (in memoria)

  async function getOrFail(sessionId) {
    const s = await store.getSession(sessionId);
    if (!s) throw new GameError(404, 'SESSION_NOT_FOUND', 'Sessione non trovata');
    return s;
  }

  const toState = (s) => ({
    sessionId: s._id,
    playerId: s.playerId,
    phase: s.phase,
    balance: s.balance,
    questionsAnswered: s.questionsAnswered,
    calibrationTotal: s.calibrationTotal,
    // La fine della calibrazione la decide l'engine tra questi due limiti (calibrationTotal se è spento).
    calibrationMin: rules.calibrationMin,
    calibrationMax: rules.calibrationMax,
    // Modalità: null = classica (tutte le materie), altrimenti la sola materia scelta.
    category: s.category ?? null,
  });

  const optionText = (q, optionId) =>
    [q.correct, ...q.distractors].find((o) => o.optionId === optionId)?.text ?? '';

  // Il client vede id opachi diversi a ogni domanda servita (clientOptionIds), così dagli id
  // non si può dedurre la risposta giusta. Eventi e storico usano gli id veri della domanda.
  const toServed = (s, q, pending) => ({
    servedId: pending.servedId,
    questionId: q._id,
    text: q.text,
    category: q.category,
    options: pending.optionIds.map((optionId, i) => ({
      optionId: pending.clientOptionIds[i],
      text: optionText(q, optionId),
    })),
    phase: s.phase,
    balance: s.balance,
    timeLimitMs: pending.timeLimitMs,
    // Già vista dal giocatore, in questa partita o in una precedente (la "vendetta"): il frontend lo dice al giocatore.
    repeated: pending.repeated === true,
  });

  // Chiude la partita: rating finale (segnaposto) + evento SessionEnded.
  // expect: condizioni sulla sessione (es. nessuna risposta nel frattempo); se non valgono non chiude e restituisce null.
  async function finish(s, reason, expect = {}) {
    const answers = await store.listAnswers(s._id);
    const finalRating = s.finalRating ?? provisionalRating(answers, rules.startRating, rules.eloK);
    // Il rating vale solo se il tutorial è finito (la partita era arrivata in fase playing): chi esce prima
    // non riceve rating né livello e non entra nella popolazione del grafico.
    const rated = s.phase === 'playing';
    const set = { phase: 'ended', pending: null, endedAt: now(), endReason: reason, finalRating, rated };
    if (!(await store.updateSession(s._id, set, expect))) return null;
    const ended = { ...s, ...set };
    await events.publish('SessionEnded', { sessionId: s._id, playerId: s.playerId }, {
      reason,
      questionsAnswered: ended.questionsAnswered,
      correctCount: ended.correctCount,
      finalBalance: ended.balance,
    });
    return ended;
  }

  // Partite chiuse prima di questa regola (rated assente): valutate se avevano almeno le domande minime del tutorial.
  const isRated = (s) => (typeof s.rated === 'boolean' ? s.rated : s.questionsAnswered >= rules.calibrationMin);

  async function toResult(s) {
    const rated = isRated(s);
    const rating = rated ? s.finalRating : null;
    const category = s.category ?? null;
    // Con una sola materia la sezione "Le tue materie" non serve.
    const categories = rated && !category ? categoryStrengths(s.categoryResults, rating) : [];
    // Confronto solo con le partite della stessa modalità (stessa materia, oppure classiche).
    const ratings = await store.endedRatings({ minAnswers: rules.calibrationMin, excludePlayerId: s.playerId, category });
    const population = populationStats(ratings, rating ?? rules.startRating);
    return {
      sessionId: s._id,
      playerId: s.playerId,
      rated,
      rating,
      level: rated ? levelLabel(rating) : null,
      questionsAnswered: s.questionsAnswered,
      // % di risposte giuste su tutte le risposte, tutorial compreso (decisione di Pucci, 31 dic).
      accuracy: s.questionsAnswered ? s.correctCount / s.questionsAnswered : 0,
      finalBalance: s.balance,
      endReason: s.endReason ?? null,
      category,
      ...(categories.length ? { categories } : {}),
      // Confronto solo con gli altri giocatori e solo con partite che hanno finito il tutorial;
      // senza rating la campana resta, ma senza il punto del giocatore (percentile null).
      population: rated ? population : { ...population, percentile: null },
    };
  }

  // Piano dell'engine valido per la prossima domanda di questa sessione, se c'è.
  const usablePlan = (s) =>
    s.plannedNext && s.plannedNext.afterIndex === s.questionsAnswered - 1 ? s.plannedNext : null;

  // Dopo una risposta l'engine ha bisogno di qualche millisecondo: se è attivo, aspettiamo un po'.
  async function waitForPlan(s) {
    let plan = usablePlan(s);
    const engineAlive = Date.now() - engineSeenAt < engineAliveMs;
    if (plan || !engineAlive || s.questionsAnswered === 0 || planWaitMs <= 0) return plan;
    const step = Math.min(50, planWaitMs);
    for (let waited = 0; waited < planWaitMs && !plan; waited += step) {
      await sleep(step);
      plan = usablePlan((await store.getSession(s._id)) ?? s);
    }
    return plan;
  }

  // Applica il piano: domanda, distrattori su misura, posizione della risposta giusta, pressione.
  // Se il piano non è applicabile (domanda inesistente) restituisce null → fallback.
  async function fromPlan(s, plan) {
    const q = typeof plan.questionId === 'string' ? await store.getQuestion(plan.questionId) : null;
    if (!q) return null;
    let distractors = q.distractors;
    if (Array.isArray(plan.distractorIds)) {
      const chosen = q.distractors.filter((d) => plan.distractorIds.includes(d.optionId));
      if (chosen.length) distractors = chosen;
    }
    const others = shuffle(distractors.map((d) => d.optionId), rng);
    const pos = Number.isInteger(plan.correctPosition)
      ? Math.max(0, Math.min(plan.correctPosition, others.length))
      : Math.floor(rng() * (others.length + 1));
    const optionIds = [...others.slice(0, pos), q.correct.optionId, ...others.slice(pos)];
    return {
      q,
      optionIds,
      timeLimitMs: 'timeLimitMs' in plan ? plan.timeLimitMs ?? null : defaultTimeLimit(s),
      pressureLevel: plan.pressureLevel ?? null,
      planReason: typeof plan.reason === 'string' ? plan.reason : null,
      source: 'engine',
    };
  }

  // Versione "stupida": domanda a caso non ancora vista, opzioni mescolate, timer casuale.
  // Le domande delle partite precedenti del giocatore tornano solo se le fa tornare l'engine (ripetizione spaziata):
  // qui prima una mai vista, poi una non azzeccata prima (tornerebbe con "Si ritorna!"), poi una non vista in questa
  // partita, poi una qualunque.
  // Nella modalità a materia singola tutto avviene dentro quella materia.
  async function fallback(s) {
    const asked = s.askedQuestionIds;
    const cat = s.category ?? null;
    const seen = await store.seenInOtherSessions(s.playerId, s._id);
    const correct = seen.length ? await store.seenInOtherSessions(s.playerId, s._id, { correctOnly: true }) : [];
    const q = (seen.length ? await store.randomQuestion([...asked, ...seen], cat) : null)
      ?? (correct.length ? await store.randomQuestion([...asked, ...correct], cat) : null)
      ?? (await store.randomQuestion(asked, cat)) ?? (await store.randomQuestion([], cat));
    if (!q) throw new GameError(503, 'NO_QUESTIONS', 'La banca domande è vuota');
    const optionIds = shuffle([q.correct, ...q.distractors].map((o) => o.optionId), rng);
    return { q, optionIds, timeLimitMs: defaultTimeLimit(s), pressureLevel: null, planReason: null, source: 'fallback' };
  }

  const defaultTimeLimit = (s) => (s.phase === 'calibration' ? null : pick(rules.timeLimits, rng));

  return {
    // Materie della banca (per la scelta della modalità prima della partita).
    listCategories: () => store.listCategories(),

    async createSession({ playerId, nickname, category } = {}) {
      if (category != null && !(await store.listCategories()).some((c) => c.category === category)) {
        throw new GameError(400, 'UNKNOWN_CATEGORY', 'Materia inesistente');
      }
      let player = null;
      if (playerId) {
        player = await store.getPlayer(playerId);
        if (!player) throw new GameError(404, 'PLAYER_NOT_FOUND', 'Giocatore non trovato');
      } else {
        player = {
          _id: randomUUID(),
          nickname: nickname ?? 'Anonimo',
          createdAt: now(),
          gamesPlayed: 0,
          rating: rules.startRating,
        };
        await store.insertPlayer(player);
      }
      await store.incGamesPlayed(player._id);

      const session = {
        _id: randomUUID(),
        playerId: player._id,
        phase: 'calibration',
        balance: rules.startBalance,
        startedAt: now(),
        endedAt: null,
        endReason: null,
        questionsAnswered: 0,
        correctCount: 0,
        calibrationTotal: rules.calibrationTotal,
        pending: null,
        plannedNext: null,
        finalRating: null,
        askedQuestionIds: [],
        category: category ?? null,
      };
      await store.insertSession(session);
      return toState(session);
    },

    async getSession(sessionId) {
      return toState(await getOrFail(sessionId));
    },

    async nextQuestion(sessionId, attempt = 0) {
      const s = await getOrFail(sessionId);
      if (s.phase === 'ended') throw new GameError(409, 'SESSION_ENDED', 'La partita è finita');

      // Idempotente: se c'è già una domanda in attesa, restituisce la stessa.
      if (s.pending) {
        const pendingQ = await store.getQuestion(s.pending.questionId);
        if (pendingQ) return toServed(s, pendingQ, s.pending);
        // La domanda è stata tolta dalla banca (nuovo seed): la scartiamo e ne serviamo un'altra.
        await store.updateSession(s._id, { pending: null }, { 'pending.servedId': s.pending.servedId });
        if (attempt > 2) throw new GameError(409, 'CONFLICT', 'Richieste concorrenti');
        return this.nextQuestion(sessionId, attempt + 1);
      }

      const plan = attempt === 0 ? await waitForPlan(s) : usablePlan(s);
      const choice = (plan && (await fromPlan(s, plan))) || (await fallback(s));
      const { q, optionIds } = choice;
      const pending = {
        servedId: randomUUID(),
        questionId: q._id,
        optionIds,
        clientOptionIds: optionIds.map(() => randomUUID().slice(0, 8)),
        servedAt: now(),
        timeLimitMs: choice.timeLimitMs,
        pressureLevel: choice.pressureLevel,
        planReason: choice.planReason,
        source: choice.source,
        repeated: s.askedQuestionIds.includes(q._id) || (await store.answeredInOtherSession(s.playerId, q._id, s._id)),
      };
      const ok = await store.updateSession(
        s._id,
        { pending, plannedNext: null, askedQuestionIds: [...s.askedQuestionIds, q._id] },
        { pending: null },
      );
      // Due richieste in parallelo: ha vinto l'altra, restituiamo la sua domanda.
      if (!ok) {
        if (attempt > 2) throw new GameError(409, 'CONFLICT', 'Richieste concorrenti');
        return this.nextQuestion(sessionId, attempt + 1);
      }

      await events.publish('QuestionServed', { sessionId: s._id, playerId: s.playerId }, {
        servedId: pending.servedId,
        questionId: q._id,
        phase: s.phase,
        index: s.questionsAnswered,
        optionIds,
        correctPosition: optionIds.indexOf(q.correct.optionId),
        timeLimitMs: pending.timeLimitMs,
        pressureLevel: pending.pressureLevel,
        source: pending.source,
      });
      return toServed(s, q, pending);
    },

    // Riceve un QuestionPlanned (busta completa) dallo stream climbetter:engine.
    // Restituisce 'stored' oppure il motivo per cui è stato ignorato (utile per log e test).
    async applyPlan(envelope) {
      if (envelope?.type !== 'QuestionPlanned') return 'ignored_type';
      engineSeenAt = Date.now();
      const plan = envelope.payload ?? {};
      // questionId può mancare solo se l'engine dichiara chiusa la partita (ratingConverged).
      const hasQuestion = typeof plan.questionId === 'string';
      if (!Number.isInteger(plan.afterIndex) || (!hasQuestion && plan.ratingConverged !== true)) return 'invalid';
      const s = await store.getSession(envelope.sessionId);
      if (!s || s.phase === 'ended') return 'no_session';
      // Il piano vale solo per la domanda subito dopo la risposta n. afterIndex.
      if (plan.afterIndex !== s.questionsAnswered - 1) return 'stale';
      const ok = await store.updateSession(s._id, { plannedNext: plan }, { questionsAnswered: s.questionsAnswered, pending: null });
      return ok ? 'stored' : 'stale';
    },

    async submitAnswer(sessionId, { servedId, optionId, stake, responseTimeMs }) {
      const s = await getOrFail(sessionId);
      if (s.phase === 'ended') throw new GameError(409, 'SESSION_ENDED', 'La partita è finita');
      if (!s.pending) throw new GameError(409, 'NO_PENDING_QUESTION', 'Nessuna domanda in attesa');
      if (servedId !== s.pending.servedId) throw new GameError(409, 'STALE_SERVED_ID', 'Domanda non più valida');
      const { optionIds, clientOptionIds } = s.pending;
      const position = optionId === null ? -1 : clientOptionIds.indexOf(optionId);
      if (optionId !== null && position === -1) {
        throw new GameError(400, 'UNKNOWN_OPTION', 'Opzione inesistente');
      }
      const err = stakeError(stake, s.balance, s.phase, rules);
      if (err) throw new GameError(400, err, STAKE_MESSAGES[err]);

      const q = await store.getQuestion(s.pending.questionId);
      if (!q) {
        await store.updateSession(s._id, { pending: null }, { 'pending.servedId': servedId });
        throw new GameError(409, 'STALE_SERVED_ID', 'Domanda non più disponibile: chiedine un\'altra');
      }
      const timedOut = optionId === null;
      const chosenId = timedOut ? null : optionIds[position]; // id vero della domanda
      const correct = chosenId === q.correct.optionId;
      const errorType = correct || timedOut ? null : q.distractors.find((d) => d.optionId === chosenId)?.errorType ?? null;
      const correctClientId = clientOptionIds[optionIds.indexOf(q.correct.optionId)];
      const delta = stakeDelta({ correct, stake, phase: s.phase });
      const balance = s.balance + delta;
      const questionsAnswered = s.questionsAnswered + 1;
      const correctCount = s.correctCount + (correct ? 1 : 0);
      let phase = phaseAfterAnswer({ phase: s.phase, questionsAnswered, balance }, rules);
      // Tra calibrationMin e calibrationMax la fine della calibrazione la decide l'engine (QuestionPlanned.phase);
      // se il piano non arriva vale calibrationTotal.
      const engineDecidesPhase = s.phase === 'calibration'
        && questionsAnswered >= rules.calibrationMin && questionsAnswered < rules.calibrationMax;

      // Il passaggio a 'ended' lo fa finish(), che calcola anche il rating finale.
      const storedPhase = phase === 'ended' || engineDecidesPhase ? s.phase : phase;
      const ok = await store.updateSession(
        s._id,
        { pending: null, balance, questionsAnswered, correctCount, phase: storedPhase },
        { 'pending.servedId': servedId },
      );
      if (!ok) throw new GameError(409, 'STALE_SERVED_ID', 'Domanda già risposta');

      const answer = {
        _id: randomUUID(),
        sessionId: s._id,
        playerId: s.playerId,
        servedId,
        questionId: q._id,
        category: q.category,
        questionRating: q.rating,
        optionId: chosenId,
        correct,
        errorType,
        stake,
        delta,
        balanceBefore: s.balance,
        responseTimeMs,
        timedOut,
        timeLimitMs: s.pending.timeLimitMs,
        pressureLevel: s.pending.pressureLevel ?? null,
        phase: s.phase,
        index: s.questionsAnswered,
        source: s.pending.source ?? 'fallback',
        planReason: s.pending.planReason ?? null,
        servedAt: s.pending.servedAt,
        answeredAt: now(),
      };
      await store.insertAnswer(answer);
      await events.publish('AnswerSubmitted', { sessionId: s._id, playerId: s.playerId }, {
        servedId,
        questionId: q._id,
        optionId: chosenId,
        correct,
        errorType,
        stake,
        balanceBefore: s.balance,
        responseTimeMs,
        timedOut,
        phase: s.phase,
        timeLimitMs: answer.timeLimitMs,
        pressureLevel: answer.pressureLevel,
        ...(s.category ? { sessionCategory: s.category } : {}),
      });

      // Il piano dell'engine per questa risposta (se è attivo lo aspettiamo un po') può decidere:
      // - la fine della calibrazione (phase), tra calibrationMin e calibrationMax;
      // - la fine della partita perché il rating è stabile (ratingConverged), solo in partita;
      // e a fine partita il suo arrivo garantisce che sessions.finalRating comprenda quest'ultima risposta.
      const after = { ...s, pending: null, plannedNext: null, balance, questionsAnswered, correctCount };
      const plan = engineDecidesPhase || s.phase === 'playing' ? await waitForPlan(after) : null;
      if (engineDecidesPhase) {
        if (plan?.phase === 'playing' || plan?.phase === 'calibration') phase = plan.phase;
        if (phase !== storedPhase) await store.updateSession(s._id, { phase }, { questionsAnswered, phase: storedPhase });
      }
      let endReason = phase === 'ended' ? 'balance_zero' : null;
      if (!endReason && s.phase === 'playing' && plan?.ratingConverged === true) {
        phase = 'ended';
        endReason = 'rating_converged';
      }
      if (endReason) {
        const fresh = plan ? await store.getSession(s._id) : null;
        await finish({ ...after, finalRating: fresh?.finalRating ?? s.finalRating }, endReason);
      }
      // Spiegazioni (opzionali, da docs/spiegazioni/): perché la risposta giusta è giusta e, se il giocatore ha
      // scelto un'opzione sbagliata, perché quella è sbagliata. Se mancano il frontend non mostra il riquadro.
      const chosenWhy = correct || timedOut ? null : q.distractors.find((d) => d.optionId === chosenId)?.why ?? null;
      return {
        correct, correctOptionId: correctClientId, stake, delta, balance, phase, endReason,
        ...(q.explanation ? { explanation: q.explanation } : {}),
        ...(chosenWhy ? { chosenWhy } : {}),
      };
    },

    // Chiude le partite abbandonate (browser chiuso): nessuna attività da almeno idleMs → timeout_inactivity.
    // Attività = inizio partita, ultima domanda servita o ultima risposta. Restituisce quante ne ha chiuse.
    async closeInactive({ idleMs }) {
      const limit = now().getTime() - idleMs;
      let closed = 0;
      for (const s of await store.listOpenSessions(new Date(limit))) {
        const answers = await store.listAnswers(s._id);
        const times = [s.startedAt, s.pending?.servedAt, answers.at(-1)?.answeredAt].filter(Boolean);
        const lastActivity = Math.max(...times.map((t) => new Date(t).getTime()));
        if (lastActivity >= limit) continue;
        // se nel frattempo il giocatore ha risposto o chiesto una domanda, non chiudiamo
        const expect = { phase: s.phase, questionsAnswered: s.questionsAnswered, 'pending.servedId': s.pending?.servedId ?? null };
        if (await finish(s, 'timeout_inactivity', expect)) closed++;
      }
      return closed;
    },

    async endSession(sessionId) {
      let s = await getOrFail(sessionId);
      if (s.phase !== 'ended') s = await finish(s, 'player_quit');
      return toResult(s);
    },

    async getResult(sessionId) {
      const s = await getOrFail(sessionId);
      if (s.phase !== 'ended') throw new GameError(409, 'SESSION_NOT_ENDED', 'La partita non è ancora finita');
      return toResult(s);
    },
  };
}
