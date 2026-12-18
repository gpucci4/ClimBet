"""Scelta della prossima domanda. SEGNAPOSTO: qui l'area 3 mette flow, ripetizione spaziata, ecc."""
import random


def choose_question(questions: dict[str, float], rating: float, asked: set[str],
                    rng: random.Random, pool: int = 3) -> str | None:
    """Sceglie a caso tra le `pool` domande non ancora fatte con il rating più vicino a quello del giocatore.

    questions: id domanda -> rating della domanda.
    """
    candidates = [qid for qid in questions if qid not in asked] or list(questions)
    if not candidates:
        return None
    candidates.sort(key=lambda qid: (abs(questions[qid] - rating), qid))
    return rng.choice(candidates[:pool])
