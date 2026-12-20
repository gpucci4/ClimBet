import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categoryStrength, categoryStrengths, MIN_CATEGORY_ANSWERS } from '../src/game/categories.js';

test('categoryStrength: soglie ±100 dal rating finale, poche risposte prima di tutto', () => {
  assert.equal(categoryStrength({ rating: 1100, answers: 3 }, 1000), 'strong');
  assert.equal(categoryStrength({ rating: 1099, answers: 3 }, 1000), 'average');
  assert.equal(categoryStrength({ rating: 901, answers: 3 }, 1000), 'average');
  assert.equal(categoryStrength({ rating: 900, answers: 3 }, 1000), 'weak');
  assert.equal(categoryStrength({ rating: 1500, answers: MIN_CATEGORY_ANSWERS - 1 }, 1000), 'few_answers');
  assert.equal(categoryStrength({ rating: 1500, answers: 5 }, null), 'few_answers');
});

test('categoryStrengths: ordinate dalla più forte, poche risposte in fondo, voci malformate ignorate', () => {
  const out = categoryStrengths({
    Fisica: { rating: 880.4, rd: 90, prudent: 700, answers: 4 },
    'Basi di dati': { rating: 1180.6, rd: 80, prudent: 1020, answers: 5 },
    Programmazione: { rating: 1300, rd: 200, prudent: 900, answers: 1 },
    'Reti di calcolatori': { rating: 1010, rd: 100, prudent: 810, answers: 3 },
    Rotta: { rating: 'x', answers: 3 },
    Vuota: { rating: 1000, answers: 0 },
  }, 1000);
  assert.deepEqual(out, [
    { category: 'Basi di dati', rating: 1181, answers: 5, strength: 'strong' },
    { category: 'Reti di calcolatori', rating: 1010, answers: 3, strength: 'average' },
    { category: 'Fisica', rating: 880, answers: 4, strength: 'weak' },
    { category: 'Programmazione', rating: 1300, answers: 1, strength: 'few_answers' },
  ]);
  assert.deepEqual(categoryStrengths(undefined, 1000), []);
  assert.deepEqual(categoryStrengths(null, 1000), []);
});
