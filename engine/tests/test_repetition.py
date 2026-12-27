import random

import pytest

from climbetter_engine.engine import Engine
from climbetter_engine.repetition import Pending, RepetitionState, pick_repeat

AVAILABLE = {"q-a": 1000.0, "q-b": 1000.0}


class FixedRng(random.Random):
    """random() restituisce sempre lo stesso valore: 0.0 = il ritorno arriva appena può, 0.999 = solo alla garanzia."""

    def __init__(self, value):
        super().__init__(0)
        self.value = value

    def random(self):
        return self.value


def wrong_at(index, qid="q-a", phase="playing"):
    st = RepetitionState()
    st.record(qid, index, False, phase, is_repeat=False)
    return st


# --- Finestre e garanzia ---------------------------------------------------------------------

def test_errore_apre_la_prima_finestra_dalla_terza_alla_sesta_domanda():
    st = wrong_at(10)
    assert st.pending["q-a"].window() == (13, 16)
    for nxt in (11, 12):  # troppo presto, anche con il caso favorevole
        assert pick_repeat(st, nxt, 0.0, AVAILABLE, FixedRng(0.0)) is None
    assert pick_repeat(st, 13, 0.0, AVAILABLE, FixedRng(0.0)) == "q-a"


def test_dentro_la_finestra_la_probabilita_cresce_e_all_ultima_torna_comunque():
    st = wrong_at(10)
    # con random() = 0.6: a 13 la probabilità è 1/4, a 14 è 2/4, a 15 è 3/4
    assert pick_repeat(st, 13, 0.0, AVAILABLE, FixedRng(0.6)) is None
    assert pick_repeat(st, 14, 0.0, AVAILABLE, FixedRng(0.6)) is None
    assert pick_repeat(st, 15, 0.0, AVAILABLE, FixedRng(0.6)) == "q-a"
    assert pick_repeat(st, 16, 0.0, AVAILABLE, FixedRng(0.999)) == "q-a"  # garanzia


def test_frequenza_dei_ritorni_dentro_la_finestra():
    # con un rng vero, in media il ritorno cade dentro la finestra e mai prima o dopo
    rng = random.Random(42)
    when = []
    for _ in range(500):
        st = wrong_at(0)
        nxt = 1
        while pick_repeat(st, nxt, 0.0, AVAILABLE, rng) is None:
            nxt += 1
        when.append(nxt)
    assert min(when) == 3 and max(when) == 6
    assert len(set(when)) == 4  # usa tutta la finestra: non è a passo fisso


def test_giocatore_in_difficolta_aspetta_ma_la_garanzia_vale_lo_stesso():
    st = wrong_at(10)
    assert pick_repeat(st, 15, -0.5, AVAILABLE, FixedRng(0.0)) is None
    assert pick_repeat(st, 16, -0.5, AVAILABLE, FixedRng(0.999)) == "q-a"


def test_almeno_due_domande_nuove_tra_due_ripetizioni_anche_alla_garanzia():
    st = wrong_at(10)
    st.planned(repeat=True)
    assert pick_repeat(st, 16, 0.0, AVAILABLE, FixedRng(0.0)) is None
    st.planned(repeat=False)
    assert pick_repeat(st, 17, 0.0, AVAILABLE, FixedRng(0.0)) is None
    st.planned(repeat=False)
    assert pick_repeat(st, 18, 0.0, AVAILABLE, FixedRng(0.999)) == "q-a"  # la finestra è slittata di poco


def test_domanda_tolta_dalla_banca_non_torna():
    st = wrong_at(10)
    assert pick_repeat(st, 16, 0.0, {"q-b": 1000.0}, FixedRng(0.0)) is None


def test_torna_prima_quella_con_la_finestra_che_scade_prima():
    st = RepetitionState()
    st.record("q-b", 4, False, "playing", is_repeat=False)  # finestra 7–10
    st.record("q-a", 6, False, "playing", is_repeat=False)  # finestra 9–12
    assert pick_repeat(st, 9, 0.0, AVAILABLE, FixedRng(0.0)) == "q-b"


# --- Esito dei ritorni ------------------------------------------------------------------------

def test_vendetta_riuscita_toglie_la_domanda():
    st = wrong_at(10)
    st.record("q-a", 14, True, "playing", is_repeat=True)
    assert "q-a" not in st.pending and st.won == 1


def test_secondo_errore_apre_una_finestra_piu_larga_e_al_terzo_si_abbandona():
    st = wrong_at(10)
    st.record("q-a", 14, False, "playing", is_repeat=True)
    assert st.pending["q-a"].window() == (20, 24)  # dalla 6ª alla 10ª dopo il nuovo errore
    st.record("q-a", 22, False, "playing", is_repeat=True)
    assert "q-a" not in st.pending and st.lost == 1  # massimo 2 ritorni


