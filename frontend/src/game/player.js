// Il giocatore resta lo stesso da una partita all'altra (avviso di Pucci del 28 dic): si salva il playerId
// ricevuto da POST /sessions e lo si rimanda alla partita dopo. Così il backend sa quali domande ha già visto
// (ServedQuestion.repeated) e lo esclude dalla popolazione degli altri nel grafico finale.

const KEY = 'climbetter.playerId';

// localStorage può mancare o lanciare errori (navigazione privata): il gioco funziona lo stesso
export const savedPlayer = {
  get() {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  save(playerId) {
    try {
      localStorage.setItem(KEY, playerId);
    } catch {
      /* il prossimo giocatore sarà nuovo */
    }
  },
  clear() {
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignora */
    }
  },
};

// Avvia una partita con il giocatore salvato; se il backend non lo conosce più (404 PLAYER_NOT_FOUND, es. database
// svuotato) lo dimentica e riparte con un giocatore nuovo.
// category: materia scelta (game/materie.js), null/undefined = modalità finale (tutte le materie).
export async function createSessionForPlayer(api, nickname, category) {
  const playerId = savedPlayer.get();
  const scelta = { nickname: nickname || undefined, category: category || undefined };
  let session;
  try {
    session = await api.createSession({ playerId: playerId || undefined, ...scelta });
  } catch (e) {
    if (!playerId || !(e.status === 404 || e.code === 'PLAYER_NOT_FOUND')) throw e;
    savedPlayer.clear();
    session = await api.createSession(scelta);
  }
  if (session.playerId) savedPlayer.save(session.playerId);
  return session;
}
