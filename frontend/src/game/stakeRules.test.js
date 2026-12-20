import { describe, it, expect } from 'vitest';
import { minStake, clampStake, stakeError } from './stakeRules.js';

describe('minStake', () => {
  it('è 100 fisso', () => {
    expect(minStake(1000)).toBe(100);
    expect(minStake(300)).toBe(100);
  });
  it('con saldo sotto 100 si punta tutto', () => {
    expect(minStake(60)).toBe(60);
  });
  it('con saldo zero non si può puntare', () => {
    expect(minStake(0)).toBe(0);
  });
});

describe('clampStake', () => {
  it('arrotonda al multiplo di 100 più vicino', () => {
    expect(clampStake(160, 1000)).toBe(200);
    expect(clampStake(349, 1000)).toBe(300);
    expect(clampStake(350, 1000)).toBe(400);
  });
  it('non scende sotto 100', () => {
    expect(clampStake(20, 1000)).toBe(100);
  });
  it('non supera il saldo', () => {
    expect(clampStake(5000, 1000)).toBe(1000);
  });
  it('dà sempre una puntata che il backend accetta', () => {
    for (const balance of [100, 200, 700, 1000, 2300]) {
      for (const v of [0, 1, 99, 150, 250, 555, 999, 1e6]) {
        expect(stakeError(clampStake(v, balance), balance, 'playing')).toBeNull();
      }
    }
  });
});

describe('stakeError (come il backend)', () => {
  it('accetta multipli di 100 tra 100 e il saldo', () => {
    expect(stakeError(300, 1000, 'playing')).toBeNull();
    expect(stakeError(1000, 1000, 'playing')).toBeNull();
  });
  it('rifiuta i non multipli', () => {
    expect(stakeError(250, 1000, 'playing')).toBe('STAKE_NOT_MULTIPLE');
  });
  it('rifiuta sotto il minimo e sopra il saldo', () => {
    expect(stakeError(50, 1000, 'playing')).toBe('STAKE_TOO_LOW');
    expect(stakeError(1100, 1000, 'playing')).toBe('STAKE_TOO_HIGH');
  });
  it('nel tutorial basta stake >= 1', () => {
    expect(stakeError(1, 1000, 'calibration')).toBeNull();
    expect(stakeError(0, 1000, 'calibration')).toBe('INVALID_STAKE');
  });
});
