import { useEffect, useReducer, useRef, useState } from 'react';
import { api, useMock } from './api/client.js';
import { gameReducer, initialState } from './game/gameReducer.js';
import { resumeSession, savedSession } from './game/resume.js';
import { createSessionForPlayer } from './game/player.js';
import { categoriaDellaPartita, savedCategory } from './game/materie.js';
import SceltaMateriaScreen from './screens/SceltaMateriaScreen.jsx';
import { TemaFinale } from './scena/Scena.jsx';
import StartScreen from './screens/StartScreen.jsx';
import QuestionScreen from './screens/QuestionScreen.jsx';
import ResultScreen from './screens/ResultScreen.jsx';
import TutorialIntroScreen from './screens/TutorialIntroScreen.jsx';
import TutorialDoneScreen from './screens/TutorialDoneScreen.jsx';
import Transizione from './scena/Transizione.jsx';
import { isMuted, playTrack, setMuted, startMusic } from './title/music.js';
import { levelOf } from './game/results.js';

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, initialState);
  const { screen, session, question, lastAnswer, result, loading, error, tutorialJustEnded, nickname, category } = state;

  // Se c'è una partita salvata, al caricamento della pagina si prova a riprenderla
  const [restoring, setRestoring] = useState(() => savedSession.get() !== null);
  const restoreStarted = useRef(false); // in sviluppo StrictMode esegue gli effetti due volte

  useEffect(() => {
    const sessionId = savedSession.get();
    if (!sessionId || restoreStarted.current) return;
    restoreStarted.current = true;
    resumeSession(api, sessionId)
      .then((r) => {
        if (!r) {
          savedSession.clear(); // la partita non esiste più: si riparte dal titolo
          return;
        }
        dispatch({ type: 'SESSION_STARTED', session: r.session, category: categoriaDellaPartita(r.session, savedCategory.get()) });
        if (r.result) dispatch({ type: 'RESULT_LOADED', result: r.result });
        else dispatch({ type: 'QUESTION_LOADED', question: r.question });
      })
      .catch(() => {
        // backend irraggiungibile: si resta sul titolo, il sessionId resta salvato per il prossimo tentativo
        dispatch({ type: 'FAILED', message: 'Non riesco a riprendere la partita in corso.' });
      })
      .finally(() => setRestoring(false));
  }, []);

  // Esegue una chiamata API mostrando il caricamento e gli eventuali errori.
  // Restituisce true se è andata bene, false se il backend (o la rete) ha dato errore.
  async function run(fn) {
    dispatch({ type: 'REQUEST' });
    try {
      await fn();
      return true;
    } catch (e) {
      dispatch({ type: 'FAILED', message: e.message || 'Errore di rete' });
      return false;
    }
  }

  const loadNextQuestion = async (sessionId) => {
    try {
      const q = await api.nextQuestion(sessionId);
      dispatch({ type: 'QUESTION_LOADED', question: q });
    } catch (e) {
      // Il backend ha già chiuso la partita (es. per inattività): si va direttamente al risultato
      if (e.code !== 'SESSION_ENDED') throw e;
      const r = await api.endSession(sessionId);
      dispatch({ type: 'RESULT_LOADED', result: r });
    }
  };

  // GIOCA sul titolo: prima si sceglie su cosa mettersi alla prova
  const start = (nick) => dispatch({ type: 'CHOOSE_SUBJECT', nickname: nick });

  // Materia scelta (null = modalità finale, tutte le materie): ora si crea la partita
  const choose = (scelta) =>
    run(async () => {
      const s = await createSessionForPlayer(api, nickname, scelta);
      savedSession.save(s.sessionId);
      savedCategory.save(scelta);
      dispatch({ type: 'SESSION_STARTED', session: s, category: categoriaDellaPartita(s, scelta) });
      // In calibrazione si passa prima dalla schermata del tutorial
      if (s.phase !== 'calibration') await loadNextQuestion(s.sessionId);
    });

  const answer = (payload) =>
    run(async () => {
      const r = await api.submitAnswer(session.sessionId, payload);
      dispatch({ type: 'ANSWER_RESULT', chosenOptionId: payload.optionId, result: r });
    });

  const loadQuestion = () => run(() => loadNextQuestion(session.sessionId));

  // Dopo l'ultima domanda del tutorial mostra prima l'avviso di fine tutorial
  const next = () => (tutorialJustEnded ? dispatch({ type: 'SHOW_TUTORIAL_DONE' }) : loadQuestion());

  const end = () =>
    run(async () => {
      const r = await api.endSession(session.sessionId);
      dispatch({ type: 'RESULT_LOADED', result: r });
    });

  const restart = () => {
    savedSession.clear();
    savedCategory.clear();
    dispatch({ type: 'RESET' });
  };

  // La musica parte al primo click o tasto (i browser non fanno partire l'audio da soli) e continua in tutte le
  // schermate: serve anche quando si riprende una partita senza passare dal titolo
  useEffect(() => {
    const avvia = () => startMusic();
    window.addEventListener('pointerdown', avvia, { once: true });
    window.addEventListener('keydown', avvia, { once: true });
    return () => {
      window.removeEventListener('pointerdown', avvia);
      window.removeEventListener('keydown', avvia);
    };
  }, []);

  // Canzone della schermata (spartiti in title/canzoni.js): tutorial tranquillo, partita movimentata, fine partita
  // più o meno trionfale secondo il livello
  const traccia = canzonePer(screen, question, result, category === null);
  useEffect(() => playTrack(traccia), [traccia]);

  if (restoring) {
    return (
      <div className="restoring" role="status">
        Riprendo la partita…
      </div>
    );
  }

  // Tutte le schermate sono grafiche a tutto schermo (il titolo animato, le altre con gli sfondi 4K in public/assets/)
  let schermata;
  if (screen === 'start') {
    schermata = <StartScreen onStart={start} loading={loading} error={error} />;
  } else if (screen === 'scelta') {
    schermata = <SceltaMateriaScreen onChoose={choose} onBack={restart} loading={loading} error={error} />;
  } else if (screen === 'result') {
    schermata = <ResultScreen result={result} onRestart={restart} />;
  } else if (screen === 'intro' || screen === 'tutorialDone') {
    const Schermata = screen === 'intro' ? TutorialIntroScreen : TutorialDoneScreen;
    schermata = <Schermata session={session} onContinue={loadQuestion} loading={loading} error={error} />;
  } else {
    // Domanda ed esito sono la stessa schermata (02 nel tutorial, 04 in partita): la key la tiene in vita
    // tra la risposta e "Avanti", così restano la scelta e la puntata
    schermata = (
      <QuestionScreen
        key={question.servedId}
        question={question}
        answer={screen === 'feedback' ? lastAnswer : null}
        balance={session.balance}
        onSubmit={answer}
        onNext={next}
        onEnd={end}
        loading={loading}
        error={error}
      />
    );
  }
  // Domanda ed esito, e una domanda dopo l'altra, sono la stessa schermata: lì niente tenda nera
  const chiave = screen === 'question' || screen === 'feedback' ? 'domande' : screen;
  return (
    <>
      {/* Modalità finale: grafica scura e nano malvagio in tutte le schermate della partita */}
      <TemaFinale.Provider value={category === null && screen !== 'start' && screen !== 'scelta'}>
        <Transizione chiave={chiave}>{schermata}</Transizione>
      </TemaFinale.Provider>
      {screen !== 'start' && <TastoMusica />}
      {useMock && <footer className="mock-badge">Dati finti (mock)</footer>}
    </>
  );
}

