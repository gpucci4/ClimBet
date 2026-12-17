// Regole di gioco lato server, tutte in un posto solo.
// ATTENZIONE: questi valori sono le PROPOSTE ancora aperte in docs/contracts/README.md
// (domande 2–5), allineate al mock del frontend. Quando il gruppo decide, si cambiano solo qui.
export const RULES = Object.freeze({
  startBalance: 1000,          // saldo iniziale
  calibrationTotal: 6,         // domande di calibrazione (tutorial: fiche infinite, il saldo non cambia)
  minStakeFraction: 0.2,       // puntata minima = 20% del saldo (proposta di Senapo)
  timeLimits: [null, 20000, 15000, 10000], // pressione casuale finché non c'è il bandit dell'engine
  startRating: 1000,           // rating Elo iniziale del giocatore
  eloK: 32,                    // K del rating segnaposto (il vero Elo è dell'engine)
});

// Puntata minima: frazione del saldo arrotondata per eccesso, mai meno di 1 né più del saldo.
export function minStake(balance, rules = RULES) {
  if (balance <= 0) return 0;
  return Math.min(balance, Math.max(1, Math.ceil(balance * rules.minStakeFraction)));
}

// Restituisce il codice d'errore se la puntata non è valida, altrimenti null.
export function stakeError(stake, balance, phase, rules = RULES) {
  if (!Number.isInteger(stake) || stake < 1) return 'INVALID_STAKE';
  if (phase === 'calibration') return null; // tutorial: la puntata non conta
  if (stake > balance) return 'STAKE_TOO_HIGH';
  if (stake < minStake(balance, rules)) return 'STAKE_TOO_LOW';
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
