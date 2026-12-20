"""Glicko (Glickman, 1999): come Elo, ma ogni rating ha anche una deviazione (RD) che misura quanto è incerto.

Questa classe ha di proposito un'interfaccia "da libreria esterna" (nomi inglesi, liste di avversari):
l'engine non la usa direttamente ma attraverso AdattatoreGlicko (pattern Adapter, vedi rating.py).
"""
import math

Q = math.log(10) / 400


def g(rd: float) -> float:
    """Peso di un avversario: più il suo rating è incerto, meno conta il risultato contro di lui."""
    return 1 / math.sqrt(1 + 3 * Q * Q * rd * rd / (math.pi ** 2))


def expected(rating: float, opponent: float, opponent_rd: float) -> float:
    """Probabilità di vincere (qui: rispondere giusto) contro un avversario (qui: una domanda)."""
    return 1 / (1 + 10 ** (-g(opponent_rd) * (rating - opponent) / 400))


class GiocatoreGlicko:
    def __init__(self, rating: float = 1500.0, rd: float = 350.0):
        self.rating = rating
        self.rd = rd

    def update_player(self, ratings: list[float], rds: list[float], outcomes: list[float]) -> None:
        """Aggiorna rating e RD dopo un periodo con le partite indicate (outcome 1 = vinta, 0 = persa)."""
        d_inv = 0.0  # 1/d²: informazione raccolta nel periodo
        delta = 0.0
        for r, rd, s in zip(ratings, rds, outcomes):
            e = expected(self.rating, r, rd)
            d_inv += Q * Q * g(rd) ** 2 * e * (1 - e)
            delta += g(rd) * (s - e)
        precision = 1 / self.rd ** 2 + d_inv
        self.rating += Q / precision * delta
        self.rd = math.sqrt(1 / precision)
