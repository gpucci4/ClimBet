"""Stima della zona di flow (tattica 1, CLAUDE.md sezioni 1 e 6).

Idea: il flow corrisponde a una probabilità di successo attesa "giusta", nella fascia 60–80%.
Dopo ogni risposta si legge un segnale: positivo = il giocatore si annoia (troppo facile),
negativo = è in difficoltà (troppo difficile). Il segnale combina tre fonti:
  1. sorpresa rispetto all'Elo: esito (1/0) meno la probabilità attesa;
  2. tempo di risposta relativo al limite (o a un tempo di riferimento se non c'è timer);
  3. sicurezza = puntata relativa (stake / balanceBefore), solo in partita.
La media mobile esponenziale dei segnali (flow index, tra −1 e 1) sposta la probabilità obiettivo:
annoiato → obiettivo più basso → domande più difficili; in difficoltà → domande più facili.
Dalla probabilità obiettivo si ricava il rating della domanda da proporre (Elo inverso).
"""
from dataclasses import dataclass

from .elo import rating_for_expected

# Parametri SEGNAPOSTO: vanno tarati con il simulatore e con i test reali.
TARGET_BASE = 0.70          # probabilità di successo obiettivo con flow index 0
TARGET_SPAN = 0.10          # flow index ±1 sposta l'obiettivo di ±0.10 → fascia 0.60–0.80
TARGET_MIN, TARGET_MAX = 0.60, 0.80
TARGET_CALIBRATION = 0.50   # in calibrazione: al 50% ogni risposta dà il massimo di informazione all'Elo
EMA_ALPHA = 0.4             # peso dell'ultima risposta nella media mobile
REFERENCE_TIME_MS = 15000   # tempo di riferimento quando la domanda non ha timer
FAST, SLOW = 0.35, 0.80     # soglie sul tempo relativo (tempo / limite)
LOW_CONF, HIGH_CONF = 0.15, 0.40  # soglie sulla puntata relativa
W_SPEED = 0.3               # peso del tempo nel segnale
W_CONF = 0.2                # peso della sicurezza nel segnale
MIN_STAKE = 100             # con saldo <= puntata minima si punta tutto per forza: la puntata non dice nulla
# Tempo per rispondere in partita (deciso con l'area 3, 19 dic): 30 s di base, 20 s se il giocatore
# va bene e veloce (flow index +1), 40 s se è in difficoltà (flow index −1); in mezzo cresce in modo lineare.
TIME_BASE_MS, TIME_MIN_MS, TIME_MAX_MS = 30000, 20000, 40000


def clamp(x: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, x))


def relative_time(response_time_ms: int, time_limit_ms: int | None) -> float:
    """Tempo usato rispetto al limite (0 = istantaneo, 1 = al limite)."""
    limit = time_limit_ms or REFERENCE_TIME_MS
    return response_time_ms / limit if limit > 0 else 0.0


def confidence(stake: int, balance_before: int, phase: str) -> float | None:
    """Puntata relativa; None se non è informativa (calibrazione o puntata obbligata)."""
    if phase != "playing" or balance_before <= MIN_STAKE:
        return None
    return stake / balance_before


def answer_signal(expected: float, correct: bool, response_time_ms: int, time_limit_ms: int | None,
                  timed_out: bool, stake: int, balance_before: int, phase: str) -> float:
    """Segnale di una risposta tra −1 (troppo difficile) e +1 (troppo facile)."""
    s = (1.0 if correct else 0.0) - expected  # sorpresa: > 0 se è andata meglio del previsto

    t = relative_time(response_time_ms, time_limit_ms)
    if timed_out or t >= SLOW:
        s -= W_SPEED   # lento o bloccato: fatica, anche se la risposta è giusta
    elif correct and t <= FAST:
        s += W_SPEED   # giusta e veloce: probabilmente troppo facile
    # sbagliata e veloce = tirata a caso: basta la sorpresa negativa

    conf = confidence(stake, balance_before, phase)
    if conf is not None and correct:
        if conf >= HIGH_CONF:
            s += W_CONF  # giusta e sicuro: ha margine
        elif conf <= LOW_CONF:
            s -= W_CONF  # giusta ma insicuro: era al limite
    # sbagliata con puntata alta = misconcezione: la gestiranno i distrattori su misura, non il flow
    return clamp(s, -1.0, 1.0)


@dataclass
class FlowState:
    index: float = 0.0  # media mobile dei segnali: > 0 annoiato, < 0 in difficoltà
    answers: int = 0    # risposte in partita usate per la stima

    def update(self, signal: float) -> None:
        self.index = clamp((1 - EMA_ALPHA) * self.index + EMA_ALPHA * signal, -1.0, 1.0)
        self.answers += 1

    def target_probability(self) -> float:
        return clamp(TARGET_BASE - TARGET_SPAN * self.index, TARGET_MIN, TARGET_MAX)


def time_limit_ms(flow: FlowState) -> int:
    """Tempo per la prossima domanda in partita, arrotondato al secondo."""
    span = (TIME_MAX_MS - TIME_MIN_MS) / 2
    ms = clamp(TIME_BASE_MS - span * flow.index, TIME_MIN_MS, TIME_MAX_MS)
    return int(round(ms / 1000)) * 1000


def target_rating(player_rating: float, flow: FlowState, phase: str) -> float:
    """Rating della domanda ideale per la prossima risposta."""
    p = TARGET_CALIBRATION if phase == "calibration" else flow.target_probability()
    return rating_for_expected(player_rating, p)
