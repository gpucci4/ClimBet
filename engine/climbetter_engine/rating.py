"""Modello di rating (pattern Adapter, documento "Design Patterns").

L'engine ragiona solo con l'interfaccia ModelloRating; dietro ci possono essere Elo o Glicko, che hanno
interfacce diverse (funzioni con K oppure una classe "da libreria" con liste di avversari). Gli adattatori
traducono, così si può cambiare modello senza toccare il resto dell'engine.
"""
from abc import ABC, abstractmethod
from dataclasses import dataclass

from . import elo
from .glicko import GiocatoreGlicko, expected

START_RATING = 1000.0
START_RD = 350.0      # incertezza iniziale (valore standard di Glicko)
QUESTION_RD = 50.0    # le domande hanno un rating già abbastanza stabile (aggiornato su molti giocatori)
MIN_RD = 70.0         # in partita l'RD non scende sotto questa soglia: il rating deve poter seguire il giocatore
                      # (con RD 70 un aggiornamento vale circa come Elo con K 28)


@dataclass
class Valutazione:
    """Stima di un livello: rating e quanto ne siamo sicuri (RD: più è basso, più è affidabile)."""
    rating: float = START_RATING
    rd: float = START_RD

    def prudente(self) -> float:
        """Rating prudente θ − 2·RD: il livello che il giocatore ha quasi certamente raggiunto."""
        return self.rating - 2 * self.rd


class ModelloRating(ABC):
    @abstractmethod
    def probabilita(self, giocatore: Valutazione, domanda: Valutazione) -> float:
        """Probabilità che il giocatore risponda giusto alla domanda."""

    @abstractmethod
    def aggiorna(self, giocatore: Valutazione, domanda: Valutazione, corretta: bool,
                 calibrazione: bool) -> Valutazione:
        """Nuova valutazione del giocatore dopo una risposta (non modifica quella ricevuta)."""


class CalcolatoreElo:
    """Elo "così com'è" (elo.py): funzioni con un fattore K scelto da fuori."""

    def atteso(self, giocatore: float, domanda: float) -> float:
        return elo.expected_score(giocatore, domanda)

    def nuovo_rating(self, giocatore: float, domanda: float, esito: bool, k: float) -> float:
        return elo.update_rating(giocatore, domanda, esito, k)


class AdattatoreElo(ModelloRating):
    """Elo non ha incertezza: l'RD resta quello che era."""

    def __init__(self, calcolatore: CalcolatoreElo | None = None):
        self.calcolatore = calcolatore or CalcolatoreElo()

    def probabilita(self, giocatore: Valutazione, domanda: Valutazione) -> float:
        return self.calcolatore.atteso(giocatore.rating, domanda.rating)

    def aggiorna(self, giocatore, domanda, corretta, calibrazione):
        k = elo.K_CALIBRATION if calibrazione else elo.K_PLAYING
        return Valutazione(self.calcolatore.nuovo_rating(giocatore.rating, domanda.rating, corretta, k), giocatore.rd)


class AdattatoreGlicko(ModelloRating):
    """Glicko: in calibrazione l'RD scende a ogni risposta; in partita non va sotto MIN_RD."""

    def __init__(self, min_rd: float = MIN_RD):
        self.min_rd = min_rd

    def probabilita(self, giocatore: Valutazione, domanda: Valutazione) -> float:
        return expected(giocatore.rating, domanda.rating, domanda.rd)

    def aggiorna(self, giocatore, domanda, corretta, calibrazione):
        g = GiocatoreGlicko(giocatore.rating, giocatore.rd)
        g.update_player([domanda.rating], [domanda.rd], [1.0 if corretta else 0.0])
        rd = g.rd if calibrazione else max(g.rd, self.min_rd)
        return Valutazione(g.rating, rd)
