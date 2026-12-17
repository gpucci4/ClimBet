// Regole della puntata lato client.
// PROPOSTA di Senapo, da approvare con il gruppo (domanda aperta n. 2 in docs/contracts/README.md):
// il contratto attuale dice solo stake >= 1, quindi finché il backend non la impone è un vincolo della UI.
export const MIN_STAKE_FRACTION = 0.2;

// Puntata minima: 20% del saldo, arrotondato per eccesso, mai meno di 1 né più del saldo.
export function minStake(balance) {
  if (balance <= 0) return 0;
  return Math.min(balance, Math.max(1, Math.ceil(balance * MIN_STAKE_FRACTION)));
}

// Riporta una puntata qualsiasi dentro [minStake, saldo], intera.
export function clampStake(value, balance) {
  const min = minStake(balance);
  const n = Math.round(Number(value)) || min;
  return Math.min(balance, Math.max(min, n));
}
