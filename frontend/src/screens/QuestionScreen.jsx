import { useContext, useEffect, useMemo, useRef, useState } from 'react';
import posizioni from '../assets/posizioni.json';
import Scena, { BottoneTesto, DialogoScena, NanoAnimato, TemaFinale, box, sfondo, sprite, spriteBox, spriteDelTema } from '../scena/Scena.jsx';
import TestoAdattato from '../scena/TestoAdattato.jsx';
import Clessidra from '../scena/Clessidra.jsx';
import Puntata from '../scena/Puntata.jsx';
import { minStake } from '../game/stakeRules.js';
import { explanationBox } from '../game/explanation.js';
import dimensioni from '../assets/sprite-dimensioni.json';
import { livelloPuntata, puntata, suona } from '../title/sfx.js';
import { vintoMolto } from '../game/vincita.js';
import { nomeMateria } from '../game/materie.js';

// Nel tutorial (fase calibration) non si punta: fiche infinite.
// Il contratto vuole comunque stake >= 1: si invia 1 e il backend non tocca il saldo (deciso).
const TUTORIAL_STAKE = 1;

// Perché la partita è finita (endReason del backend, vedi openapi EndReason)
const END_MESSAGES = {
  balance_zero: 'Hai finito le fiche: la partita è conclusa.',
  rating_converged: 'Abbiamo capito il tuo livello: la partita è conclusa.',
  timeout_inactivity: 'La partita è stata chiusa per inattività.',
};

const P02 = posizioni['02_tutorial_domanda'];
const P04 = posizioni['04_domanda_puntata'];
const BOTTONE = posizioni.sprite['02_04_bottone_rispondi_normale'];
const INDIETRO = posizioni.sprite['04_bottone_indietro_normale'];
// Riquadro scuro in basso (fiche infinite nella 02, puntata nella 04): dopo la risposta ci va l'esito
const PANNELLO_ESITO = [1630, 1340, 1920, 510];
// Cartellino "Si ritorna!": a sinistra, sotto "Termina partita" e sopra il cappello del nano (spazio libero in 02 e 04)
const RITORNO = [90, 480, 960, 170];

