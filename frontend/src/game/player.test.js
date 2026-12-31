import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSessionForPlayer, savedPlayer } from './player.js';

function memoria() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

describe('createSessionForPlayer', () => {
  beforeEach(() => {
    vi.stubGlobal('localStorage', memoria());
  });

  it('salva il playerId della prima partita e lo rimanda nella successiva', async () => {
    const api = { createSession: vi.fn(async () => ({ sessionId: 's1', playerId: 'p1' })) };
    await createSessionForPlayer(api, 'Ada');
    expect(api.createSession).toHaveBeenLastCalledWith({ playerId: undefined, nickname: 'Ada' });
    expect(savedPlayer.get()).toBe('p1');
    await createSessionForPlayer(api, '');
    expect(api.createSession).toHaveBeenLastCalledWith({ playerId: 'p1', nickname: undefined });
  });

  it('con 404 PLAYER_NOT_FOUND dimentica il giocatore e riparte senza', async () => {
    savedPlayer.save('vecchio');
    const err = Object.assign(new Error('Giocatore non trovato'), { status: 404, code: 'PLAYER_NOT_FOUND' });
    const api = {
      createSession: vi.fn(async (body) => {
        if (body.playerId) throw err;
        return { sessionId: 's2', playerId: 'nuovo' };
      }),
    };
    const s = await createSessionForPlayer(api, 'Ada');
    expect(s.playerId).toBe('nuovo');
    expect(api.createSession).toHaveBeenCalledTimes(2);
    expect(api.createSession).toHaveBeenLastCalledWith({ nickname: 'Ada' });
    expect(savedPlayer.get()).toBe('nuovo');
  });

  it('gli altri errori non vengono nascosti', async () => {
    savedPlayer.save('p1');
    const api = { createSession: vi.fn(async () => Promise.reject(Object.assign(new Error('giù'), { status: 503 }))) };
    await expect(createSessionForPlayer(api)).rejects.toThrow('giù');
    expect(savedPlayer.get()).toBe('p1');
  });

  it('manda la materia scelta; la modalità finale (null) non la manda', async () => {
    const api = { createSession: vi.fn(async () => ({ sessionId: 's', playerId: 'p' })) };
    await createSessionForPlayer(api, 'Ada', 'Fisica');
    expect(api.createSession).toHaveBeenLastCalledWith({ playerId: undefined, nickname: 'Ada', category: 'Fisica' });
    await createSessionForPlayer(api, 'Ada', null);
    expect(api.createSession).toHaveBeenLastCalledWith({ playerId: 'p', nickname: 'Ada', category: undefined });
  });
});
