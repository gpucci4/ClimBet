import random

from climbetter_engine.elo import expected_score, update_rating
from climbetter_engine.engine import Engine, SessionState
from climbetter_engine.planner import choose_question

QUESTIONS = {"q-easy": 700.0, "q-mid": 1000.0, "q-mid2": 1020.0, "q-hard": 1500.0, "q-top": 1600.0}


def env(kind, payload, session="s1"):
    return {"eventId": "e", "type": kind, "version": 1, "occurredAt": "2026-12-18T10:00:00Z",
            "sessionId": session, "playerId": "p1", "payload": payload}


def served(qid, index, served_id=None):
    return env("QuestionServed", {"servedId": served_id or f"sv{index}", "questionId": qid, "index": index})


def answered(qid, index, correct, phase="calibration", served_id=None):
    return env("AnswerSubmitted", {"servedId": served_id or f"sv{index}", "questionId": qid, "optionId": "x",
                                   "correct": correct, "stake": 100, "balanceBefore": 1000,
                                   "responseTimeMs": 3000, "timedOut": False, "phase": phase})


def test_expected_score_uguale_a_mezzo_a_parita_di_rating():
    assert expected_score(1000, 1000) == 0.5
    assert expected_score(1200, 1000) > 0.5 > expected_score(800, 1000)


def test_update_rating_sale_se_giusta_e_scende_se_sbagliata():
    assert update_rating(1000, 1000, True, 32) == 1016
    assert update_rating(1000, 1000, False, 32) == 984


def test_choose_question_sceglie_vicino_al_rating_e_non_ripete():
    rng = random.Random(1)
    for _ in range(20):
        assert choose_question(QUESTIONS, 1000, set(), rng, pool=2) in {"q-mid", "q-mid2"}
    assert choose_question(QUESTIONS, 1000, {"q-mid", "q-mid2"}, rng, pool=1) == "q-easy"
    assert choose_question(QUESTIONS, 1000, set(QUESTIONS), rng, pool=1) == "q-mid"  # finite: ripete
    assert choose_question({}, 1000, set(), rng) is None


def test_answer_produce_question_planned_con_afterindex_corretto():
    eng = Engine(lambda: QUESTIONS, random.Random(0))
    assert eng.handle(served("q-mid", 0)) == []
    [out] = eng.handle(answered("q-mid", 0, correct=True))
    assert out["type"] == "QuestionPlanned"
    assert out["sessionId"] == "s1" and out["playerId"] == "p1" and out["version"] == 1
    p = out["payload"]
    assert p["afterIndex"] == 0
    assert p["questionId"] in QUESTIONS and p["questionId"] != "q-mid"
    assert p["playerRating"] == 1175.0  # Glicko: prima risposta con RD 350, salto ampio


def test_rating_alto_porta_a_domande_difficili():
    eng = Engine(lambda: QUESTIONS, random.Random(0))
    eng.sessions["s1"] = SessionState(rating=1580)
    eng.handle(served("q-easy", 3))
    [out] = eng.handle(answered("q-easy", 3, correct=True, phase="playing"))
    assert out["payload"]["questionId"] in {"q-hard", "q-top", "q-mid2"}
    assert out["payload"]["afterIndex"] == 3


def test_senza_question_served_non_pianifica():
    eng = Engine(lambda: QUESTIONS)
    assert eng.handle(answered("q-mid", 0, correct=False)) == []
    assert eng.sessions["s1"].rating < 1000  # il rating però si aggiorna


def test_session_ended_libera_lo_stato_e_tipi_sconosciuti_ignorati():
    eng = Engine(lambda: QUESTIONS)
    eng.handle(served("q-mid", 0))
    assert eng.handle(env("Boh", {})) == []
    assert eng.handle(env("SessionEnded", {"reason": "player_quit"})) == []
    assert "s1" not in eng.sessions
