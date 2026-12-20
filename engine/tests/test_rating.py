import random

import pytest

from climbetter_engine.engine import CALIBRATION_MAX, CALIBRATION_MIN, Engine
from climbetter_engine.rating import (MIN_RD, START_RD, AdattatoreElo, AdattatoreGlicko, ModelloRating,
                                     Valutazione)

QUESTIONS = {f"q-{r}": float(r) for r in range(500, 1650, 25)}


def env(kind, payload, session="s1"):
    return {"eventId": "e", "type": kind, "version": 1, "occurredAt": "2026-12-20T10:00:00Z",
            "sessionId": session, "playerId": "p1", "payload": payload}


def play(eng, answers):
    """Gioca la calibrazione rispondendo come indicato; restituisce i piani ricevuti."""
    plans, qid = [], "q-1000"
    for i, correct in enumerate(answers):
        eng.handle(env("QuestionServed", {"servedId": f"sv{i}", "questionId": qid, "index": i}))
        [plan] = eng.handle(env("AnswerSubmitted", {
            "servedId": f"sv{i}", "questionId": qid, "optionId": "x", "correct": correct, "stake": 100,
            "balanceBefore": 1000, "responseTimeMs": 5000, "timedOut": False, "phase": "calibration"}))
        plans.append(plan["payload"])
        qid = plan["payload"]["questionId"]
        if plan["payload"]["phase"] == "playing":
            break
    return plans


# --- Adapter: stessa interfaccia per Elo e Glicko ---

@pytest.mark.parametrize("modello", [AdattatoreElo(), AdattatoreGlicko()])
def test_i_due_adattatori_rispettano_l_interfaccia(modello):
    assert isinstance(modello, ModelloRating)
    pari = Valutazione(1000, 100)
    assert modello.probabilita(Valutazione(1000), pari) == pytest.approx(0.5)
    assert modello.probabilita(Valutazione(1200), pari) > 0.5
    giocatore = Valutazione(1000)
    assert modello.aggiorna(giocatore, pari, True, calibrazione=True).rating > 1000
    assert modello.aggiorna(giocatore, pari, False, calibrazione=True).rating < 1000
    assert giocatore == Valutazione(1000)  # la valutazione ricevuta non viene modificata


def test_elo_non_ha_incertezza_glicko_la_riduce():
    domanda = Valutazione(1000, 50)
    assert AdattatoreElo().aggiorna(Valutazione(), domanda, True, True).rd == START_RD
    assert AdattatoreGlicko().aggiorna(Valutazione(), domanda, True, True).rd < START_RD


def test_in_partita_l_rd_non_scende_sotto_il_minimo():
    v, domanda = Valutazione(1000, 80), Valutazione(1000, 50)
    for _ in range(30):
        v = AdattatoreGlicko().aggiorna(v, domanda, True, calibrazione=False)
    assert v.rd == MIN_RD


def test_rating_prudente():
    assert Valutazione(1200, 100).prudente() == 1000


# --- Fine della calibrazione decisa dall'engine (campo phase) ---

def test_prima_di_5_risposte_resta_in_calibrazione_senza_timer():
    plans = play(Engine(lambda: QUESTIONS, random.Random(0)), [True, False, True, False])
    assert all(p["phase"] == "calibration" and "timeLimitMs" not in p for p in plans)


def test_rating_che_oscilla_chiude_la_calibrazione_alla_quinta():
    plans = play(Engine(lambda: QUESTIONS, random.Random(0)), [True, False, True, False, True, False])
    assert len(plans) == CALIBRATION_MIN
    assert plans[-1]["phase"] == "playing"
    assert plans[-1]["timeLimitMs"] == 30000  # anche la prima domanda della partita ha il timer dell'engine
    assert plans[-1]["reason"] == "flow"


def test_rating_che_sale_sempre_allunga_la_calibrazione_fino_a_8():
    plans = play(Engine(lambda: QUESTIONS, random.Random(0)), [True] * 10)
    assert len(plans) == CALIBRATION_MAX
    assert [p["phase"] for p in plans] == ["calibration"] * 7 + ["playing"]


def test_appena_si_stabilizza_dopo_la_quinta_chiude():
    # sale per 5 risposte, poi la prima sbagliata fa oscillare il rating: calibrazione chiusa alla 6ª
    plans = play(Engine(lambda: QUESTIONS, random.Random(0)), [True] * 5 + [False, True, True])
    assert len(plans) == 6 and plans[-1]["phase"] == "playing"


def test_in_partita_la_fase_resta_playing():
    eng = Engine(lambda: QUESTIONS, random.Random(0))
    eng.handle(env("QuestionServed", {"servedId": "sv9", "questionId": "q-1000", "index": 9}))
    [plan] = eng.handle(env("AnswerSubmitted", {
        "servedId": "sv9", "questionId": "q-1000", "optionId": "x", "correct": True, "stake": 100,
        "balanceBefore": 1000, "responseTimeMs": 5000, "timedOut": False, "phase": "playing"}))
    assert plan["payload"]["phase"] == "playing" and "timeLimitMs" in plan["payload"]
