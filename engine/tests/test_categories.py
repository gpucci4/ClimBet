import random
from collections import Counter

import pytest

from climbetter_engine.categories import (MAX_WEIGHT, MIN_WEIGHT, CategoryState, choose_category, weight)
from climbetter_engine.engine import Engine
from climbetter_engine.rating import Valutazione

CATS = ["Analisi", "Fisica", "Programmazione", "Reti"]
# 30 domande per categoria, rating da 500 a 1950
QUESTIONS = {f"{c[:3]}-{r}": float(r) for c in CATS for r in range(500, 2000, 50)}
CATEGORY_OF = {q: c for c in CATS for q in QUESTIONS if q.startswith(c[:3])}


def env(kind, payload):
    return {"eventId": "e", "type": kind, "version": 1, "occurredAt": "2026-12-20T10:00:00Z",
            "sessionId": "s1", "playerId": "p1", "payload": payload}


def play(eng, answer, n, first="Ana-1000"):
    """Gioca n domande; answer(categoria, rating domanda, fase) -> giusta?. Restituisce [(categoria, rating, piano)]."""
    out, qid, phase = [], first, "calibration"
    for i in range(n):
        eng.handle(env("QuestionServed", {"servedId": f"sv{i}", "questionId": qid, "index": i}))
        [plan] = eng.handle(env("AnswerSubmitted", {
            "servedId": f"sv{i}", "questionId": qid, "optionId": "x",
            "correct": answer(CATEGORY_OF[qid], QUESTIONS[qid], phase), "stake": 100, "balanceBefore": 1000,
            "responseTimeMs": 8000, "timeLimitMs": 30000 if phase == "playing" else None, "timedOut": False,
            "phase": phase}))
        out.append((CATEGORY_OF[qid], QUESTIONS[qid], plan["payload"]))
        if plan["payload"].get("ratingConverged"):  # livello stabilito: partita finita
            break
        qid, phase = plan["payload"]["questionId"], plan["payload"]["phase"]
    return out


def engine(seed=0):
    return Engine(lambda: QUESTIONS, random.Random(seed), categories=lambda: CATEGORY_OF)


# --- regole di scelta della categoria ---

def test_peso_tra_meta_e_doppio():
    assert weight(1000, 1000) == 1
    assert weight(800, 1000) == pytest.approx(2)
    assert weight(1200, 1000) == pytest.approx(0.5)
    assert weight(0, 1000) == MAX_WEIGHT and weight(3000, 1000) == MIN_WEIGHT


def test_mai_tre_volte_di_fila_la_stessa_categoria():
    st = CategoryState(recent=["Fisica", "Fisica"])
    rng = random.Random(0)
    for phase in ("calibration", "playing"):
        for _ in range(50):
            assert choose_category(st, CATS, 1000, phase, rng) != "Fisica"
    assert choose_category(st, ["Fisica"], 1000, "playing", rng) == "Fisica"  # se è l'unica rimasta, va bene


def test_in_calibrazione_sceglie_tra_le_categorie_viste_meno():
    st = CategoryState(served={"Analisi": 2, "Fisica": 1, "Programmazione": 1, "Reti": 2})
    rng = random.Random(0)
    assert {choose_category(st, CATS, 1000, "calibration", rng) for _ in range(40)} == {"Fisica", "Programmazione"}


def test_in_partita_la_debole_esce_di_piu_ma_la_forte_non_sparisce():
    st = CategoryState(offsets={"Fisica": Valutazione(-300, 80), "Programmazione": Valutazione(300, 80)})
    rng = random.Random(1)
    n = Counter()
    for _ in range(900):
        c = choose_category(st, CATS, 1000, "playing", rng)
        st.served_question(c)
        n[c] += 1
    # pesi: Fisica 2, Analisi 1, Reti 1, Programmazione 0.5 -> proporzioni 4:2:2:1
    assert n["Fisica"] / n["Analisi"] == pytest.approx(2, rel=0.1)
    assert n["Programmazione"] / n["Analisi"] == pytest.approx(0.5, rel=0.1)


def test_rotazione_bilanciata_ma_non_prevedibile():
    st, rng = CategoryState(), random.Random(2)
    seq = []
    for _ in range(24):  # stesso livello in tutte le materie: 24 domande = 6 per categoria
        c = choose_category(st, CATS, 1000, "playing", rng)
        st.served_question(c)
        seq.append(c)
    count = Counter(seq)
    assert max(count.values()) - min(count.values()) <= 2  # bilanciate
    blocks = [tuple(seq[i:i + 4]) for i in range(0, 24, 4)]
    assert len(set(blocks)) > 1  # ma non sempre nello stesso ordine


def test_nessuna_categoria_disponibile():
    assert choose_category(CategoryState(), [], 1000, "playing", random.Random(0)) is None


# --- integrazione nell'engine ---

def test_tutte_le_categorie_girano_e_nessuna_tre_volte_di_fila():
    cats = [c for c, _, _ in play(engine(), lambda c, r, ph: r < 1000, 40)]
    assert set(cats) == set(CATS)
    assert all(not (a == b == c) for a, b, c in zip(cats, cats[1:], cats[2:]))


