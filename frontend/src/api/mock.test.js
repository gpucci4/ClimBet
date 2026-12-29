import { describe, expect, it } from 'vitest';
import { median, mockApi } from './mock.js';

describe('mock', () => {
  it('mediana come backend/src/game/categories.js', () => {
    expect(median([])).toBeNull();
    expect(median([1200, 900, 1000])).toBe(1000);
    expect(median([900, 1000, 1100, 1500])).toBe(1050);
  });

  it('uscita durante il tutorial: risultato senza rating (rated: false)', async () => {
    const s = await mockApi.createSession({ nickname: 'Ada' });
    const r = await mockApi.endSession(s.sessionId);
    expect(r).toMatchObject({ rated: false, rating: null, level: null, endReason: 'player_quit' });
    expect(r.categories).toBeUndefined();
    expect(r.population.percentile).toBeNull();
    expect(r.population.mean).toBe(1000);
  });

  it('stesso giocatore nella partita dopo, 404 PLAYER_NOT_FOUND se non esiste', async () => {
    const a = await mockApi.createSession();
    const b = await mockApi.createSession({ playerId: a.playerId });
    expect(b.playerId).toBe(a.playerId);
    expect(b.sessionId).not.toBe(a.sessionId);
    await expect(mockApi.createSession({ playerId: 'nessuno' })).rejects.toMatchObject({ status: 404, code: 'PLAYER_NOT_FOUND' });
  });

  it('nella stessa partita nessuna domanda si ripete, fino alla fine', async () => {
    const s = await mockApi.createSession();
    const ids = [];
    let phase = s.phase;
    while (phase !== 'ended') {
      const q = await mockApi.nextQuestion(s.sessionId);
      expect(q.repeated).toBe(false);
      ids.push(q.questionId);
      // sempre giusta, così le fiche non finiscono e la partita arriva a rating_converged
      const giusta = q.options.find((o) => o.optionId.endsWith('-o0'));
      const r = await mockApi.submitAnswer(s.sessionId, { servedId: q.servedId, optionId: giusta.optionId, stake: 100 });
      phase = r.phase;
    }
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBeGreaterThanOrEqual(30);
  });

  it('una domanda già vista in una partita precedente arriva con repeated: true', async () => {
    const a = await mockApi.createSession();
    const seen = new Set();
    let repeated = false;
    // 48 domande: entro 49 partite dello stesso giocatore una deve tornare
    for (let i = 0; i < 49 && !repeated; i++) {
      const s = await mockApi.createSession({ playerId: a.playerId });
      const q = await mockApi.nextQuestion(s.sessionId);
      expect(q.repeated).toBe(seen.has(q.questionId));
      repeated = q.repeated;
      seen.add(q.questionId);
    }
    expect(repeated).toBe(true);
  });

  it('una domanda azzeccata in una partita precedente non torna (finché ce ne sono altre)', async () => {
    const a = await mockApi.createSession();
    const ids = new Set();
    for (let i = 0; i < 48; i++) {
      const s = await mockApi.createSession({ playerId: a.playerId });
      const q = await mockApi.nextQuestion(s.sessionId);
      const giusta = q.options.find((o) => o.optionId.endsWith('-o0'));
      const r = await mockApi.submitAnswer(s.sessionId, { servedId: q.servedId, optionId: giusta.optionId, stake: 1 });
      expect(r.correct).toBe(true);
      expect(q.repeated).toBe(false);
      expect(ids.has(q.questionId)).toBe(false);
      ids.add(q.questionId);
    }
  });
});
