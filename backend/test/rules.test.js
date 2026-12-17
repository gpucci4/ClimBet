import { test } from 'node:test';
import assert from 'node:assert/strict';
import { minStake, stakeError, stakeDelta, phaseAfterAnswer, shuffle, RULES } from '../src/game/rules.js';
import { expectedScore, provisionalRating } from '../src/game/elo.js';
import { populationStats, MIN_REAL_SAMPLE } from '../src/game/population.js';

test('minStake: sempre 100, oppure tutto il saldo se è sotto 100', () => {
  assert.equal(minStake(1000), 100);
  assert.equal(minStake(5000), 100);
  assert.equal(minStake(100), 100);
  assert.equal(minStake(70), 70);
  assert.equal(minStake(0), 0);
});

test('stakeError: valida la puntata in partita', () => {
  assert.equal(stakeError(100, 1000, 'playing'), null);
  assert.equal(stakeError(99, 1000, 'playing'), 'STAKE_TOO_LOW');
  assert.equal(stakeError(70, 70, 'playing'), null);  // saldo < 100: si punta tutto
  assert.equal(stakeError(50, 70, 'playing'), 'STAKE_TOO_LOW');
  assert.equal(stakeError(1001, 1000, 'playing'), 'STAKE_TOO_HIGH');
  assert.equal(stakeError(300, 1000, 'playing'), null);
  assert.equal(stakeError(150, 1000, 'playing'), 'STAKE_NOT_MULTIPLE');
  assert.equal(stakeError(1000, 1000, 'playing'), null);
  assert.equal(stakeError(0, 1000, 'playing'), 'INVALID_STAKE');
  assert.equal(stakeError(1.5, 1000, 'playing'), 'INVALID_STAKE');
});

test('stakeError: in calibrazione basta stake ≥ 1 (fiche infinite)', () => {
  assert.equal(stakeError(1, 1000, 'calibration'), null);
  assert.equal(stakeError(5000, 1000, 'calibration'), null);
});

test('stakeDelta: +stake / −stake, 0 in calibrazione', () => {
  assert.equal(stakeDelta({ correct: true, stake: 300, phase: 'playing' }), 300);
  assert.equal(stakeDelta({ correct: false, stake: 300, phase: 'playing' }), -300);
  assert.equal(stakeDelta({ correct: false, stake: 300, phase: 'calibration' }), 0);
});

test('phaseAfterAnswer: fine calibrazione e saldo a zero', () => {
  const n = RULES.calibrationTotal;
  assert.equal(phaseAfterAnswer({ phase: 'calibration', questionsAnswered: n - 1, balance: 1000 }), 'calibration');
  assert.equal(phaseAfterAnswer({ phase: 'calibration', questionsAnswered: n, balance: 1000 }), 'playing');
  assert.equal(phaseAfterAnswer({ phase: 'playing', questionsAnswered: 10, balance: 0 }), 'ended');
  assert.equal(phaseAfterAnswer({ phase: 'playing', questionsAnswered: 10, balance: 1 }), 'playing');
});

test('shuffle: stessa lista, nuovo array', () => {
  const a = [1, 2, 3, 4];
  const b = shuffle(a, () => 0);
  assert.notEqual(a, b);
  assert.deepEqual([...b].sort(), a);
});

test('Elo: 50% a pari rating, sale con risposte giuste', () => {
  assert.equal(expectedScore(1000, 1000), 0.5);
  assert.ok(expectedScore(1400, 1000) > 0.9);
  const up = provisionalRating([{ correct: true, questionRating: 1000 }], 1000, 32);
  const down = provisionalRating([{ correct: false, questionRating: 1000 }], 1000, 32);
  assert.equal(up, 1016);
  assert.equal(down, 984);
});

test('populationStats: distribuzione a priori con pochi dati', () => {
  const p = populationStats([], 1000);
  assert.equal(p.mean, 1000);
  assert.equal(p.percentile, 50);
  assert.ok(p.histogram.length > 0);
});

test('populationStats: dati reali con abbastanza partite', () => {
  const ratings = [800, 900, 1000, 1100, 1200];
  assert.equal(ratings.length, MIN_REAL_SAMPLE);
  const p = populationStats(ratings, 1000);
  assert.equal(p.mean, 1000);
  assert.equal(p.percentile, 50);
  assert.equal(p.histogram.reduce((s, b) => s + b.count, 0), 5);
});
