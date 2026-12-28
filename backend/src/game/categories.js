// Punti forti e deboli per materia nella schermata finale.
// I rating per materia li scrive l'engine in sessions.categoryResults: {categoria: {rating, rd, prudent, answers}}.
// Qui li trasformiamo in etichette leggibili (soglie proposte da Nitti, 20 dic 2026; margine max(100, rd) dal 23 dic;
// riferimento = mediana delle materie dal 28 dic).
//
// Il riferimento è la mediana dei rating delle materie con almeno MIN_CATEGORY_ANSWERS risposte, non il rating finale:
// con la tattica "punto debole" una materia debole riceve più domande e abbassa il rating finale, e le altre
// sembrerebbero "forti" per sbaglio. Una sola materia molto debole non sposta la mediana.
// Se non c'è nessuna materia affidabile si usa il rating finale.

export const MIN_CATEGORY_ANSWERS = 3; // sotto: rating poco affidabile → "few_answers"
export const STRENGTH_MARGIN = 100;   // distanza minima dal riferimento per "strong" / "weak"

// Margine effettivo: almeno 100, ma non meno dell'incertezza della materia (rd scritto dall'engine).
// Con poche risposte rd è alto e la materia resta "average" finché l'engine non è sicuro.
export function strengthMargin(rd) {
  return Number.isFinite(rd) && rd > STRENGTH_MARGIN ? rd : STRENGTH_MARGIN;
}

// Mediana dei numeri (media dei due centrali se sono pari); null se la lista è vuota.
export function median(values) {
  if (values.length === 0) return null;
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

// reference: il valore con cui confrontare la materia (mediana delle materie, o rating finale come riserva).
export function categoryStrength({ rating, rd, answers }, reference) {
  if (answers < MIN_CATEGORY_ANSWERS || typeof reference !== 'number') return 'few_answers';
  const margin = strengthMargin(rd);
  if (rating >= reference + margin) return 'strong';
  if (rating <= reference - margin) return 'weak';
  return 'average';
}

// Restituisce [{category, rating, answers, strength}] dalla materia più forte alla più debole;
// le materie con poche risposte vanno in fondo. Voci malformate vengono ignorate.
// finalRating serve solo come riserva quando nessuna materia ha abbastanza risposte.
export function categoryStrengths(categoryResults, finalRating) {
  if (!categoryResults || typeof categoryResults !== 'object') return [];
  const entries = Object.entries(categoryResults)
    .filter(([, r]) => r && Number.isFinite(r.rating) && Number.isInteger(r.answers) && r.answers > 0);
  const reliable = entries.filter(([, r]) => r.answers >= MIN_CATEGORY_ANSWERS).map(([, r]) => r.rating);
  const reference = median(reliable) ?? finalRating;
  const list = entries.map(([category, r]) => {
    const item = { category, rating: Math.round(r.rating), answers: r.answers };
    return { ...item, strength: categoryStrength({ ...item, rd: r.rd }, reference) };
  });
  const few = (c) => (c.strength === 'few_answers' ? 1 : 0);
  return list.sort((a, b) => few(a) - few(b) || b.rating - a.rating || a.category.localeCompare(b.category));
}
