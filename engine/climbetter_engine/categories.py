"""Rating per categoria e scelta della categoria della prossima domanda.

Ogni categoria tiene solo lo SCARTO dal rating generale (es. Fisica −150): il rating in una categoria è
rating generale + scarto. Così, se il rating generale scende (o sale), tutte le categorie lo seguono, anche quelle
viste poche volte; lo scarto dipende solo dalle risposte in quella categoria e parte da 0, con un'incertezza
CATEGORY_SPREAD (quanto può differire di solito una materia dalle altre).

A ogni risposta lo scarto di ogni categoria viene RICALCOLATO da tutte le sue risposte, confrontate con il rating
generale ATTUALE (stima Glicko con le formule di glicko.py). Così non conta l'ordine delle risposte: una risposta data
a inizio partita, quando il rating generale era ancora sbagliato, non lascia un residuo, e ogni risposta in più
rende lo scarto più preciso.

Il rating di categoria NON decide se una materia compare, ma quanto devono essere difficili le sue domande.
Tutte le categorie girano; quella debole esce un po' più spesso (tattica "pressione sulla categoria debole"
del documento), quella forte un po' meno, ma non sparisce mai.
Parametri SEGNAPOSTO, da tarare col simulatore.
"""
import random
from dataclasses import dataclass, field

from .glicko import Q, expected, g
from .rating import Valutazione

CATEGORY_SPREAD = 150.0    # incertezza iniziale dello scarto di una categoria dal rating generale
MAX_WEIGHT = 2.0           # la categoria più debole esce al massimo il doppio di una "normale"…
MIN_WEIGHT = 0.5           # …e quella più forte almeno la metà: non sparisce mai
WEAK_SCALE = 200.0         # 200 punti sotto il rating generale = peso doppio (200 sopra = peso metà)
MAX_IN_A_ROW = 2           # la stessa categoria al massimo 2 volte di fila
NEWTON_STEPS = 3           # passi per la stima dello scarto (bastano: la funzione è liscia e parte vicino a 0)
JITTER = 1.5               # casualità nella rotazione: una categoria può "passare avanti" di circa una domanda e mezza


@dataclass
class CategoryState:
    offsets: dict[str, Valutazione] = field(default_factory=dict)  # categoria -> scarto dal generale (rating = scarto)
    served: dict[str, int] = field(default_factory=dict)            # categoria -> domande servite
    answers: dict[str, int] = field(default_factory=dict)           # categoria -> risposte che hanno aggiornato il rating
    recent: list[str] = field(default_factory=list)                 # categorie delle ultime domande servite
    # categoria -> risposte date: (rating domanda, RD domanda, 1 giusta / 0 sbagliata)
    history: dict[str, list[tuple[float, float, float]]] = field(default_factory=dict)
    unica: bool = False  # modalità a materia singola: niente limite di domande di fila della stessa materia

    def estimate(self, category: str, overall: float) -> float:
        """Rating del giocatore in una categoria: rating generale + scarto (0 se non l'ha mai vista)."""
        v = self.offsets.get(category)
        return overall + (v.rating if v else 0.0)

    def valutazione(self, category: str, overall: float) -> Valutazione:
        """Rating nella categoria, con l'incertezza dello scarto."""
        v = self.offsets.get(category) or Valutazione(0.0, CATEGORY_SPREAD)
        return Valutazione(overall + v.rating, v.rd)

    def update(self, category: str, overall: float, question: Valutazione, correct: bool,
               conta: bool = True) -> None:
        """Registra la risposta e ricalcola gli scarti di tutte le categorie rispetto al rating generale attuale.

        conta=False: la risposta pesa sullo scarto ma non conta tra le risposte della categoria (materia collegata
        di una domanda incrociata, che la tocca solo in parte).
        """
        self.history.setdefault(category, []).append((question.rating, question.rd, 1.0 if correct else 0.0))
        if conta:
            self.answers[category] = self.answers.get(category, 0) + 1
        self.offsets = {c: estimate_offset(h, overall) for c, h in self.history.items()}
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
        """True se servire questa categoria la farebbe uscire più di MAX_IN_A_ROW volte di fila.

        Mai nella modalità a materia singola (unica): lì tutte le domande sono della stessa materia."""
        return (not self.unica and category is not None and len(self.recent) == MAX_IN_A_ROW
                and all(c == category for c in self.recent))

    def served_question(self, category: str) -> None:
        self.served[category] = self.served.get(category, 0) + 1
        self.recent = (self.recent + [category])[-MAX_IN_A_ROW:]


def estimate_offset(answers: list[tuple[float, float, float]], overall: float) -> Valutazione:
    """Scarto più probabile dal rating generale, date le risposte della categoria (prior: 0 ± CATEGORY_SPREAD).

    È la stima Glicko con tutte le risposte in un solo "periodo", calcolata con qualche passo di Newton:
    con 0 risposte resta 0 ± CATEGORY_SPREAD; ogni risposta in più riduce l'incertezza.
    """
    prior = 1 / CATEGORY_SPREAD ** 2
    offset, info = 0.0, 0.0
    for _ in range(NEWTON_STEPS):
        info, grad = 0.0, 0.0
        for rating, rd, outcome in answers:
            e = expected(overall + offset, rating, rd)
            info += Q * Q * g(rd) ** 2 * e * (1 - e)
            grad += Q * g(rd) * (outcome - e)
        offset += (grad - offset * prior) / (prior + info)
    return Valutazione(offset, (prior + info) ** -0.5)


def weight(estimate: float, overall: float) -> float:
    """Peso di una categoria nella scelta: 1 se è al livello generale, fino a 2 se è debole, fino a 0.5 se forte."""
    w = 2 ** ((overall - estimate) / WEAK_SCALE)
    return min(MAX_WEIGHT, max(MIN_WEIGHT, w))


def choose_category(state: CategoryState, available: list[str], overall: float, phase: str,
                    rng: random.Random, pressione: bool = True) -> str | None:
    """Categoria della prossima domanda, tra quelle che hanno ancora domande da fare.

    - mai più di MAX_IN_A_ROW volte di fila la stessa (se ce ne sono altre);
    - in calibrazione: una delle categorie viste meno volte (per conoscere il giocatore su tante materie);
    - in partita: rotazione BILANCIATA con un po' di casualità. Ogni categoria ha un punteggio
      (domande già servite + caso) / peso e vince la più bassa: le categorie rimaste indietro recuperano, quindi
      alla fine tutte hanno abbastanza risposte, e quelle deboli (peso fino a 2) escono in proporzione di più
      (solo se lo stato del giocatore ammette la tattica "pressione sulla categoria debole").
    """
    if not available:
        return None
    candidates = sorted(available)
    candidates = [c for c in candidates if not state.would_repeat_too_much(c)] or candidates
    if phase == "calibration":
        least = min(state.served.get(c, 0) for c in candidates)
        return rng.choice([c for c in candidates if state.served.get(c, 0) == least])
    def score(c: str) -> float:
        # senza la tattica "pressione sulla categoria debole" (es. in frustrazione) tutte pesano uguale
        w = weight(state.estimate(c, overall), overall) if pressione else 1.0
        return (state.served.get(c, 0) + JITTER * rng.random()) / w
    return min(candidates, key=score)
