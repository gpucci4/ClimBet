import random

from climbetter_engine.convergence import (MAX_PLAYING, MIN_PER_CATEGORY, MIN_PLAYING, STABLE_RANGE,
                                           STABLE_WINDOW, categories_covered, is_stable, rating_converged)
from climbetter_engine.engine import Engine

CATS = {"A", "B"}
FULL = {"A": MIN_PER_CATEGORY, "B": MIN_PER_CATEGORY}
STABLE = [1000.0] * STABLE_WINDOW


def test_rating_stabile_solo_se_resta_in_una_fascia_stretta():
    assert is_stable(STABLE)
    assert is_stable([1000 + (i % 2) * STABLE_RANGE for i in range(STABLE_WINDOW)])
    assert not is_stable([1000 + i * 20 for i in range(STABLE_WINDOW)])  # sale sempre: non è fermo
    assert not is_stable(STABLE[:-1])  # troppe poche risposte


def test_tutte_le_materie_devono_avere_abbastanza_risposte():
    assert categories_covered(FULL, CATS)
    assert not categories_covered({"A": 5, "B": MIN_PER_CATEGORY - 1}, CATS)
    assert categories_covered({}, set())  # engine senza categorie: nessun vincolo


def test_regole_di_fine_partita():
    assert not rating_converged(MIN_PLAYING - 1, STABLE, FULL, CATS)  # troppo presto
    assert not rating_converged(MIN_PLAYING, STABLE, {"A": 9, "B": 1}, CATS)  # una materia scoperta
    assert not rating_converged(MIN_PLAYING, [900.0, 1100.0] * 4, FULL, CATS)  # rating che si muove
    assert rating_converged(MIN_PLAYING, STABLE, FULL, CATS)
    assert rating_converged(MAX_PLAYING, [900.0, 1100.0] * 4, {"A": 1}, CATS)  # al massimo si chiude comunque


# --- nell'engine ---

QUESTIONS = {f"{c}-{r}": float(r) for c in "ABCD" for r in range(500, 2000, 25)}
CATEGORY_OF = {q: q[0] for q in QUESTIONS}


def env(kind, payload):
    return {"eventId": "e", "type": kind, "version": 1, "occurredAt": "2026-12-23T10:00:00Z",
            "sessionId": "s1", "playerId": "p1", "payload": payload}


def play(skill, seed=0, limit=200):
    eng, rng = Engine(lambda: QUESTIONS, random.Random(seed), categories=lambda: CATEGORY_OF), random.Random(seed)
    qid, phase, plans = "A-1000", "calibration", []
    for i in range(limit):
        eng.handle(env("QuestionServed", {"servedId": f"v{i}", "questionId": qid, "index": i}))
        p_ok = 1 / (1 + 10 ** ((QUESTIONS[qid] - skill) / 400))
        [plan] = eng.handle(env("AnswerSubmitted", {
            "servedId": f"v{i}", "questionId": qid, "optionId": "x", "correct": rng.random() < p_ok, "stake": 100,
            "balanceBefore": 1000, "responseTimeMs": 9000, "timeLimitMs": 30000 if phase == "playing" else None,
            "timedOut": False, "phase": phase}))
        plans.append(plan["payload"])
        if plan["payload"].get("ratingConverged"):
            break
        qid, phase = plan["payload"]["questionId"], plan["payload"]["phase"]
    return eng, plans


def test_la_partita_finisce_con_rating_converged_e_senza_domanda():
    for seed in range(5):
        eng, plans = play(1100, seed)
        last = plans[-1]
        assert last["ratingConverged"] is True and last["reason"] == "rating_converged"
        assert "questionId" not in last and last["phase"] == "playing"
        playing = sum(1 for p in plans[:-1] if p["phase"] == "playing") + 1
        assert MIN_PLAYING <= playing <= MAX_PLAYING
        # alla fine ogni materia ha abbastanza risposte per un rating affidabile
        assert all(r["answers"] >= MIN_PER_CATEGORY for r in eng.category_results("s1").values())
        assert len(eng.category_results("s1")) == 4


def test_in_calibrazione_non_finisce_mai():
    _, plans = play(1100)
    calibration = [p for p in plans if p["phase"] == "calibration"]
    assert calibration and not any(p.get("ratingConverged") for p in calibration)
