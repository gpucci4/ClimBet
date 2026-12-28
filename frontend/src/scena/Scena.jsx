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
export const sfondo = (nome) => `${ASSET}/sfondi/${nome}.webp`;
export const sprite = (nome) => `${ASSET}/sprite/${nome}.webp`;

// posizione (angolo in alto a sinistra) e misura naturale di uno sprite, in pixel 4K
export const spriteBox = (nome, x, y) => box([x, y, ...dimensioni[nome]]);

// Scena a tutto schermo: mantiene il 16:9 e riempie i bordi con lo sfondo sfocato.
export default function Scena({ sfondo: bg, error, children }) {
  return (
    <div className="scena-screen" style={{ '--bg': `url(${bg})` }}>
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
export function BottoneSprite({ nome, pos, label, onClick, disabled, autoFocus }) {
  return (
    <button
      type="button"
      className="scena-bottone"
      style={spriteBox(`${nome}_normale`, pos.x, pos.y)}
      onClick={onClick}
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
  const s = N.schermate[schermata];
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
export function BottoneTesto({ pos, children, onClick, disabled, autoFocus, label }) {
  return (
    <button
      type="button"
      className="scena-bottone scena-bottone--testo"
      style={spriteBox('02_04_bottone_vuoto_normale', pos.x, pos.y)}
      onClick={onClick}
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
