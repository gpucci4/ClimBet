import { minStake } from '../game/stakeRules.js';

// Tra l'ultima domanda di calibrazione e la prima della partita vera.
export default function TutorialDoneScreen({ session, onContinue, loading }) {
  return (
    <div className="card stack">
      <span className="tag tag--accent">Tutorial finito</span>
      <h1 className="title">Ora si fa sul serio</h1>
      <p className="lead">
        Abbiamo una prima stima del tuo livello. Da qui in poi la partita si adatta a te mentre giochi e finisce quando
        il tuo livello è stabilito.
      </p>

      <ul className="steps">
        <li>
          <strong>Ora si punta:</strong> su ogni domanda scommetti parte del saldo. Se indovini vinci la puntata, se
          sbagli la perdi. Si punta a multipli di 100, minimo {minStake(session.balance)} punti.
        </li>
        <li>
          <strong>Punta tanto solo se sei sicuro.</strong> Quanto punti ci dice anche quanto sei sicuro della risposta.
        </li>
        <li>
          <strong>La difficoltà cambia</strong> in base a come rispondi, quanto punti e quanto ci metti.
        </li>
        <li>
          <strong>C'è sempre un timer:</strong> rispondi prima che scada. Il tempo cambia un po' da una domanda
          all'altra (circa mezzo minuto).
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
