import { clampStake, minStake } from '../game/stakeRules.js';

// Scelta della puntata: dal minimo (20% del saldo) al saldo disponibile.
const PRESETS = [
  { label: 'Minimo', fraction: 0 },
  { label: '50%', fraction: 0.5 },
  { label: '75%', fraction: 0.75 },
  { label: 'Tutto', fraction: 1 },
];

export default function StakeSlider({ value, balance, onChange, disabled }) {
  const min = minStake(balance);

  return (
    <div className="stake">
      <div className="stake__header">
        <label htmlFor="stake-range">Quanto punti?</label>
        <span className="stake__value">{value} / {balance}</span>
      </div>
      <input
        id="stake-range"
        type="range"
        min={min}
        max={balance}
        value={value}
        disabled={disabled || min === balance}
        onChange={(e) => onChange(clampStake(e.target.value, balance))}
      />
      <div className="stake__presets">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            className="chip"
            disabled={disabled}
            onClick={() => onChange(clampStake(balance * p.fraction, balance))}
          >
            {p.label}
          </button>
        ))}
      </div>
      <p className="stake__hint">Puntata minima: {min} (20% del saldo)</p>
    </div>
  );
}
