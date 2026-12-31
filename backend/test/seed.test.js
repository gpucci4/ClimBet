import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSeedQuestions } from '../src/db/seed.js';

const questions = await loadSeedQuestions();
const categories = new Set(questions.map((q) => q.category));

test('seed: id delle domande e delle opzioni unici', () => {
  const ids = questions.map((q) => q._id);
  assert.equal(new Set(ids).size, ids.length, 'id domanda duplicato');
  const optionIds = questions.flatMap((q) => [q.correct, ...q.distractors].map((o) => o.optionId));
  assert.equal(new Set(optionIds).size, optionIds.length, 'optionId duplicato');
});

test('seed: ogni domanda è ben formata', () => {
  for (const q of questions) {
    assert.match(q._id, /^[a-z]+-\d{4}$/, q._id);
    assert.ok(q.text.trim().length > 0, q._id);
    assert.equal(q.distractors.length, 3, `${q._id}: servono 3 distrattori`);
    const texts = [q.correct, ...q.distractors].map((o) => o.text.trim().toLowerCase());
    assert.equal(new Set(texts).size, 4, `${q._id}: opzioni con lo stesso testo`);
    assert.ok(Number.isFinite(q.rating) && q.rating >= 500 && q.rating <= 2000, `${q._id}: rating fuori scala`);
    for (const d of q.distractors) {
      if (d.errorType !== undefined) assert.match(d.errorType, /^[a-z0-9_]+$/, `${q._id}: errorType`);
    }
    for (const c of q.relatedCategories) {
      assert.ok(categories.has(c) && c !== q.category, `${q._id}: categoria collegata non valida "${c}"`);
    }
  }
});

test('seed: almeno 100 domande per categoria, con molte domande facili', () => {
  for (const cat of categories) {
    const ratings = questions.filter((q) => q.category === cat).map((q) => q.rating);
    assert.ok(ratings.length >= 100, `${cat}: solo ${ratings.length} domande`);
    // il flow cerca domande al 60–80% di successo: per i giocatori deboli servono domande sotto 750
    const easy = ratings.filter((r) => r < 750).length;
    assert.ok(easy >= 10, `${cat}: solo ${easy} domande facili (rating < 750)`);
    assert.ok(Math.max(...ratings) >= 1300, `${cat}: mancano domande difficili`);
  }
});

test('spiegazioni: ogni domanda ha la spiegazione e ogni risposta sbagliata il suo perché', async () => {
  const { loadExplanations } = await import('../src/db/seed.js');
  const explanations = await loadExplanations();
  const seedIds = new Set(questions.map((q) => q._id));
  // i file di docs/spiegazioni/ parlano solo di domande e opzioni che esistono nel seed
  for (const [id, e] of explanations) {
    assert.ok(seedIds.has(id), `spiegazione per una domanda che non esiste: ${id}`);
    const q = questions.find((x) => x._id === id);
    for (const optionId of e.why.keys()) {
      assert.ok(q.distractors.some((d) => d.optionId === optionId), `${id}: perché per un'opzione inesistente ${optionId}`);
    }
  }
  for (const q of questions) {
    assert.equal(typeof q.explanation, 'string', `${q._id}: manca la spiegazione`);
    assert.ok(q.explanation.length > 0 && q.explanation.length <= 200, `${q._id}: spiegazione vuota o oltre 200 caratteri`);
    for (const d of q.distractors) assert.ok(d.why?.trim(), `${q._id}: manca il perché di ${d.optionId}`);
  }
});
