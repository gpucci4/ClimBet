import random

from climbetter_engine.engine import Engine

QUESTIONS = {f"q-{r}": float(r) for r in range(600, 1450, 50)}


def env(kind, payload, session="s1"):
    return {"eventId": "e", "type": kind, "version": 1, "occurredAt": "2026-12-19T16:00:00Z",
            "sessionId": session, "playerId": "p1", "payload": payload}


def served(qid, index, session="s1"):
    return env("QuestionServed", {"servedId": f"sv{index}", "questionId": qid, "index": index}, session)


def answered(qid, index, correct, session="s1", phase="calibration"):
    return env("AnswerSubmitted", {"servedId": f"sv{index}", "questionId": qid, "optionId": "x", "correct": correct,
                                   "stake": 100, "balanceBefore": 1000, "responseTimeMs": 5000, "timedOut": False,
                                   "phase": phase}, session)


def test_rating_finale_segue_il_rating_dell_engine_arrotondato():
    eng = Engine(lambda: QUESTIONS, random.Random(0))
    assert eng.final_rating("s1") is None  # sessione sconosciuta
    eng.handle(served("q-1000", 0))
    assert eng.final_rating("s1") == 1000  # nessuna risposta: rating di partenza
    eng.handle(answered("q-1000", 0, correct=True))
    assert eng.final_rating("s1") == 1175  # Glicko: RD iniziale 350, domanda alla pari
    assert eng.final_rating("s1") == round(eng.sessions["s1"].rating)


def test_rating_finale_scende_se_sbaglia():
    eng = Engine(lambda: QUESTIONS, random.Random(0))
    eng.handle(served("q-1000", 0))
    eng.handle(answered("q-1000", 0, correct=False))
    assert eng.final_rating("s1") == 825


def test_engine_avviato_a_partita_in_corso_non_scrive_il_rating():
    # l'engine si è perso l'inizio (es. riavvio): il suo rating ripartirebbe da 1000, quindi meglio la stima del backend
    eng = Engine(lambda: QUESTIONS, random.Random(0))
    eng.handle(served("q-1000", 5))
    eng.handle(answered("q-1000", 5, correct=True, phase="playing"))
    assert eng.final_rating("s1") is None


def test_risposta_senza_question_served_non_vale_come_inizio_partita():
    eng = Engine(lambda: QUESTIONS, random.Random(0))
    eng.handle(answered("q-1000", 0, correct=True))
    assert eng.final_rating("s1") is None


def test_dopo_session_ended_niente_rating():
    eng = Engine(lambda: QUESTIONS, random.Random(0))
    eng.handle(served("q-1000", 0))
    eng.handle(answered("q-1000", 0, correct=True))
    eng.handle(env("SessionEnded", {"reason": "player_quit", "questionsAnswered": 1, "correctCount": 1,
                                    "finalBalance": 1000}))
    assert eng.final_rating("s1") is None


def test_sessioni_diverse_hanno_rating_separati():
    eng = Engine(lambda: QUESTIONS, random.Random(0))
    for s, ok in (("a", True), ("b", False)):
        eng.handle(served("q-1000", 0, session=s))
        eng.handle(answered("q-1000", 0, correct=ok, session=s))
    assert eng.final_rating("a") == 1175
    assert eng.final_rating("b") == 825
