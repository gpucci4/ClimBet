import { useLayoutEffect, useRef } from 'react';
import { box } from './Scena.jsx';

// Testo dentro un riquadro fisso della scena (pixel 4K): parte da "max" e rimpicciolisce il carattere
// finché il testo non ci sta, fino a "min". Serve per domande e risposte, che hanno lunghezze molto diverse.
export default function TestoAdattato({ rect, max, min = Math.round(max * 0.55), className = '', children, as: Tag = 'div' }) {
  const ref = useRef(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const fit = () => {
      let size = max;
      el.style.setProperty('--fs', size);
      while (size > min && (el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1)) {
        size -= 2;
        el.style.setProperty('--fs', size);
      }
    };
    fit();
    // la scena cambia scala con la finestra, ma le proporzioni restano: basta ricalcolare quando cambia il testo
    // o quando arrivano i font (prima del caricamento le misure sono diverse)
    document.fonts?.ready.then(fit);
    return undefined;
  }, [children, max, min]);

  return (
    <Tag ref={ref} className={`testo-adattato ${className}`} style={{ ...(rect ? box(rect) : null), '--fs': max }}>
      {children}
    </Tag>
  );
}
