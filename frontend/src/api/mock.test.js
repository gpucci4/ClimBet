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
    // 360 domande: entro 361 partite dello stesso giocatore una deve tornare
    for (let i = 0; i < 361 && !repeated; i++) {
      const s = await mockApi.createSession({ playerId: a.playerId });
      const q = await mockApi.nextQuestion(s.sessionId);
      expect(q.repeated).toBe(seen.has(q.questionId));
      repeated = q.repeated;
      seen.add(q.questionId);
    }
    expect(repeated).toBe(true);
  }, 30000);

  it('una domanda azzeccata in una partita precedente non torna (finché ce ne sono altre)', async () => {
    const a = await mockApi.createSession();
    const ids = new Set();
    for (let i = 0; i < 96; i++) {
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

  it('le sbagliate tornano nella partita dopo (al massimo 6, dopo il tutorial), mai nella stessa', async () => {
    const a = await mockApi.createSession();
    const giuste = new Set();
    const sbagliate = new Set();
    // 1ª partita: sbaglia una domanda su tre, niente torna nella stessa partita
    let phase = a.phase;
    for (let i = 0; phase !== 'ended'; i++) {
      const q = await mockApi.nextQuestion(a.sessionId);
      expect(q.repeated).toBe(false);
      const sbaglia = i % 3 === 1;
      const opt = q.options.find((o) => o.optionId.endsWith(sbaglia ? '-o1' : '-o0'));
      const r = await mockApi.submitAnswer(a.sessionId, { servedId: q.servedId, optionId: opt.optionId, stake: 100 });
      (r.correct ? giuste : sbagliate).add(q.questionId);
      phase = r.phase;
    }
    expect(sbagliate.size).toBeGreaterThan(6);
    // 2ª partita dello stesso giocatore: tornano solo sbagliate, al massimo 6, mai nel tutorial, mai le giuste
    const b = await mockApi.createSession({ playerId: a.playerId });
    const ritorni = [];
    phase = b.phase;
    while (phase !== 'ended') {
      const q = await mockApi.nextQuestion(b.sessionId);
      expect(giuste.has(q.questionId)).toBe(false);
      if (q.repeated) {
        expect(sbagliate.has(q.questionId)).toBe(true);
        expect(q.phase).toBe('playing');
        ritorni.push(q.questionId);
      }
      const opt = q.options.find((o) => o.optionId.endsWith('-o0'));
      const r = await mockApi.submitAnswer(b.sessionId, { servedId: q.servedId, optionId: opt.optionId, stake: 100 });
      phase = r.phase;
    }
    expect(ritorni.length).toBeGreaterThanOrEqual(3);
    expect(ritorni.length).toBeLessThanOrEqual(6);
    expect(new Set(ritorni).size).toBe(ritorni.length);
  });

  it('il tutorial non conta nella % di risposte giuste', async () => {
    const s = await mockApi.createSession();
    let phase = s.phase;
    while (phase !== 'ended') {
      const q = await mockApi.nextQuestion(s.sessionId);
      // tutorial tutto sbagliato, partita tutta giusta
      const opt = q.options.find((o) => o.optionId.endsWith(q.phase === 'calibration' ? '-o1' : '-o0'));
      const r = await mockApi.submitAnswer(s.sessionId, { servedId: q.servedId, optionId: opt.optionId, stake: 100 });
      phase = r.phase;
    }
    const r = await mockApi.getResult(s.sessionId);
    expect(r.accuracy).toBe(1);
    expect(r.questionsAnswered).toBe(32);
  });

  it('materia scelta: solo domande di quella materia, partita più corta; modalità finale: tutte', async () => {
    const s = await mockApi.createSession({ category: 'Fisica' });
    expect(s.category).toBe('Fisica');
    let phase = s.phase;
    let n = 0;
    while (phase !== 'ended') {
      const q = await mockApi.nextQuestion(s.sessionId);
      expect(q.category).toBe('Fisica');
      const opt = q.options.find((o) => o.optionId.endsWith('-o0'));
      phase = (await mockApi.submitAnswer(s.sessionId, { servedId: q.servedId, optionId: opt.optionId, stake: 100 })).phase;
      n += 1;
    }
    expect(n).toBe(6 + 15);
    const r = await mockApi.getResult(s.sessionId);
    expect(r.category).toBe('Fisica');
    expect(r.categories.map((c) => c.category)).toEqual(['Fisica']);

    const f = await mockApi.createSession();
    expect(f.category).toBeNull();
    const materie = new Set();
    for (let i = 0; i < 8; i++) {
      const q = await mockApi.nextQuestion(f.sessionId);
      materie.add(q.category);
      const opt = q.options.find((o) => o.optionId.endsWith('-o0'));
      await mockApi.submitAnswer(f.sessionId, { servedId: q.servedId, optionId: opt.optionId, stake: 100 });
    }
    expect(materie.size).toBe(8);

    await expect(mockApi.createSession({ category: 'Storia' })).rejects.toMatchObject({ status: 400 });
  });
});
