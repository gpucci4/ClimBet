import { randomUUID } from 'node:crypto';
import { RULES, stakeError, stakeDelta, phaseAfterAnswer, shuffle, pick, levelLabel } from '../game/rules.js';
import { provisionalRating } from '../game/elo.js';
import { populationStats } from '../game/population.js';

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

// Logica di una partita. Versione "stupida": domanda scelta a caso (source = fallback).
// Quando l'engine pubblicherà QuestionPlanned, la scelta userà session.plannedNext.
export function createGameService({ store, events, rules = RULES, rng = Math.random, now = () => new Date() }) {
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
  });

  // Chiude la partita: rating finale (segnaposto) + evento SessionEnded.
  async function finish(s, reason) {
    const answers = await store.listAnswers(s._id);
    const finalRating = s.finalRating ?? provisionalRating(answers, rules.startRating, rules.eloK);
    const set = { phase: 'ended', pending: null, endedAt: now(), endReason: reason, finalRating };
    await store.updateSession(s._id, set);
    const ended = { ...s, ...set };
    await events.publish('SessionEnded', { sessionId: s._id, playerId: s.playerId }, {
      reason,
      questionsAnswered: ended.questionsAnswered,
      correctCount: ended.correctCount,
      finalBalance: ended.balance,
    });
    return ended;
  }

  async function toResult(s) {
    const rating = s.finalRating;
    return {
      sessionId: s._id,
      playerId: s.playerId,
      rating,
      level: levelLabel(rating),
      questionsAnswered: s.questionsAnswered,
      accuracy: s.questionsAnswered ? s.correctCount / s.questionsAnswered : 0,
      finalBalance: s.balance,
      population: populationStats(await store.endedRatings(), rating),
    };
  }

  return {
    async createSession({ playerId, nickname } = {}) {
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
      if (s.pending) return toServed(s, await store.getQuestion(s.pending.questionId), s.pending);

      const q = (await store.randomQuestion(s.askedQuestionIds)) ?? (await store.randomQuestion([]));
      if (!q) throw new GameError(503, 'NO_QUESTIONS', 'La banca domande è vuota');

      const optionIds = shuffle([q.correct, ...q.distractors].map((o) => o.optionId), rng);
      const pending = {
        servedId: randomUUID(),
        questionId: q._id,
        optionIds,
        clientOptionIds: optionIds.map(() => randomUUID().slice(0, 8)),
        servedAt: now(),
        timeLimitMs: s.phase === 'calibration' ? null : pick(rules.timeLimits, rng),
        pressureLevel: null,
        source: 'fallback',
      };
      const ok = await store.updateSession(
        s._id,
        { pending, askedQuestionIds: [...s.askedQuestionIds, q._id] },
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
        pressureLevel: null,
        source: 'fallback',
      });
      return toServed(s, q, pending);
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
      const timedOut = optionId === null;
      const chosenId = timedOut ? null : optionIds[position]; // id vero della domanda
      const correct = chosenId === q.correct.optionId;
      const errorType = correct || timedOut ? null : q.distractors.find((d) => d.optionId === chosenId)?.errorType ?? null;
      const correctClientId = clientOptionIds[optionIds.indexOf(q.correct.optionId)];
      const delta = stakeDelta({ correct, stake, phase: s.phase });
      const balance = s.balance + delta;
      const questionsAnswered = s.questionsAnswered + 1;
      const correctCount = s.correctCount + (correct ? 1 : 0);
      const phase = phaseAfterAnswer({ phase: s.phase, questionsAnswered, balance }, rules);

      // Il passaggio a 'ended' lo fa finish(), che calcola anche il rating finale.
      const ok = await store.updateSession(
        s._id,
        { pending: null, balance, questionsAnswered, correctCount, phase: phase === 'ended' ? s.phase : phase },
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
      });

      if (phase === 'ended') {
        await finish({ ...s, pending: null, balance, questionsAnswered, correctCount }, 'balance_zero');
      }
      return { correct, correctOptionId: correctClientId, stake, delta, balance, phase };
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
