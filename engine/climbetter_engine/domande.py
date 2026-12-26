"""Tipi di domanda e loro creazione (pattern Factory Method, documento "Design Patterns", sezione 6).

CreatoreDomanda.prepara() esegue i passi comuni (cerca la domanda nel catalogo e ne legge rating e categoria) e chiama
il factory method crea(), che ogni creatore concreto implementa restituendo il proprio tipo di Domanda:
  - CreatoreStandard     -> DomandaStandard: una categoria, aggiorna solo quella;
  - CreatoreIncrociato   -> DomandaIncrociata: appartiene a più categorie (relatedCategories) e le aggiorna tutte,
                            la principale a pieno e le collegate con meno peso (le tocca solo in parte).
Il terzo tipo del documento, la domanda trabocchetto (risposta corretta ai bordi, per il bias di posizione), richiede
che il backend sappia mettere la risposta corretta in una posizione decisa (correctPosition): non è ancora fatto.

Rispetto al documento la Domanda dell'engine non ha testo, opzioni né verifica(): l'engine non vede il testo (lo serve
il backend) e riceve già l'esito della risposta. Ha invece aggiornamenti(), cioè quali rating per materia aggiorna.
"""
from abc import ABC, abstractmethod
from dataclasses import dataclass

from .rating import QUESTION_RD, START_RATING, Valutazione

# Domanda incrociata: per le materie collegate conta con un'incertezza più alta (pesa meno). Provati 100, 200 e 400
# col simulatore: differenze piccole, 200 è il compromesso.
CROSS_RD = 200.0


@dataclass(frozen=True)
class Aggiornamento:
    categoria: str
    domanda: Valutazione  # rating e incertezza con cui la domanda conta per quella categoria
    conta: bool           # se conta tra le risposte della categoria (minimo 4 per chiudere la partita)


class Domanda(ABC):
    def __init__(self, id: str, rating: float, categorie: list[str]):
        self.id = id
        self.rating = rating
        self.categorie = categorie  # la prima è la categoria principale

    @property
    def categoria(self) -> str | None:
        return self.categorie[0] if self.categorie else None

    def valutazione(self) -> Valutazione:
        return Valutazione(self.rating, QUESTION_RD)

    @abstractmethod
    def aggiornamenti(self) -> list[Aggiornamento]:
        """Quali rating per materia aggiorna una risposta a questa domanda."""

    def __repr__(self) -> str:
        return f"{type(self).__name__}({self.id})"


class DomandaStandard(Domanda):
    def aggiornamenti(self):
        return [Aggiornamento(self.categoria, self.valutazione(), True)] if self.categoria else []


class DomandaIncrociata(Domanda):
    def aggiornamenti(self):
        principale, *collegate = self.categorie
        return ([Aggiornamento(principale, self.valutazione(), True)]
                + [Aggiornamento(c, Valutazione(self.rating, CROSS_RD), False) for c in collegate if c != principale])


class CreatoreDomanda(ABC):
    def prepara(self, catalogo, id_domanda: str) -> Domanda | None:
        """Passi comuni a tutti i tipi: la domanda deve esistere nel catalogo; poi il factory method."""
        if id_domanda is None:
            return None
        rating = catalogo.rating.get(id_domanda, START_RATING)
        categoria = catalogo.categorie.get(id_domanda)
        return self.crea(catalogo, id_domanda, rating, [categoria] if categoria else [])

    @abstractmethod
    def crea(self, catalogo, id_domanda: str, rating: float, categorie: list[str]) -> Domanda:
        """Factory method: ogni creatore concreto restituisce il proprio tipo di Domanda."""


class CreatoreStandard(CreatoreDomanda):
    def crea(self, catalogo, id_domanda, rating, categorie):
        return DomandaStandard(id_domanda, rating, categorie)


class CreatoreIncrociato(CreatoreDomanda):
    def crea(self, catalogo, id_domanda, rating, categorie):
        collegate = [c for c in catalogo.collegate.get(id_domanda, []) if c not in categorie]
        return DomandaIncrociata(id_domanda, rating, categorie + collegate)


def creatore_per(catalogo, id_domanda: str) -> CreatoreDomanda:
    """Il creatore giusto per una domanda già esistente (es. quando arriva la sua risposta)."""
    return CreatoreIncrociato() if catalogo.collegate.get(id_domanda) else CreatoreStandard()
