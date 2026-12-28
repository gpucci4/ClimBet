import { useRef, useState } from 'react';
import posizioni from '../assets/posizioni.json';
import { px, sprite, spriteBox, box } from './Scena.jsx';
import { clampStake, minStake, STAKE_STEP } from '../game/stakeRules.js';

const P = posizioni['04_domanda_puntata'];
const { x_da: X0, x_a: X1, y_centro: YC } = P.puntata_binario;
const BARRA = posizioni.sprite['04_puntata_barra_piena'];
const PALLINO = 112; // lato dello sprite del pallino, pixel 4K
const [VX, VY] = P.puntata_valore_allineato_a_destra;

const FICHE = [
  { nome: 'minimo', label: 'Minimo', valore: (b) => minStake(b) },
  { nome: '50', label: '50%', valore: (b) => clampStake(b * 0.5, b) },
  { nome: '75', label: '75%', valore: (b) => clampStake(b * 0.75, b) },
  { nome: 'tutto', label: 'Tutto', valore: (b) => b },
];

// Pannello "Quanto punti?" della schermata 04: binario con pallino trascinabile, valore "puntata / saldo" e
// le quattro fiche rapide. Multipli di 100, da 100 al saldo (stakeRules.js, come il backend).
// Da tastiera: frecce ±100, PagSu/PagGiù ±500, Home/Fine minimo/tutto.
export default function Puntata({ value, balance, onChange, disabled }) {
  const min = minStake(balance);
  const bloccata = disabled || min >= balance;
  const [trascina, setTrascina] = useState(false);
  const binario = useRef(null);

  const frazione = balance > min ? (value - min) / (balance - min) : 1;
  const x = X0 + frazione * (X1 - X0);

  const daPuntatore = (e) => {
    const r = binario.current.getBoundingClientRect();
    const f = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    onChange(clampStake(min + f * (balance - min), balance));
  };

  const tasti = (e) => {
    const passi = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 5, PageDown: -5 };
    if (e.key in passi) onChange(clampStake(value + passi[e.key] * STAKE_STEP, balance));
    else if (e.key === 'Home') onChange(min);
    else if (e.key === 'End') onChange(balance);
    else return;
    e.preventDefault();
  };

  const pallino = trascina ? '04_puntata_pallino_trascinato' : '04_puntata_pallino';

  return (
    <>
      <div className="puntata-valore" style={{ right: px(3840 - VX), top: px(VY - 50), height: px(100) }}>
        {value} / {balance}
      </div>

      {/* barra piena ritagliata fino al pallino */}
      <div
        className="puntata-barra"
        style={{
          ...box([BARRA.x, BARRA.y, Math.max(0, x - X0), 32]),
          backgroundImage: `url(${sprite('04_puntata_barra_piena')})`,
          backgroundSize: `${px(X1 - X0)} 100%`,
        }}
      />
      <img
        className="scena-sprite"
        src={sprite(pallino)}
        alt=""
        draggable={false}
        style={spriteBox(pallino, x - PALLINO / 2, YC - PALLINO / 2)}
      />

      <div
        ref={binario}
        className={`puntata-binario ${bloccata ? 'is-bloccata' : ''}`}
        style={box([X0 - PALLINO / 2, YC - 80, X1 - X0 + PALLINO, 160])}
        role="slider"
        tabIndex={bloccata ? -1 : 0}
        aria-label="Quanto punti?"
        aria-valuemin={min}
        aria-valuemax={balance}
        aria-valuenow={value}
        aria-disabled={bloccata}
        onKeyDown={bloccata ? undefined : tasti}
        onPointerDown={(e) => {
          if (bloccata) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          setTrascina(true);
          daPuntatore(e);
        }}
        onPointerMove={(e) => trascina && daPuntatore(e)}
        onPointerUp={() => setTrascina(false)}
        onPointerCancel={() => setTrascina(false)}
      />

      {FICHE.map((f, i) => {
        const v = f.valore(balance);
        const scelta = value === v;
        const [fx, fy] = P.puntata_bottoni_minimo_50_75_tutto[i];
        return (
          <button
            key={f.nome}
            type="button"
            className={`puntata-fiche ${scelta ? 'is-scelta' : ''}`}
            style={{
              ...spriteBox(`04_bottone_${f.nome}_hover`, fx, fy),
              '--hover': `url(${sprite(`04_bottone_${f.nome}_hover`)})`,
              '--scelta': `url(${sprite(`04_bottone_${f.nome}_selezionato`)})`,
            }}
            disabled={disabled}
            aria-pressed={scelta}
            aria-label={`Punta ${f.label === 'Tutto' ? 'tutto' : f.label}: ${v}`}
            onClick={() => onChange(v)}
          />
        );
      })}
    </>
  );
}
