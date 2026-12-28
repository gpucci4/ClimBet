import { useEffect, useRef, useState } from 'react';
import './transizione.css';

const DURATA = 320; // ms per chiudere la tenda (e altrettanti per riaprirla, in CSS)

// Passaggio tra una schermata e l'altra: una tenda nera si chiude sulla vecchia schermata, si cambia schermata e la
// tenda si riapre. "chiave" dice quale schermata è (start, intro, domande, tutorialDone, result): se non cambia
// (es. da una domanda all'altra) non c'è passaggio e i figli si aggiornano subito.
export default function Transizione({ chiave, children }) {
  const [mostrata, setMostrata] = useState(chiave);
  const [chiusa, setChiusa] = useState(true); // all'apertura della pagina la prima schermata arriva dal nero
  const ultima = useRef(children); // l'ultima schermata disegnata, da tenere mentre la tenda si chiude

  if (chiave === mostrata) ultima.current = children;

  useEffect(() => {
    if (chiave === mostrata) {
      const raf = requestAnimationFrame(() => setChiusa(false));
      return () => cancelAnimationFrame(raf);
    }
    setChiusa(true);
    const t = setTimeout(() => setMostrata(chiave), DURATA + 60); // un attimo di nero pieno prima del cambio
    return () => clearTimeout(t);
  }, [chiave, mostrata]);

  return (
    <>
      {chiave === mostrata ? children : ultima.current}
      <div className={`tenda${chiusa ? ' tenda--chiusa' : ''}`} aria-hidden="true" />
    </>
  );
}
