"""Elo di base (formula di CLAUDE.md, sezione 6). Parametri SEGNAPOSTO: li tara l'area 3 col simulatore."""

START_RATING = 1000.0
K_CALIBRATION = 64  # K alto in calibrazione: la stima si muove in fretta
K_PLAYING = 32


def expected_score(player: float, question: float) -> float:
    """Probabilità attesa di risposta corretta."""
    return 1 / (1 + 10 ** ((question - player) / 400))


def update_rating(player: float, question: float, correct: bool, k: float) -> float:
    return player + k * ((1.0 if correct else 0.0) - expected_score(player, question))
