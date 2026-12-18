import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadMongoSchemas, toMongoSchema, VALIDATED_COLLECTIONS } from '../src/db/validators.js';

const UNSUPPORTED = ['$schema', '$id', 'format', 'const', 'type'];
const walk = (node, visit) => {
  if (node && typeof node === 'object') {
    visit(node);
    Object.values(node).forEach((v) => walk(v, visit));
  }
};

test('validatori: tutti i contratti Mongo si convertono senza parole chiave non supportate', async () => {
  const schemas = await loadMongoSchemas();
  assert.deepEqual(Object.keys(schemas), VALIDATED_COLLECTIONS);
  for (const [name, schema] of Object.entries(schemas)) {
    walk(schema, (n) => {
      if (Array.isArray(n)) return;
      for (const k of UNSUPPORTED) assert.ok(!(k in n), `${name}: contiene ${k}`);
    });
    assert.equal(schema.bsonType, 'object', name);
    assert.ok(schema.required.includes('_id'), name);
  }
});

test('validatori: date → date, integer → int/long, number → numeri, null conservato', async () => {
  const { sessions, answers, questions } = await loadMongoSchemas();
  assert.equal(sessions.properties.startedAt.bsonType, 'date');
  assert.deepEqual(sessions.properties.endedAt.bsonType, ['date', 'null']);
  assert.deepEqual(sessions.properties.balance.bsonType, ['int', 'long']);
  assert.equal(sessions.properties.balance.minimum, 0);
  assert.deepEqual(answers.properties.optionId.bsonType, ['string', 'null']);
  assert.deepEqual(questions.properties.rating.bsonType, ['int', 'long', 'double', 'decimal']);
  assert.equal(questions.properties.distractors.items.properties.errorType.bsonType, 'string');
  assert.ok(sessions.properties.endReason.enum.includes(null));
});

test('validatori: un tipo sconosciuto fa fallire la conversione', () => {
  assert.throws(() => toMongoSchema({ type: 'bigint' }), /non gestito/);
});
