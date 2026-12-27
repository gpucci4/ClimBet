// Riquadro "Perché?" dopo la risposta (proposta di Nitti del 26 dic, approvata da Pucci il 27 dic).
// AnswerResult può avere `explanation` (perché la risposta giusta è giusta) e `chosenWhy` (perché l'opzione scelta
// è sbagliata; assente se giusta o tempo scaduto). Sono opzionali: se mancano il riquadro non compare.
// Il riquadro c'è sempre quando c'è una spiegazione, anche se la risposta è giusta (può essere stata indovinata).

const text = (v) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const optionText = (options, id) => options.find((o) => o.optionId === id)?.text ?? null;

// Restituisce null (niente riquadro) oppure le righe da mostrare:
// { correct, timedOut, chosen: {text, why} | null, correctText: string | null, explanation: string | null }
export function explanationBox(answer, options = []) {
  const explanation = text(answer?.explanation);
  const correct = Boolean(answer?.correct);
  const why = correct ? null : text(answer?.chosenWhy);
  if (!why && !explanation) return null;
  const timedOut = !correct && !answer?.chosenOptionId;
  // Se sbagliata: l'opzione scelta (con il suo perché, se c'è), poi la risposta giusta con la spiegazione
  const chosen = correct || timedOut ? null : { text: optionText(options, answer.chosenOptionId), why };
  return {
    correct, timedOut, chosen, correctText: correct ? null : optionText(options, answer.correctOptionId), explanation,
  };
}
