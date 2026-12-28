"""Lo scheletro del ciclo MAPE-K (pattern Template Method, documento "Design Patterns", sezione 5).

FaseAdattiva.gestisci() fissa la sequenza per ogni evento: scarta i duplicati -> osserva -> decidi -> salva -> pubblica.
I passi comuni (controllo duplicati, salvataggio, pubblicazione) sono scritti una volta e nessuna sottoclasse può
saltarli; le sottoclassi riempiono osserva() e decidi():
  - FaseMonitorAnalyze (Player model): aggiorna rating, materie e stato del giocatore, salva rating finale e risultati
    per materia, poi pubblica sul bus l'evento interno StatoAggiornato;
  - FasePlanExecute (Adaptation engine): riceve StatoAggiornato, sceglie tattica e domanda, pubblica QuestionPlanned.
Le fasi sono osservatori del BusEventi (Observer, eventi.py): il bus consegna l'evento, la fase lo gestisce.

Due garanzie che prima erano affidate all'ordine delle righe in __main__.py:
  - il rating finale è salvato PRIMA di pubblicare il piano (il backend, a fine partita, usa l'arrivo del piano come
    segnale che finalRating è aggiornato: vedi l'avviso di Pucci del 20 dic in CLAUDE.md);
  - un evento consegnato due volte (Redis può riconsegnare) non aggiorna due volte il rating (Idempotent Receiver).
"""
import uuid
from abc import ABC, abstractmethod
from collections import deque
from typing import Callable

from .engine import Engine
from .eventi import BusEventi, Evento, Osservatore
from .repository import Esito, RepositoryEngine

STATO_AGGIORNATO = "StatoAggiornato"   # evento interno: dal Player model all'Adaptation engine
EVENTI_RICORDATI = 10000               # quanti id di eventi ricorda ogni fase per riconoscere i duplicati

Pubblicatore = Callable[[dict], None]


class FaseAdattiva(Osservatore, ABC):
    def __init__(self, engine: Engine, repository: RepositoryEngine, pubblicatore: Pubblicatore):
        self.engine = engine
        self.repository = repository
        self.pubblicatore = pubblicatore
        self._visti: set[str] = set()
        self._ordine: deque[str] = deque()

    def aggiorna(self, e: Evento) -> None:  # Observer: il bus consegna l'evento
        self.gestisci(e)

    def gestisci(self, e: Evento) -> None:
        """Template method: la sequenza è fissa, le sottoclassi riempiono osserva() e decidi()."""
        if self.e_duplicato(e):
            return
        dati = self.osserva(e)
        esito = self.decidi(dati)
        if esito is None:
            return
        self.repository.salva(esito)
        self.pubblica(esito)

    def e_duplicato(self, e: Evento) -> bool:
        if not e.id:
            return False
        if e.id in self._visti:
            return True
        self._visti.add(e.id)
        self._ordine.append(e.id)
        if len(self._ordine) > EVENTI_RICORDATI:
            self._visti.discard(self._ordine.popleft())
        return False

    def pubblica(self, esito: Esito) -> None:
        for busta in esito.eventi:
            assert busta["type"] == self.evento_in_uscita()
            self.pubblicatore(busta)

    @abstractmethod
    def osserva(self, e: Evento) -> dict:
        """Legge dall'evento i dati che servono."""

    @abstractmethod
    def decidi(self, dati: dict) -> Esito | None:
        """Decide cosa salvare e pubblicare (None = niente)."""

    @abstractmethod
    def evento_in_uscita(self) -> str:
        """Tipo degli eventi che la fase pubblica."""


class FaseMonitorAnalyze(FaseAdattiva):
    """Player model: Monitor (legge la risposta) e Analyze (aggiorna rating, materie, flow e stato del giocatore)."""

    def osserva(self, e):
        return {"tipo": e.tipo, "busta": e.dati}

    def decidi(self, dati):
        busta = dati["busta"]
        if dati["tipo"] != "AnswerSubmitted":  # QuestionServed, SessionEnded: aggiornano solo lo stato in memoria
            self.engine.handle(busta)
            return None
        contesto = self.engine.analizza(busta)
        sessione = busta["sessionId"]
        esito = Esito(sessione, busta.get("playerId"), self.engine.final_rating(sessione),
                      self.engine.category_results(sessione), self.engine.category_ratings(sessione))
        if contesto:
            esito.eventi.append({"eventId": str(uuid.uuid4()), "type": STATO_AGGIORNATO, "sessionId": sessione,
                                 "playerId": busta.get("playerId"),
                                 "payload": {"risposta": busta, "contesto": contesto}})
        return esito

    def evento_in_uscita(self):
        return STATO_AGGIORNATO


class FasePlanExecute(FaseAdattiva):
    """Adaptation engine: Plan (tattica e domanda, Strategy + bandit) ed Execute (pubblica QuestionPlanned)."""

    def osserva(self, e):
        return e.dati["payload"]

    def decidi(self, dati):
        risposta = dati["risposta"]
        piani = self.engine.pianifica(risposta, dati["contesto"])
        return Esito(risposta["sessionId"], eventi=piani) if piani else None

    def evento_in_uscita(self):
        return "QuestionPlanned"


def costruisci_ciclo(engine: Engine, repository: RepositoryEngine, pubblica_piano: Pubblicatore) -> BusEventi:
    """Collega le due fasi al bus: gli eventi del gioco vanno al Player model, StatoAggiornato all'Adaptation engine."""
    bus = BusEventi()
    monitor = FaseMonitorAnalyze(engine, repository, lambda busta: bus.notifica(Evento.da_busta(busta)))
    plan = FasePlanExecute(engine, repository, pubblica_piano)
    for tipo in ("QuestionServed", "AnswerSubmitted", "SessionEnded"):
        bus.sottoscrivi(tipo, monitor)
    bus.sottoscrivi(STATO_AGGIORNATO, plan)
    return bus
