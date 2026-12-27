// Riquadro "Perché?" dopo la risposta (proposta di Nitti del 26 dic, approvata da Pucci il 27 dic).
// AnswerResult può avere `explanation` (perché la risposta giusta è giusta) e `chosenWhy` (perché l'opzione scelta
// è sbagliata; assente se giusta o tempo scaduto). Sono opzionali: se mancano il riquadro non compare.

const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);

// Restituisce null (niente riquadro) oppure { chosen: {text, why} | null, explanation: string | null }
export function explanationBox(answer, options = []) {
  const explanation = text(answer?.explanation);
  const why = answer?.correct ? null : text(answer?.chosenWhy);
  const option = why ? options.find((o) => o.optionId === answer.chosenOptionId) : null;
  const chosen = why ? { text: option?.text ?? null, why } : null;
  return chosen || explanation ? { chosen, explanation } : null;
}
