import random

import pytest

from climbetter_engine.engine import Engine
from climbetter_engine.stato_giocatore import (DISTRAZIONE, ERRORE, NOIA, NORMA, PRESSIONE_CATEGORIA,
                                               RIPETIZIONE_SPAZIATA, TUTTE_LE_TATTICHE, Calibrazione,
                                               Disattenzione, Flow, Frustrazione, Noia, ProfiloGiocatore,
                                               segnale_da_risposta)

LIMIT = 30000


def sig(kind):
    """Segnale di partita del tipo voluto (tempi su un limite di 30 s, saldo 1000)."""
    return {
        NOIA: segnale_da_risposta(True, 6000, LIMIT, False, 400, 1000, "playing"),
        NORMA: segnale_da_risposta(True, 15000, LIMIT, False, 100, 1000, "playing"),
        ERRORE: segnale_da_risposta(False, 15000, LIMIT, False, 100, 1000, "playing"),
        DISTRAZIONE: segnale_da_risposta(False, 2000, LIMIT, False, 100, 1000, "playing"),
    }[kind]


def profilo_in(stato):
    return ProfiloGiocatore(stato=stato)


def feed(profilo, kinds):
    for k in kinds:
        profilo.registra(sig(k))
    return profilo.stato


# --- segnali ---

def test_tipi_di_segnale():
    assert sig(NOIA).tipo == NOIA            # giusta, veloce, puntata alta
    assert sig(NORMA).tipo == NORMA
    assert sig(ERRORE).tipo == ERRORE
    assert sig(DISTRAZIONE).tipo == DISTRAZIONE  # sbagliata e velocissima
    assert segnale_da_risposta(True, 6000, LIMIT, False, 100, 1000, "playing").tipo == NORMA  # puntata bassa
    assert segnale_da_risposta(True, 30000, LIMIT, True, 400, 1000, "playing").tipo == ERRORE  # tempo scaduto
    assert segnale_da_risposta(True, 6000, LIMIT, False, 100, 100, "playing").tipo == NORMA  # puntata obbligata


# --- probabilità e tattiche del documento ---

def test_probabilita_bersaglio_del_documento():
    assert [s.probabilita_bersaglio() for s in (Calibrazione(), Flow(), Noia(), Frustrazione(), Disattenzione())] \
        == [0.50, 0.70, 0.55, 0.80, 0.70]


def test_tattiche_ammesse():
    assert Calibrazione().tattiche_ammesse() == frozenset()
    assert Flow().tattiche_ammesse() == TUTTE_LE_TATTICHE == Noia().tattiche_ammesse()
    for t in (PRESSIONE_CATEGORIA, RIPETIZIONE_SPAZIATA):
        assert t not in Frustrazione().tattiche_ammesse()  # niente pressione quando è già in difficoltà
    assert PRESSIONE_CATEGORIA not in Disattenzione().tattiche_ammesse()


# --- transizioni (Figura 4) ---

def test_calibrazione_passa_a_flow_quando_l_incertezza_e_bassa():
    p = ProfiloGiocatore()
    p.registra(segnale_da_risposta(True, 9000, None, False, 100, 1000, "calibration"))
    assert isinstance(p.stato, Calibrazione)
    p.registra(segnale_da_risposta(True, 9000, None, False, 100, 1000, "calibration", calibrazione_conclusa=True))
    assert isinstance(p.stato, Flow)


@pytest.mark.parametrize("kind,n,target", [(NOIA, 3, Noia), (ERRORE, 3, Frustrazione), (DISTRAZIONE, 2, Disattenzione)])
def test_da_flow_servono_piu_segnali_concordi(kind, n, target):
    p = profilo_in(Flow())
    assert isinstance(feed(p, [kind] * (n - 1)), Flow)  # uno in meno: resta in flow
    assert isinstance(feed(p, [kind]), target)


FACILE = segnale_da_risposta(True, 8000, LIMIT, False, 100, 1000, "playing")  # giusta e veloce, puntata minima


def test_quattro_risposte_giuste_e_veloci_portano_in_noia_anche_con_la_puntata_minima():
    assert FACILE.tipo == NORMA and FACILE.facile
    p = profilo_in(Flow())
    for _ in range(3):
        p.registra(FACILE)
    assert isinstance(p.stato, Flow)  # tre non bastano
    p.registra(FACILE)
    assert isinstance(p.stato, Noia)
    p.registra(FACILE)
    assert isinstance(p.stato, Noia)  # resta in Noia finché continua così
    feed(p, [NORMA])
    assert isinstance(p.stato, Noia)
    feed(p, [ERRORE])
    assert isinstance(p.stato, Flow)  # due risposte non "facili" di fila: si torna in Flow


