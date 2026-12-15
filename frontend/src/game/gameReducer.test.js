import { describe, it, expect } from 'vitest';
import { gameReducer, initialState, progressLabel } from './gameReducer.js';

const session = {
  sessionId: 's1',
  playerId: 'p1',
  phase: 'calibration',
  balance: 1000,
  questionsAnswered: 0,
  calibrationTotal: 6,
};

const question = {
  servedId: 'sv1',
  questionId: 'q1',
  text: 'Domanda?',
  category: 'Test',
  options: [{ optionId: 'a', text: 'A' }, { optionId: 'b', text: 'B' }],
  phase: 'calibration',
  balance: 1000,
  timeLimitMs: null,
};

const started = () => gameReducer(initialState, { type: 'SESSION_STARTED', session });
const withQuestion = () => gameReducer(started(), { type: 'QUESTION_LOADED', question });

describe('gameReducer', () => {
  it('parte dalla schermata iniziale', () => {
    expect(initialState.screen).toBe('start');
  });

  it('mostra la domanda appena caricata', () => {
    const s = withQuestion();
    expect(s.screen).toBe('question');
    expect(s.question.servedId).toBe('sv1');
    expect(s.loading).toBe(false);
  });

  it('dopo una risposta passa al feedback e aggiorna saldo e conteggio', () => {
    const s = gameReducer(withQuestion(), {
      type: 'ANSWER_RESULT',
      chosenOptionId: 'b',
      result: { correct: false, correctOptionId: 'a', stake: 200, delta: -200, balance: 800, phase: 'calibration' },
    });
    expect(s.screen).toBe('feedback');
    expect(s.session.balance).toBe(800);
    expect(s.session.questionsAnswered).toBe(1);
    expect(s.lastAnswer.chosenOptionId).toBe('b');
  });

  it('prende la fase dal backend (fine calibrazione)', () => {
    const s = gameReducer(withQuestion(), {
      type: 'ANSWER_RESULT',
      chosenOptionId: 'a',
      result: { correct: true, correctOptionId: 'a', stake: 100, delta: 100, balance: 1100, phase: 'playing' },
    });
    expect(s.session.phase).toBe('playing');
  });

  it('un errore ferma il caricamento senza cambiare schermata', () => {
    const loading = gameReducer(withQuestion(), { type: 'REQUEST' });
    const s = gameReducer(loading, { type: 'FAILED', message: 'boom' });
    expect(s.loading).toBe(false);
    expect(s.error).toBe('boom');
    expect(s.screen).toBe('question');
  });

  it('il risultato finale chiude la partita', () => {
    const s = gameReducer(withQuestion(), { type: 'RESULT_LOADED', result: { rating: 1000 } });
    expect(s.screen).toBe('result');
    expect(s.session.phase).toBe('ended');
  });

  it('RESET torna allo stato iniziale', () => {
    expect(gameReducer(withQuestion(), { type: 'RESET' })).toEqual(initialState);
  });
});

describe('progressLabel', () => {
  it('in calibrazione mostra n/totale', () => {
    expect(progressLabel(session)).toBe('Calibrazione 1/6');
  });
  it('in partita mostra il numero di domanda', () => {
    expect(progressLabel({ ...session, phase: 'playing', questionsAnswered: 9 })).toBe('Domanda 10');
  });
});
