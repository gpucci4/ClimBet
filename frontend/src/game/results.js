// Calcoli della schermata finale e della guida ai risultati (senza React, così si testano da soli).

// Perché la partita è finita (endReason in SessionResult)
export const END_REASONS = {
  rating_converged: 'Il tuo livello è stato stabilito.',
  balance_zero: 'Hai finito le fiche.',
  player_quit: 'Hai terminato tu la partita.',
  timeout_inactivity: 'La partita è stata chiusa per inattività.',
};

// Etichette di `strength` in SessionResult.categories (calcolato dal backend, backend/src/game/categories.js)
export const STRENGTHS = {
  strong: { label: 'Punto forte', legend: 'in questa materia vai meglio del tuo livello generale.' },
  average: { label: 'Nella media', legend: 'sei in linea con il tuo livello generale.' },
  weak: { label: 'Da rinforzare', legend: 'qui hai più difficoltà: ti conviene ripassare.' },
  few_answers: { label: 'Poche domande', legend: 'non sono uscite abbastanza domande per giudicare.' },
};

export const strengthOf = (s) => (STRENGTHS[s] ? s : 'average');

// Fasce di livello: stesse soglie di levelLabel in backend/src/game/rules.js
export const LEVELS = [
  { name: 'Principiante', from: 500, to: 900 },
  { name: 'Intermedio', from: 900, to: 1100 },
  { name: 'Avanzato', from: 1100, to: 1700 },
];
export const SCALE_MIN = 500;
export const SCALE_MAX = 1700;
const MEDIUM_QUESTION = 1000; // difficoltà di una domanda "media"

export const levelOf = (rating) => (rating < 900 ? 'Principiante' : rating < 1100 ? 'Intermedio' : 'Avanzato');

export const clampScale = (rating) => Math.min(SCALE_MAX, Math.max(SCALE_MIN, rating));

// Posizione sulla scala dei livelli, in percentuale
export const scalePercent = (rating) => ((clampScale(rating) - SCALE_MIN) / (SCALE_MAX - SCALE_MIN)) * 100;

// Su 10 domande di difficoltà media, quante ne azzecca chi ha questo rating (formula Elo)
export const outOfTen = (rating) => Math.round(10 / (1 + 10 ** ((MEDIUM_QUESTION - rating) / 400)));

// Riassunto delle materie per la guida: la più forte, la più debole e i gruppi per etichetta.
// `categories` arriva già ordinata dal backend (dalla più forte alla più debole, poche risposte in fondo).
export function summarizeCategories(categories = []) {
  const rated = categories.filter((c) => c.strength !== 'few_answers');
  const best = rated[0] ?? null;
  const worst = rated.length > 1 ? rated[rated.length - 1] : null;
  const names = (s) => categories.filter((c) => c.strength === s).map((c) => c.category);
  return { best, worst, strong: names('strong'), weak: names('weak'), few: names('few_answers') };
}
