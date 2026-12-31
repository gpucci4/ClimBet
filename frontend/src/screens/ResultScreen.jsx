import { useContext, useEffect, useMemo, useState } from 'react';
import posizioni from '../assets/posizioni.json';
import dimensioni from '../assets/sprite-dimensioni.json';
import Scena, { BottoneSprite, BottoneTesto, NanoAnimato, TemaFinale, box, px, sfondo, sprite, spriteBox } from '../scena/Scena.jsx';
import { nomeMateria } from '../game/materie.js';
import TestoAdattato from '../scena/TestoAdattato.jsx';

// Perché la partita è finita (endReason in SessionResult): frase breve prima di "Sei sopra al …"
const END_REASONS = {
  rating_converged: 'Livello stabilito!',
  balance_zero: 'Fiche finite!',
  player_quit: 'Partita terminata.',
  timeout_inactivity: 'Partita chiusa per inattività.',
};

// strength di SessionResult.categories → etichetta (avviso di Pucci del 20 dic)
const STRENGTH = {
  strong: 'Punto forte',
  average: 'Nella media',
  weak: 'Da rinforzare',
  few_answers: 'Poche domande',
};

const P = posizioni['05_fine_partita'];
const G = P.grafico;
const [GX, GY, GW, GH] = G.area;
const R_MIN = 300;
const R_MAX = 1700;
// x(rating) in pixel 4K, dalla nota di posizioni.json (fuori scala si ferma ai bordi)
const xRating = (r) => G.x_di_300 + ((Math.min(R_MAX, Math.max(R_MIN, r)) - R_MIN) / (R_MAX - R_MIN)) * (G.x_di_1700 - G.x_di_300);
const HOME = posizioni.sprite['05_bottone_home_normale'];
const TU = '05_indicatore_tu';
const [TU_W, TU_H] = dimensioni[TU];

// Livello leggibile se il backend non lo manda (stesse soglie di levelLabel del backend: 900 e 1100)
const livello = (r) => (r < 900 ? 'Principiante' : r < 1100 ? 'Intermedio' : 'Avanzato');

// Tempi dell'animazione d'ingresso (ms)
const T = { carte: 400, conta: 1300, frase: 2700, curva: 3100, tu: 4700, festa: 5200 };

