import { describe, it, expect } from 'vitest';
import { gameReducer, initialState, progressLabel, tutorialRange } from './gameReducer.js';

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

  it('in calibrazione la partita inizia dalla schermata del tutorial', () => {
    expect(started().screen).toBe('intro');
  });

  it('senza calibrazione salta il tutorial', () => {
    const s = gameReducer(initialState, { type: 'SESSION_STARTED', session: { ...session, phase: 'playing' } });
    expect(s.screen).toBe('start');
  });

  it("segna la fine del tutorial quando la fase passa da calibration a playing", () => {
    const s = gameReducer(withQuestion(), {
      type: 'ANSWER_RESULT',
      chosenOptionId: 'a',
      result: { correct: true, correctOptionId: 'a', stake: 200, delta: 200, balance: 1200, phase: 'playing' },
    });
    expect(s.tutorialJustEnded).toBe(true);
    const done = gameReducer(s, { type: 'SHOW_TUTORIAL_DONE' });
    expect(done.screen).toBe('tutorialDone');
    expect(done.tutorialJustEnded).toBe(false);
  });

  it('non segna la fine del tutorial durante la partita', () => {
    const playing = gameReducer(withQuestion(), {
      type: 'ANSWER_RESULT',
      chosenOptionId: 'a',
      result: { correct: true, correctOptionId: 'a', stake: 200, delta: 200, balance: 1200, phase: 'playing' },
    });
    const q2 = gameReducer(playing, { type: 'QUESTION_LOADED', question: { ...question, servedId: 'sv2', phase: 'playing' } });
    const s = gameReducer(q2, {
      type: 'ANSWER_RESULT',
      chosenOptionId: 'b',
      result: { correct: false, correctOptionId: 'a', stake: 240, delta: -240, balance: 960, phase: 'playing' },
    });
    expect(s.tutorialJustEnded).toBe(false);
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

describe('tutorialRange', () => {
  it('da 5 a 8 se la sessione non lo dice', () => {
    expect(tutorialRange(session)).toEqual({ min: 5, max: 8 });
  });
  it('usa calibrationMin/Max se il backend li manda', () => {
    expect(tutorialRange({ ...session, calibrationMin: 4, calibrationMax: 10 })).toEqual({ min: 4, max: 10 });
  });
});

describe('progressLabel', () => {
  it('nel tutorial mostra solo il numero (la durata la decide l\'engine)', () => {
    expect(progressLabel(session)).toBe('Tutorial 1');
    expect(progressLabel({ ...session, questionsAnswered: 6 })).toBe('Tutorial 7');
  });
  it('in partita mostra il numero di domanda', () => {
    expect(progressLabel({ ...session, phase: 'playing', questionsAnswered: 9 })).toBe('Domanda 10');
  });

  it('dal titolo alla scelta della materia, poi la partita con la materia scelta', () => {
    const scelta = gameReducer(initialState, { type: 'CHOOSE_SUBJECT', nickname: 'Ada' });
    expect(scelta).toMatchObject({ screen: 'scelta', nickname: 'Ada', session: null });
    const fis = gameReducer(scelta, { type: 'SESSION_STARTED', session, category: 'Fisica' });
    expect(fis).toMatchObject({ screen: 'intro', category: 'Fisica' });
    const finale = gameReducer(scelta, { type: 'SESSION_STARTED', session, category: null });
    expect(finale.category).toBeNull();
  });
});
