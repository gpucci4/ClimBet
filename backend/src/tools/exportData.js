// Export dei dati di gioco in CSV, per la taratura dei parametri (test con persone reali) e per la relazione.
// Uso (dalla radice del repo): ./scripts/export-data.sh [--all] [--min-answers N] [--since 2026-12-21]
// Dentro il container: node src/tools/exportData.js --out /export [opzioni]
//
// File prodotti:
//   sessions.csv   una riga per partita (durata, risposte, calibrazione, rating finale, timeout…)
//   answers.csv    una riga per risposta (domanda, esito, puntata, tempi, timer, fonte engine/fallback, stato del giocatore…)
//   questions.csv  una riga per domanda (rating del seed vs attuale, quante volte, % giuste, tempo medio…)
//   summary.json   filtri usati e conteggi
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { RULES } from '../game/rules.js';

// ---------- funzioni pure (testate in test/export.test.js) ----------

const cell = (v) => {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString();
  const s = typeof v === 'number' && !Number.isInteger(v) ? String(Math.round(v * 1000) / 1000) : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function toCsv(rows, columns) {
  return [columns.join(','), ...rows.map((r) => columns.map((c) => cell(r[c])).join(','))].join('\n') + '\n';
}

const avg = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);
const mostCommon = (xs) => {
  const counts = new Map();
  for (const x of xs) if (x) counts.set(x, (counts.get(x) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
};
const toDate = (d) => (d ? new Date(d) : null);

export const SESSION_COLUMNS = [
  'sessionId', 'playerId', 'nickname', 'startedAt', 'endedAt', 'durationS', 'phase', 'endReason',
  'questionsAnswered', 'calibrationAnswers', 'correctCount', 'accuracy', 'playingAccuracy', 'timeouts',
  'engineQuestions', 'finalBalance', 'maxBalance', 'finalRating',
];
export const ANSWER_COLUMNS = [
  'sessionId', 'playerId', 'nickname', 'index', 'phase', 'questionId', 'category', 'questionRating',
  'correct', 'timedOut', 'errorType', 'stake', 'stakeRatio', 'balanceBefore', 'delta', 'responseTimeMs',
  'timeLimitMs', 'pressureLevel', 'source', 'planReason', 'servedAt', 'answeredAt', 'sessionFinalRating',
];
export const QUESTION_COLUMNS = [
  'questionId', 'category', 'seedRating', 'rating', 'timesAnswered', 'correctRate', 'avgResponseMs',
  'timeouts', 'topErrorType', 'text',
];

// sessions/answers/questions/players: documenti come in Mongo. seedQuestions: il file del seed (rating iniziali).
// minAnswers: partite con meno risposte escluse (default = calibrazione completa); since: solo partite iniziate dopo.
export function buildExport({ sessions, answers, questions, players, seedQuestions = [] }, { minAnswers = RULES.calibrationTotal, since = null } = {}) {
  const nick = new Map(players.map((p) => [p._id, p.nickname ?? null]));
  const kept = sessions.filter((s) => s.questionsAnswered >= minAnswers && (!since || toDate(s.startedAt) >= since));
  const keptIds = new Set(kept.map((s) => s._id));
  const bySession = new Map(kept.map((s) => [s._id, []]));
  for (const a of answers) if (keptIds.has(a.sessionId)) bySession.get(a.sessionId).push(a);
  for (const list of bySession.values()) list.sort((a, b) => a.index - b.index);

  const sessionRows = kept
    .sort((a, b) => toDate(a.startedAt) - toDate(b.startedAt))
    .map((s) => {
      const list = bySession.get(s._id);
      const playing = list.filter((a) => a.phase === 'playing');
      const started = toDate(s.startedAt);
      const ended = toDate(s.endedAt);
      return {
        sessionId: s._id,
        playerId: s.playerId,
        nickname: nick.get(s.playerId),
        startedAt: started,
        endedAt: ended,
        durationS: started && ended ? Math.round((ended - started) / 1000) : null,
        phase: s.phase,
        endReason: s.endReason,
        questionsAnswered: s.questionsAnswered,
        calibrationAnswers: list.filter((a) => a.phase === 'calibration').length,
        correctCount: s.correctCount,
        accuracy: s.questionsAnswered ? s.correctCount / s.questionsAnswered : null,
        playingAccuracy: playing.length ? playing.filter((a) => a.correct).length / playing.length : null,
        timeouts: list.filter((a) => a.timedOut).length,
        engineQuestions: list.filter((a) => a.source === 'engine').length,
        finalBalance: s.balance,
        maxBalance: Math.max(s.balance ?? 0, ...list.map((a) => a.balanceBefore + a.delta)),
        finalRating: s.finalRating,
      };
    });

  const finalRating = new Map(kept.map((s) => [s._id, s.finalRating]));
  const answerRows = sessionRows.flatMap((s) => bySession.get(s.sessionId).map((a) => ({
    ...a,
    nickname: nick.get(a.playerId),
    stakeRatio: a.phase === 'playing' && a.balanceBefore > 0 ? a.stake / a.balanceBefore : null,
    sessionFinalRating: finalRating.get(a.sessionId),
  })));

  const seedRating = new Map(seedQuestions.map((q) => [q._id, q.rating]));
  const byQuestion = new Map();
  for (const a of answerRows) {
    if (!byQuestion.has(a.questionId)) byQuestion.set(a.questionId, []);
    byQuestion.get(a.questionId).push(a);
  }
  const questionRows = [...questions]
    .sort((a, b) => a._id.localeCompare(b._id))
    .map((q) => {
      const list = byQuestion.get(q._id) ?? [];
      return {
        questionId: q._id,
        category: q.category,
        seedRating: seedRating.get(q._id) ?? null,
        rating: q.rating,
        timesAnswered: list.length,
        correctRate: list.length ? list.filter((a) => a.correct).length / list.length : null,
        avgResponseMs: avg(list.filter((a) => !a.timedOut).map((a) => a.responseTimeMs)),
        timeouts: list.filter((a) => a.timedOut).length,
        topErrorType: mostCommon(list.map((a) => a.errorType)),
        text: q.text,
      };
    });

  return {
    files: {
      'sessions.csv': toCsv(sessionRows, SESSION_COLUMNS),
      'answers.csv': toCsv(answerRows, ANSWER_COLUMNS),
      'questions.csv': toCsv(questionRows, QUESTION_COLUMNS),
    },
    summary: {
      exportedAt: new Date().toISOString(),
      filters: { minAnswers, since: since ? since.toISOString() : null },
      sessions: sessionRows.length,
      sessionsExcluded: sessions.length - sessionRows.length,
      players: new Set(sessionRows.map((s) => s.playerId)).size,
      answers: answerRows.length,
      questions: questionRows.length,
    },
  };
}

export function parseArgs(argv) {
  const opts = { out: './export', minAnswers: RULES.calibrationTotal, since: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') opts.out = argv[++i];
    else if (a === '--all') opts.minAnswers = 0;
    else if (a === '--min-answers') opts.minAnswers = Number(argv[++i]);
    else if (a === '--since') opts.since = new Date(argv[++i]);
    else throw new Error(`opzione sconosciuta: ${a}`);
  }
  if (!Number.isInteger(opts.minAnswers) || opts.minAnswers < 0) throw new Error('--min-answers vuole un intero ≥ 0');
  if (opts.since && Number.isNaN(opts.since.getTime())) throw new Error('--since vuole una data, es. 2026-12-21');
  return opts;
}

// ---------- esecuzione ----------

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const { connectMongo } = await import('../db/mongo.js');
  const { loadSeedQuestions } = await import('../db/seed.js');
  const { config } = await import('../config.js');
  const { client, db } = await connectMongo(config.mongoUrl);
  try {
    const [sessions, answers, questions, players, seedQuestions] = await Promise.all([
      db.collection('sessions').find().toArray(),
      db.collection('answers').find().toArray(),
      db.collection('questions').find({}, { projection: { category: 1, rating: 1, text: 1 } }).toArray(),
      db.collection('players').find({}, { projection: { nickname: 1 } }).toArray(),
      loadSeedQuestions(),
    ]);
    const { files, summary } = buildExport({ sessions, answers, questions, players, seedQuestions }, opts);
    await mkdir(opts.out, { recursive: true });
    for (const [name, content] of Object.entries(files)) await writeFile(join(opts.out, name), content);
    await writeFile(join(opts.out, 'summary.json'), JSON.stringify(summary, null, 2) + '\n');
    console.log(JSON.stringify(summary));
  } finally {
    await client.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
