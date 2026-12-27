"""Domanda di prova: ogni 4–5 domande di partita una domanda più difficile (proposta di Nitti, 27 dic)."""
import random

import pytest

from climbetter_engine.engine import Engine
from climbetter_engine.tattiche import DomandaDiProva

QUESTIONS = {f"q-{r}": float(r) for r in range(500, 1700, 10)}


def env(kind, payload):
    return {"eventId": "e", "type": kind, "version": 1, "occurredAt": "2026-12-27T17:00:00Z",
            "sessionId": "s1", "playerId": "p1", "payload": payload}


def step(eng, qid, index, correct, phase="playing"):
    eng.handle(env("QuestionServed", {"servedId": f"sv{index}", "questionId": qid, "index": index}))
    [out] = eng.handle(env("AnswerSubmitted", {
        "servedId": f"sv{index}", "questionId": qid, "optionId": "x", "correct": correct, "stake": 100,
        "balanceBefore": 1000, "responseTimeMs": 8000, "timeLimitMs": 30000, "timedOut": False, "phase": phase}))
    return out["payload"]


def partita(n, seed=0):
    """Fino a n risposte di partita, tutte giuste; restituisce i piani ricevuti."""
    eng = Engine(lambda: QUESTIONS, random.Random(seed))
    qid, plans = "q-1000", []
    for i in range(n):
        plan = step(eng, qid, i, True)
        if plan.get("ratingConverged"):  # livello stabilito: la partita finisce
            break
        plans.append(plan)
        qid = plan["questionId"]
    return eng, plans


def test_arriva_ogni_4_o_5_domande_di_partita():
    _, plans = partita(30)
    prove = [i for i, p in enumerate(plans) if p["reason"] == "domanda_di_prova"]
    assert len(prove) >= 3
    assert prove[0] in (3, 4)  # dopo la 4ª o 5ª risposta
    assert all(b - a in (4, 5) for a, b in zip(prove, prove[1:]))


def test_e_piu_difficile_delle_domande_normali():
    _, plans = partita(12)  # prime prove: lontane dal tetto della banca (1690)
    r = [QUESTIONS[p["questionId"]] for p in plans]
    prove = [i for i, p in enumerate(plans) if p["reason"] == "domanda_di_prova"]
    assert prove and all(r[i] > r[i - 1] + 150 for i in prove)  # circa 250 punti sopra (35% invece del 70%)


def test_mai_nel_tutorial():
    eng = Engine(lambda: QUESTIONS, random.Random(0))
    qid = "q-1000"
    for i in range(8):
        plan = step(eng, qid, i, True, phase="calibration")
        assert plan["reason"] != "domanda_di_prova"
        qid = plan["questionId"]


def test_prova_sbagliata_non_tocca_flow_e_stato_ma_il_rating_si():
    _, plans = partita(12)
    i = next(i for i, p in enumerate(plans) if p["reason"] == "domanda_di_prova")
    # rigioca fino alla prima prova e sbagliala
    eng, plans = partita(i + 1)
    stato = eng.sessions["s1"]
    flow, nome, rating = stato.flow.index, stato.profilo.stato.nome, stato.rating
    step(eng, plans[-1]["questionId"], i + 1, False)
    assert stato.flow.index == pytest.approx(flow)
    assert stato.profilo.stato.nome == nome
    assert stato.rating < rating  # il rating scende (poco)


def test_prova_azzeccata_fa_salire_il_rating_piu_di_una_domanda_normale():
    _, plans = partita(12)
    i = next(i for i, p in enumerate(plans) if p["reason"] == "domanda_di_prova")
    eng, plans = partita(i + 1)
    stato = eng.sessions["s1"]
    prima = stato.rating
    step(eng, plans[-1]["questionId"], i + 1, True)
    salita_prova = stato.rating - prima
    prima = stato.rating
    step(eng, "q-500", i + 2, True)  # domanda facilissima
    assert salita_prova > stato.rating - prima


def test_la_tattica_non_e_dovuta_prima_della_soglia():
    t = DomandaDiProva()
    t.prossima = 5

    class S:
        class sessione:
            playing_answers = 4
        fase = "playing"
        rng = random.Random(0)

    assert not t.applicabile(S)
    S.sessione.playing_answers = 5
    assert t.applicabile(S)
