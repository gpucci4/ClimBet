// Elo minimale. SEGNAPOSTO: il rating "vero" lo calcola l'engine (area 3) e lo scrive in
// sessions.finalRating; finché l'engine non c'è, il backend usa questa stima a fine partita.

// Probabilità attesa che il giocatore risponda giusto.
export function expectedScore(playerRating, questionRating) {
  return 1 / (1 + 10 ** ((questionRating - playerRating) / 400));
}

export function updateRating(playerRating, questionRating, correct, k) {
  return playerRating + k * ((correct ? 1 : 0) - expectedScore(playerRating, questionRating));
}

// answers: [{ correct, questionRating }] in ordine cronologico.
export function provisionalRating(answers, startRating, k) {
  let r = startRating;
  for (const a of answers) r = updateRating(r, a.questionRating ?? startRating, a.correct, k);
  return Math.round(r);
}
