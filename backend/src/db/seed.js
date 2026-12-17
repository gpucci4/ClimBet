import { readFile } from 'node:fs/promises';

const SEED_FILE = new URL('./questions.seed.json', import.meta.url);

export async function loadSeedQuestions() {
  const docs = JSON.parse(await readFile(SEED_FILE, 'utf8'));
  return docs.map((q) => ({ timesServed: 0, tags: [], relatedCategories: [], ...q }));
}

// Eseguito a ogni avvio: aggiunge solo le domande nuove, quindi è sicuro ripeterlo.
export async function seedQuestions(store) {
  return store.upsertQuestions(await loadSeedQuestions());
}
