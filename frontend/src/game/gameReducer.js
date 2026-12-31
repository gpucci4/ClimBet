// Stati di gioco:
//   start → scelta (materia) → intro (tutorial) → question ⇄ feedback → tutorialDone → question ⇄ feedback → result
// La fase (calibration / playing / ended) arriva sempre dal backend; il client non la decide.
// "Tutorial" è il nome mostrato al giocatore per la fase di calibrazione.

export const initialState = {
  screen: 'start', // start | scelta | intro | question | feedback | tutorialDone | result
  nickname: '', // scritto sul titolo, usato quando si sceglie la materia
  category: undefined, // materia della partita (game/materie.js); null = modalità finale, tutte le materie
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

    // Dal titolo alla scelta della materia: la partita si crea solo dopo la scelta
    case 'CHOOSE_SUBJECT':
      return { ...initialState, screen: 'scelta', nickname: action.nickname ?? '' };

    case 'SESSION_STARTED':
      return {
        ...initialState,
        session: action.session,
        category: action.category === undefined ? null : action.category,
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

// Durata del tutorial: la decide l'engine tra 5 e 8 domande (backend/src/game/rules.js).
// Se un giorno la sessione porta calibrationMin/calibrationMax (proposta di Nitti, 20 dic) si usano quelli.
export function tutorialRange(session) {
  return { min: session?.calibrationMin ?? 5, max: session?.calibrationMax ?? 8 };
}

// Testo della barra in alto, es. "Tutorial 3" o "Domanda 12".
// Niente totale nel tutorial: può chiudersi alla 5ª o allungarsi fino all'8ª.
export function progressLabel(session) {
  if (!session) return '';
  if (session.phase === 'calibration') return `Tutorial ${session.questionsAnswered + 1}`;
  if (session.phase === 'playing') return `Domanda ${session.questionsAnswered + 1}`;
  return 'Partita finita';
}