// Schermata finale (grafica 05): livello, rating, % giuste, domande; campana degli altri giocatori disegnata sui
// dati veri (population) con "Tu"; "Le tue materie" (categories) in un riquadro a parte; "Home" torna al titolo.
//
// Partita chiusa prima della fine del tutorial (rated: false, avviso di Pucci del 28 dic): niente livello, rating,
// percentuale e "Tu"; la campana degli altri resta e si invita a rigiocare.
export default function ResultScreen({ result, onRestart }) {
  const { population } = result;
  const valutata = result.rated !== false && Number.isFinite(result.rating);
  const rating = valutata ? Math.round(result.rating) : 0;
  // "Le tue materie" solo nella modalità finale (tutte le materie): con una materia sola non serve
  const finale = useContext(TemaFinale);
  const categorie = valutata && finale ? (result.categories ?? []) : [];
  const [materie, setMaterie] = useState(false);
  const ratingMostrato = useConta(rating, T.conta, 1300);
  const carte = [
    ['livello', valutata ? (result.level ?? livello(rating)) : '—', 'Livello'],
    ['rating', valutata ? ratingMostrato : '—', 'Rating'],
    // Il tutorial non fa punteggio: se la partita è finita lì niente percentuale di risposte giuste
    ['risposte_giuste', valutata ? `${Math.round(result.accuracy * 100)}%` : '—', 'Risposte giuste'],
    ['domande', result.questionsAnswered, 'Domande'],
  ];
  const larghezze = { livello: 440, rating: 260, risposte_giuste: 380, domande: 260 };
  const [FX, FY] = P.frase_centro;
  const xTu = xRating(rating);

  return (
    <Scena sfondo={sfondo('05_fine_partita')}>
      <NanoAnimato schermata="05_fine_partita" />

      {carte.map(([chiave, valore, etichetta], i) => {
        const [x, y] = P.carte_valori_x_sinistra_y_centro[chiave];
        return (
          <TestoAdattato
            key={chiave}
            rect={[x, y - 50, larghezze[chiave], 100]}
            max={P.altezza_testo_valori_px}
            min={40}
            className="carta-valore"
          >
            <span className="entra" style={{ animationDelay: `${T.carte + i * 250}ms` }} aria-label={`${etichetta}: ${valore === '—' ? 'non calcolato' : chiave === 'rating' ? rating : valore}`}>
              {valore}
            </span>
          </TestoAdattato>
        );
      })}

      <div className="risultato-frase entra" style={{ left: px(FX - 1300), top: px(FY - 55), width: px(2600), height: px(110), animationDelay: `${T.frase}ms` }}>
        <span>
          {END_REASONS[result.endReason] && <span className="risultato-motivo">{END_REASONS[result.endReason]} </span>}
          {valutata && Number.isFinite(population.percentile) ? (
            <>
              Sei sopra al <strong>{Math.round(population.percentile)}%</strong> dei giocatori.
            </>
          ) : (
            <>
              Finisci il <strong>tutorial</strong> per scoprire il tuo livello!
            </>
          )}
        </span>
      </div>

      <Campana mean={population.mean} stdDev={population.stdDev} rossa={finale} />
      {valutata && (
      <img
        className="scena-sprite risultato-tu"
        src={sprite(TU)}
        alt=""
        draggable={false}
        style={{ ...spriteBox(TU, xTu - TU_W / 2, G.asse_y - TU_H), animationDelay: `${T.tu}ms` }}
      />
      )}

      {valutata && result.endReason !== 'player_quit' && <Festa />}
      {materie && <Materie categorie={categorie} />}

      {!valutata && (
        <BottoneTesto pos={{ x: 1990, y: 1806 }} onClick={onRestart}>
          Gioca ancora
        </BottoneTesto>
      )}
      {categorie.length > 0 && (
        <BottoneTesto pos={{ x: 1990, y: 1806 }} onClick={() => setMaterie(!materie)}>
          {materie ? 'Torna al grafico' : 'Le tue materie'}
        </BottoneTesto>
      )}
      <BottoneSprite nome="05_bottone_home" pos={HOME} label="Home: nuova partita" onClick={onRestart} />
    </Scena>
  );
}

// Numero che sale da 0 al valore (il rating "che conta"), con partenza ritardata
function useConta(valore, ritardo, durata) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setV(valore);
      return undefined;
    }
    let raf;
    const t = setTimeout(() => {
      const t0 = performance.now();
      const passo = (ora) => {
        const p = Math.min(1, (ora - t0) / durata);
        setV(Math.round((valore * (1 - (1 - p) ** 3)) / 10) * 10);
        if (p < 1) raf = requestAnimationFrame(passo);
        else setV(valore);
      };
      raf = requestAnimationFrame(passo);
    }, ritardo);
    return () => {
      clearTimeout(t);
      cancelAnimationFrame(raf);
    };
  }, [valore, ritardo, durata]);
  return v;
}

