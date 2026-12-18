// Validatori MongoDB generati dai contratti (docs/contracts/mongo/*.schema.json).
// I contratti sono JSON Schema 2020-12; il $jsonSchema di Mongo ne supporta un sottoinsieme, quindi li convertiamo:
// - integer → int/long, number → qualsiasi numero (pymongo scrive long, il driver Node int/double);
// - stringhe "date-time" → date (convenzione: in Mongo le date sono Date, nei JSON sono stringhe ISO);
// - parole chiave non supportate ($schema, $id, format, const, ...) vengono tolte.
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const VALIDATED_COLLECTIONS = ['players', 'sessions', 'answers', 'questions'];

const SCHEMA_DIRS = [
  new URL('../../contracts/mongo/', import.meta.url), // immagine Docker (copiati dal Dockerfile)
  new URL('../../../docs/contracts/mongo/', import.meta.url), // repository
];

const BSON_TYPES = {
  string: ['string'],
  integer: ['int', 'long'],
  number: ['int', 'long', 'double', 'decimal'],
  boolean: ['bool'],
  object: ['object'],
  array: ['array'],
  null: ['null'],
};
const DROPPED = new Set(['$schema', '$id', 'format', 'const', 'default', 'examples', '$comment', 'type']);

export function toMongoSchema(schema) {
  if (Array.isArray(schema)) return schema.map(toMongoSchema);
  if (schema === null || typeof schema !== 'object') return schema;
  const out = {};
  for (const [key, value] of Object.entries(schema)) {
    if (DROPPED.has(key)) continue;
    if (key === 'properties') {
      out.properties = Object.fromEntries(Object.entries(value).map(([k, v]) => [k, toMongoSchema(v)]));
    } else if (key === 'items' || key === 'additionalProperties') {
      out[key] = toMongoSchema(value);
    } else {
      out[key] = value;
    }
  }
  if (schema.type !== undefined) {
    const types = [].concat(schema.type).flatMap((t) => {
      if (!BSON_TYPES[t]) throw new Error(`tipo JSON Schema non gestito: ${t}`);
      return t === 'string' && schema.format === 'date-time' ? ['date'] : BSON_TYPES[t];
    });
    const unique = [...new Set(types)];
    out.bsonType = unique.length === 1 ? unique[0] : unique;
  }
  return out;
}

export async function loadMongoSchemas(dir = SCHEMA_DIRS.find((d) => existsSync(d))) {
  if (!dir) throw new Error('schemi dei contratti non trovati (docs/contracts/mongo)');
  const entries = await Promise.all(VALIDATED_COLLECTIONS.map(async (name) => {
    const file = new URL(`${name}.schema.json`, dir);
    return [name, toMongoSchema(JSON.parse(await readFile(fileURLToPath(file), 'utf8')))];
  }));
  return Object.fromEntries(entries);
}

// action: 'error' (rifiuta i documenti non validi), 'warn' (li accetta e li scrive nel log di Mongo), 'off'.
// validationLevel 'moderate': i documenti già presenti e non validi possono ancora essere aggiornati.
export async function applyValidators(db, { action = 'error' } = {}) {
  if (action === 'off') return { action, collections: [] };
  if (action !== 'error' && action !== 'warn') throw new Error(`MONGO_VALIDATION non valido: ${action}`);
  const schemas = await loadMongoSchemas();
  for (const [name, schema] of Object.entries(schemas)) {
    const options = { validator: { $jsonSchema: schema }, validationLevel: 'moderate', validationAction: action };
    const exists = await db.listCollections({ name }, { nameOnly: true }).hasNext();
    if (exists) await db.command({ collMod: name, ...options });
    else await db.createCollection(name, options);
  }
  return { action, collections: Object.keys(schemas) };
}
