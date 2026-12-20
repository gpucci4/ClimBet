import { useEffect, useReducer, useRef, useState } from 'react';
import { api, useMock } from './api/client.js';
import { gameReducer, initialState, progressLabel } from './game/gameReducer.js';
import { resumeSession, savedSession } from './game/resume.js';
import StartScreen from './screens/StartScreen.jsx';
import QuestionScreen from './screens/QuestionScreen.jsx';
import FeedbackScreen from './screens/FeedbackScreen.jsx';
import ResultScreen from './screens/ResultScreen.jsx';
import TutorialIntroScreen from './screens/TutorialIntroScreen.jsx';
import TutorialDoneScreen from './screens/TutorialDoneScreen.jsx';

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, initialState);
  const { screen, session, question, lastAnswer, result, loading, error, tutorialJustEnded } = state;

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
        dispatch({ type: 'SESSION_STARTED', session: r.session });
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

  const start = (nickname) =>
    run(async () => {
      const s = await api.createSession(nickname || undefined);
      savedSession.save(s.sessionId);
      dispatch({ type: 'SESSION_STARTED', session: s });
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
    dispatch({ type: 'RESET' });
  };

  if (restoring) {
    return (
      <div className="restoring" role="status">
        Riprendo la partita…
      </div>
    );
  }

  // La schermata titolo occupa tutto lo schermo, senza barra in alto
  if (screen === 'start') return <StartScreen onStart={start} loading={loading} error={error} />;

  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">ClimBetter</span>
        {session && screen !== 'result' && (
          <>
            <span className={`phase phase--${session.phase}`}>{progressLabel(session)}</span>
            <span className="balance" aria-label="Saldo">
              {session.phase === 'calibration' ? '∞ fiche' : `${session.balance} pt`}
            </span>
          </>
        )}
      </header>

      <main className="main">
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}

        {screen === 'intro' && <TutorialIntroScreen session={session} onContinue={loadQuestion} loading={loading} />}

        {screen === 'tutorialDone' && (
          <TutorialDoneScreen session={session} onContinue={loadQuestion} loading={loading} />
        )}

        {screen === 'question' && (
          <QuestionScreen
            key={question.servedId}
            question={question}
            balance={session.balance}
            onSubmit={answer}
            loading={loading}
          />
        )}

        {screen === 'feedback' && (
          <FeedbackScreen question={question} answer={lastAnswer} onNext={next} onEnd={end} loading={loading} />
        )}

        {screen === 'result' && <ResultScreen result={result} onRestart={restart} />}
      </main>

      {useMock && <footer className="mock-badge">Dati finti (mock)</footer>}
    </div>
  );
}
