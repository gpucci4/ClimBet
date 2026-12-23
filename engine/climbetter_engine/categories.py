"""Rating per categoria e scelta della categoria della prossima domanda.

Ogni categoria tiene solo lo SCARTO dal rating generale (es. Fisica −150): il rating in una categoria è
rating generale + scarto. Così, se il rating generale scende (o sale), tutte le categorie lo seguono, anche quelle
viste poche volte; lo scarto si muove solo con le risposte in quella categoria e parte da 0, con un'incertezza
CATEGORY_SPREAD (quanto può differire di solito una materia dalle altre).

Il rating di categoria NON decide se una materia compare, ma quanto devono essere difficili le sue domande.
Tutte le categorie girano; quella debole esce un po' più spesso (tattica "pressione sulla categoria debole"
del documento), quella forte un po' meno, ma non sparisce mai.
Parametri SEGNAPOSTO, da tarare col simulatore.
"""
import random
from dataclasses import dataclass, field

from .rating import ModelloRating, Valutazione

CATEGORY_SPREAD = 150.0    # incertezza iniziale dello scarto di una categoria dal rating generale
MAX_WEIGHT = 2.0           # la categoria più debole esce al massimo il doppio di una "normale"…
MIN_WEIGHT = 0.5           # …e quella più forte almeno la metà: non sparisce mai
WEAK_SCALE = 200.0         # 200 punti sotto il rating generale = peso doppio (200 sopra = peso metà)
MAX_IN_A_ROW = 2           # la stessa categoria al massimo 2 volte di fila
JITTER = 1.5               # casualità nella rotazione: una categoria può "passare avanti" di circa una domanda e mezza


@dataclass
class CategoryState:
    offsets: dict[str, Valutazione] = field(default_factory=dict)  # categoria -> scarto dal generale (rating = scarto)
    served: dict[str, int] = field(default_factory=dict)            # categoria -> domande servite
    answers: dict[str, int] = field(default_factory=dict)           # categoria -> risposte che hanno aggiornato il rating
    recent: list[str] = field(default_factory=list)                 # categorie delle ultime domande servite

    def estimate(self, category: str, overall: float) -> float:
        """Rating del giocatore in una categoria: rating generale + scarto (0 se non l'ha mai vista)."""
        v = self.offsets.get(category)
        return overall + (v.rating if v else 0.0)

    def valutazione(self, category: str, overall: float) -> Valutazione:
        """Rating nella categoria, con l'incertezza dello scarto."""
        v = self.offsets.get(category) or Valutazione(0.0, CATEGORY_SPREAD)
        return Valutazione(overall + v.rating, v.rd)

    def update(self, modello: ModelloRating, category: str, overall: float, question: Valutazione,
               correct: bool, calibration: bool) -> None:
        """La risposta sposta lo scarto della categoria (overall = rating generale PRIMA della risposta)."""
        new = modello.aggiorna(self.valutazione(category, overall), question, correct, calibration)
        self.offsets[category] = Valutazione(new.rating - overall, new.rd)
        self.answers[category] = self.answers.get(category, 0) + 1
        self._recenter()

    def _recenter(self) -> None:
        """Gli scarti hanno media 0 (pesata sulle risposte): dicono solo quale materia va meglio o peggio delle altre.

        Senza questo, un errore "generale" (es. il giocatore va male ovunque) finirebbe sia nel rating generale sia
        nello scarto di ogni materia, e tutte risulterebbero deboli.
        """
        total = sum(self.answers.get(c, 0) for c in self.offsets)
        if not total:
            return
        mean = sum(v.rating * self.answers.get(c, 0) for c, v in self.offsets.items()) / total
        self.offsets = {c: Valutazione(v.rating - mean, v.rd) for c, v in self.offsets.items()}

    def would_repeat_too_much(self, category: str | None) -> bool:
        """True se servire questa categoria la farebbe uscire più di MAX_IN_A_ROW volte di fila."""
        return (category is not None and len(self.recent) == MAX_IN_A_ROW
                and all(c == category for c in self.recent))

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
    - in partita: rotazione BILANCIATA con un po' di casualità. Ogni categoria ha un punteggio
      (domande già servite + caso) / peso e vince la più bassa: le categorie rimaste indietro recuperano, quindi
      alla fine tutte hanno abbastanza risposte, e quelle deboli (peso fino a 2) escono in proporzione di più.
    """
    if not available:
        return None
    candidates = sorted(available)
    candidates = [c for c in candidates if not state.would_repeat_too_much(c)] or candidates
    if phase == "calibration":
        least = min(state.served.get(c, 0) for c in candidates)
        return rng.choice([c for c in candidates if state.served.get(c, 0) == least])
    def score(c: str) -> float:
        return (state.served.get(c, 0) + JITTER * rng.random()) / weight(state.estimate(c, overall), overall)
    return min(candidates, key=score)
