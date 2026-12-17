import { minStake } from '../game/stakeRules.js';

// Prima della calibrazione: spiega al giocatore che sta per iniziare il tutorial.
export default function TutorialIntroScreen({ session, onContinue, loading }) {
  return (
    <div className="card stack">
      <span className="tag tag--accent">Tutorial</span>
      <h1 className="title">Prima capiamo il tuo livello</h1>
      <p className="lead">
        Le prime <strong>{session.calibrationTotal} domande</strong> sono un tutorial: servono a stimare quanto sei
        preparato, così poi ti proponiamo domande alla tua altezza.
      </p>

      <ul className="steps">
        <li>
          <strong>Scegli la risposta</strong> tra quelle proposte.
        </li>
        <li>
          <strong>Punta</strong> parte del tuo saldo ({session.balance} punti): se indovini li vinci, se sbagli li perdi.
          La puntata minima è il 20% del saldo ({minStake(session.balance)} punti adesso).
        </li>
        <li>
          <strong>Punta tanto solo se sei sicuro.</strong> Quanto punti ci dice anche quanto sei sicuro della risposta.
        </li>
      </ul>

      <button className="btn btn--primary" type="button" onClick={onContinue} disabled={loading} autoFocus>
        {loading ? 'Carico…' : 'Inizia il tutorial'}
      </button>
    </div>
  );
}
