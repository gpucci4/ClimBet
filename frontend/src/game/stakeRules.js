// Regole della puntata lato client: le stesse di backend/src/game/rules.js (deciso dal gruppo il 17 dic).
// In partita: multipli di 100, minimo 100, massimo il saldo. Nel tutorial la puntata non conta.
// Il backend resta l'autorità: se rifiuta una puntata (STAKE_TOO_LOW, STAKE_NOT_MULTIPLE, STAKE_TOO_HIGH)
// la UI mostra l'errore e lascia riprovare.
export const MIN_STAKE = 100;
export const STAKE_STEP = 100;

// Puntata minima: 100 fisso. Con saldo sotto 100 (non dovrebbe succedere) si punta tutto.
export function minStake(balance) {
  if (balance <= 0) return 0;
  return Math.min(balance, MIN_STAKE);
}

// Riporta una puntata qualsiasi a un valore valido: multiplo di 100 più vicino, dentro [minimo, saldo].
// L'unico valore non multiplo ammesso è il saldo intero (all-in), come nel backend.
export function clampStake(value, balance) {
  const min = minStake(balance);
  if (balance <= MIN_STAKE) return balance > 0 ? balance : 0;
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  if (n >= balance) return balance;
  const rounded = Math.round(n / STAKE_STEP) * STAKE_STEP;
  return Math.min(balance, Math.max(min, rounded));
}

// Stessa verifica del backend (stakeError in backend/src/game/rules.js): null se la puntata va bene.
export function stakeError(stake, balance, phase) {
  if (!Number.isInteger(stake) || stake < 1) return 'INVALID_STAKE';
  if (phase === 'calibration') return null; // tutorial: la puntata non conta
  if (stake > balance) return 'STAKE_TOO_HIGH';
  if (stake < minStake(balance)) return 'STAKE_TOO_LOW';
  if (stake % STAKE_STEP !== 0 && stake !== balance) return 'STAKE_NOT_MULTIPLE';
  return null;
}
