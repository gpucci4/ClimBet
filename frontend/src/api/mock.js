import { stakeError } from '../game/stakeRules.js';
import DOMANDE from './mockDomande.json';

// Finto backend in memoria per sviluppare il frontend senza Docker (npm run dev:mock).
// Imita backend/src/game/rules.js: saldo iniziale 1000, vincita = +stake, perdita = -stake,
// puntate a multipli di 100 (minimo 100), tutorial di 6 domande senza puntate, timer 30 o 40 s.
// Il gioco vero (docker compose up) usa il backend, non questo file.

// Tutta la banca domande (360, 45 per materia, con le spiegazioni di docs/spiegazioni/), copiata da
// backend/src/db/questions.seed.json in mockDomande.json: la build del frontend non vede il backend. Serve tutta perché
// scegliendo una sola materia una partita del mock ne usa più di 20. Il mock si scarica solo in modalità mock.
const QUESTIONS = DOMANDE;
// La prima opzione di ogni domanda è quella giusta; il mock le mescola prima di inviarle.

const START_BALANCE = 1000;
const CALIBRATION_TOTAL = 6; // come il backend a engine spento (con l'engine: da 5 a 8)
const CALIBRATION_MIN = 5;
const CALIBRATION_MAX = 8;
const TIME_LIMITS = [30000, 40000]; // timer di riserva del backend
// Dopo 26 domande di partita il mock chiude con rating_converged: con le materie a rotazione sono 4 risposte per
// materia, come il minimo dell'engine, così la schermata finale mostra le etichette per materia.
const PLAYING_UNTIL_CONVERGED = 26;
// Con una sola materia (scelta prima del tutorial) basta il minimo dell'engine: 15 domande di partita
const PLAYING_UNTIL_CONVERGED_ONE_SUBJECT = 15;
const CATEGORIES = [...new Set(DOMANDE.map((q) => q.category))];

const STAKE_MESSAGES = {
  INVALID_STAKE: 'Puntata non valida',
  STAKE_TOO_HIGH: 'Puntata superiore al saldo',
  STAKE_TOO_LOW: 'Puntata sotto il minimo',
  STAKE_NOT_MULTIPLE: 'La puntata deve essere un multiplo di 100',
};

// Le partite finte sono salvate nel browser, così sopravvivono al ricaricamento della pagina
// (serve per provare la ripresa della partita). Fuori dal browser restano solo in memoria.
const STORAGE_KEY = 'climbetter.mockSessions';

function loadSessions() {
  try {
    return new Map(JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? '[]'));
  } catch {
    return new Map();
  }
}

function persist() {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify([...sessions]));
  } catch {
    /* solo in memoria */
  }
}

const sessions = loadSessions();

// Giocatori finti: le domande già viste servono per ServedQuestion.repeated (anche da una partita precedente)
const PLAYERS_KEY = 'climbetter.mockPlayers';
function loadPlayers() {
  try {
    return new Map(JSON.parse(globalThis.localStorage?.getItem(PLAYERS_KEY) ?? '[]'));
  } catch {
    return new Map();
  }
}
const players = loadPlayers();
function persistPlayers() {
  try {
    globalThis.localStorage?.setItem(PLAYERS_KEY, JSON.stringify([...players]));
  } catch {
    /* solo in memoria */
  }
}
let counter = 0;

