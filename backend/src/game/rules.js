// Regole di gioco lato server, tutte in un posto solo.
// ATTENZIONE: alcuni valori sono ancora PROPOSTE aperte in docs/contracts/README.md
// (domande 2–5); la puntata minima e i multipli di 100 sono decisi. Quando il gruppo decide, si cambiano solo qui.
export const RULES = Object.freeze({
  startBalance: 1000,          // saldo iniziale
  calibrationTotal: 6,         // domande di calibrazione se l'engine non decide (tutorial: fiche infinite)
  calibrationMin: 5,           // l'engine può chiudere la calibrazione da qui (QuestionPlanned.phase)…
  calibrationMax: 8,           // …e allungarla fino a qui; oltre si passa comunque alla partita
  minStake: 100,               // puntata minima fissa (deciso)
  stakeStep: 100,              // le puntate vanno a multipli di 100 (deciso)
  timeLimits: [30000, 40000],  // timer di riserva (engine spento/in ritardo); di solito lo decide l'engine
  startRating: 1000,           // rating Elo iniziale del giocatore
  eloK: 32,                    // K del rating segnaposto (il vero Elo è dell'engine)
});

// Puntata minima: valore fisso (100). Con saldo iniziale e puntate multipli di 100 il saldo
// resta sempre multiplo di 100; il caso "saldo < 100 → si punta tutto" è solo una protezione.
export function minStake(balance, rules = RULES) {
  if (balance <= 0) return 0;
  return Math.min(balance, rules.minStake);
}

// Restituisce il codice d'errore se la puntata non è valida, altrimenti null.
export function stakeError(stake, balance, phase, rules = RULES) {
  if (!Number.isInteger(stake) || stake < 1) return 'INVALID_STAKE';
  if (phase === 'calibration') return null; // tutorial: la puntata non conta
  if (stake > balance) return 'STAKE_TOO_HIGH';
  if (stake < minStake(balance, rules)) return 'STAKE_TOO_LOW';
  if (stake % rules.stakeStep !== 0 && stake !== balance) return 'STAKE_NOT_MULTIPLE';
  return null;
}

// Variazione del saldo: +stake se giusta, −stake se sbagliata (timeout = sbagliata), 0 in calibrazione.
export function stakeDelta({ correct, stake, phase }) {
  if (phase === 'calibration') return 0;
  return correct ? stake : -stake;
}

// Fase dopo una risposta.
export function phaseAfterAnswer({ phase, questionsAnswered, balance }, rules = RULES) {
  if (phase === 'calibration') {
    return questionsAnswered >= rules.calibrationTotal ? 'playing' : 'calibration';
  }
  return balance <= 0 ? 'ended' : phase;
}

// Fisher–Yates; rng iniettabile per i test.
export function shuffle(arr, rng = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function pick(arr, rng = Math.random) {
  return arr[Math.floor(rng() * arr.length)];
}

export function levelLabel(rating) {
  if (rating < 900) return 'Principiante';
  if (rating < 1100) return 'Intermedio';
  return 'Avanzato';
}
