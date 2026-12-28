import { test } from 'node:test';
import assert from 'node:assert/strict';
import { categoryStrength, categoryStrengths, median, MIN_CATEGORY_ANSWERS } from '../src/game/categories.js';

test('categoryStrength: soglie ±100 dal riferimento, poche risposte prima di tutto', () => {
  assert.equal(categoryStrength({ rating: 1100, answers: 3 }, 1000), 'strong');
  assert.equal(categoryStrength({ rating: 1099, answers: 3 }, 1000), 'average');
  assert.equal(categoryStrength({ rating: 901, answers: 3 }, 1000), 'average');
  assert.equal(categoryStrength({ rating: 900, answers: 3 }, 1000), 'weak');
  assert.equal(categoryStrength({ rating: 1500, answers: MIN_CATEGORY_ANSWERS - 1 }, 1000), 'few_answers');
  assert.equal(categoryStrength({ rating: 1500, answers: 5 }, null), 'few_answers');
});

test('categoryStrength: con rd > 100 il margine diventa rd (etichette solo quando l\'engine è sicuro)', () => {
  assert.equal(categoryStrength({ rating: 1150, rd: 160, answers: 4 }, 1000), 'average');
  assert.equal(categoryStrength({ rating: 1160, rd: 160, answers: 4 }, 1000), 'strong');
  assert.equal(categoryStrength({ rating: 850, rd: 160, answers: 4 }, 1000), 'average');
  assert.equal(categoryStrength({ rating: 840, rd: 160, answers: 4 }, 1000), 'weak');
  assert.equal(categoryStrength({ rating: 1100, rd: 60, answers: 4 }, 1000), 'strong'); // rd basso: resta 100
  assert.equal(categoryStrength({ rating: 1100, rd: 'x', answers: 4 }, 1000), 'strong'); // rd assente/malformato: 100
});

test('categoryStrengths: ordinate dalla più forte, poche risposte in fondo, voci malformate ignorate', () => {
  const out = categoryStrengths({
    Fisica: { rating: 880.4, rd: 90, prudent: 700, answers: 4 },
    'Basi di dati': { rating: 1180.6, rd: 80, prudent: 1020, answers: 5 },
    Programmazione: { rating: 1300, rd: 200, prudent: 900, answers: 1 },
    'Reti di calcolatori': { rating: 1010, rd: 100, prudent: 810, answers: 3 },
    'Sistemi operativi': { rating: 1150, rd: 170, prudent: 810, answers: 4 },
    Rotta: { rating: 'x', answers: 3 },
    Vuota: { rating: 1000, answers: 0 },
  }, 1000);
  assert.deepEqual(out, [
    { category: 'Basi di dati', rating: 1181, answers: 5, strength: 'strong' },
    { category: 'Sistemi operativi', rating: 1150, answers: 4, strength: 'average' },
    { category: 'Reti di calcolatori', rating: 1010, answers: 3, strength: 'average' },
    { category: 'Fisica', rating: 880, answers: 4, strength: 'weak' },
    { category: 'Programmazione', rating: 1300, answers: 1, strength: 'few_answers' },
  ]);
  assert.deepEqual(categoryStrengths(undefined, 1000), []);
  assert.deepEqual(categoryStrengths(null, 1000), []);
});

test('median: dispari, pari (media dei centrali), vuota', () => {
  assert.equal(median([1200, 900, 1000]), 1000);
  assert.equal(median([1000, 1200, 900, 1100]), 1050);
  assert.equal(median([]), null);
});

test('categoryStrengths: riferimento = mediana delle materie, non il rating finale (punto debole)', () => {
  // Giocatore da 1100 con Fisica molto debole: il punto debole abbassa il rating finale a 1000.
  // Col rating finale le materie da 1100 sarebbero "strong"; con la mediana (1100) restano "average".
  const results = {
    Fisica: { rating: 600, rd: 80, answers: 9 },
    'Basi di dati': { rating: 1110, rd: 80, answers: 5 },
    Programmazione: { rating: 1100, rd: 80, answers: 5 },
    'Reti di calcolatori': { rating: 1090, rd: 80, answers: 5 },
    'Sistemi operativi': { rating: 1250, rd: 90, answers: 5 },
    'Analisi matematica': { rating: 400, rd: 200, answers: 2 }, // poche risposte: non conta per la mediana
  };
  const byName = Object.fromEntries(categoryStrengths(results, 1000).map((c) => [c.category, c.strength]));
  assert.deepEqual(byName, {
    'Sistemi operativi': 'strong',
    'Basi di dati': 'average',
    Programmazione: 'average',
    'Reti di calcolatori': 'average',
    Fisica: 'weak',
    'Analisi matematica': 'few_answers',
  });
});

test('categoryStrengths: senza materie affidabili il riferimento torna il rating finale', () => {
  const out = categoryStrengths({ Fisica: { rating: 1300, answers: 2 } }, 1000);
  assert.deepEqual(out, [{ category: 'Fisica', rating: 1300, answers: 2, strength: 'few_answers' }]);
});
