import { useState } from 'react';
import posizioni from '../assets/posizioni.json';
import Scena, { box, px, sfondo } from '../scena/Scena.jsx';
import TestoAdattato from '../scena/TestoAdattato.jsx';
import { FINALE, MATERIE, nomeMateria } from '../game/materie.js';
import { suona } from '../title/sfx.js';

// Simbolo di ogni materia sul riquadro (testo in pixel art, niente immagini nuove)
const SIMBOLI = {
  'Analisi matematica': '∫dx',
  Fisica: 'F=ma',
  Programmazione: '{ }',
  'Algoritmi e strutture dati': 'O(n)',
  'Basi di dati': 'SQL',
  'Reti di calcolatori': 'TCP',
  'Sistemi operativi': '>_',
  'Calcolatori elettronici': '0101',
};

// Griglia 3×3 in pixel 4K: 8 materie + la modalità finale nell'ultimo riquadro
const LARGO = 1060;
const ALTO = 470;
const SPAZIO = 50;
const X0 = (3840 - 3 * LARGO - 2 * SPAZIO) / 2;
const Y0 = 470;
const riquadro = (i) => [X0 + (i % 3) * (LARGO + SPAZIO), Y0 + Math.floor(i / 3) * (ALTO + SPAZIO), LARGO, ALTO];

// Nano malvagio sul riquadro della modalità finale: stesso foglio di fotogrammi del gioco, ingrandito ×2
const MAGO = posizioni.nani_animati.animazioni.mago_pensa;
const [MAGO_W, MAGO_H] = MAGO.fotogramma.map((v) => v * 2);

// Scelta della materia, tra il titolo e il tutorial: si sceglie su cosa mettersi alla prova. Una materia → solo
// domande di quella materia (tutorial compreso); la modalità finale → tutte le materie mescolate, con la grafica scura.
export default function SceltaMateriaScreen({ onChoose, onBack, loading, error }) {
  const [scelta, setScelta] = useState(undefined);
  const scegli = (category) => {
    if (loading) return;
    suona('avanti');
    setScelta(category);
    onChoose(category);
  };

  return (
    <Scena sfondo={sfondo('01_tutorial_spiegazione')} error={error}>
      <div className="scelta-velo" aria-hidden="true" />

      <button type="button" className="scelta-indietro" style={box([70, 60, 420, 110])} onClick={onBack} disabled={loading}>
        ← Titolo
      </button>

      <h1 className="scelta-titolo" style={box([400, 110, 3040, 190])}>
        Su cosa ti metti alla prova?
      </h1>
      <p className="scelta-sottotitolo" style={box([400, 310, 3040, 90])}>
        Scegli una materia: usciranno solo domande di quella. Oppure sfida il mago nella modalità finale.
      </p>

      <div role="group" aria-label="Materie">
        {MATERIE.map((m, i) => (
          <button
            key={m}
            type="button"
            className={`materia${scelta === m ? ' materia--scelta' : ''}`}
            style={{ ...box(riquadro(i)), animationDelay: `${120 + i * 60}ms` }}
            onClick={() => scegli(m)}
            disabled={loading}
            autoFocus={i === 0}
          >
            <span className="materia__simbolo" aria-hidden="true">
              {SIMBOLI[m]}
            </span>
            <TestoAdattato rect={[70, 230, LARGO - 140, 190]} max={80} min={44} className="materia__nome">
              {nomeMateria(m)}
            </TestoAdattato>
          </button>
        ))}

        <button
          type="button"
          className={`materia materia--finale${scelta === FINALE ? ' materia--scelta' : ''}`}
          style={{ ...box(riquadro(8)), animationDelay: `${120 + 8 * 60}ms` }}
          onClick={() => scegli(FINALE)}
          disabled={loading}
        >
          <span
            className="materia__mago"
            aria-hidden="true"
            style={{
              width: px(MAGO_W),
              height: px(MAGO_H),
              backgroundSize: `${px(MAGO_W * MAGO.fotogrammi)} 100%`,
              '--fine': px(-MAGO_W * MAGO.fotogrammi),
              animationDuration: `${MAGO.fotogrammi / MAGO.fps}s`,
              animationTimingFunction: `steps(${MAGO.fotogrammi})`,
            }}
          />
          <span className="materia__testo-finale">
            <span className="materia__nome-finale">Modalità finale</span>
            <span className="materia__nota">Tutte le 8 materie mescolate</span>
          </span>
        </button>
      </div>
    </Scena>
  );
}
