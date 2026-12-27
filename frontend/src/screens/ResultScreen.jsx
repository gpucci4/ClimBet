import { useState } from 'react';
import BellCurve from '../components/BellCurve.jsx';
import {
  END_REASONS,
  LEVELS,
  SCALE_MAX,
  SCALE_MIN,
  STRENGTHS,
  clampScale,
  levelOf,
  outOfTen,
  scalePercent,
  strengthOf,
  summarizeCategories,
} from '../game/results.js';

// Fine partita: prima una guida a passi che spiega come leggere i risultati (si può saltare), poi i risultati.
export default function ResultScreen({ result, onRestart }) {
  const reason = END_REASONS[result.endReason];
  const [explained, setExplained] = useState(false);
  if (!explained) {
    return <HowToRead result={result} reason={reason} onContinue={() => setExplained(true)} />;
  }

  const { population } = result;
  return (
    <div className="card stack">
      <h1 className="title">Fine partita</h1>
      {reason && <p className="muted">{reason}</p>}

      <div className="stats">
        <Stat label="Livello" value={result.level ?? Math.round(result.rating)} />
        <Stat label="Rating" value={Math.round(result.rating)} />
        <Stat label="Risposte giuste" value={`${Math.round(result.accuracy * 100)}%`} />
        <Stat label="Domande" value={result.questionsAnswered} />
      </div>

      <p className="lead">
        Sei sopra al <strong>{Math.round(population.percentile)}%</strong> dei giocatori.
      </p>

      <BellCurve mean={population.mean} stdDev={population.stdDev} rating={result.rating} />

      {/* Il campo può mancare (engine spento): allora niente sezione */}
      {result.categories?.length > 0 && <CategoryList categories={result.categories} />}

      <button className="btn btn--primary" type="button" onClick={onRestart}>
        Nuova partita
      </button>
      <button className="btn" type="button" onClick={() => setExplained(false)}>
        Rivedi la guida ai risultati
      </button>
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="stat">
      <span className="stat__label">{label}</span>
      <span className="stat__value">{value}</span>
    </div>
  );
}

// ---- Punti forti e deboli per materia ----

function StrengthPill({ strength }) {
  const s = strengthOf(strength);
  return <span className={`pill pill--${s}`}>{STRENGTHS[s].label}</span>;
}

