// Scelta della puntata: da 1 al saldo disponibile.
const PRESETS = [
  { label: '10%', fraction: 0.1 },
  { label: '25%', fraction: 0.25 },
  { label: '50%', fraction: 0.5 },
  { label: 'Tutto', fraction: 1 },
];

export default function StakeSlider({ value, balance, onChange, disabled }) {
  const clamp = (n) => Math.min(balance, Math.max(1, Math.round(n) || 1));

  return (
    <div className="stake">
      <div className="stake__header">
        <label htmlFor="stake-range">Quanto punti?</label>
        <span className="stake__value">{value} / {balance}</span>
      </div>
      <input
        id="stake-range"
        type="range"
        min={1}
        max={balance}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(clamp(Number(e.target.value)))}
      />
      <div className="stake__presets">
        {PRESETS.map((p) => (
          <button
            key={p.label}
            type="button"
            className="chip"
            disabled={disabled}
            onClick={() => onChange(clamp(balance * p.fraction))}
          >
            {p.label}
          </button>
        ))}
      </div>
    </div>
  );
}
