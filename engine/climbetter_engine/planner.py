"""Scelta della prossima domanda. Il rating obiettivo arriva dalla stima del flow (flow.py);
qui in seguito si aggiungono ripetizione spaziata e domande incrociate."""
import random

# Quanto più lontana dal livello giusto può essere una domanda nuova perché la si preferisca a una da evitare
# (es. già azzeccata in una partita precedente): oltre, meglio la domanda già vista ma alla sua altezza.
TOLLERANZA_EVITA = 150


def choose_question(questions: dict[str, float], target: float, asked: set[str],
                    rng: random.Random, pool: int = 3, evita: set[str] = frozenset()) -> str | None:
    """Sceglie a caso tra le `pool` domande non ancora fatte con il rating più vicino a `target`.

    questions: id domanda -> rating della domanda.
    target: rating della domanda ideale (vedi flow.target_rating).
    evita: domande da non proporre finché ce ne sono altre alla sua altezza (entro TOLLERANZA_EVITA punti in più
    di distanza dal bersaglio rispetto alla migliore tra quelle da evitare), es. quelle già azzeccate in passato.
    """
    candidates = [qid for qid in questions if qid not in asked] or list(questions)
    if not candidates:
        return None
    candidates.sort(key=lambda qid: (abs(questions[qid] - target), qid))
    nuove = [qid for qid in candidates if qid not in evita]
    if nuove and abs(questions[nuove[0]] - target) <= abs(questions[candidates[0]] - target) + TOLLERANZA_EVITA:
        candidates = nuove
    return rng.choice(candidates[:pool])
