import BellCurve from '../components/BellCurve.jsx';

// Perché la partita è finita (endReason in SessionResult)
const END_REASONS = {
  rating_converged: 'Il tuo livello è stato stabilito.',
  balance_zero: 'Hai finito le fiche.',
  player_quit: 'Hai terminato tu la partita.',
  timeout_inactivity: 'La partita è stata chiusa per inattività.',
};

export default function ResultScreen({ result, onRestart }) {
  const { population } = result;
  const reason = END_REASONS[result.endReason];

  return (
    <div className="card stack">
      <h1 className="title">Fine partita</h1>
      {reason && <p className="muted">{reason}</p>}

      <div className="stats">
        <Stat label="Livello" value={result.level ?? Math.round(result.rating)} />
        <Stat label="Rating" value={Math.round(result.rating)} />
        <Stat label="Risposte giuste" value={`${Math.round(result.accuracy * 100)}%`} />
        <Stat label="Domande" value={result.questionsAnswered} />
      </div>

      <p className="lead">
        Sei sopra al <strong>{Math.round(population.percentile)}%</strong> dei giocatori.
      </p>

      <BellCurve mean={population.mean} stdDev={population.stdDev} rating={result.rating} />

      <button className="btn btn--primary" type="button" onClick={onRestart}>
        Nuova partita
      </button>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="stat">
      <span className="stat__label">{label}</span>
      <span className="stat__value">{value}</span>
    </div>
  );
}