def test_giusta_ma_lenta_o_sbagliata_non_e_facile():
    assert not sig(NORMA).facile and not sig(ERRORE).facile and not sig(DISTRAZIONE).facile
    assert not segnale_da_risposta(True, 30000, LIMIT, True, 100, 1000, "playing").facile  # tempo scaduto
    p = profilo_in(Flow())
    for s in (FACILE, FACILE, sig(NORMA), FACILE, FACILE, FACILE):
        p.registra(s)
    assert isinstance(p.stato, Flow)


def test_un_segnale_diverso_azzera_il_conteggio():
    p = profilo_in(Flow())
    assert isinstance(feed(p, [NOIA, NOIA, NORMA, NOIA, NOIA]), Flow)
    assert isinstance(feed(p, [ERRORE, ERRORE, NORMA, ERRORE, ERRORE]), Flow)


def test_errori_misti_a_distrazioni_portano_a_frustrazione():
    assert isinstance(feed(profilo_in(Flow()), [ERRORE, DISTRAZIONE, ERRORE]), Frustrazione)


@pytest.mark.parametrize("stato,still,back", [
    (Noia(), [NOIA], [ERRORE, NORMA]),
    (Frustrazione(), [ERRORE], [NORMA, NOIA]),
    (Disattenzione(), [DISTRAZIONE], [NORMA, ERRORE]),
])
def test_ritorno_a_flow_quando_i_segnali_tornano_nella_norma(stato, still, back):
    p = profilo_in(stato)
    assert type(feed(p, still * 3)) is type(stato)
    assert type(feed(p, back[:1])) is type(stato)  # un solo segnale nella norma non basta
    assert isinstance(feed(p, back[1:]), Flow)


def test_le_transizioni_vengono_registrate():
    p = profilo_in(Flow())
    feed(p, [ERRORE] * 3 + [NORMA] * 2)
    assert [nome for _, nome in p.transizioni] == ["frustrazione", "flow"]


# --- nell'engine ---

QUESTIONS = {f"q-{r}": float(r) for r in range(400, 2000, 10)}


def env(kind, payload):
    return {"eventId": "e", "type": kind, "version": 1, "occurredAt": "2026-12-23T10:00:00Z",
            "sessionId": "s1", "playerId": "p1", "payload": payload}


def answer(eng, i, qid, correct, ms=15000, stake=100):
    eng.handle(env("QuestionServed", {"servedId": f"v{i}", "questionId": qid, "index": i}))
    [out] = eng.handle(env("AnswerSubmitted", {
        "servedId": f"v{i}", "questionId": qid, "optionId": "x", "correct": correct, "stake": stake,
        "balanceBefore": 1000, "responseTimeMs": ms, "timeLimitMs": LIMIT, "timedOut": False, "phase": "playing"}))
    return out["payload"]


def engine_in(stato):
    eng = Engine(lambda: QUESTIONS, random.Random(0))
    eng.handle(env("QuestionServed", {"servedId": "v0", "questionId": "q-1000", "index": 0}))  # crea la sessione
    eng.sessions["s1"].profilo = profilo_in(stato)
    eng.sessions["s1"].served_index.clear()
    return eng


def test_in_frustrazione_domande_piu_facili_e_reason_frustrazione():
    flow = answer(engine_in(Flow()), 1, "q-1000", True)
    frus = answer(engine_in(Frustrazione()), 1, "q-1000", True, ms=15000)
    assert frus["reason"] == "frustrazione" and flow["reason"] == "flow"
    assert QUESTIONS[frus["questionId"]] < QUESTIONS[flow["questionId"]]


def test_in_noia_domande_piu_difficili():
    flow = answer(engine_in(Flow()), 1, "q-1000", False)
    noia = answer(engine_in(Noia()), 1, "q-1000", False)
    assert QUESTIONS[noia["questionId"]] > QUESTIONS[flow["questionId"]]


def test_in_disattenzione_la_risposta_fortunata_non_fa_salire_il_rating():
    eng = engine_in(Disattenzione())
    answer(eng, 1, "q-1000", True, ms=2000)  # giusta in 2 secondi
    assert eng.sessions["s1"].rating == pytest.approx(1000)
    eng = engine_in(Flow())
    answer(eng, 1, "q-1000", True, ms=2000)
    assert eng.sessions["s1"].rating > 1000  # in flow invece conta


def test_tre_errori_in_partita_portano_l_engine_in_frustrazione():
    eng = engine_in(Flow())
    reasons = [answer(eng, i, f"q-{900 + i * 10}", False)["reason"] for i in range(1, 4)]
    assert reasons == ["flow", "flow", "frustrazione"]
