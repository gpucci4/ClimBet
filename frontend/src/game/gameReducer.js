// Stati di gioco:
//   start → intro (tutorial) → question ⇄ feedback → tutorialDone → question ⇄ feedback → result
// La fase (calibration / playing / ended) arriva sempre dal backend; il client non la decide.
// "Tutorial" è il nome mostrato al giocatore per la fase di calibrazione.

export const initialState = {
  screen: 'start', // start | intro | question | feedback | tutorialDone | result
  loading: false,
  tutorialJustEnded: false, // l'ultima risposta ha chiuso la calibrazione
  error: null,
  session: null, // SessionState (openapi)
  question: null, // ServedQuestion
  lastAnswer: null, // { chosenOptionId, ...AnswerResult }
  result: null, // SessionResult
};

export function gameReducer(state, action) {
  switch (action.type) {
    case 'REQUEST':
      return { ...state, loading: true, error: null };

    case 'FAILED':
      return { ...state, loading: false, error: action.message };

    case 'SESSION_STARTED':
      return {
        ...initialState,
        session: action.session,
        // Se il backend riparte già in partita (es. calibrazione saltata) niente introduzione
        screen: action.session.phase === 'calibration' ? 'intro' : 'start',
      };

    case 'SHOW_TUTORIAL_DONE':
      return { ...state, screen: 'tutorialDone', tutorialJustEnded: false };

    case 'QUESTION_LOADED':
      return {
        ...state,
        loading: false,
        screen: 'question',
        question: action.question,
        lastAnswer: null,
        session: { ...state.session, phase: action.question.phase, balance: action.question.balance },
      };

    case 'ANSWER_RESULT':
      return {
        ...state,
        loading: false,
        screen: 'feedback',
        tutorialJustEnded: state.session.phase === 'calibration' && action.result.phase === 'playing',
        lastAnswer: { chosenOptionId: action.chosenOptionId, ...action.result },
        session: {
          ...state.session,
          phase: action.result.phase,
          balance: action.result.balance,
          questionsAnswered: state.session.questionsAnswered + 1,
        },
      };

    case 'RESULT_LOADED':
      return {
        ...state,
        loading: false,
        screen: 'result',
        question: null,
        result: action.result,
        session: { ...state.session, phase: 'ended' },
      };

    case 'RESET':
      return initialState;

    default:
      return state;
  }
}

// Testo della barra in alto, es. "Calibrazione 3/6" o "Domanda 12"
export function progressLabel(session) {
  if (!session) return '';
  if (session.phase === 'calibration') {
    return `Tutorial ${Math.min(session.questionsAnswered + 1, session.calibrationTotal)}/${session.calibrationTotal}`;
  }
  if (session.phase === 'playing') return `Domanda ${session.questionsAnswered + 1}`;
  return 'Partita finita';
}