// Ritardo finto della rete (niente nei test, che altrimenti durano minuti)
const delay = (ms = import.meta.env?.MODE === 'test' ? 0 : 250) => new Promise((r) => setTimeout(r, ms));
const id = (prefix) => `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function fail(code, message, status) {
  const err = new Error(message);
  err.code = code;
  if (status) err.status = status;
  throw err;
}

function getOrFail(sessionId) {
  const s = sessions.get(sessionId);
  if (!s) fail('SESSION_NOT_FOUND', 'Sessione non trovata');
  return s;
}

function state(s) {
  return {
    sessionId: s.sessionId,
    playerId: s.playerId,
    phase: s.phase,
    balance: s.balance,
    questionsAnswered: s.answers.length,
    calibrationTotal: CALIBRATION_TOTAL,
    calibrationMin: CALIBRATION_MIN,
    calibrationMax: CALIBRATION_MAX,
    category: s.category ?? null, // materia scelta; null = modalità finale (tutte le materie)
  };
}

function result(s) {
  // Partita finita prima della fine del tutorial: niente rating (contratto del 28 dic, SessionResult.rated)
  if (s.answers.length < CALIBRATION_TOTAL) {
    return {
      sessionId: s.sessionId,
      playerId: s.playerId,
      rated: false,
      category: s.category ?? null,
      rating: null,
      level: null,
      questionsAnswered: s.answers.length,
      accuracy: 0, // il tutorial non fa punteggio (come il backend dal 29 dic)
      finalBalance: s.balance,
      endReason: s.endReason ?? null,
      population: { percentile: null, ...popolazione() },
    };
  }
  // % di risposte giuste solo sulle risposte di partita, come il backend dal 29 dic (il tutorial non fa punteggio)
  const inGame = s.answers.filter((a, i) => (a.phase ?? (i < CALIBRATION_TOTAL ? 'calibration' : 'playing')) === 'playing');
  const accuracy = inGame.length ? inGame.filter((a) => a.correct).length / inGame.length : 0;
  const rating = Math.round(1000 + (accuracy - 0.5) * 600);
  const { mean, stdDev, histogram } = popolazione();
  // Percentile dalla normale (approssimazione di erf)
  const z = (rating - mean) / (stdDev * Math.SQRT2);
  const t = 1 / (1 + 0.3275911 * Math.abs(z));
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  const percentile = Math.round(50 * (1 + Math.sign(z) * erf));
  return {
    sessionId: s.sessionId,
    playerId: s.playerId,
    rated: true,
    category: s.category ?? null,
    rating,
    level: rating < 900 ? 'Principiante' : rating < 1100 ? 'Intermedio' : 'Avanzato',
    questionsAnswered: s.answers.length,
    accuracy,
    finalBalance: s.balance,
    endReason: s.endReason ?? null,
    population: { percentile, mean, stdDev, histogram },
    categories: mockCategories(s.answers, rating),
  };
}

// Gli "altri giocatori" finti: normale con media 1000 e deviazione 200
function popolazione() {
  const mean = 1000;
  const stdDev = 200;
  const histogram = [];
  for (let from = 400; from < 1600; from += 100) {
    const mid = from + 50;
    histogram.push({ from, to: from + 100, count: Math.round(500 * Math.exp(-((mid - mean) ** 2) / (2 * stdDev ** 2))) });
  }
  return { mean, stdDev, histogram };
}

// Etichette con le stesse regole di backend/src/game/categories.js (copiate: la build del frontend non vede il backend)
// (riferimento = mediana delle materie con almeno 3 risposte, dal 28 dic; il rating finale solo se non ce ne sono)
function strengthOf({ rating, rd, answers }, reference) {
  if (answers < 3) return 'few_answers';
  const margin = Number.isFinite(rd) && rd > 100 ? rd : 100;
  if (rating >= reference + margin) return 'strong';
  if (rating <= reference - margin) return 'weak';
  return 'average';
}

export function median(values) {
  if (values.length === 0) return null;
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

// Rating per materia finto (rating generale spostato dalla % di giuste nella materia), già ordinato come fa il
// backend: dalla più forte alla più debole, quelle con poche risposte in fondo.
function mockCategories(answers, rating) {
  const accuracy = answers.length ? answers.filter((a) => a.correct).length / answers.length : 0;
  const byCategory = {};
  for (const a of answers) {
    const c = (byCategory[a.category] ??= { right: 0, answers: 0 });
    c.answers += 1;
    if (a.correct) c.right += 1;
  }
  const items = Object.entries(byCategory).map(([category, c]) => ({
    category,
    rating: Math.round(rating + (c.right / c.answers - accuracy) * 600),
    answers: c.answers,
  }));
  const reference = median(items.filter((c) => c.answers >= 3).map((c) => c.rating)) ?? rating;
  const results = items.map((item) => ({ ...item, strength: strengthOf({ ...item, rd: 80 }, reference) }));
  const few = (c) => (c.strength === 'few_answers' ? 1 : 0);
  return results.sort((x, y) => few(x) - few(y) || y.rating - x.rating || x.category.localeCompare(y.category));
}

// Materia a rotazione (quella uscita meno volte), poi dentro la materia prima le domande mai viste dal giocatore;
// quelle già viste in una partita precedente (azzeccate o sbagliate) solo quando le altre sono finite. Le sbagliate
// tornano con la ripetizione spaziata qui sotto, non scelte a caso. Mai una domanda già uscita in questa partita
// (finché ce ne sono). Come l'engine e il fallback del backend dal 29 dic.
function nextMockQuestion(answers, player, inAttesa, category) {
  const done = new Set(answers.map((a) => a.questionId));
  const seen = new Set(player?.seen ?? []);
  const count = (cat) => answers.filter((a) => a.category === cat).length;
  // materia scelta: solo le sue domande (null = modalità finale, tutte)
  const bank = category ? QUESTIONS.filter((q) => q.category === category) : QUESTIONS;
  const open = bank.filter((q) => !done.has(q.questionId) && !inAttesa.has(q.questionId));
  const pool = open.length ? open : bank;
  const min = Math.min(...pool.map((q) => count(q.category)));
  const inCategory = pool.filter((q) => count(q.category) === min);
  const fresh = inCategory.filter((q) => !seen.has(q.questionId));
  const notRight = inCategory.filter((q) => !(player?.right ?? []).includes(q.questionId));
  return pick(fresh.length ? fresh : notRight.length ? notRight : inCategory);
}

// Ripetizione spaziata come l'engine dal 29 dic (engine/climbetter_engine/repetition.py, semplificata): le domande
// sbagliate **non tornano nella stessa partita** ma nella partita successiva dello stesso giocatore. All'inizio della
// partita si prendono le sbagliate e mai azzeccate nelle partite precedenti (prima le più recenti, al massimo 6);
// tornano dopo il tutorial, una ogni ~5 domande (la k-esima tra la 3ª e la 6ª domanda dopo 5·k domande di partita),
// con almeno 2 domande nuove tra due ritorni, una volta sola: se sbagliata di nuovo tornerà nella partita dopo.
const RITORNI_MAX = 6;
const RITORNI_PASSO = 5;
const RITORNI_FINESTRA = [3, 6];
const RITORNI_STACCO = 2;

function ritornoDovuto(s) {
  if (s.phase !== 'playing' || (s.sinceRepeat ?? RITORNI_STACCO) < RITORNI_STACCO) return null;
  const next = s.answers.length; // indice della prossima domanda
  const v = (s.ritorni ?? []).find((r) => r.da !== null && r.da + RITORNI_FINESTRA[0] <= next);
  if (!v) return null;
  const [lo, hi] = RITORNI_FINESTRA.map((k) => v.da + k);
  // probabilità crescente nella finestra, certa all'ultima domanda
  return next >= hi || Math.random() < (next - lo + 1) / (hi - lo + 1) ? v.questionId : null;
}

// Dopo ogni risposta: il ritorno esce dall'attesa; con la prima risposta di partita si aprono le finestre
function ritorniDopoRisposta(s, questionId, index) {
  s.ritorni = (s.ritorni ?? []).filter((r) => r.questionId !== questionId);
  if (s.phase === 'playing') {
    s.ritorni.filter((r) => r.da === null).forEach((r, k) => {
      r.da = index + k * RITORNI_PASSO;
    });
  }
}

export const mockApi = {
  // Come il backend: con playerId continua lo stesso giocatore (404 PLAYER_NOT_FOUND se non c'è), senza ne crea uno
  async createSession({ playerId, nickname, category } = {}) {
    await delay();
    if (category !== undefined && !CATEGORIES.includes(category)) fail('VALIDATION_ERROR', 'Materia non valida', 400);
    if (playerId && !players.has(playerId)) fail('PLAYER_NOT_FOUND', 'Giocatore non trovato', 404);
    if (!playerId) {
      playerId = id('player');
      players.set(playerId, { nickname: nickname ?? 'Anonimo', seen: [], right: [], wrong: [] });
      persistPlayers();
    }
    const s = {
      sessionId: id('sess'),
      playerId,
      phase: 'calibration',
      balance: START_BALANCE,
      answers: [],
      pending: null,
      category: category ?? null,
    };
    // Sbagliate nelle partite precedenti e mai azzeccate (prima le più recenti): tornano in questa partita
    const player = players.get(playerId);
    const materia = (q) => !category || QUESTIONS.find((d) => d.questionId === q)?.category === category;
    s.ritorni = (player?.wrong ?? [])
      .filter((q) => !(player.right ?? []).includes(q) && materia(q))
      .reverse()
      .slice(0, RITORNI_MAX)
      .map((questionId) => ({ questionId, da: null }));
    sessions.set(s.sessionId, s);
    persist();
    return state(s);
  },

  async getSession(sessionId) {
    await delay();
    return state(getOrFail(sessionId));
  },

  async nextQuestion(sessionId) {
    await delay();
    const s = getOrFail(sessionId);
    if (s.phase === 'ended') fail('SESSION_ENDED', 'La partita è finita');
    if (!s.pending) {
      const ritorno = ritornoDovuto(s);
      const inAttesa = new Set((s.ritorni ?? []).map((r) => r.questionId));
      const q = (ritorno && QUESTIONS.find((d) => d.questionId === ritorno)) || nextMockQuestion(s.answers, players.get(s.playerId), inAttesa, s.category);
      s.sinceRepeat = q.questionId === ritorno ? 0 : (s.sinceRepeat ?? RITORNI_STACCO) + 1;
      const options = q.options.map((text, i) => ({ optionId: `${q.questionId}-o${i}`, text }));
      // Già vista: in questa partita o (stesso giocatore) in una precedente
      const player = players.get(s.playerId);
      const repeated = s.answers.some((a) => a.questionId === q.questionId) || Boolean(player?.seen.includes(q.questionId));
      if (player && !player.seen.includes(q.questionId)) {
        player.seen.push(q.questionId);
        persistPlayers();
      }
      s.pending = {
        servedId: id('served'),
        questionId: q.questionId,
        category: q.category,
        correctOptionId: options[0].optionId,
        explanation: q.explanation ?? null,
        why: Object.fromEntries(options.map((o, i) => [o.optionId, q.why?.[i] ?? null])),
        served: {
          questionId: q.questionId,
          text: q.text,
          category: q.category,
          options: shuffle(options),
          timeLimitMs: s.phase === 'calibration' ? null : pick(TIME_LIMITS),
          repeated,
        },
      };
      persist();
    }
    return { servedId: s.pending.servedId, ...s.pending.served, phase: s.phase, balance: s.balance };
  },

  async submitAnswer(sessionId, { servedId, optionId, stake }) {
    await delay();
    const s = getOrFail(sessionId);
    if (!s.pending) fail('NO_PENDING_QUESTION', 'Nessuna domanda in attesa');
    if (servedId !== s.pending.servedId) fail('STALE_SERVED_ID', 'Domanda non più valida');
    // Stesse regole del backend; nel tutorial (calibration) la puntata non conta e il saldo non cambia
    const err = stakeError(stake, s.balance, s.phase);
    if (err) fail(err, STAKE_MESSAGES[err]);
    const isTutorial = s.phase === 'calibration';

    const correct = optionId === s.pending.correctOptionId;
    const delta = isTutorial ? 0 : correct ? stake : -stake;
    s.balance += delta;
    s.answers.push({ questionId: s.pending.questionId, category: s.pending.category, correct, stake, phase: s.phase });
    // Storico del giocatore (anche il tutorial): le giuste non gli si ripropongono, le sbagliate tornano nella
    // partita dopo (wrong: dalla più vecchia alla più recente)
    const player = players.get(s.playerId);
    if (player) {
      const qid = s.pending.questionId;
      if (correct && !(player.right ??= []).includes(qid)) player.right.push(qid);
      if (!correct) player.wrong = [...(player.wrong ?? []).filter((q) => q !== qid), qid];
      persistPlayers();
    }
    const correctOptionId = s.pending.correctOptionId;
    // Spiegazioni (proposta del 26 dic, campi opzionali): tutte le domande del mock le hanno
    const explanation = s.pending.explanation ?? undefined;
    const chosenWhy = (!correct && s.pending.why?.[optionId]) || undefined;
    // Prima di cambiare fase: le finestre dei ritorni si aprono con la prima risposta di partita
    ritorniDopoRisposta(s, s.pending.questionId, s.answers.length - 1);
    s.pending = null;

    if (s.phase === 'calibration' && s.answers.length >= CALIBRATION_TOTAL) s.phase = 'playing';
    let endReason = null;
    if (s.balance === 0) endReason = 'balance_zero';
    // Come se l'engine avesse stabilito il rating dopo un po' di domande di partita
    else if (
      s.phase === 'playing' &&
      s.answers.length >= CALIBRATION_TOTAL + (s.category ? PLAYING_UNTIL_CONVERGED_ONE_SUBJECT : PLAYING_UNTIL_CONVERGED)
    ) {
      endReason = 'rating_converged';
    }
    if (endReason) {
      s.phase = 'ended';
      s.endReason = endReason;
    }
    persist();

    return { correct, correctOptionId, stake, delta, balance: s.balance, phase: s.phase, endReason, explanation, chosenWhy };
  },

  async endSession(sessionId) {
    await delay();
    const s = getOrFail(sessionId);
    if (s.phase !== 'ended') {
      s.phase = 'ended';
      s.endReason = 'player_quit';
    }
    s.pending = null;
    persist();
    return result(s);
  },

  async getResult(sessionId) {
    await delay();
    const s = getOrFail(sessionId);
    if (s.phase !== 'ended') fail('SESSION_NOT_ENDED', 'La partita non è ancora finita');
    return result(s);
  },
};