function CategoryList({ categories }) {
  return (
    <section>
      <h2 className="subtitle">Le tue materie</h2>
      <ul className="categories">
        {categories.map((c) => (
          <li key={c.category} className="categories__row">
            <span>
              {c.category} <span className="muted categories__count">· {c.answers} domande</span>
            </span>
            <StrengthPill strength={c.strength} />
          </li>
        ))}
      </ul>
      <ul className="muted legend">
        {Object.entries(STRENGTHS).map(([key, s]) => (
          <li key={key}>
            <strong className={`legend__name legend__name--${key}`}>{s.label}</strong>: {s.legend}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---- Guida a passi ai risultati ----

function HowToRead({ result, reason, onContinue }) {
  const cats = result.categories ?? [];
  const steps = [
    { title: 'Com\u2019è andata', body: <StepSummary result={result} reason={reason} /> },
    { title: 'Il tuo rating', body: <StepRating rating={Math.round(result.rating)} /> },
    { title: 'Tu rispetto agli altri', body: <StepPopulation result={result} /> },
    ...(cats.length ? [{ title: 'Le tue materie', body: <StepCategories categories={cats} /> }] : []),
    { title: 'Cosa fare ora', body: <StepNext categories={cats} /> },
  ];
  const [step, setStep] = useState(0);
  const last = step === steps.length - 1;

  return (
    <div className="card stack">
      <div className="row row--between">
        <span className="tag tag--accent">
          Guida ai risultati · {step + 1} di {steps.length}
        </span>
        <button className="btn btn--small" type="button" onClick={onContinue}>
          Salta
        </button>
      </div>
      <h1 className="title">{steps[step].title}</h1>
      {steps[step].body}

      <div className="dots" role="tablist">
        {steps.map((st, i) => (
          <button
            key={st.title}
            type="button"
            role="tab"
            className={`dot${i === step ? ' dot--active' : ''}`}
            aria-selected={i === step}
            aria-label={`Passo ${i + 1}: ${st.title}`}
            onClick={() => setStep(i)}
          />
        ))}
      </div>
      <div className="row">
        <button className="btn btn--grow" type="button" onClick={() => setStep(step - 1)} disabled={step === 0}>
          Indietro
        </button>
        <button
          className="btn btn--primary btn--grow"
          type="button"
          onClick={() => (last ? onContinue() : setStep(step + 1))}
          autoFocus
        >
          {last ? 'Vedi i risultati' : 'Avanti'}
        </button>
      </div>
    </div>
  );
}

function StepSummary({ result, reason }) {
  const right = Math.round(result.accuracy * result.questionsAnswered);
  return (
    <>
      {reason && <p className="lead">{reason}</p>}
      <div className="stats">
        <Stat label="Domande" value={result.questionsAnswered} />
        <Stat label="Risposte giuste" value={`${right} (${Math.round(result.accuracy * 100)}%)`} />
        <Stat label="Fiche finali" value={result.finalBalance} />
      </div>
      <p className="muted">
        Le domande non erano tutte uguali: il gioco le ha scelte <strong>alla tua altezza</strong>, né troppo facili
        né troppo difficili. Per questo la percentuale di risposte giuste da sola non dice quanto sei bravo: conta
        anche <strong>quanto erano difficili</strong> le domande. Ce lo dice il rating, nel prossimo passo.
      </p>
    </>
  );
}

function StepRating({ rating }) {
  const mine = clampScale(rating);
  const [probe, setProbe] = useState(mine);
  return (
    <>
      <p className="lead">
        Il tuo rating è <strong>{rating}</strong>: livello <strong>{levelOf(rating)}</strong>.
      </p>
      <RatingScale rating={rating} />
      <p className="muted">
        Si parte tutti da <strong>1000</strong>. Il rating sale quando rispondi giusto, soprattutto alle domande
        difficili, e scende quando sbagli quelle facili. Ogni domanda ha anche lei un rating: più è alto, più è
        difficile.
      </p>
      <div className="stat probe">
        <span className="stat__label">Prova tu: sposta il cursore per vedere cosa significa un rating</span>
        <input
          type="range"
          min={SCALE_MIN}
          max={SCALE_MAX}
          step={25}
          value={probe}
          onChange={(e) => setProbe(Number(e.target.value))}
          aria-label="Rating da provare"
        />
        <span>
          Con rating <strong>{probe}</strong> ({levelOf(probe)}) su <strong>10</strong> domande di difficoltà media
          ne azzecchi circa <strong>{outOfTen(probe)}</strong>.
          {probe === mine && ' Sei tu.'}
        </span>
        <button className="btn btn--small probe__reset" type="button" onClick={() => setProbe(mine)}>
          Torna al mio rating
        </button>
      </div>
    </>
  );
}

function RatingScale({ rating }) {
  return (
    <div className="scale" aria-hidden="true">
      <div className="scale__bar">
        {LEVELS.map((l, i) => (
          <div key={l.name} className={`scale__band scale__band--${i}`} style={{ flex: l.to - l.from }} />
        ))}
      </div>
      <div className="scale__marker" style={{ left: `${scalePercent(rating)}%` }}>
        <div className="scale__you">Tu</div>
        <div className="scale__line" />
      </div>
      <div className="scale__labels muted">
        {LEVELS.map((l) => (
          <div key={l.name} style={{ flex: l.to - l.from }}>
            {l.name}
          </div>
        ))}
      </div>
    </div>
  );
}

function StepPopulation({ result }) {
  const { population } = result;
  const p = Math.round(population.percentile);
  return (
    <>
      <p className="lead">
        Sei sopra al <strong>{p}%</strong> dei giocatori: su 10 ne hai superati circa{' '}
        <strong>{Math.round(p / 10)}</strong>.
      </p>
      <BellCurve mean={population.mean} stdDev={population.stdDev} rating={result.rating} />
      <p className="muted">
        La campana mostra quanti giocatori hanno ciascun rating: la parte più alta è dove ce ne sono di più (la
        media è {Math.round(population.mean)}). La linea sei tu: più è a destra, più giocatori hai superato.
      </p>
      <p className="muted">Non è una classifica: serve a capire dove ti trovi, non a vincere.</p>
    </>
  );
}

function StepCategories({ categories }) {
  const { best, worst } = summarizeCategories(categories);
  return (
    <>
      <p className="muted">
        Il gioco ha tenuto un rating anche per ogni materia, confrontandolo con il tuo livello generale. Una materia
        è un <strong>punto forte</strong> o <strong>da rinforzare</strong> solo se la differenza è netta.
      </p>
      {best && (
        <p className="lead">
          Vai meglio in <strong>{best.category}</strong>
          {worst && (
            <>
              {' '}e hai più difficoltà in <strong>{worst.category}</strong>
            </>
          )}
          .
        </p>
      )}
      <CategoryList categories={categories} />
    </>
  );
}

function StepNext({ categories }) {
  const { weak, strong, few } = summarizeCategories(categories);
  return (
    <ul className="steps">
      {weak.length > 0 ? (
        <li>
          <strong>Ripassa</strong> {weak.join(', ')}: è dove puoi migliorare di più.
        </li>
      ) : (
        <li>Nessuna materia è risultata da rinforzare: sei preparato in modo equilibrato.</li>
      )}
      {strong.length > 0 && (
        <li>
          <strong>Continua così</strong> in {strong.join(', ')}.
        </li>
      )}
      {few.length > 0 && (
        <li>Di {few.join(', ')} sono uscite poche domande: gioca una partita intera per avere un giudizio.</li>
      )}
      <li>
        <strong>Rigioca</strong> tra qualche giorno: se il rating sale, hai imparato davvero.
      </li>
    </ul>
  );
}
