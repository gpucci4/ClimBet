"""Stato del giocatore (pattern State, documento "Design Patterns", sezione 3 e Figure 3–4).

Il ProfiloGiocatore delega allo stato corrente tre decisioni:
  - probabilita_bersaglio(): la probabilità di risposta corretta da puntare (da cui la difficoltà della domanda);
  - tattiche_ammesse(): quali tattiche si possono usare in quello stato;
  - valuta(segnali): lo stato successivo, calcolato sugli ultimi segnali (correttezza, tempo, puntata).
Sono gli stati stessi a decidere la transizione. Da Flow agli altri stati, e ritorno, si passa solo dopo più
segnali consecutivi concordi, per evitare oscillazioni.

Le probabilità bersaglio sono quelle del documento (valori iniziali, da tarare con i giocatori simulati);
soglie e numeri di segnali sono SEGNAPOSTO, tutti in questo file.
"""
from abc import ABC, abstractmethod
from collections import deque
from dataclasses import dataclass, field

from .flow import FAST, MIN_STAKE, relative_time

# Nomi delle tattiche (documento: Strategy). Quelle non ancora implementate sono già elencate.
PUNTO_DEBOLE = "punto_debole"
BIAS_POSIZIONE = "bias_posizione"
RIPETIZIONE_SPAZIATA = "ripetizione_spaziata"
DISTRATTORI_SU_MISURA = "distrattori_su_misura"
DOMANDE_INCROCIATE = "domande_incrociate"
PRESSIONE_CATEGORIA = "pressione_categoria"
DOMANDA_DI_PROVA = "domanda_di_prova"  # ogni 4–5 domande una più difficile: il rating può salire (Nitti, 27 dic)
TUTTE_LE_TATTICHE = frozenset({PUNTO_DEBOLE, BIAS_POSIZIONE, RIPETIZIONE_SPAZIATA, DISTRATTORI_SU_MISURA,
                               DOMANDE_INCROCIATE, PRESSIONE_CATEGORIA, DOMANDA_DI_PROVA})

# Tipi di segnale
NOIA = "noia"                # giusta, veloce e con puntata alta
ERRORE = "errore"            # sbagliata (o tempo scaduto)
DISTRAZIONE = "distrazione"  # sbagliata e velocissima: risposta a caso
NORMA = "norma"

TOO_FAST = 0.15        # tempo relativo sotto cui una risposta è "velocissima" (es. meno di 4,5 s su 30)
HIGH_STAKE = 0.30      # puntata alta: almeno il 30% del saldo
SIGNALS_KEPT = 6       # quanti segnali ricorda il profilo
TO_NOIA = 3            # segnali consecutivi concordi per passare da Flow a Noia…
TO_NOIA_FACILI = 4     # …o risposte giuste e veloci di fila, con qualunque puntata (Nitti, 27 dic: chi punta poco
                       # non arrivava mai in Noia, anche se le domande erano troppo facili per lui)
TO_FRUSTRAZIONE = 3    # …a Frustrazione…
TO_DISATTENZIONE = 2   # …a Disattenzione (segnale più netto)
BACK_TO_FLOW = 2       # segnali "nella norma" consecutivi per tornare a Flow


@dataclass(frozen=True)
class Segnale:
    tipo: str
    corretta: bool
    velocissima: bool
    fase: str = "playing"
    calibrazione_conclusa: bool = False  # l'incertezza del rating è scesa sotto la soglia (vedi engine.py)
    facile: bool = False                 # giusta e veloce (tempo relativo ≤ FAST), con qualunque puntata


def segnale_da_risposta(correct: bool, response_time_ms: int, time_limit_ms: int | None, timed_out: bool,
                        stake: int, balance_before: int, phase: str,
                        calibrazione_conclusa: bool = False) -> Segnale:
    t = relative_time(response_time_ms, time_limit_ms)
    velocissima = not timed_out and t < TOO_FAST
    stake_high = phase == "playing" and balance_before > MIN_STAKE and stake / balance_before >= HIGH_STAKE
    if not correct and velocissima:
        tipo = DISTRAZIONE
    elif not correct or timed_out:
        tipo = ERRORE
    elif t <= FAST and stake_high:
        tipo = NOIA
    else:
        tipo = NORMA
    facile = correct and not timed_out and t <= FAST
    return Segnale(tipo, correct, velocissima, phase, calibrazione_conclusa, facile)


def concordi(segnali, n: int, condizione) -> bool:
    """True se ci sono almeno n segnali e gli ultimi n rispettano tutti la condizione."""
    last = list(segnali)[-n:]
    return len(last) == n and all(condizione(s) for s in last)


