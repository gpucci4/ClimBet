import { createContext, useContext, useEffect } from 'react';
import { suona } from '../title/sfx.js';
import posizioni from '../assets/posizioni.json';
import dimensioni from '../assets/sprite-dimensioni.json';
import './scena.css';

// Le schermate grafiche sono disegnate in 4K (3840×2160): tutte le coordinate di posizioni.json sono in quei
// pixel. La scena le scala alla finestra con l'unità CSS --u (1u = 1 pixel 4K).
export const [W4K, H4K] = posizioni.risoluzione;

export const px = (v) => `calc(${v} * var(--u))`;

// [x, y, larghezza, altezza] in pixel 4K → stile CSS posizionato
export const box = ([x, y, w, h]) => ({ left: px(x), top: px(y), width: px(w), height: px(h) });

const ASSET = '/assets';

// Modalità finale (il nono riquadro della scelta della materia): tutte le materie mescolate, con la grafica scura
// "casinò malvagio" (public/assets/sfondi_hard/, stesse coordinate) e il nano malvagio "mago_pensa" nelle schermate
// indicate in posizioni.json → modalita_hard. App la attiva con <TemaFinale.Provider value={true}>: le schermate non
// devono sapere niente.
export const TemaFinale = createContext(false);
const HARD = posizioni.modalita_hard;
export const sfondo = (nome) => `${ASSET}/sfondi/${nome}.webp`;
export const sprite = (nome) => `${ASSET}/sprite/${nome}.webp`;
// Nella modalità finale le barre delle risposte (normale, hover, selezionata) sono ricolorate in rosso scuro
// (public/assets/sprite_hard/); giusta e sbagliata restano verde e rossa
const SPRITE_SCURI = /^0[24]_risposta\d?_(normale|hover|selezionata)$/;
export const spriteDelTema = (nome, finale) => (finale && SPRITE_SCURI.test(nome) ? `${ASSET}/sprite_hard/${nome}.webp` : sprite(nome));

// posizione (angolo in alto a sinistra) e misura naturale di uno sprite, in pixel 4K
export const spriteBox = (nome, x, y) => box([x, y, ...dimensioni[nome]]);

