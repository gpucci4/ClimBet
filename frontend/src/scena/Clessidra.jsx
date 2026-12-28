import { useEffect, useRef, useState } from 'react';
import posizioni from '../assets/posizioni.json';
import { box, sprite, spriteBox } from './Scena.jsx';

const P = posizioni['04_domanda_puntata'];
const POS = posizioni.sprite['04_clessidra_piena'];
export const SECONDI_URGENTI = 5;

// Conto alla rovescia della schermata 04: clessidra (piena → metà → vuota, rossa negli ultimi secondi) e
// secondi rimasti. Chiama onExpire una sola volta. Si ferma quando "running" diventa false (risposta data).
// Senza timer (timeLimitMs null, es. pressione bassa) mostra "∞".
export default function Clessidra({ timeLimitMs, running, onExpire }) {
  const [remaining, setRemaining] = useState(timeLimitMs);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    if (!timeLimitMs || !running) return undefined;
    const end = performance.now() + (remaining ?? timeLimitMs);
    let done = false;
    const tick = setInterval(() => {
      if (document.hidden) return;
      const left = Math.max(0, end - performance.now());
      setRemaining(left);
      if (left === 0 && !done) {
        done = true;
        clearInterval(tick);
        onExpireRef.current?.();
      }
    }, 100);
    return () => clearInterval(tick);
    // remaining è letto solo alla partenza: non deve far ripartire l'intervallo
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLimitMs, running]);

  if (!timeLimitMs) {
    return (
      <div className="clessidra-testo" style={box(P.timer_testo)} aria-label="Senza limite di tempo">
        ∞
      </div>
    );
  }

  const fraction = remaining / timeLimitMs;
  const secondi = Math.ceil(remaining / 1000);
  const urgente = secondi <= SECONDI_URGENTI;
  const stato = fraction > 2 / 3 ? 'piena' : fraction > 1 / 3 ? 'meta' : 'vuota';
  const nome = `04_clessidra_${stato}${urgente ? '_rossa' : ''}`;

  return (
    <>
      <img className="scena-sprite" src={sprite(nome)} alt="" draggable={false} style={spriteBox(nome, POS.x, POS.y)} />
      <div
        className={`clessidra-testo ${urgente ? 'clessidra-testo--urgente' : ''}`}
        style={box(P.timer_testo)}
        role="timer"
        aria-label={`${secondi} secondi rimasti`}
      >
        {secondi} s
      </div>
    </>
  );
}
