"""Scelta della prossima domanda. Il rating obiettivo arriva dalla stima del flow (flow.py);
qui in seguito si aggiungono ripetizione spaziata e domande incrociate."""
import random


def choose_question(questions: dict[str, float], target: float, asked: set[str],
                    rng: random.Random, pool: int = 3) -> str | None:
    """Sceglie a caso tra le `pool` domande non ancora fatte con il rating più vicino a `target`.

    questions: id domanda -> rating della domanda.
    target: rating della domanda ideale (vedi flow.target_rating).
    """
    candidates = [qid for qid in questions if qid not in asked] or list(questions)
    if not candidates:
        return None
    candidates.sort(key=lambda qid: (abs(questions[qid] - target), qid))
    return rng.choice(candidates[:pool])
