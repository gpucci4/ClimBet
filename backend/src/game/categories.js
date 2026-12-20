// Punti forti e deboli per materia nella schermata finale.
// I rating per materia li scrive l'engine in sessions.categoryResults: {categoria: {rating, rd, prudent, answers}}.
// Qui li trasformiamo in etichette leggibili (soglie proposte da Nitti, 20 dic 2026).

export const MIN_CATEGORY_ANSWERS = 3; // sotto: rating poco affidabile → "few_answers"
export const STRENGTH_MARGIN = 100;   // distanza dal rating finale per "strong" / "weak"

export function categoryStrength({ rating, answers }, finalRating) {
  if (answers < MIN_CATEGORY_ANSWERS || typeof finalRating !== 'number') return 'few_answers';
  if (rating >= finalRating + STRENGTH_MARGIN) return 'strong';
  if (rating <= finalRating - STRENGTH_MARGIN) return 'weak';
  return 'average';
}

// Restituisce [{category, rating, answers, strength}] dalla materia più forte alla più debole;
// le materie con poche risposte vanno in fondo. Voci malformate vengono ignorate.
export function categoryStrengths(categoryResults, finalRating) {
  if (!categoryResults || typeof categoryResults !== 'object') return [];
  const list = Object.entries(categoryResults)
    .filter(([, r]) => r && Number.isFinite(r.rating) && Number.isInteger(r.answers) && r.answers > 0)
    .map(([category, r]) => {
      const item = { category, rating: Math.round(r.rating), answers: r.answers };
      return { ...item, strength: categoryStrength(item, finalRating) };
    });
  const few = (c) => (c.strength === 'few_answers' ? 1 : 0);
  return list.sort((a, b) => few(a) - few(b) || b.rating - a.rating || a.category.localeCompare(b.category));
}