class StatoGiocatore(ABC):
    nome: str = ""
    p: float = 0.70

    @abstractmethod
    def valuta(self, segnali) -> "StatoGiocatore":
        """Stato successivo, dati gli ultimi segnali (il più recente in fondo)."""

    def probabilita_bersaglio(self) -> float:
        return self.p

    @abstractmethod
    def tattiche_ammesse(self) -> frozenset[str]:
        ...

    def premia_risposte_fortunate(self) -> bool:
        """False = una risposta giusta ma velocissima non fa salire il rating."""
        return True

    def __repr__(self) -> str:
        return self.nome


class Calibrazione(StatoGiocatore):
    """Stima il livello: domande al 50%, nessuna tattica."""
    nome, p = "calibrazione", 0.50

    def valuta(self, segnali):
        last = segnali[-1] if segnali else None
        if last and (last.calibrazione_conclusa or last.fase == "playing"):
            return Flow()
        return self

    def tattiche_ammesse(self):
        return frozenset()


class Flow(StatoGiocatore):
    """Mantiene la sfida: tutte le tattiche."""
    nome, p = "flow", 0.70

    def valuta(self, segnali):
        if concordi(segnali, TO_DISATTENZIONE, lambda s: s.tipo == DISTRAZIONE):
            return Disattenzione()
        if concordi(segnali, TO_FRUSTRAZIONE, lambda s: s.tipo in (ERRORE, DISTRAZIONE)):
            return Frustrazione()
        if (concordi(segnali, TO_NOIA, lambda s: s.tipo == NOIA)
                or concordi(segnali, TO_NOIA_FACILI, lambda s: s.facile)):
            return Noia()
        return self

    def tattiche_ammesse(self):
        return TUTTE_LE_TATTICHE


class Noia(StatoGiocatore):
    """Troppo facile: alza la sfida (domande al 55%) e usa tutte le tattiche."""
    nome, p = "noia", 0.55

    def valuta(self, segnali):
        # si torna in Flow quando le risposte smettono di essere giuste e veloci (un segnale NOIA è sempre "facile")
        if concordi(segnali, BACK_TO_FLOW, lambda s: not s.facile):
            return Flow()
        return self

    def tattiche_ammesse(self):
        return TUTTE_LE_TATTICHE


class Frustrazione(StatoGiocatore):
    """Troppi errori: abbassa la sfida (domande all'80%) e niente tattiche che mettono pressione."""
    nome, p = "frustrazione", 0.80

    def valuta(self, segnali):
        if concordi(segnali, BACK_TO_FLOW, lambda s: s.corretta):
            return Flow()
        return self

    def tattiche_ammesse(self):
        return frozenset({BIAS_POSIZIONE, DOMANDE_INCROCIATE})


class Disattenzione(StatoGiocatore):
    """Risposte a caso e velocissime: sfida normale, e le risposte fortunate non fanno salire il rating."""
    nome, p = "disattenzione", 0.70

    def valuta(self, segnali):
        if concordi(segnali, BACK_TO_FLOW, lambda s: not s.velocissima):
            return Flow()
        return self

    def tattiche_ammesse(self):
        return frozenset({BIAS_POSIZIONE, RIPETIZIONE_SPAZIATA, DOMANDE_INCROCIATE})

    def premia_risposte_fortunate(self):
        return False


@dataclass
class ProfiloGiocatore:
    """Context del pattern State: tiene lo stato corrente e gli ultimi segnali.

    I rating (generale e per materia) per ora restano in SessionState (engine.py) e CategoryState.
    """
    stato: StatoGiocatore = field(default_factory=Calibrazione)
    segnali: deque = field(default_factory=lambda: deque(maxlen=SIGNALS_KEPT))
    risposte: int = 0
    transizioni: list[tuple[int, str]] = field(default_factory=list)  # (n° risposta, nuovo stato): per debug

    def registra(self, segnale: Segnale) -> StatoGiocatore:
        """Aggiunge il segnale e lascia decidere allo stato corrente lo stato successivo."""
        self.segnali.append(segnale)
        self.risposte += 1
        nuovo = self.stato.valuta(self.segnali)
        if type(nuovo) is not type(self.stato):
            self.transizioni.append((self.risposte, nuovo.nome))
            self.segnali.clear()  # nel nuovo stato si ricomincia a contare i segnali concordi
            self.stato = nuovo
        return self.stato

    def probabilita_bersaglio(self) -> float:
        return self.stato.probabilita_bersaglio()

    def tattiche_ammesse(self) -> frozenset[str]:
        return self.stato.tattiche_ammesse()