def test_errori_della_calibrazione_partono_con_la_partita():
    st = wrong_at(2, phase="calibration")
    assert st.pending["q-a"].wrong_at is None
    assert pick_repeat(st, 20, 0.0, AVAILABLE, FixedRng(0.0)) is None  # finestra non ancora aperta
    st.record("q-b", 6, True, "playing", is_repeat=False)  # prima risposta della partita
    assert st.pending["q-a"].window() == (9, 12)


def test_errori_della_calibrazione_scaglionati_nell_ordine():
    st = RepetitionState()
    for i, qid in enumerate(["c1", "c2", "c3"]):
        st.record(qid, i, False, "calibration", is_repeat=False)
    st.record("p0", 6, True, "playing", is_repeat=False)
    assert [st.pending[q].window() for q in ("c1", "c2", "c3")] == [(9, 12), (11, 14), (13, 16)]


def test_ritmo_tanti_errori_in_calibrazione_ma_domande_gia_viste_al_massimo_una_su_tre():
    # caso peggiore: 6 errori su 6 in calibrazione, poi in partita risponde giusto a tutto (nessun nuovo errore)
    rng = random.Random(3)
    st = RepetitionState()
    for i in range(6):
        st.record(f"c{i}", i, False, "calibration", is_repeat=False)
    available = {f"c{i}": 1000.0 for i in range(6)}
    served = []
    for index in range(6, 40):
        st.record(served[-1] if served and served[-1] else "nuova", index, True, "playing",
                  is_repeat=bool(served and served[-1]))
        repeat = pick_repeat(st, index + 1, 0.0, available, rng)
        st.planned(repeat is not None)
        served.append(repeat)
    positions = [i for i, r in enumerate(served) if r]
    assert len(positions) == 6 and st.won == 6           # tornano tutte, una volta sola
    assert all(b - a >= 3 for a, b in zip(positions, positions[1:]))  # almeno 2 domande nuove in mezzo
    assert len(positions) / (positions[-1] + 1) <= 1 / 3 + 1e-9


def test_is_repeat_solo_per_le_domande_in_attesa():
    st = wrong_at(10)
    assert st.is_repeat("q-a") and not st.is_repeat("q-b")


# --- Dentro l'engine --------------------------------------------------------------------------

QUESTIONS = {f"q-{r}": float(r) for r in range(600, 1450, 25)}


def env(kind, payload):
    return {"eventId": "e", "type": kind, "version": 1, "occurredAt": "2026-12-19T17:00:00Z",
            "sessionId": "s1", "playerId": "p1", "payload": payload}


def step(eng, qid, index, correct, phase="playing"):
    eng.handle(env("QuestionServed", {"servedId": f"sv{index}", "questionId": qid, "index": index}))
    [out] = eng.handle(env("AnswerSubmitted", {
        "servedId": f"sv{index}", "questionId": qid, "optionId": "x", "correct": correct, "stake": 100,
        "balanceBefore": 1000, "responseTimeMs": 15000, "timeLimitMs": 30000, "timedOut": False, "phase": phase}))
    return out["payload"]


def test_partita_la_domanda_sbagliata_torna_con_reason_spaced_repetition_e_non_cambia_il_rating():
    eng = Engine(lambda: QUESTIONS, FixedRng(0.999))  # il ritorno arriva solo alla garanzia (6ª domanda dopo)
    plan = step(eng, "q-1000", 0, correct=False)
    eng.sessions["s1"].pianificatore.tattiche["domanda_di_prova"].prossima = 10 ** 6  # qui niente domande di prova
    nxt, plans = plan["questionId"], [plan]
    for i in range(1, 6):
        plans.append(step(eng, nxt, i, correct=True))
        nxt = plans[-1]["questionId"]
    assert [p["reason"] for p in plans[:5]] == ["flow"] * 5
    assert plans[5]["reason"] == "spaced_repetition" and nxt == "q-1000"  # torna alla domanda 6
    assert "timeLimitMs" in plans[5]

    before = eng.sessions["s1"].rating
    flow_before = eng.sessions["s1"].flow.index
    after = step(eng, "q-1000", 6, correct=True)
    assert eng.sessions["s1"].rating == pytest.approx(before)  # la vendetta non cambia il rating
    assert eng.sessions["s1"].flow.index == flow_before
    assert eng.sessions["s1"].repetition.won == 1
    assert after["reason"] == "flow"  # mai due ripetizioni di fila (e non ce ne sono altre)


def test_in_calibrazione_le_domande_sbagliate_non_tornano():
    eng = Engine(lambda: QUESTIONS, FixedRng(0.0))
    plan = step(eng, "q-1000", 0, correct=False, phase="calibration")
    for i in range(1, 6):
        assert plan["reason"] == "calibration"
        plan = step(eng, plan["questionId"], i, correct=True, phase="calibration")
    assert plan["reason"] == "calibration"
