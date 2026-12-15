import { useEffect, useRef, useState } from 'react';

// Conto alla rovescia. Chiama onExpire una sola volta quando arriva a zero.
// Il componente va montato con key={servedId} così riparte da capo a ogni domanda.
export default function Timer({ timeLimitMs, onExpire }) {
  const [remaining, setRemaining] = useState(timeLimitMs);
  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    const start = performance.now();
    let done = false;
    const tick = setInterval(() => {
      const left = Math.max(0, timeLimitMs - (performance.now() - start));
      setRemaining(left);
      if (left === 0 && !done) {
        done = true;
        clearInterval(tick);
        onExpireRef.current();
      }
    }, 100);
    return () => clearInterval(tick);
  }, [timeLimitMs]);

  const fraction = remaining / timeLimitMs;
  const urgent = fraction < 0.25;

  return (
    <div className={`timer ${urgent ? 'timer--urgent' : ''}`} role="timer" aria-live="off">
      <div className="timer__bar" style={{ transform: `scaleX(${fraction})` }} />
      <span className="timer__label">{Math.ceil(remaining / 1000)} s</span>
    </div>
  );
}
