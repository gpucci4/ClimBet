import BellCurve from '../components/BellCurve.jsx';

export default function ResultScreen({ result, onRestart }) {
  const { population } = result;

  return (
    <div className="card stack">
      <h1 className="title">Fine partita</h1>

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
