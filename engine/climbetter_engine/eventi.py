"""Eventi e loro distribuzione dentro l'engine (pattern Observer, documento "Design Patterns", sezione 4).

Il consumatore dello stream Redis (__main__.py, l'unica parte che parla col broker) trasforma ogni messaggio in un
Evento e lo passa al BusEventi, che chiama aggiorna() su tutti gli osservatori iscritti a quel tipo di evento.
Una nuova reazione a un evento è una classe in più da iscrivere, senza toccare il consumatore né le altre.
Variante push, come nel documento: l'evento arriva direttamente in aggiorna().

Nel documento il broker è RabbitMQ; il progetto usa Redis Streams (vedi CLAUDE.md, sezione 4): la struttura non cambia.
"""
from abc import ABC, abstractmethod
from dataclasses import dataclass


@dataclass(frozen=True)
class Evento:
    tipo: str               # AnswerSubmitted, QuestionServed, SessionEnded, o StatoAggiornato (interno)
    partita_id: str
    id: str                 # eventId della busta: identifica l'evento (controllo dei duplicati)
    progressivo: int | None  # indice della domanda, se l'evento ne ha uno
    dati: dict              # la busta completa (docs/contracts/events)

    @classmethod
    def da_busta(cls, busta: dict) -> "Evento":
        payload = busta.get("payload") or {}
        return cls(busta.get("type", ""), busta.get("sessionId", ""), busta.get("eventId", ""),
                   payload.get("index"), busta)


class Osservatore(ABC):
    @abstractmethod
    def aggiorna(self, e: Evento) -> None:
        """Reazione a un evento a cui l'osservatore è iscritto."""


class BusEventi:
    def __init__(self):
        self.osservatori: dict[str, list[Osservatore]] = {}

    def sottoscrivi(self, tipo: str, o: Osservatore) -> None:
        self.osservatori.setdefault(tipo, []).append(o)

    def rimuovi(self, tipo: str, o: Osservatore) -> None:
        if o in self.osservatori.get(tipo, []):
            self.osservatori[tipo].remove(o)

    def notifica(self, e: Evento) -> None:
        for o in list(self.osservatori.get(e.tipo, [])):
            o.aggiorna(e)
