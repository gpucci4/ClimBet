// Ripresa della partita dopo un ricaricamento della pagina.
// Nel browser si salva solo il sessionId: lo stato vero lo tiene sempre il backend.

const KEY = 'climbetter.sessionId';

// localStorage può mancare o lanciare errori (navigazione privata, dati bloccati): mai far fallire il gioco
export const savedSession = {
  get() {
    try {
      return localStorage.getItem(KEY);
    } catch {
      return null;
    }
  },
  save(sessionId) {
    try {
      localStorage.setItem(KEY, sessionId);
    } catch {
      /* niente ripresa, il gioco funziona lo stesso */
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

// Chiede al backend dove era arrivata la partita.
// Restituisce { session, question } se è in corso, { session, result } se è finita, null se non esiste più.
export async function resumeSession(api, sessionId) {
  let session;
  try {
    session = await api.getSession(sessionId);
  } catch (e) {
    if (e.status === 404 || e.code === 'SESSION_NOT_FOUND') return null;
    throw e;
  }
  if (session.phase === 'ended') {
    return { session, result: await api.getResult(sessionId) };
  }
  // Se c'era una domanda in attesa di risposta il backend restituisce la stessa (next-question è idempotente)
  return { session, question: await api.nextQuestion(sessionId) };
}
