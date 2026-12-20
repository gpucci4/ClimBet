"""Rating per categoria e scelta della categoria della prossima domanda.

Il rating di categoria NON decide se una materia compare, ma quanto devono essere difficili le sue domande.
Tutte le categorie girano; quella debole esce un po' più spesso (tattica "pressione sulla categoria debole"
del documento), quella forte un po' meno, ma non sparisce mai.
Parametri SEGNAPOSTO, da tarare col simulatore.
"""
import random
from dataclasses import dataclass, field

from .rating import ModelloRating, Valutazione

CATEGORY_START_RD = 200.0  # una categoria nuova parte dal rating generale, con un'incertezza media
MAX_WEIGHT = 2.0           # la categoria più debole esce al massimo il doppio di una "normale"…
MIN_WEIGHT = 0.5           # …e quella più forte almeno la metà: non sparisce mai
WEAK_SCALE = 200.0         # 200 punti sotto il rating generale = peso doppio (200 sopra = peso metà)
MAX_IN_A_ROW = 2           # la stessa categoria al massimo 2 volte di fila


@dataclass
class CategoryState:
    ratings: dict[str, Valutazione] = field(default_factory=dict)  # categoria -> rating (solo quelle già viste)
    served: dict[str, int] = field(default_factory=dict)            # categoria -> domande servite
    answers: dict[str, int] = field(default_factory=dict)           # categoria -> risposte che hanno aggiornato il rating
    recent: list[str] = field(default_factory=list)                 # categorie delle ultime domande servite

    def estimate(self, category: str, overall: float) -> float:
        """Rating del giocatore in una categoria; se non l'ha mai vista, il rating generale."""
        v = self.ratings.get(category)
        return v.rating if v else overall

    def valutazione(self, category: str, overall: float) -> Valutazione:
        return self.ratings.get(category) or Valutazione(overall, CATEGORY_START_RD)

    def update(self, modello: ModelloRating, category: str, overall: float, question: Valutazione,
               correct: bool, calibration: bool) -> None:
        self.ratings[category] = modello.aggiorna(self.valutazione(category, overall), question, correct, calibration)
        self.answers[category] = self.answers.get(category, 0) + 1

    def served_question(self, category: str) -> None:
        self.served[category] = self.served.get(category, 0) + 1
        self.recent = (self.recent + [category])[-MAX_IN_A_ROW:]


def weight(estimate: float, overall: float) -> float:
    """Peso di una categoria nella scelta: 1 se è al livello generale, fino a 2 se è debole, fino a 0.5 se forte."""
    w = 2 ** ((overall - estimate) / WEAK_SCALE)
    return min(MAX_WEIGHT, max(MIN_WEIGHT, w))


def choose_category(state: CategoryState, available: list[str], overall: float, phase: str,
                    rng: random.Random) -> str | None:
    """Categoria della prossima domanda, tra quelle che hanno ancora domande da fare.

    - mai più di MAX_IN_A_ROW volte di fila la stessa (se ce ne sono altre);
    - in calibrazione: una delle categorie viste meno volte (per conoscere il giocatore su tante materie);
    - in partita: a caso, con peso maggiore per le categorie deboli (vedi weight).
    """
    if not available:
        return None
    candidates = sorted(available)
    if len(state.recent) == MAX_IN_A_ROW and len(set(state.recent)) == 1:
        candidates = [c for c in candidates if c != state.recent[-1]] or candidates
    if phase == "calibration":
        least = min(state.served.get(c, 0) for c in candidates)
        return rng.choice([c for c in candidates if state.served.get(c, 0) == least])
    weights = [weight(state.estimate(c, overall), overall) for c in candidates]
    x = rng.random() * sum(weights)
    for c, w in zip(candidates, weights):
        x -= w
        if x < 0:
            return c
    return candidates[-1]
