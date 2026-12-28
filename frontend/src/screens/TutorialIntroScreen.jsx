import { tutorialRange } from '../game/gameReducer.js';
import posizioni from '../assets/posizioni.json';
import Scena, { BottoneSprite, NanoAnimato, box, sfondo } from '../scena/Scena.jsx';

const P = posizioni['01_tutorial_spiegazione'];
const BOTTONE = posizioni.sprite['01_bottone_inizia_tutorial_normale'];

// Prima della calibrazione: spiega al giocatore che sta per iniziare il tutorial (schermata grafica 01).
export default function TutorialIntroScreen({ session, onContinue, loading, error }) {
  const { min, max } = tutorialRange(session);
  return (
    <Scena sfondo={sfondo('01_tutorial_spiegazione')} error={error}>
      <NanoAnimato schermata="01_tutorial_spiegazione" />

      <div className="pergamena" style={box(P.testo_pergamena)}>
        <h1>
          Prima di iniziare,
          <br />
          capisci il tuo livello!
        </h1>
        <p className="lead">
          Il tutorial dura da {min} a {max} domande: finisce appena abbiamo capito il tuo livello, così poi ti
          proponiamo domande alla tua altezza.
        </p>
        <ul>
          <li>
            <strong>Fiche infinite:</strong> nel tutorial non si punta e non si perde niente.
          </li>
          <li>
            <strong>Rispondi come sai,</strong> senza tirare a indovinare: più la stima è giusta, più la partita sarà
            su misura per te.
          </li>
          <li>
            <strong>Dopo il tutorial si punta sul serio,</strong> con un saldo di {session.balance} punti.
          </li>
        </ul>
      </div>

      <BottoneSprite
        nome="01_bottone_inizia_tutorial"
        pos={BOTTONE}
        label={loading ? 'Carico…' : 'Inizia il tutorial'}
        onClick={onContinue}
        disabled={loading}
        autoFocus
      />
    </Scena>
  );
}
