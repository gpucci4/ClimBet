// Chiamate al backend, una funzione per ogni endpoint di docs/contracts/openapi.yaml.
// Il finto backend in mock.js ha le stesse firme e le stesse risposte.
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code; // es. STAKE_TOO_HIGH, SESSION_ENDED
  }
}

async function request(method, path, body) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, data?.error ?? 'HTTP_ERROR', data?.message ?? `Errore ${res.status}`);
  }
  return data;
}

const realApi = {
  // { playerId, nickname, category }: tutti facoltativi; con playerId il backend continua lo stesso giocatore,
  // category è la materia scelta (assente = modalità finale, tutte le materie)
  createSession: ({ playerId, nickname, category } = {}) =>
    request('POST', '/sessions', {
      ...(playerId && { playerId }),
      ...(nickname && { nickname }),
      ...(category && { category }),
    }),
  getSession: (sessionId) => request('GET', `/sessions/${sessionId}`),
  nextQuestion: (sessionId) => request('POST', `/sessions/${sessionId}/next-question`),
  submitAnswer: (sessionId, answer) => request('POST', `/sessions/${sessionId}/answers`, answer),
  endSession: (sessionId) => request('POST', `/sessions/${sessionId}/end`),
  getResult: (sessionId) => request('GET', `/sessions/${sessionId}/result`),
};

// Di default si usa il backend vero. Il mock si accende con `npm run dev:mock` (modalità "mock")
// oppure con VITE_USE_MOCK=true.
export const useMock = import.meta.env.VITE_USE_MOCK === 'true' || import.meta.env.MODE === 'mock';
// Il mock (con tutta la banca domande) si scarica solo in modalità mock: nel gioco vero non pesa niente
const lazyMock = Object.fromEntries(
  Object.keys(realApi).map((name) => [name, async (...args) => (await import('./mock.js')).mockApi[name](...args)]),
);
export const api = useMock ? lazyMock : realApi;
