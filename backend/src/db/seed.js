import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const SEED_FILE = new URL('./questions.seed.json', import.meta.url);

// Spiegazioni delle risposte (docs/spiegazioni/*.json, una per materia): restano un file a parte, controllato da una
// persona, e si uniscono alle domande quando si caricano. Nell'immagine Docker sono copiate dal Dockerfile.
const EXPLANATION_DIRS = [
  new URL('../../spiegazioni/', import.meta.url), // immagine Docker (build context aggiuntivo "spiegazioni")
  new URL('../../../docs/spiegazioni/', import.meta.url), // repository
];

export async function loadExplanations(dirs = EXPLANATION_DIRS) {
  const dir = dirs.map((u) => fileURLToPath(u)).find((d) => existsSync(d));
  const byId = new Map();
  if (!dir) return byId;
  for (const name of (await readdir(dir)).filter((n) => n.endsWith('.json')).sort()) {
    const { domande = [] } = JSON.parse(await readFile(`${dir}/${name}`, 'utf8'));
    for (const d of domande) {
      byId.set(d.id, {
        explanation: d.spiegazione,
        why: new Map((d.risposte_sbagliate ?? []).map((r) => [r.optionId, r.perche])),
      });
    }
  }
  return byId;
}

// Aggiunge a una domanda del seed `explanation` e `distractors[].why`, se ci sono.
export function withExplanation(q, expl) {
  if (!expl) return q;
  return {
    ...q,
    ...(expl.explanation ? { explanation: expl.explanation } : {}),
    distractors: q.distractors.map((d) => (expl.why.get(d.optionId) ? { ...d, why: expl.why.get(d.optionId) } : d)),
  };
}

export async function loadSeedQuestions({ explanations } = {}) {
  const docs = JSON.parse(await readFile(SEED_FILE, 'utf8'));
  const expl = explanations ?? (await loadExplanations());
  return docs.map((q) => withExplanation({ timesServed: 0, tags: [], relatedCategories: [], ...q }, expl.get(q._id)));
}

// Eseguito a ogni avvio, quindi è sicuro ripeterlo: il file del seed è l'elenco ufficiale delle domande.
// Aggiunge quelle nuove, aggiorna testo, opzioni e spiegazioni di quelle già presenti (senza toccare i rating
// aggiornati dall'engine) e toglie quelle non più presenti.
export async function seedQuestions(store) {
  const docs = await loadSeedQuestions();
  const added = await store.upsertQuestions(docs);
  const removed = await store.removeQuestionsNotIn(docs.map((q) => q._id));
  return { added, removed };
}