const FINE_PER_LIVELLO = { Principiante: 'fine_basso', Intermedio: 'fine_medio', Avanzato: 'fine_alto' };

// finale: modalità finale (grafica scura): tutorial "incubo" (cattiva e lenta), partita "assalto" (cattiva e veloce)
function canzonePer(screen, question, result, finale) {
  if (screen === 'start') return 'titolo';
  if (screen === 'scelta') return 'preparazione';
  if (screen === 'intro') return finale ? 'incubo' : 'preparazione'; // 01
  if (screen === 'tutorialDone') return finale ? 'assalto' : 'partita'; // 03
  if (screen === 'result') {
    if (result?.rated === false || result?.rating == null) return 'fine_basso'; // uscito nel tutorial: niente livello
    const livello = FINE_PER_LIVELLO[result?.level] ? result.level : levelOf(result?.rating ?? 0);
    return FINE_PER_LIVELLO[livello]; // 05
  }
  if (question?.phase === 'calibration') return finale ? 'incubo' : 'preparazione'; // 02
  return finale ? 'assalto' : 'partita'; // 04
}

// Musica on/off nelle schermate di gioco (il titolo ha il suo pulsante); la scelta resta salvata nel browser
function TastoMusica() {
  const [muta, setMuta] = useState(isMuted());
  const cambia = () => {
    startMusic(); // se non era ancora partita (es. partita ripresa), parte ora
    setMuted(!muta);
    setMuta(!muta);
  };
  return (
    <button
      type="button"
      className="tasto-musica"
      onClick={cambia}
      aria-label={muta ? 'Attiva musica ed effetti' : 'Disattiva musica ed effetti'}
      title="Audio on/off"
    >
      {muta ? '×' : '♪'}
    </button>
  );
}
