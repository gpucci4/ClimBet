import { describe, expect, it } from 'vitest';
import { explanationBox } from './explanation.js';

const options = [
  { optionId: 'a', text: '0' },
  { optionId: 'b', text: '1' },
];

describe('riquadro "Perché?"', () => {
  it('se sbagliata: perché la scelta è sbagliata, qual era la giusta e perché', () => {
    const box = explanationBox(
      { correct: false, chosenOptionId: 'b', correctOptionId: 'a', chosenWhy: 'ln(e) = 1, non ln(1).', explanation: 'e⁰ = 1.' },
      options,
    );
    expect(box).toEqual({
      correct: false, timedOut: false, chosen: { text: '1', why: 'ln(e) = 1, non ln(1).' }, correctText: '0',
      explanation: 'e⁰ = 1.',
    });
  });

  it('se giusta compare comunque, con la spiegazione (anche se arriva un chosenWhy)', () => {
    expect(explanationBox({ correct: true, chosenOptionId: 'a', correctOptionId: 'a', chosenWhy: 'x', explanation: 'e⁰ = 1.' }, options))
      .toEqual({ correct: true, timedOut: false, chosen: null, correctText: null, explanation: 'e⁰ = 1.' });
  });

  it('tempo scaduto: risposta giusta e spiegazione', () => {
    const box = explanationBox({ correct: false, chosenOptionId: null, correctOptionId: 'a', explanation: 'e⁰ = 1.' }, options);
    expect(box.chosen).toBeNull();
    expect(box.timedOut).toBe(true);
    expect(box.correctText).toBe('0');
  });

  it('sbagliata senza il perché della scelta: mostra comunque la scelta e la risposta giusta', () => {
    const box = explanationBox({ correct: false, chosenOptionId: 'b', correctOptionId: 'a', explanation: 'e⁰ = 1.' }, options);
    expect(box.chosen).toEqual({ text: '1', why: null });
    expect(box.correctText).toBe('0');
  });

  it('senza campi (materie non ancora scritte, backend vecchio) niente riquadro', () => {
    expect(explanationBox({ correct: false, chosenOptionId: 'b' }, options)).toBeNull();
    expect(explanationBox({ correct: true, explanation: '  ' }, options)).toBeNull();
  });
});
