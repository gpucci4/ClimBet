import { describe, it, expect } from 'vitest';
import { resumeSession } from './resume.js';

const session = (phase) => ({ sessionId: 's1', playerId: 'p1', phase, balance: 800, questionsAnswered: 7, calibrationTotal: 6 });

function fakeApi({ phase, getSessionError } = {}) {
  const calls = [];
  return {
    calls,
    async getSession(id) {
      calls.push(['getSession', id]);
      if (getSessionError) throw getSessionError;
      return session(phase);
    },
    async nextQuestion(id) {
      calls.push(['nextQuestion', id]);
      return { servedId: 'sv9', phase };
    },
    async getResult(id) {
      calls.push(['getResult', id]);
      return { rating: 1100 };
    },
  };
}

describe('resumeSession', () => {
  it('partita in corso: riprende dalla domanda in attesa', async () => {
    const api = fakeApi({ phase: 'playing' });
    const r = await resumeSession(api, 's1');
    expect(r.session.balance).toBe(800);
    expect(r.question.servedId).toBe('sv9');
    expect(api.calls.map((c) => c[0])).toEqual(['getSession', 'nextQuestion']);
  });

  it('anche durante il tutorial', async () => {
    const r = await resumeSession(fakeApi({ phase: 'calibration' }), 's1');
    expect(r.question).toBeDefined();
  });

  it('partita finita: mostra il risultato senza chiedere domande', async () => {
    const api = fakeApi({ phase: 'ended' });
    const r = await resumeSession(api, 's1');
    expect(r.result.rating).toBe(1100);
    expect(api.calls.map((c) => c[0])).toEqual(['getSession', 'getResult']);
  });

  it('sessione non più esistente (404): null', async () => {
    const err = Object.assign(new Error('Sessione non trovata'), { status: 404 });
    expect(await resumeSession(fakeApi({ getSessionError: err }), 's1')).toBeNull();
  });

  it('sessione non trovata nel mock: null', async () => {
    const err = Object.assign(new Error('Sessione non trovata'), { code: 'SESSION_NOT_FOUND' });
    expect(await resumeSession(fakeApi({ getSessionError: err }), 's1')).toBeNull();
  });

  it('altri errori (es. rete) vengono rilanciati', async () => {
    const err = Object.assign(new Error('rete giù'), { status: 503 });
    await expect(resumeSession(fakeApi({ getSessionError: err }), 's1')).rejects.toThrow('rete giù');
  });
});
