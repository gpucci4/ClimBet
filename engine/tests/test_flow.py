import random

import pytest

from climbetter_engine.elo import expected_score, rating_for_expected
from climbetter_engine.engine import Engine, SessionState
from climbetter_engine.flow import (TARGET_MAX, TARGET_MIN, FlowState, answer_signal, confidence,
                                    relative_time, target_rating, time_limit_ms)

QUESTIONS = {f"q-{r}": float(r) for r in range(600, 1450, 50)}  # rating da 600 a 1400, ogni 50


def env(kind, payload, session="s1"):
    return {"eventId": "e", "type": kind, "version": 1, "occurredAt": "2026-12-19T10:00:00Z",
            "sessionId": session, "playerId": "p1", "payload": payload}


def play(eng, qid, index, correct, time_ms, stake, phase="playing", timed_out=False):
    eng.handle(env("QuestionServed", {"servedId": f"sv{index}", "questionId": qid, "index": index}))
    return eng.handle(env("AnswerSubmitted", {
        "servedId": f"sv{index}", "questionId": qid, "optionId": None if timed_out else "x",
        "correct": correct, "stake": stake, "balanceBefore": 1000, "responseTimeMs": time_ms,
        "timeLimitMs": 15000, "timedOut": timed_out, "phase": phase}))


# --- Elo inverso -----------------------------------------------------------------------------

@pytest.mark.parametrize("p", [0.5, 0.6, 0.7, 0.8])
def test_rating_for_expected_e_l_inverso_di_expected_score(p):
    assert expected_score(1000, rating_for_expected(1000, p)) == pytest.approx(p)


def test_obiettivo_alto_vuol_dire_domanda_piu_facile():
    assert rating_for_expected(1000, 0.5) == pytest.approx(1000)
    assert rating_for_expected(1000, 0.8) < rating_for_expected(1000, 0.6) < 1000


# --- Segnale di una risposta ---------------------------------------------------------------

def test_tempo_relativo_usa_il_riferimento_senza_timer():
    assert relative_time(3000, 15000) == pytest.approx(0.2)
    assert relative_time(7500, None) == pytest.approx(0.5)  # riferimento 15 s


def test_sicurezza_solo_in_partita_e_non_con_puntata_obbligata():
    assert confidence(500, 1000, "playing") == pytest.approx(0.5)
    assert confidence(500, 1000, "calibration") is None
    assert confidence(100, 100, "playing") is None


def test_giusta_veloce_e_sicuro_segnala_noia():
    s = answer_signal(0.7, True, 3000, 15000, False, 500, 1000, "playing")
    assert s == pytest.approx(0.3 + 0.3 + 0.2)


def test_sbagliata_per_timeout_segnala_difficolta_e_resta_nei_limiti():
    s = answer_signal(0.7, False, 15000, 15000, True, 100, 1000, "playing")
    assert s == pytest.approx(-1.0)


def test_giusta_ma_lenta_e_insicura_segnala_difficolta():
    assert answer_signal(0.7, True, 13000, 15000, False, 100, 1000, "playing") < 0


def test_sbagliata_con_puntata_alta_non_cambia_il_segnale_della_sicurezza():
    low = answer_signal(0.7, False, 6000, 15000, False, 100, 1000, "playing")
    high = answer_signal(0.7, False, 6000, 15000, False, 900, 1000, "playing")
    assert low == high == pytest.approx(-0.7)


# --- Flow index e obiettivo ------------------------------------------------------------------

def test_obiettivo_parte_da_70_e_resta_nella_fascia():
    assert FlowState().target_probability() == pytest.approx(0.70)
    bored, struggling = FlowState(), FlowState()
    for _ in range(30):
        bored.update(1.0)
        struggling.update(-1.0)
    assert bored.target_probability() == pytest.approx(TARGET_MIN, abs=1e-3)
    assert struggling.target_probability() == pytest.approx(TARGET_MAX, abs=1e-3)
    assert bored.answers == struggling.answers == 30


def test_media_mobile_pesa_di_piu_le_risposte_recenti():
    f = FlowState()
    for s in (1.0, 1.0, 1.0, -1.0):
        f.update(s)
    assert f.index < 0.5  # una sola risposta difficile pesa già molto


def test_target_rating_in_calibrazione_e_al_50_per_cento():
    assert target_rating(1000, FlowState(index=1.0), "calibration") == pytest.approx(1000)
    assert target_rating(1000, FlowState(index=1.0), "playing") == pytest.approx(rating_for_expected(1000, 0.6))
    assert target_rating(1000, FlowState(index=-1.0), "playing") == pytest.approx(rating_for_expected(1000, 0.8))


# --- Tempo per rispondere --------------------------------------------------------------------

@pytest.mark.parametrize("index, ms", [(0.0, 30000), (1.0, 20000), (-1.0, 40000), (0.5, 25000), (-0.5, 35000)])
def test_tempo_30_secondi_di_base_20_se_va_bene_40_se_in_difficolta(index, ms):
    assert time_limit_ms(FlowState(index=index)) == ms


def test_tempo_arrotondato_al_secondo():
    assert time_limit_ms(FlowState(index=0.123)) % 1000 == 0


# --- Integrazione con l'engine --------------------------------------------------------------

def test_in_calibrazione_il_flow_non_si_aggiorna_e_niente_timer():
    eng = Engine(lambda: QUESTIONS, random.Random(0))
    [out] = play(eng, "q-1000", 0, True, 3000, 100, phase="calibration")
    assert out["payload"]["reason"] == "calibration"
    assert "timeLimitMs" not in out["payload"]  # il backend lascia la calibrazione senza timer
    assert eng.sessions["s1"].flow.answers == 0


def test_giocatore_annoiato_riceve_domande_piu_difficili_di_uno_in_difficolta():
    eng = Engine(lambda: QUESTIONS, random.Random(0))
    for s in ("bored", "struggling"):
        eng.sessions[s] = SessionState(rating=1000)

    def answer(session, correct, time_ms, stake, timed_out=False):
        eng.handle(env("QuestionServed", {"servedId": "sv", "questionId": "q-1000", "index": 7}, session))
        [out] = eng.handle(env("AnswerSubmitted", {
            "servedId": "sv", "questionId": "q-1000", "optionId": "x", "correct": correct, "stake": stake,
            "balanceBefore": 1000, "responseTimeMs": time_ms, "timeLimitMs": 15000, "timedOut": timed_out,
            "phase": "playing"}, session))
        return out

    out_b = answer("bored", True, 3000, 500)
    out_s = answer("struggling", False, 15000, 100, timed_out=True)
    assert out_b["payload"]["reason"] == out_s["payload"]["reason"] == "flow"

    bored, struggling = eng.sessions["bored"], eng.sessions["struggling"]
    assert bored.flow.index > 0 > struggling.flow.index
    assert bored.flow.target_probability() < 0.70 < struggling.flow.target_probability()
    # obiettivi: ~901 (p 0.66, rating 1016) contro ~809 (p 0.73, rating 984)
    assert target_rating(bored.rating, bored.flow, "playing") > target_rating(struggling.rating, struggling.flow, "playing")
    # tempo: flow index 0.4 → 26 s, −0.32 → 33 s
    assert out_b["payload"]["timeLimitMs"] == 26000
    assert out_s["payload"]["timeLimitMs"] == 33000
