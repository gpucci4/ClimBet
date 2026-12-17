// Tra l'ultima domanda di calibrazione e la prima della partita vera.
export default function TutorialDoneScreen({ session, onContinue, loading }) {
  return (
    <div className="card stack">
      <span className="tag tag--accent">Tutorial finito</span>
      <h1 className="title">Ora si fa sul serio</h1>
      <p className="lead">
        Abbiamo una prima stima del tuo livello. Da qui in poi la partita non finisce mai: si adatta a te mentre giochi.
      </p>

      <ul className="steps">
        <li>
          <strong>La difficoltà cambia</strong> in base a come rispondi, quanto punti e quanto ci metti.
        </li>
        <li>
          <strong>A volte c'è un timer:</strong> rispondi prima che scada.
        </li>
        <li>
          <strong>Puoi fermarti quando vuoi</strong> con "Termina partita" e vedere dove ti posizioni rispetto agli
          altri giocatori.
        </li>
      </ul>

      <p className="muted">
        Saldo attuale: <strong>{session.balance} punti</strong>
      </p>

      <button className="btn btn--primary" type="button" onClick={onContinue} disabled={loading} autoFocus>
        {loading ? 'Carico…' : 'Inizia la partita'}
      </button>
    </div>
  );
}
