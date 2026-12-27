import { explanationBox } from '../game/explanation.js';

// Perché la partita è finita (endReason del backend, vedi openapi EndReason)
const END_MESSAGES = {
  balance_zero: 'Hai finito le fiche: la partita è conclusa.',
  rating_converged: 'Abbiamo capito il tuo livello: la partita è conclusa.',
  timeout_inactivity: 'La partita è stata chiusa per inattività.',
};

export default function FeedbackScreen({ question, answer, onNext, onEnd, loading }) {
  const isTutorial = question.phase === 'calibration'; // nel tutorial non si vince né si perde
  const timedOut = answer.chosenOptionId === null;
  const ended = answer.phase === 'ended';

  let headline = answer.correct ? 'Giusto!' : 'Sbagliato';
  if (timedOut) headline = 'Tempo scaduto';

  return (
    <div className="card stack">
      <div className={`verdict ${answer.correct ? 'verdict--ok' : 'verdict--ko'}`}>
        <strong>{headline}</strong>
        {!isTutorial && (
          <span className="verdict__delta">
            {answer.delta > 0 ? '+' : ''}
            {answer.delta} punti
          </span>
        )}
      </div>

      <h2 className="question">{question.text}</h2>

      <div className="options">
        {question.options.map((o) => {
          let cls = 'option option--static';
          if (o.optionId === answer.correctOptionId) cls += ' option--correct';
          else if (o.optionId === answer.chosenOptionId) cls += ' option--wrong';
          return (
            <div key={o.optionId} className={cls}>
              {o.text}
            </div>
          );
        })}
      </div>

      <WhyBox box={explanationBox(answer, question.options)} />

      {ended && <p className="muted">{END_MESSAGES[answer.endReason] ?? 'La partita è conclusa.'}</p>}

      <div className="row">
        {!ended && (
          <button className="btn btn--primary" type="button" onClick={onNext} disabled={loading} autoFocus>
            {loading ? 'Carico…' : 'Prossima domanda'}
          </button>
        )}
        <button
          className={`btn ${ended ? 'btn--primary' : 'btn--ghost'}`}
          type="button"
          onClick={onEnd}
          disabled={loading}
        >
          {ended ? 'Vedi il risultato' : 'Termina partita'}
        </button>
      </div>
    </div>
  );
}

// Sempre, se c'è una spiegazione: "Corretto!" + spiegazione, oppure perché la scelta è sbagliata + la risposta giusta
function WhyBox({ box }) {
  if (!box) return null;
  return (
    <section className={`why ${box.correct ? 'why--ok' : 'why--ko'}`}>
      <h3 className="why__title">Perché?</h3>
      {box.chosen && (
        <p className="why__chosen">
          {box.chosen.text ? <>Hai scelto «{box.chosen.text}»: </> : null}
          {box.chosen.why}
        </p>
      )}
      {box.explanation && (
        <p className="why__explanation">
          {box.correct ? (
            <strong className="why__ok">Corretto! </strong>
          ) : (
            box.correctText && <strong>La risposta giusta è «{box.correctText}»: </strong>
          )}
          {box.explanation}
        </p>
      )}
    </section>
  );
}