// Domanda con le risposte, nella grafica 02 (tutorial, senza puntata) o 04 (partita, con puntata e timer).
// Dopo la risposta resta sulla stessa schermata: risposte colorate, esito nel pannello in basso e "Avanti".
// answer = null mentre si risponde; dopo è lastAnswer ({ chosenOptionId, ...AnswerResult }).
export default function QuestionScreen({ question, answer, balance, onSubmit, onNext, onEnd, loading, error }) {
  const isTutorial = question.phase === 'calibration';
  const finale = useContext(TemaFinale);
  const schermata = isTutorial ? '02_tutorial_domanda' : '04_domanda_puntata';
  const P = isTutorial ? P02 : P04;
  const risposto = answer != null;

  const [optionId, setOptionId] = useState(null);
  const [chosenStake, setStake] = useState(minStake(balance));
  const stake = isTutorial ? TUTORIAL_STAKE : chosenStake;
  const shownAt = useRef(performance.now());
  const sent = useRef(false);

  // Puntata spostata (barra, tasti, scelte rapide): una fiche che fa "clac" a ogni passo da 100
  const cambiaPuntata = (v) => {
    if (v !== chosenStake) suona('fiche_tick');
    setStake(v);
  };

  // Vincita grande: pioggia di fiche e cascata al posto del suono della risposta giusta
  const vincitaGrande = Boolean(answer) && vintoMolto(answer, stake, isTutorial);

  // Suono dell'esito appena arriva la risposta (una volta sola, anche con StrictMode)
  const suonato = useRef(false);
  useEffect(() => {
    if (!answer || suonato.current) return;
    suonato.current = true;
    suona(vincitaGrande ? 'jackpot' : answer.correct ? 'giusta' : 'sbagliata');
  }, [answer, vincitaGrande]);

  const submit = async (chosen) => {
    if (sent.current) return;
    sent.current = true;
    const ok = await onSubmit({
      servedId: question.servedId,
      optionId: chosen,
      stake,
      responseTimeMs: Math.round(performance.now() - shownAt.current),
    });
    // Risposta rifiutata (es. puntata non valida, rete giù): si può correggere e riprovare
    if (!ok) sent.current = false;
  };

  // "Termina partita" chiede conferma con un riquadro nello stile del gioco (prima era window.confirm)
  const [chiedi, setChiedi] = useState(false);
  const termina = () => {
    suona('avanti');
    setChiedi(true);
  };

  const stato = (o) => {
    if (risposto) {
      if (o.optionId === answer.correctOptionId) return 'giusta';
      if (o.optionId === answer.chosenOptionId) return 'sbagliata';
      return 'normale';
    }
    return o.optionId === optionId ? 'selezionata' : 'normale';
  };
  const nomeRisposta = (i, s) => (isTutorial ? `02_risposta${i + 1}_${s}` : `04_risposta_${s}`);

  const ended = risposto && answer.phase === 'ended';
  let testoBottone;
  if (loading) testoBottone = risposto ? 'Carico…' : 'Invio…';
  else if (risposto) testoBottone = ended ? 'Vedi il risultato' : 'Avanti';
  else testoBottone = isTutorial ? 'Rispondi' : `Rispondi e punta ${stake}`;

  return (
    <Scena sfondo={sfondo(schermata)} error={error}>
      <NanoAnimato schermata={schermata} />

      {/* Termina partita: freccia della 04, messa anche sopra la picca della 02 (stessa posizione) */}
      <button
        type="button"
        className="scena-bottone scena-bottone--indietro"
        style={spriteBox('04_bottone_indietro_normale', INDIETRO.x, INDIETRO.y)}
        onClick={termina}
        disabled={loading}
        aria-label="Termina partita"
        title="Termina partita"
      >
        <img className="b-normale" src={sprite('04_bottone_indietro_normale')} alt="" draggable={false} />
        <img className="b-premuto" src={sprite('04_bottone_indietro_premuto')} alt="" draggable={false} />
      </button>
      <div className="indietro-etichetta" style={box([INDIETRO.x - 80, INDIETRO.y + 350, 364 + 160, 80])} aria-hidden="true">
        Termina partita
      </div>

      {!isTutorial && (
        <>
          <TestoAdattato rect={P04.categoria} max={50} min={28} className="domanda-categoria">
            {nomeMateria(question.category)}
          </TestoAdattato>
          <Clessidra
            key={question.servedId}
            timeLimitMs={question.timeLimitMs}
            running={!risposto}
            onExpire={() => submit(null)}
          />
        </>
      )}

      <TestoAdattato rect={P.testo_domanda} max={92} min={46} as="h1" className="domanda-testo">
        {question.text}
      </TestoAdattato>

      {/* Domanda già vista (ServedQuestion.repeated, avviso di Pucci del 28 dic): si dice che è un ritorno voluto */}
      {question.repeated === true && (
        <div className="domanda-ritorno" style={box(RITORNO)} role="note">
          <b>Si ritorna!</b>
          <span>L'avevi già vista: ora la sai?</span>
        </div>
      )}

      {/* Le opzioni arrivano già mescolate dal server: le mostriamo in quest'ordine */}
      <div role="radiogroup" aria-label="Risposte">
        {question.options.slice(0, 4).map((o, i) => {
          const s = stato(o);
          const pos = posizioni.sprite[`02_risposta${i + 1}_normale`];
          return (
            <button
              key={o.optionId}
              type="button"
              role="radio"
              aria-checked={optionId === o.optionId}
              className={`risposta risposta--${s}`}
              style={{
                ...spriteBox(nomeRisposta(i, 'normale'), pos.x, pos.y),
                backgroundImage: `url(${spriteDelTema(nomeRisposta(i, s), finale)})`,
                '--hover': `url(${spriteDelTema(nomeRisposta(i, 'hover'), finale)})`,
              }}
              onClick={() => {
                if (o.optionId !== optionId) suona('seleziona');
                setOptionId(o.optionId);
              }}
              disabled={loading || risposto}
            >
              <TestoAdattato max={60} min={34} className="risposta__testo">
                {o.text}
              </TestoAdattato>
              {(s === 'giusta' || s === 'sbagliata') && (
                <img
                  className="risposta__icona"
                  src={sprite(s === 'giusta' ? 'icona_spunta' : 'icona_croce')}
                  alt={s === 'giusta' ? 'risposta giusta' : 'risposta sbagliata'}
                />
              )}
            </button>
          );
        })}
      </div>

      {!isTutorial && !risposto && (
        <Puntata value={stake} balance={balance} onChange={cambiaPuntata} disabled={loading || sent.current} />
      )}

      {risposto && (
        <Esito answer={answer} options={question.options} isTutorial={isTutorial} ended={ended} grande={vincitaGrande} />
      )}
      {vincitaGrande && <PioggiaFiche />}

      <BottoneTesto
        pos={BOTTONE}
        onClick={
          risposto
            ? ended
              ? onEnd
              : onNext
            : () => {
                // in partita, invece del clic: le fiche puntate sul tavolo (più fiche e più rumore se punti di più)
                if (!isTutorial) puntata(livelloPuntata(stake, balance));
                submit(optionId);
              }
        }
        suono={risposto || isTutorial ? 'avanti' : null}
        disabled={loading || (!risposto && !optionId)}
        autoFocus={risposto}
      >
        {testoBottone}
      </BottoneTesto>

      {chiedi && (
        <DialogoScena
          titolo={isTutorial ? 'Uscire dal tutorial?' : 'Terminare la partita?'}
          si="Sì, termina"
          no="Continua a giocare"
          onSi={() => {
            setChiedi(false);
            onEnd();
          }}
          onNo={() => setChiedi(false)}
        >
          {isTutorial
            ? 'Il tutorial non è finito: se esci adesso la partita si chiude e vedi subito il risultato.'
            : 'La partita si chiude qui e vedi il tuo risultato. Il tempo intanto continua a scorrere.'}
        </DialogoScena>
      )}
    </Scena>
  );
}

