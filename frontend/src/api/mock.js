import { stakeError } from '../game/stakeRules.js';

// Finto backend in memoria per sviluppare il frontend senza Docker (npm run dev:mock).
// Imita backend/src/game/rules.js: saldo iniziale 1000, vincita = +stake, perdita = -stake,
// puntate a multipli di 100 (minimo 100), tutorial di 6 domande senza puntate, timer 30 o 40 s.
// Il gioco vero (docker compose up) usa il backend, non questo file.

// 2 domande per categoria (la più facile e la più difficile) da backend/src/db/questions.seed.json
const QUESTIONS = [
  {"questionId":"an-0016","category":"Analisi matematica","text":"Quanto vale ln(1)?","options":["0","1","e","Non è definito"]},
  {"questionId":"an-0045","category":"Analisi matematica","text":"Qual è lo sviluppo di Taylor di sin(x) in 0 fino al terzo ordine?","options":["x − x³/6","x + x³/6","1 − x²/2","x − x³/3"]},
  {"questionId":"fis-0016","category":"Fisica","text":"Qual è l'unità di misura dell'energia nel Sistema internazionale?","options":["Joule","Watt","Newton","Pascal"]},
  {"questionId":"fis-0045","category":"Fisica","text":"Qual è la frequenza di risonanza (in hertz) di un circuito LC?","options":["1/(2π·√(L·C))","2π·√(L·C)","1/√(L·C)","√(L/C)"]},
  {"questionId":"prog-0016","category":"Programmazione","text":"In C, quale funzione si usa per stampare a video?","options":["printf","scanf","print","System.out.println"]},
  {"questionId":"prog-0045","category":"Programmazione","text":"In Java, cosa stampa System.out.println(0.1 + 0.2 == 0.3);?","options":["false","true","0.3","Errore di compilazione"]},
  {"questionId":"asd-0016","category":"Algoritmi e strutture dati","text":"Cos'è un algoritmo?","options":["Una sequenza finita di passi che risolve un problema","Un linguaggio di programmazione","Un programma già compilato","Un tipo di dato"]},
  {"questionId":"asd-0045","category":"Algoritmi e strutture dati","text":"Cosa sostiene la congettura P ≠ NP?","options":["Esistono problemi verificabili in tempo polinomiale ma non risolvibili in tempo polinomiale","Nessun problema è risolvibile in tempo polinomiale","I problemi NP sono indecidibili","Ogni problema NP è anche in P"]},
  {"questionId":"db-0016","category":"Basi di dati","text":"Come si chiama una riga di una tabella relazionale?","options":["Tupla","Attributo","Dominio","Schema"]},
  {"questionId":"db-0045","category":"Basi di dati","text":"Cosa garantisce una decomposizione senza perdita (lossless join)?","options":["Il join naturale delle relazioni ottenute ricostruisce esattamente quella originale","Che tutte le dipendenze funzionali siano conservate","Che ogni relazione ottenuta sia in BCNF","Che nessun attributo compaia in più relazioni"]},
  {"questionId":"net-0016","category":"Reti di calcolatori","text":"Cosa significa la sigla LAN?","options":["Local Area Network","Long Area Network","Large Access Network","Linked Area Node"]},
  {"questionId":"net-0045","category":"Reti di calcolatori","text":"Quale algoritmo usa un protocollo distance vector come RIP?","options":["Bellman-Ford","Dijkstra","Kruskal","Prim"]},
  {"questionId":"os-0016","category":"Sistemi operativi","text":"Quale di questi NON è un sistema operativo?","options":["Microsoft Word","Linux","Windows","macOS"]},
  {"questionId":"os-0045","category":"Sistemi operativi","text":"Cos'è un i-node nei file system Unix?","options":["La struttura con i metadati e i puntatori ai blocchi di un file","Il nome del file","Una cartella","Un processo del kernel"]},
  {"questionId":"arch-0016","category":"Calcolatori elettronici","text":"Quali cifre usa il sistema di numerazione binario?","options":["0 e 1","Da 0 a 9","Da 0 a F","1 e 2"]},
  {"questionId":"arch-0045","category":"Calcolatori elettronici","text":"Per la legge di Amdahl, se il 50% di un programma è parallelizzabile, qual è lo speedup massimo con infiniti processori?","options":["2","Infinito","50","1,5"]},
];
// La prima opzione di ogni domanda è quella giusta; il mock le mescola prima di inviarle.

const START_BALANCE = 1000;
const CALIBRATION_TOTAL = 6; // come il backend a engine spento (con l'engine: da 5 a 8)
const TIME_LIMITS = [30000, 40000]; // timer di riserva del backend
const PLAYING_UNTIL_CONVERGED = 12; // dopo 12 domande di partita il mock chiude con rating_converged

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
    endReason: s.endReason ?? null,
    population: { percentile, mean, stdDev, histogram },
    categories: categories(s.answers, rating),
  };
}

// Punti forti e deboli per materia (semplificato, stessa forma di backend/src/game/categories.js):
// rating della materia = rating finale spostato in base a quanto si è risposto meglio o peggio della media.
function categories(answers, rating) {
  const giuste = answers.filter((a) => a.correct).length / (answers.length || 1);
  const perMateria = new Map();
  for (const a of answers) {
    if (!a.category) continue;
    const m = perMateria.get(a.category) ?? { n: 0, ok: 0 };
    m.n += 1;
    m.ok += a.correct ? 1 : 0;
    perMateria.set(a.category, m);
  }
  const list = [...perMateria].map(([category, m]) => {
    const r = Math.round(rating + (m.ok / m.n - giuste) * 400);
    let strength = 'average';
    if (m.n < 3) strength = 'few_answers';
    else if (r >= rating + 100) strength = 'strong';
    else if (r <= rating - 100) strength = 'weak';
    return { category, rating: r, answers: m.n, strength };
  });
  const few = (c) => (c.strength === 'few_answers' ? 1 : 0);
  return list.sort((a, b) => few(a) - few(b) || b.rating - a.rating);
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
    // Stesse regole del backend; nel tutorial (calibration) la puntata non conta e il saldo non cambia
    const err = stakeError(stake, s.balance, s.phase);
    if (err) fail(err, STAKE_MESSAGES[err]);
    const isTutorial = s.phase === 'calibration';

    const correct = optionId === s.pending.correctOptionId;
    const delta = isTutorial ? 0 : correct ? stake : -stake;
    s.balance += delta;
    const category = QUESTIONS.find((q) => q.questionId === s.pending.questionId)?.category;
    s.answers.push({ questionId: s.pending.questionId, category, correct, stake, phase: s.phase });
    const correctOptionId = s.pending.correctOptionId;
    s.pending = null;

    if (s.phase === 'calibration' && s.answers.length >= CALIBRATION_TOTAL) s.phase = 'playing';
    let endReason = null;
    if (s.balance === 0) endReason = 'balance_zero';
    // Come se l'engine avesse stabilito il rating dopo un po' di domande di partita
    else if (s.phase === 'playing' && s.answers.length >= CALIBRATION_TOTAL + PLAYING_UNTIL_CONVERGED) {
      endReason = 'rating_converged';
    }
    if (endReason) {
      s.phase = 'ended';
      s.endReason = endReason;
    }
    persist();

    return { correct, correctOptionId, stake, delta, balance: s.balance, phase: s.phase, endReason };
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
