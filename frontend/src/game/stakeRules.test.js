import { describe, it, expect } from 'vitest';
import { minStake, clampStake } from './stakeRules.js';

describe('minStake', () => {
  it('è il 20% del saldo', () => {
    expect(minStake(1000)).toBe(200);
  });
  it('arrotonda per eccesso', () => {
    expect(minStake(999)).toBe(200); // 199.8 → 200
  });
  it('con saldo piccolo non scende sotto 1', () => {
    expect(minStake(3)).toBe(1);
    expect(minStake(1)).toBe(1);
  });
  it('con saldo zero non si può puntare', () => {
    expect(minStake(0)).toBe(0);
  });
});

describe('clampStake', () => {
  it('alza le puntate troppo basse al minimo', () => {
    expect(clampStake(50, 1000)).toBe(200);
  });
  it('abbassa le puntate troppo alte al saldo', () => {
    expect(clampStake(5000, 1000)).toBe(1000);
  });
  it('lascia stare le puntate valide e arrotonda', () => {
    expect(clampStake(450.4, 1000)).toBe(450);
  });
});