// Campana degli altri giocatori (normale con media e deviazione standard di population), nel riquadro del grafico.
// Si disegna da sinistra a destra con lo stesso stile azzurro luminoso della demo.
// Nella modalità finale (grafica scura) la campana è rossa.
const COLORI_CAMPANA = {
  blu: { area: '#3c8cff', luce: '#1e6eff', linea: '#c8dcff' },
  rossa: { area: '#ff4a2a', luce: '#ff2a10', linea: '#ffd0c0' },
};
function Campana({ mean, stdDev, rossa = false }) {
  const colori = rossa ? COLORI_CAMPANA.rossa : COLORI_CAMPANA.blu;
  const { linea, area } = useMemo(() => {
    const base = G.asse_y - GY - 6; // un filo sopra l'asse
    const altezza = base - 70;
    const punti = [];
    for (let r = R_MIN; r <= R_MAX; r += 10) {
      const h = Math.exp(-((r - mean) ** 2) / (2 * stdDev ** 2));
      punti.push([xRating(r) - GX, base - h * altezza]);
    }
    const d = punti.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    const ultimo = punti[punti.length - 1][0];
    return { linea: d, area: `${d} L${ultimo} ${base} L${punti[0][0]} ${base} Z` };
  }, [mean, stdDev]);

  return (
    <svg className="campana" style={box(G.area)} viewBox={`0 0 ${GW} ${GH}`} aria-hidden="true">
      <defs>
        <linearGradient id="campana-area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={colori.area} stopOpacity="0.35" />
          <stop offset="1" stopColor={colori.area} stopOpacity="0" />
        </linearGradient>
        <filter id="campana-luce" x="-5%" y="-20%" width="110%" height="140%">
          <feGaussianBlur stdDeviation="8" />
        </filter>
      </defs>
      <path className="campana-area" d={area} fill="url(#campana-area)" style={{ animationDelay: `${T.curva + 900}ms` }} />
      <path className="campana-linea" d={linea} pathLength="1" stroke={colori.luce} strokeWidth="14" filter="url(#campana-luce)" style={{ animationDelay: `${T.curva}ms` }} />
      <path className="campana-linea" d={linea} pathLength="1" stroke={colori.linea} strokeWidth="6" style={{ animationDelay: `${T.curva}ms` }} />
    </svg>
  );
}

// "Le tue materie": una riga per materia con un'etichetta (non il numero del rating) e la legenda
function Materie({ categorie }) {
  return (
    <section className="materie" style={box([1200, 1010, 1910, 770])} aria-label="Le tue materie">
      <h2>Le tue materie</h2>
      <ul>
        {categorie.map((c) => (
          <li key={c.category}>
            <span className="materie__nome">
              {nomeMateria(c.category)} <span className="materie__n">· {c.answers} {c.answers === 1 ? 'domanda' : 'domande'}</span>
            </span>
            <span className={`materie__pill materie__pill--${c.strength}`}>{STRENGTH[c.strength] ?? c.strength}</span>
          </li>
        ))}
      </ul>
      <p className="materie__legenda">
        <b>Punto forte</b>: vai meglio del tuo livello generale · <b>Nella media</b>: in linea col tuo livello ·{' '}
        <b>Da rinforzare</b>: ti conviene ripassare · <b>Poche domande</b>: troppo poche per giudicare
      </p>
    </section>
  );
}

// Coriandoli che cadono dopo che compare "Tu" (sprite effetto_coriandolo_*), fermi con "riduci movimento"
const COLORI = ['oro', 'rosso', 'blu', 'verde', 'bianco'];
function Festa() {
  const pezzi = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => {
        const nome = `effetto_coriandolo_${COLORI[i % COLORI.length]}_${(i % 3) + 1}`;
        const [w, h] = dimensioni[nome];
        return {
          nome,
          w: w * 2,
          h: h * 2,
          x: Math.round(Math.random() * 3800),
          ritardo: T.festa + Math.round(Math.random() * 1800),
          durata: 2600 + Math.round(Math.random() * 2200),
          giri: (Math.random() < 0.5 ? -1 : 1) * (360 + Math.round(Math.random() * 720)),
        };
      }),
    [],
  );
  return (
    <div className="festa" aria-hidden="true">
      {pezzi.map((p, i) => (
        <img
          key={i}
          src={sprite(p.nome)}
          alt=""
          draggable={false}
          style={{
            left: px(p.x),
            width: px(p.w),
            height: px(p.h),
            animationDelay: `${p.ritardo}ms`,
            animationDuration: `${p.durata}ms`,
            '--giri': `${p.giri}deg`,
          }}
        />
      ))}
    </div>
  );
}
