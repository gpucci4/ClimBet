import posizioni from '../assets/posizioni.json';
import Scena, { BottoneSprite, NanoAnimato, box, sfondo } from '../scena/Scena.jsx';
import { minStake } from '../game/stakeRules.js';

const P = posizioni['03_tutorial_finito'];
const BOTTONE = posizioni.sprite['03_bottone_inizia_partita_normale'];

// Tra l'ultima domanda di calibrazione e la prima della partita vera (schermata grafica 03).
export default function TutorialDoneScreen({ session, onContinue, loading, error }) {
  return (
    <Scena sfondo={sfondo('03_tutorial_finito')} error={error}>
      <NanoAnimato schermata="03_tutorial_finito" />

      <div className="pergamena" style={box(P.testo_pergamena)}>
        <h1>Ora si fa sul serio</h1>
        <p className="lead">
          Abbiamo una prima stima del tuo livello. Da qui in poi la partita si adatta a te mentre giochi, finché il tuo
          livello non è stabilito.
        </p>
        <ul>
          <li>
            <strong>Ora si punta:</strong> su ogni domanda scommetti parte del saldo ({session.balance} punti), a multipli
            di 100, minimo {minStake(session.balance)}.
          </li>
          <li>
            <strong>Punta tanto solo se sei sicuro.</strong>
          </li>
          <li>
            <strong>La difficoltà cambia</strong> in base a come rispondi.
          </li>
          <li>
            <strong>C'è sempre un timer</strong> (circa mezzo minuto).
          </li>
          <li>
            <strong>Puoi fermarti quando vuoi.</strong>
          </li>
        </ul>
      </div>

      <BottoneSprite
        nome="03_bottone_inizia_partita"
        pos={BOTTONE}
        label={loading ? 'Carico…' : 'Inizia la partita'}
        onClick={onContinue}
        disabled={loading}
        autoFocus
      />
    </Scena>
  );
}
