import { describe, expect, it } from 'vitest';
import { explanationBox } from './explanation.js';

const options = [
  { optionId: 'a', text: '0' },
  { optionId: 'b', text: '1' },
];

describe('riquadro "Perché?"', () => {
  it('se sbagliata mostra prima perché la scelta è sbagliata, poi la spiegazione', () => {
    const box = explanationBox(
      { correct: false, chosenOptionId: 'b', chosenWhy: 'ln(e) = 1, non ln(1).', explanation: 'e⁰ = 1.' },
      options,
    );
    expect(box).toEqual({ chosen: { text: '1', why: 'ln(e) = 1, non ln(1).' }, explanation: 'e⁰ = 1.' });
  });

  it('se giusta solo la spiegazione, anche se arriva un chosenWhy', () => {
    expect(explanationBox({ correct: true, chosenOptionId: 'a', chosenWhy: 'x', explanation: 'e⁰ = 1.' }, options))
      .toEqual({ chosen: null, explanation: 'e⁰ = 1.' });
  });

  it('tempo scaduto: solo la spiegazione', () => {
    expect(explanationBox({ correct: false, chosenOptionId: null, explanation: 'e⁰ = 1.' }, options).chosen).toBeNull();
  });

  it('senza campi (materie non ancora scritte, backend vecchio) niente riquadro', () => {
    expect(explanationBox({ correct: false, chosenOptionId: 'b' }, options)).toBeNull();
    expect(explanationBox({ correct: true, explanation: '  ' }, options)).toBeNull();
  });
});