def test_calibrazione_tocca_categorie_diverse():
    cats = [c for c, _, p in play(engine(), lambda c, r, ph: r < 1000, 5)]
    assert len(set(cats)) == 4  # 5 domande, 4 categorie: le vede tutte


def test_difficolta_diversa_per_categoria():
    # forte in Programmazione (sa tutto fino a 1500), debole in Fisica (solo fino a 700), 1000 nelle altre
    skill = {"Programmazione": 1500, "Fisica": 700, "Analisi": 1000, "Reti": 1000}
    eng = engine(3)
    games = play(eng, lambda c, r, ph: r <= skill[c], 60)
    cats = eng.sessions["s1"].categories
    ratings = {c: cats.estimate(c, eng.sessions["s1"].rating) for c in cats.offsets}
    assert ratings["Programmazione"] > ratings["Analisi"] > ratings["Fisica"]
    late = games[len(games) // 2:]  # seconda metà della partita: le stime per materia si sono assestate
    asked = {c: [r for cc, r, _ in late if cc == c] for c in CATS}
    assert sum(asked["Programmazione"]) / len(asked["Programmazione"]) > sum(asked["Fisica"]) / len(asked["Fisica"])
    count = Counter(c for c, _, _ in late)
    assert count["Fisica"] > count["Programmazione"] > 0  # la debole esce di più, la forte non sparisce


def test_category_ratings_da_salvare():
    eng = engine()
    play(eng, lambda c, r, ph: True, 6)
    saved = eng.category_ratings("s1")
    assert set(saved) <= set(CATS) and len(saved) == 4
    assert all(isinstance(v, int) for v in saved.values())
    assert eng.category_ratings("altra") is None


def test_senza_categorie_l_engine_funziona_come_prima():
    eng = Engine(lambda: QUESTIONS, random.Random(0))
    eng.handle(env("QuestionServed", {"servedId": "sv0", "questionId": "Ana-1000", "index": 0}))
    [plan] = eng.handle(env("AnswerSubmitted", {"servedId": "sv0", "questionId": "Ana-1000", "optionId": "x",
                                                "correct": True, "stake": 100, "balanceBefore": 1000,
                                                "responseTimeMs": 3000, "timedOut": False, "phase": "calibration"}))
    assert plan["payload"]["questionId"] in QUESTIONS
    assert eng.category_ratings("s1") == {}


def test_category_results_con_numero_di_risposte_e_rating_prudente():
    eng = engine()
    games = play(eng, lambda c, r, ph: True, 10)
    res = eng.category_results("s1")
    seen = Counter(c for c, _, _ in games)
    assert {c: r["answers"] for c, r in res.items()} == dict(seen)
    for r in res.values():
        assert abs(r["prudent"] - (r["rating"] - 2 * r["rd"])) <= 2  # differenza solo per arrotondamento
    assert eng.category_results("altra") is None


def test_le_materie_seguono_il_rating_generale():
    # una materia vista presto non resta "congelata": se il rating generale scende, scende anche lei
    st = CategoryState(offsets={"Fisica": Valutazione(50, 100)}, answers={"Fisica": 3})
    assert st.estimate("Fisica", 1000) == 1050
    assert st.estimate("Fisica", 600) == 650
    assert st.estimate("Reti", 600) == 600  # mai vista: rating generale


def test_gli_scarti_si_bilanciano_a_zero():
    st, rng = CategoryState(), random.Random(0)
    for i in range(30):
        st.update(CATS[i % 4], 1000, Valutazione(1000, 50), rng.random() < 0.3)
    total = sum(st.answers[c] for c in st.offsets)
    assert sum(v.rating * st.answers[c] for c, v in st.offsets.items()) / total == pytest.approx(0, abs=1e-6)


def test_chi_va_male_ovunque_non_ha_tutte_le_materie_deboli():
    # sbaglia quasi tutto, in ogni materia allo stesso modo: il rating generale scende, gli scarti restano piccoli
    eng = engine(5)
    rng = random.Random(5)
    play(eng, lambda c, r, ph: rng.random() < 0.2, 40)
    res, final = eng.category_results("s1"), eng.final_rating("s1")
    assert all(abs(r["rating"] - final) < 150 for r in res.values())


def test_lo_scarto_diventa_piu_preciso_con_piu_risposte_e_non_dipende_dall_ordine():
    from climbetter_engine.categories import CATEGORY_SPREAD, estimate_offset
    answers = [(1000.0, 50.0, 0.0), (900.0, 50.0, 0.0), (1100.0, 50.0, 1.0), (800.0, 50.0, 0.0)]
    a, b = estimate_offset(answers, 1000), estimate_offset(list(reversed(answers)), 1000)
    assert a.rating == pytest.approx(b.rating) and a.rating < 0  # 1 giusta su 4 al suo livello: sotto la media
    assert estimate_offset([], 1000) == Valutazione(0, CATEGORY_SPREAD)
    assert estimate_offset(answers * 3, 1000).rd < a.rd < CATEGORY_SPREAD
