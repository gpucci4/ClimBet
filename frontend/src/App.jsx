import { useReducer } from 'react';
import { api, useMock } from './api/client.js';
import { gameReducer, initialState, progressLabel } from './game/gameReducer.js';
import StartScreen from './screens/StartScreen.jsx';
import QuestionScreen from './screens/QuestionScreen.jsx';
import FeedbackScreen from './screens/FeedbackScreen.jsx';
import ResultScreen from './screens/ResultScreen.jsx';

export default function App() {
  const [state, dispatch] = useReducer(gameReducer, initialState);
  const { screen, session, question, lastAnswer, result, loading, error } = state;

  // Esegue una chiamata API mostrando il caricamento e gli eventuali errori
  async function run(fn) {
    dispatch({ type: 'REQUEST' });
    try {
      await fn();
    } catch (e) {
      dispatch({ type: 'FAILED', message: e.message || 'Errore di rete' });
    }
  }

  const loadNextQuestion = (sessionId) =>
    api.nextQuestion(sessionId).then((q) => dispatch({ type: 'QUESTION_LOADED', question: q }));

  const start = (nickname) =>
    run(async () => {
      const s = await api.createSession(nickname || undefined);
      dispatch({ type: 'SESSION_STARTED', session: s });
      await loadNextQuestion(s.sessionId);
    });

  const answer = (payload) =>
    run(async () => {
      const r = await api.submitAnswer(session.sessionId, payload);
      dispatch({ type: 'ANSWER_RESULT', chosenOptionId: payload.optionId, result: r });
    });

  const next = () => run(() => loadNextQuestion(session.sessionId));

  const end = () =>
    run(async () => {
      const r = await api.endSession(session.sessionId);
      dispatch({ type: 'RESULT_LOADED', result: r });
    });

  return (
    <div className="app">
      <header className="topbar">
        <span className="brand">ClimBetter</span>
        {session && screen !== 'result' && (
          <>
            <span className={`phase phase--${session.phase}`}>{progressLabel(session)}</span>
            <span className="balance" aria-label="Saldo">{session.balance} pt</span>
          </>
        )}
      </header>

      <main className="main">
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}

        {screen === 'start' && <StartScreen onStart={start} loading={loading} />}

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

        {screen === 'result' && <ResultScreen result={result} onRestart={() => dispatch({ type: 'RESET' })} />}
      </main>

      {useMock && <footer className="mock-badge">Dati finti (mock)</footer>}
    </div>
  );
}
