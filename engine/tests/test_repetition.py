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
    st = RepetitionState(stessa_partita=True)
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
    st = RepetitionState(stessa_partita=True)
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
    st = RepetitionState(stessa_partita=True)
    for i, qid in enumerate(["c1", "c2", "c3"]):
        st.record(qid, i, False, "calibration", is_repeat=False)
    st.record("p0", 6, True, "playing", is_repeat=False)
    assert [st.pending[q].window() for q in ("c1", "c2", "c3")] == [(9, 12), (11, 14), (13, 16)]


def test_ritmo_tanti_errori_in_calibrazione_ma_domande_gia_viste_al_massimo_una_su_tre():
    # caso peggiore: 6 errori su 6 in calibrazione, poi in partita risponde giusto a tutto (nessun nuovo errore)
    rng = random.Random(3)
    st = RepetitionState(stessa_partita=True)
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


def test_partita_la_domanda_sbagliata_non_torna_nella_stessa_partita():
    """Decisione del 28 dic: le sbagliate tornano nella partita dopo, non in questa."""
    eng = Engine(lambda: QUESTIONS, FixedRng(0.0))
    plan = step(eng, "q-1000", 0, correct=False)
    eng.sessions["s1"].pianificatore.tattiche["domanda_di_prova"].prossima = 10 ** 6
    seen = ["q-1000"]
    for i in range(1, 20):
        assert plan["reason"] != "spaced_repetition" and plan["questionId"] not in seen
        seen.append(plan["questionId"])
        plan = step(eng, plan["questionId"], i, correct=True)
    assert eng.sessions["s1"].repetition.pending == {}


def storico_di(risposte):
    """Storico finto: risposte del giocatore p1 in altre partite, dalla più vecchia."""
    return lambda player_id, session_id: risposte if player_id == "p1" and session_id == "s1" else []


def test_la_domanda_sbagliata_in_una_partita_precedente_torna_una_volta_e_non_cambia_il_rating():
    eng = Engine(lambda: QUESTIONS, FixedRng(0.999), storico=storico_di([("q-1000", False)]))
    plan = step(eng, "q-650", 0, correct=True)
    eng.sessions["s1"].pianificatore.tattiche["domanda_di_prova"].prossima = 10 ** 6
    plans = [plan]
    for i in range(1, 6):
        assert plans[-1]["questionId"] != "q-1000"  # prima del suo momento non la sceglie il flow
        plans.append(step(eng, plans[-1]["questionId"], i, correct=True))
    # finestra dalla 3ª alla 6ª domanda dopo la prima di partita (indice 0): con la garanzia torna alla 6
    assert plans[5]["reason"] == "spaced_repetition" and plans[5]["questionId"] == "q-1000"
    before = eng.sessions["s1"].rating
    after = step(eng, "q-1000", 6, correct=False)
    assert eng.sessions["s1"].rating == pytest.approx(before)  # misura la memoria, non il livello
    rep = eng.sessions["s1"].repetition
    assert rep.pending == {} and rep.lost == 1  # sbagliata di nuovo: tornerà nella prossima partita, non in questa
    plan = after
    for i in range(7, 25):
        if plan.get("ratingConverged"):
            break
        assert plan["questionId"] != "q-1000" and plan["reason"] != "spaced_repetition"
        plan = step(eng, plan["questionId"], i, correct=True)


def test_dallo_storico_tornano_solo_le_mai_azzeccate_le_piu_recenti_e_al_massimo_sei():
    risposte = [("q-600", False), ("q-600", True)] + [(f"q-{r}", False) for r in range(700, 1100, 50)] + [("q-700", False)]
    eng = Engine(lambda: QUESTIONS, FixedRng(0.5), storico=storico_di(risposte))
    step(eng, "q-1400", 0, correct=True)
    s = eng.sessions["s1"]
    assert s.gia_azzeccate == {"q-600"}
    assert list(s.repetition.pending) == ["q-700", "q-1050", "q-1000", "q-950", "q-900", "q-850"]
    # da evitare anche le sbagliate che in questa partita non tornano (oltre le sei): solo la vendetta le ripropone
    assert s.evita() == {"q-600", "q-700", "q-750", "q-800", "q-850", "q-900", "q-950", "q-1000", "q-1050"}


def test_le_domande_delle_partite_precedenti_tornano_scaglionate():
    st = RepetitionState()
    st.carica_passate(["q-a", "q-b"])
    st.record("q-x", 6, True, "playing", is_repeat=False)  # prima risposta di partita
    assert st.pending["q-a"].window() == (9, 12) and st.pending["q-b"].window() == (14, 17)
    st.record("q-y", 7, False, "playing", is_repeat=False)  # un errore in partita non apre ritorni
    assert set(st.pending) == {"q-a", "q-b"}


def test_le_domande_gia_azzeccate_si_evitano_finche_ce_ne_sono_altre_alla_sua_altezza():
    from climbetter_engine.planner import choose_question
    banca = {"vicina": 1000.0, "media": 1100.0, "lontana": 1400.0}
    rng = random.Random(0)
    assert choose_question(banca, 1000, set(), rng, pool=1, evita={"vicina"}) == "media"
    assert choose_question(banca, 1000, set(), rng, pool=1, evita={"vicina", "media"}) == "vicina"
    assert choose_question(banca, 1000, {"vicina", "media", "lontana"}, rng, pool=1, evita=set(banca)) == "vicina"


def test_in_calibrazione_le_domande_sbagliate_non_tornano():
    eng = Engine(lambda: QUESTIONS, FixedRng(0.0))
    plan = step(eng, "q-1000", 0, correct=False, phase="calibration")
    for i in range(1, 6):
        assert plan["reason"] == "calibration"
        plan = step(eng, plan["questionId"], i, correct=True, phase="calibration")
    assert plan["reason"] == "calibration"
