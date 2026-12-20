import { tutorialRange } from '../game/gameReducer.js';

// Prima della calibrazione: spiega al giocatore che sta per iniziare il tutorial.
export default function TutorialIntroScreen({ session, onContinue, loading }) {
  const { min, max } = tutorialRange(session);
  return (
    <div className="card stack">
      <span className="tag tag--accent">Tutorial</span>
      <h1 className="title">Prima capiamo il tuo livello</h1>
      <p className="lead">
        Il tutorial dura{' '}
        <strong>
          da {min} a {max} domande
        </strong>
        : finisce appena abbiamo capito il tuo livello, così poi ti proponiamo domande alla tua altezza.
      </p>

      <ul className="steps">
        <li>
          <strong>Fiche infinite:</strong> nel tutorial non si punta e non si perde niente.
        </li>
        <li>
          <strong>Rispondi come sai</strong>, senza tirare a indovinare: più la stima è giusta, più la partita sarà
          su misura per te.
        </li>
        <li>
          <strong>Dopo il tutorial si punta</strong> sul serio, con un saldo di {session.balance} punti.
        </li>
      </ul>

      <button className="btn btn--primary" type="button" onClick={onContinue} disabled={loading} autoFocus>
        {loading ? 'Carico…' : 'Inizia il tutorial'}
      </button>
    </div>
  );
}
