import { readFile } from 'node:fs/promises';

const SEED_FILE = new URL('./questions.seed.json', import.meta.url);

export async function loadSeedQuestions() {
  const docs = JSON.parse(await readFile(SEED_FILE, 'utf8'));
  return docs.map((q) => ({ timesServed: 0, tags: [], relatedCategories: [], ...q }));
}

// Eseguito a ogni avvio, quindi è sicuro ripeterlo: il file del seed è l'elenco ufficiale delle domande.
// Aggiunge quelle nuove (senza toccare i rating già aggiornati) e toglie quelle non più presenti.
export async function seedQuestions(store) {
  const docs = await loadSeedQuestions();
  const added = await store.upsertQuestions(docs);
  const removed = await store.removeQuestionsNotIn(docs.map((q) => q._id));
  return { added, removed };
}
