import { useRef, useState } from 'react';
import StakeSlider from '../components/StakeSlider.jsx';
import Timer from '../components/Timer.jsx';
import { minStake } from '../game/stakeRules.js';

// Nel tutorial (fase calibration) non si punta: fiche infinite.
// Il contratto vuole comunque stake >= 1: si invia 1 e il backend non tocca il saldo (deciso).
const TUTORIAL_STAKE = 1;

export default function QuestionScreen({ question, balance, onSubmit, loading }) {
  const isTutorial = question.phase === 'calibration';
  const [optionId, setOptionId] = useState(null);
  const [chosenStake, setStake] = useState(minStake(balance));
  const stake = isTutorial ? TUTORIAL_STAKE : chosenStake;
  const shownAt = useRef(performance.now());
  const sent = useRef(false);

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

  return (
    <div className="card stack">
      <div className="row row--between">
        <span className="tag">{question.category}</span>
        {question.timeLimitMs && (
          // Timer scaduto = risposta null (vedi openapi: optionId null)
          <Timer key={question.servedId} timeLimitMs={question.timeLimitMs} onExpire={() => submit(null)} />
        )}
      </div>

      <h2 className="question">{question.text}</h2>

      {/* Le opzioni arrivano già mescolate dal server: le mostriamo in quest'ordine */}
      <div className="options" role="radiogroup" aria-label="Risposte">
        {question.options.map((o) => (
          <button
            key={o.optionId}
            type="button"
            role="radio"
            aria-checked={optionId === o.optionId}
            className={`option ${optionId === o.optionId ? 'option--selected' : ''}`}
            onClick={() => setOptionId(o.optionId)}
            disabled={loading}
          >
            {o.text}
          </button>
        ))}
      </div>

      {isTutorial ? (
        <p className="chips-infinite">
          <span aria-hidden="true">∞</span> Fiche infinite: nel tutorial non si punta, rispondi e basta.
        </p>
      ) : (
        <StakeSlider value={stake} balance={balance} onChange={setStake} disabled={loading} />
      )}

      <button
        className="btn btn--primary"
        type="button"
        disabled={!optionId || loading}
        onClick={() => submit(optionId)}
      >
        {loading ? 'Invio…' : isTutorial ? 'Rispondi' : `Rispondi e punta ${stake}`}
      </button>
    </div>
  );
}
