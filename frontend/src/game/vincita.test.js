import { describe, expect, it } from 'vitest';
import { vintoMolto } from './vincita.js';

// answer come arriva da POST /answers: balance = saldo dopo la risposta, delta = fiche vinte o perse
const risposta = (correct, stake, saldoPrima) => ({
  correct, delta: correct ? stake : -stake, balance: saldoPrima + (correct ? stake : -stake),
});

describe('vintoMolto (pioggia di fiche)', () => {
  it('sì se vinci almeno 10.000 fiche', () => {
    expect(vintoMolto(risposta(true, 10000, 40000), 10000, false)).toBe(true);
  });
  it('sì se vinci puntando tutto il saldo', () => {
    expect(vintoMolto(risposta(true, 1000, 1000), 1000, false)).toBe(true);
  });
  it('no con puntate normali, risposte sbagliate o nel tutorial', () => {
    expect(vintoMolto(risposta(true, 500, 1000), 500, false)).toBe(false);
    expect(vintoMolto(risposta(true, 900, 1000), 900, false)).toBe(false); // 90%: niente pioggia
    expect(vintoMolto(risposta(false, 1000, 1000), 1000, false)).toBe(false);
    expect(vintoMolto({ correct: true, delta: 0, balance: 1000 }, 1, true)).toBe(false);
  });
});
