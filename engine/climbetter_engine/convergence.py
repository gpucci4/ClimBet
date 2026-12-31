"""Fine della partita quando il livello del giocatore è stabilito (decisione del gruppo, 20 dic 2026).

L'engine manda ratingConverged: true nel QuestionPlanned e il backend chiude la partita (endReason
"rating_converged") usando sessions.finalRating. Parametri SEGNAPOSTO, da tarare col simulatore e con l'export.
"""

MIN_PLAYING = 15        # almeno 15 domande dopo il tutorial: una partita troppo corta non convince
MAX_PLAYING = 50        # al massimo 50: chi oscilla sempre viene comunque chiuso (una partita troppo lunga annoia)
MIN_PER_CATEGORY = 4    # ogni materia almeno 4 risposte (deciso il 23 dic: 3 sono troppo poche per un rating affidabile)
# Modalità a materia singola (decisione di Pucci, 31 dic): partite più corte, su una sola materia (100 domande).
MIN_PLAYING_MATERIA = 10
MAX_PLAYING_MATERIA = 25
STABLE_WINDOW = 8       # il rating è stabile se nelle ultime 8 risposte…
STABLE_RANGE = 80.0     # …è rimasto in una fascia di 80 punti (circa ±40)


def is_stable(history: list[float]) -> bool:
    """Le ultime STABLE_WINDOW stime del rating stanno in una fascia stretta."""
    last = history[-STABLE_WINDOW:]
    return len(last) == STABLE_WINDOW and max(last) - min(last) <= STABLE_RANGE


def categories_covered(answers: dict[str, int], categories: set[str]) -> bool:
    """Tutte le materie della banca hanno almeno MIN_PER_CATEGORY risposte (vero se l'engine non conosce le materie)."""
    return all(answers.get(c, 0) >= MIN_PER_CATEGORY for c in categories)


def rating_converged(playing_answers: int, history: list[float], answers: dict[str, int],
                     categories: set[str], materia_singola: bool = False) -> bool:
    """Il livello è stabilito: abbastanza domande, tutte le materie coperte e rating fermo (o raggiunto il massimo).

    materia_singola: limiti della modalità a una materia (MIN/MAX_PLAYING_MATERIA); categories è allora solo quella.
    """
    lo, hi = (MIN_PLAYING_MATERIA, MAX_PLAYING_MATERIA) if materia_singola else (MIN_PLAYING, MAX_PLAYING)
    if playing_answers >= hi:
        return True
    return playing_answers >= lo and categories_covered(answers, categories) and is_stable(history)
