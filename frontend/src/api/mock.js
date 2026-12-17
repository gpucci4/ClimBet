import { minStake } from '../game/stakeRules.js';

// Finto backend in memoria: risponde come descritto in docs/contracts/openapi.yaml.
// Serve solo finché gli endpoint veri non sono pronti. Le regole qui (saldo iniziale 1000,
// vincita = +stake, perdita = -stake, puntata minima 20%, 6 domande di calibrazione senza puntate) sono le PROPOSTE ancora aperte
// nei contratti, non decisioni.

const QUESTIONS = [
  { questionId: 'hist-0001', category: 'Storia', text: 'In che anno è caduto il Muro di Berlino?', options: ['1989', '1991', '1985', '1979'] },
  { questionId: 'geo-0001', category: 'Geografia', text: 'Qual è il fiume più lungo d\'Italia?', options: ['Po', 'Tevere', 'Adige', 'Arno'] },
  { questionId: 'sci-0001', category: 'Scienze', text: 'Qual è il simbolo chimico dell\'oro?', options: ['Au', 'Ag', 'Go', 'Or'] },
  { questionId: 'math-0001', category: 'Matematica', text: 'Quanto fa 7 × 8?', options: ['56', '54', '64', '48'] },
  { questionId: 'cs-0001', category: 'Informatica', text: 'Cosa significa "HTTP"?', options: ['HyperText Transfer Protocol', 'High Transfer Text Protocol', 'Hyperlink Text Transport Program', 'Host Transfer Type Protocol'] },
  { questionId: 'art-0001', category: 'Arte', text: 'Chi ha dipinto "La nascita di Venere"?', options: ['Botticelli', 'Leonardo', 'Raffaello', 'Caravaggio'] },
  { questionId: 'sci-0002', category: 'Scienze', text: 'Qual è il pianeta più vicino al Sole?', options: ['Mercurio', 'Venere', 'Marte', 'Terra'] },
  { questionId: 'lit-0001', category: 'Letteratura', text: 'Chi ha scritto "I promessi sposi"?', options: ['Manzoni', 'Leopardi', 'Foscolo', 'Verga'] },
  { questionId: 'geo-0002', category: 'Geografia', text: 'Qual è la capitale dell\'Australia?', options: ['Canberra', 'Sydney', 'Melbourne', 'Perth'] },
  { questionId: 'math-0002', category: 'Matematica', text: 'Qual è la radice quadrata di 144?', options: ['12', '14', '11', '16'] },
];
// La prima opzione di ogni domanda è quella giusta; il mock le mescola prima di inviarle.

const START_BALANCE = 1000;
const CALIBRATION_TOTAL = 6;
const TIME_LIMITS = [null, 20000, 15000, 10000]; // pressione: a volte niente timer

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
let counter = 0;

const delay = (ms = 250) => new Promise((r) => setTimeout(r, ms));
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

function fail(code, message) {
  const err = new Error(message);
  err.code = code;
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
  };
}

function result(s) {
  const correct = s.answers.filter((a) => a.correct).length;
  const accuracy = s.answers.length ? correct / s.answers.length : 0;
  const rating = Math.round(1000 + (accuracy - 0.5) * 600);
  const mean = 1000;
  const stdDev = 200;
  // Percentile dalla normale (approssimazione di erf)
  const z = (rating - mean) / (stdDev * Math.SQRT2);
  const t = 1 / (1 + 0.3275911 * Math.abs(z));
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  const percentile = Math.round(50 * (1 + Math.sign(z) * erf));
  const histogram = [];
  for (let from = 400; from < 1600; from += 100) {
    const mid = from + 50;
    histogram.push({ from, to: from + 100, count: Math.round(500 * Math.exp(-((mid - mean) ** 2) / (2 * stdDev ** 2))) });
  }
  return {
    sessionId: s.sessionId,
    playerId: s.playerId,
    rating,
    level: rating < 900 ? 'Principiante' : rating < 1100 ? 'Intermedio' : 'Avanzato',
    questionsAnswered: s.answers.length,
    accuracy,
    finalBalance: s.balance,
    population: { percentile, mean, stdDev, histogram },
  };
}

export const mockApi = {
  async createSession() {
    await delay();
    const s = {
      sessionId: id('sess'),
      playerId: id('player'),
      phase: 'calibration',
      balance: START_BALANCE,
      answers: [],
      pending: null,
    };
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
      const q = pick(QUESTIONS);
      const options = q.options.map((text, i) => ({ optionId: `${q.questionId}-o${i}`, text }));
      s.pending = {
        servedId: id('served'),
        questionId: q.questionId,
        correctOptionId: options[0].optionId,
        served: {
          questionId: q.questionId,
          text: q.text,
          category: q.category,
          options: shuffle(options),
          timeLimitMs: s.phase === 'calibration' ? null : pick(TIME_LIMITS),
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
    if (!Number.isInteger(stake) || stake < 1) fail('INVALID_STAKE', 'Puntata non valida');
    // Tutorial (calibration): fiche infinite, la puntata non conta e il saldo non cambia
    const isTutorial = s.phase === 'calibration';
    if (!isTutorial) {
      if (stake > s.balance) fail('STAKE_TOO_HIGH', 'Puntata superiore al saldo');
      if (stake < minStake(s.balance)) fail('STAKE_TOO_LOW', 'Puntata sotto il minimo (20% del saldo)');
    }

    const correct = optionId === s.pending.correctOptionId;
    const delta = isTutorial ? 0 : correct ? stake : -stake;
    s.balance += delta;
    s.answers.push({ questionId: s.pending.questionId, correct, stake });
    const correctOptionId = s.pending.correctOptionId;
    s.pending = null;

    if (s.phase === 'calibration' && s.answers.length >= CALIBRATION_TOTAL) s.phase = 'playing';
    if (s.balance === 0) s.phase = 'ended';
    persist();

    return { correct, correctOptionId, stake, delta, balance: s.balance, phase: s.phase };
  },

  async endSession(sessionId) {
    await delay();
    const s = getOrFail(sessionId);
    s.phase = 'ended';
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