// Scena a tutto schermo: mantiene il 16:9 e riempie i bordi con lo sfondo sfocato.
export default function Scena({ sfondo: normale, error, children }) {
  const finale = useContext(TemaFinale);
  const bg = finale ? normale.replace(`${ASSET}/sfondi/`, `${ASSET}/${HARD.sfondi}/`) : normale;
  return (
    <div className={`scena-screen${finale ? ' scena-screen--finale' : ''}`} style={{ '--bg': `url(${bg})` }}>
      <div className="scena-backdrop" aria-hidden="true" />
      <div className="scena-frame">
        <div className="scena">
          {children}
          {error && (
            <div className="scena-error" role="alert">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// Parte dello sfondo che sta DAVANTI ai personaggi (es. ringhiera e fiche): si ridisegna lo stesso sfondo
// ritagliato con un poligono in pixel 4K, così il nano resta dietro anche se lo si sposta.
export function PrimoPiano({ poligono }) {
  const punti = poligono.map(([x, y]) => `${(x / W4K) * 100}% ${(y / H4K) * 100}%`).join(', ');
  return <div className="scena-primo-piano" style={{ clipPath: `polygon(${punti})` }} aria-hidden="true" />;
}

// Nano fermo (vecchi sprite a mezzo busto): sostituito da <NanoAnimato>, resta per eventuali schermate non ancora aggiornate.
// Posizione base da posizioni.json ("sprite"), più uno spostamento facoltativo in pixel 4K.
export function Nano({ nome, dx = 0, dy = 0 }) {
  const p = posizioni.sprite[nome];
  return (
    <img
      className="scena-sprite"
      src={sprite(nome)}
      alt=""
      draggable={false}
      style={spriteBox(nome, p.x + dx, p.y + dy)}
    />
  );
}

// Pulsante disegnato: tre immagini (normale, premuto, disattivato) nella stessa posizione.
// suono: effetto al click (sfx.js), null per nessuno
export function BottoneSprite({ nome, pos, label, onClick, disabled, autoFocus, suono = 'avanti' }) {
  return (
    <button
      type="button"
      className="scena-bottone"
      style={spriteBox(`${nome}_normale`, pos.x, pos.y)}
      onClick={(e) => {
        if (suono) suona(suono);
        onClick?.(e);
      }}
      disabled={disabled}
      autoFocus={autoFocus}
      aria-label={label}
    >
      <img className="b-normale" src={sprite(`${nome}_normale`)} alt="" draggable={false} />
      <img className="b-premuto" src={sprite(`${nome}_premuto`)} alt="" draggable={false} />
      <img className="b-disattivato" src={sprite(`${nome}_disattivato`)} alt="" draggable={false} />
    </button>
  );
}

// Nano animato: foglio di fotogrammi in pixel art (public/assets/nani/<animazione>.png) ingrandito di "scala"
// volte senza sfumare i pixel. Animazione e posizione per ogni schermata in posizioni.json → nani_animati.
export function NanoAnimato({ schermata, animazione, dx = 0, dy = 0 }) {
  const N = posizioni.nani_animati;
  const finale = useContext(TemaFinale);
  // nella modalità finale alcune schermate hanno il nano malvagio (stessa posizione del nano verde)
  const s = (finale && HARD.nani[schermata]) || N.schermate[schermata];
  if (finale && HARD.nani[schermata]) animazione = HARD.nani[schermata].animazione;
  const nome = animazione ?? s.animazione;
  const a = N.animazioni[nome];
  const [fw, fh] = a.fotogramma.map((v) => v * N.scala);
  return (
    <div
      className="scena-nano"
      aria-hidden="true"
      style={{
        ...box([s.x + dx, s.y + dy, fw, fh]),
        backgroundImage: `url(${ASSET}/nani/${nome}.png)`,
        backgroundSize: `${px(fw * a.fotogrammi)} 100%`,
        '--fine': px(-fw * a.fotogrammi),
        animation: `scena-nano ${a.fotogrammi / a.fps}s steps(${a.fotogrammi}) infinite`,
      }}
    />
  );
}

// Pulsante giallo senza scritta (02_04_bottone_vuoto_*): il testo lo scrive il gioco, es. "Rispondi e punta 300".
export function BottoneTesto({ pos, children, onClick, disabled, autoFocus, label, suono = 'avanti' }) {
  return (
    <button
      type="button"
      className="scena-bottone scena-bottone--testo"
      style={spriteBox('02_04_bottone_vuoto_normale', pos.x, pos.y)}
      onClick={(e) => {
        if (suono) suona(suono);
        onClick?.(e);
      }}
      disabled={disabled}
      autoFocus={autoFocus}
      aria-label={label}
    >
      <img className="b-normale" src={sprite('02_04_bottone_vuoto_normale')} alt="" draggable={false} />
      <img className="b-premuto" src={sprite('02_04_bottone_vuoto_premuto')} alt="" draggable={false} />
      <img className="b-disattivato" src={sprite('02_04_bottone_vuoto_disattivato')} alt="" draggable={false} />
      <span className="scena-bottone__testo">{children}</span>
    </button>
  );
}

// Riquadro di conferma dentro la scena (al posto di window.confirm): velo scuro, pannello con bordo oro e due
// pulsanti gialli. Il pulsante "no" ha il fuoco, così Invio per sbaglio non chiude la partita; Esc = no.
const DIALOGO = [820, 620, 2200, 880];
export function DialogoScena({ titolo, children, si, no, onSi, onNo }) {
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onNo();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onNo]);
  const [x, y, w, h] = DIALOGO;
  const yBottoni = y + h - 192 - 80;
  return (
    <div className="dialogo-velo" role="alertdialog" aria-modal="true" aria-labelledby="dialogo-titolo" aria-describedby="dialogo-testo">
      <div className="dialogo" style={box(DIALOGO)}>
        <h2 id="dialogo-titolo">{titolo}</h2>
        <p id="dialogo-testo">{children}</p>
      </div>
      <BottoneTesto pos={{ x: x + 80, y: yBottoni }} onClick={onSi}>
        {si}
      </BottoneTesto>
      <BottoneTesto pos={{ x: x + w - 80 - 960, y: yBottoni }} onClick={onNo} autoFocus>
        {no}
      </BottoneTesto>
    </div>
  );
}