// Esito della risposta, nel pannello scuro in basso (al posto di puntata / fiche infinite).
// Se il backend manda le spiegazioni (explanation, chosenWhy: logica di Nitti in game/explanation.js) il pannello
// diventa il riquadro "Perché?": esito su una riga e sotto il testo, che rimpicciolisce finché ci sta.
function Esito({ answer, options, isTutorial, ended, grande }) {
  const timedOut = answer.chosenOptionId === null;
  let titolo = grande ? 'Colpo grosso!' : answer.correct ? 'Giusto!' : 'Sbagliato';
  if (timedOut) titolo = 'Tempo scaduto!';
  const tono = answer.correct ? 'ok' : timedOut ? 'tempo' : 'ko';
  const perche = explanationBox(answer, options);
  const fine = ended && <p className="esito__nota">{END_MESSAGES[answer.endReason] ?? 'La partita è conclusa.'}</p>;

  const riga = isTutorial ? (
    <p className="esito__riga">Nel tutorial non si perde niente.</p>
  ) : (
    <p className="esito__riga">
      <strong className={answer.delta >= 0 ? 'piu' : 'meno'}>
        {answer.delta > 0 ? '+' : answer.delta < 0 ? '−' : ''}
        {Math.abs(answer.delta)} fiche
      </strong>{' '}
      · saldo {answer.balance}
    </p>
  );

  if (perche) {
    return (
      <div className={`esito esito--${tono} esito--perche`} style={box(PANNELLO_ESITO)} role="status">
        <div className="esito__testa">
          <p className="esito__titolo">{titolo}</p>
          {riga}
        </div>
        <TestoAdattato max={50} min={30} className="esito__spiegazione">
          <div>
            {perche.chosen?.why && (
              <p>
                <strong className="esito__etichetta">Hai scelto «{perche.chosen.text}»:</strong> {perche.chosen.why}
              </p>
            )}
            {perche.explanation && (
              <p>
                <strong className="esito__etichetta">
                  {perche.correct ? 'Perché?' : `Perché è giusta «${perche.correctText ?? 'quella in verde'}»?`}
                </strong>{' '}
                {perche.explanation}
              </p>
            )}
          </div>
        </TestoAdattato>
        {fine}
      </div>
    );
  }

  return (
    <div className={`esito esito--${tono}`} style={box(PANNELLO_ESITO)} role="status">
      <p className="esito__titolo">{titolo}</p>
      {riga}
      {!answer.correct && <p className="esito__nota">La risposta giusta è quella in verde.</p>}
      {fine}
    </div>
  );
}

// Pioggia di fiche (sprite effetto_fiche_*) sopra tutta la scena; parte una volta e non blocca i click
const COLORI_FICHE = ['rossa', 'blu', 'verde', 'nera'];
function PioggiaFiche() {
  const fiche = useMemo(
    () =>
      Array.from({ length: 90 }, (_, i) => {
        const nome = `effetto_fiche_${COLORI_FICHE[i % COLORI_FICHE.length]}`;
        const scala = 0.9 + Math.random() * 0.8;
        return {
          nome,
          x: Math.random() * 3840 - 80,
          lato: dimensioni[nome][0] * scala,
          ritardo: Math.random() * 1300,
          durata: 1300 + Math.random() * 1200,
          giri: `${Math.round(Math.random() * 720 - 360)}deg`,
          capriole: `${Math.round(360 + Math.random() * 1080)}deg`,
        };
      }),
    [],
  );
  return (
    <div className="pioggia" aria-hidden="true">
      {fiche.map((f, i) => (
        <img
          key={i}
          src={sprite(f.nome)}
          alt=""
          draggable={false}
          style={{
            left: `calc(${f.x} * var(--u))`,
            width: `calc(${f.lato} * var(--u))`,
            height: `calc(${f.lato} * var(--u))`,
            animationDelay: `${f.ritardo}ms`,
            animationDuration: `${f.durata}ms`,
            '--giri': f.giri,
            '--capriole': f.capriole,
          }}
        />
      ))}
    </div>
  );
}
