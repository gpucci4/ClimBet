// Quando una vincita merita la pioggia di fiche: almeno 10.000 fiche vinte, oppure tutto il saldo puntato e vinto
// (partendo da 1000 fiche le 10.000 arrivano tardi). Mai nel tutorial.
export const PIOGGIA_DA_FICHE = 10000;
export const PIOGGIA_DA_QUOTA = 1; // frazione del saldo puntata: 1 = tutto
export function vintoMolto(answer, stake, isTutorial) {
  if (isTutorial || !answer.correct || !(answer.delta > 0)) return false;
  const saldoPrima = answer.balance - answer.delta;
  return answer.delta >= PIOGGIA_DA_FICHE || (saldoPrima > 0 && stake >= PIOGGIA_DA_QUOTA * saldoPrima);
}
