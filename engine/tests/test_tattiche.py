"""Tattiche (Strategy), pianificatore e bandit (Thompson sampling)."""
import random

from climbetter_engine.domande import CreatoreStandard
from climbetter_engine.engine import SessionState
from climbetter_engine.stato_giocatore import (PRESSIONE_CATEGORIA, RIPETIZIONE_SPAZIATA, Flow, Frustrazione)
from climbetter_engine.tattiche import (Catalogo, Contesto, PianificatoreAdattivo, SelettoreBandit, Tattica,
                                        nuovo_pianificatore)

CATS = ["Fisica", "Programmazione", "Basi di dati"]
RATING = {f"{c}-{i}": 600.0 + 50 * i for c in CATS for i in range(12)}
CATALOGO = Catalogo(RATING, {q: q.split("-")[0] for q in RATING})


class Fissa(Tattica):
    """Tattica di prova: propone sempre la stessa domanda."""

    def __init__(self, nome, domanda, applicabile=True):
        self.nome, self.domanda, self._ok = nome, domanda, applicabile

    def applicabile(self, stato):
        return self._ok

    def scegli_domanda(self, stato, catalogo):
        return CreatoreStandard().prepara(catalogo, self.domanda) if self.domanda else None


def contesto(stato_giocatore=Flow(), fase="playing", seed=0):
    s = SessionState()
    s.profilo.stato = stato_giocatore
    return Contesto(s, CATALOGO, 10, fase, random.Random(seed))


def test_bandit_conta_successi_e_insuccessi():
    b = SelettoreBandit(random.Random(0))
    b.aggiorna("a", 1)
    b.aggiorna("a", 0)
    b.aggiorna("a", 1)
    assert b.alfa["a"] == 3 and b.beta["a"] == 2  # partono da 1 e 1


def test_bandit_sceglie_di_solito_la_tattica_che_funziona_ma_prova_anche_le_altre():
    b = SelettoreBandit(random.Random(1))
    for _ in range(8):
        b.aggiorna("buona", 1)
        b.aggiorna("cattiva", 0)
    scelte = [b.scegli(["buona", "cattiva"]) for _ in range(500)]
    assert scelte.count("buona") > 450
    nuovo = [b.scegli(["buona", "mai_provata"]) for _ in range(500)]
    assert 0 < nuovo.count("mai_provata") < 250  # una tattica nuova ha ancora qualche possibilità


def test_pianificatore_usa_solo_le_tattiche_ammesse_dallo_stato():
    p = PianificatoreAdattivo(SelettoreBandit(random.Random(0)))
    p.registra(Fissa(RIPETIZIONE_SPAZIATA, "Fisica-0"))
    # in Frustrazione la ripetizione non è ammessa: scelta base
    tattica, domanda = p.pianifica(contesto(Frustrazione()))
    assert tattica is None and domanda.id in RATING
    tattica, domanda = p.pianifica(contesto(Flow()))
    assert (tattica, domanda.id) == (RIPETIZIONE_SPAZIATA, "Fisica-0")


def test_pianificatore_salta_le_tattiche_non_applicabili_o_senza_domanda():
    p = PianificatoreAdattivo(SelettoreBandit(random.Random(0)))
    p.registra(Fissa(RIPETIZIONE_SPAZIATA, "Fisica-0", applicabile=False))
    p.registra(Fissa(PRESSIONE_CATEGORIA, None))
    tattica, domanda = p.pianifica(contesto())
    assert tattica is None and domanda.id in RATING and p.ultima is None


def test_ricompensa_va_alla_tattica_scelta_dal_bandit_una_volta_sola():
    p = PianificatoreAdattivo(SelettoreBandit(random.Random(0)))
    p.registra(Fissa(PRESSIONE_CATEGORIA, "Fisica-0"))
    p.registra(Fissa(RIPETIZIONE_SPAZIATA, "Fisica-1"))
    tattica, _ = p.pianifica(contesto())
    p.ricompensa(in_flow=True)
    p.ricompensa(in_flow=False)  # nessuna tattica in attesa: ignorata
    assert p.bandit.alfa[tattica] == 2 and p.bandit.beta.get(tattica, 1) == 1


def test_niente_ricompensa_se_la_tattica_era_l_unica_possibile():
    """Una tattica usata perché era l'unica non accumula punti "a porta vuota"."""
    p = PianificatoreAdattivo(SelettoreBandit(random.Random(0)))
    p.registra(Fissa(PRESSIONE_CATEGORIA, "Fisica-0"))
    for _ in range(5):
        assert p.pianifica(contesto())[0] == PRESSIONE_CATEGORIA
        p.ricompensa(in_flow=True)
    assert p.bandit.alfa == {}


def test_tattica_obbligatoria_scelta_senza_bandit_e_senza_ricompensa():
    class Urgente(Fissa):
        def obbligatoria(self, stato):
            return True

    p = PianificatoreAdattivo(SelettoreBandit(random.Random(0)))
    p.bandit.alfa[PRESSIONE_CATEGORIA] = 100  # il bandit la preferirebbe
    p.registra(Fissa(PRESSIONE_CATEGORIA, "Fisica-0"))
    p.registra(Urgente(RIPETIZIONE_SPAZIATA, "Fisica-1"))
    tattica, domanda = p.pianifica(contesto())
    assert (tattica, domanda.id) == (RIPETIZIONE_SPAZIATA, "Fisica-1") and p.ultima is None


def test_la_vendetta_e_obbligatoria_all_ultima_domanda_della_finestra():
    from climbetter_engine.repetition import Pending
    from climbetter_engine.tattiche import RipetizioneSpaziata
    t = RipetizioneSpaziata()
    for indice, attesa in [(9, False), (11, True)]:  # errore alla 5: finestra 8–11
        c = contesto()
        c.prossimo_indice = indice
        c.sessione.repetition.pending["Fisica-3"] = Pending("Fisica-3", wrong_at=5)
        c.rng = random.Random(1)
        assert t.applicabile(c) or not attesa
        if t.applicabile(c):
            assert t.obbligatoria(c) is attesa


def test_il_secondo_ritorno_non_e_obbligatorio():
    from climbetter_engine.repetition import Pending
    from climbetter_engine.tattiche import RipetizioneSpaziata
    t, c = RipetizioneSpaziata(), contesto()
    c.prossimo_indice = 20  # errore di nuovo alla 10: seconda finestra 16–20, ultima domanda
    c.sessione.repetition.pending["Fisica-3"] = Pending("Fisica-3", returns=1, wrong_at=10)
    assert t.applicabile(c) and t.obbligatoria(c) is False


def test_in_calibrazione_nessuna_tattica():
    p = nuovo_pianificatore(random.Random(0))
    tattica, domanda = p.pianifica(contesto(fase="calibration"))
    assert tattica is None and domanda.id in RATING


def test_pressione_categoria_scelta_in_partita_quando_non_c_e_altro():
    p = nuovo_pianificatore(random.Random(0))
    for _ in range(5):
        tattica, _ = p.pianifica(contesto())
        assert tattica == PRESSIONE_CATEGORIA  # nessuna domanda da ripetere: unica applicabile


# --- Domande incrociate -------------------------------------------------------------------------------------------

def contesto_incrociato(collegate, rating_extra, stato_giocatore=Flow()):
    rating = dict(RATING, **rating_extra)
    categorie = dict(CATALOGO.categorie, **{q: q.split("-")[0] for q in rating_extra})
    c = contesto(stato_giocatore)
    c.catalogo = Catalogo(rating, categorie, collegate)
    return c


def test_incrociata_applicabile_solo_se_la_difficolta_e_giusta():
    from climbetter_engine.tattiche import DomandeIncrociate
    t = DomandeIncrociate()
    # giocatore a 1000 in Flow (p 0,70): domanda ideale intorno a 850
    vicina = contesto_incrociato({"Fisica-X": ["Basi di dati"]}, {"Fisica-X": 900.0})
    assert t.applicabile(vicina)
    domanda = t.scegli_domanda(vicina, vicina.catalogo)
    assert domanda.id == "Fisica-X" and domanda.categorie == ["Fisica", "Basi di dati"]  # CreatoreIncrociato
    lontana = contesto_incrociato({"Fisica-X": ["Basi di dati"]}, {"Fisica-X": 1500.0})
    assert not t.applicabile(lontana)
    assert not t.applicabile(contesto_incrociato({}, {}))  # nessuna domanda incrociata
    calibrazione = contesto_incrociato({"Fisica-X": ["Basi di dati"]}, {"Fisica-X": 900.0})
    calibrazione.fase = "calibration"
    assert not t.applicabile(calibrazione)


def test_incrociata_preferisce_la_materia_piu_debole():
    from climbetter_engine.rating import Valutazione
    from climbetter_engine.tattiche import DomandeIncrociate
    c = contesto_incrociato({"Fisica-X": ["Programmazione"], "Fisica-Y": ["Basi di dati"]},
                            {"Fisica-X": 850.0, "Fisica-Y": 850.0})
    c.sessione.categories.offsets = {"Basi di dati": Valutazione(-200, 80), "Programmazione": Valutazione(50, 80)}
    for seed in range(10):  # tra le due migliori sceglie a caso, ma qui la debolezza è diversa: vince sempre Y
        c.rng, c.proposte = random.Random(seed), {}
        assert DomandeIncrociate().applicabile(c) and c.proposte["domande_incrociate"] == "Fisica-Y"


def test_risposta_incrociata_aggiorna_entrambe_le_materie():
    from climbetter_engine.engine import Engine
    rating = {"q-fis": 1000.0, "q-x": 1000.0}
    eng = Engine(lambda: rating, random.Random(0), categories=lambda: {"q-fis": "Fisica", "q-x": "Fisica"},
                 related=lambda: {"q-x": ["Analisi matematica"]})
    env = lambda k, p: {"eventId": "e", "type": k, "version": 1, "occurredAt": "x", "sessionId": "s",
                        "playerId": "p", "payload": p}
    eng.handle(env("QuestionServed", {"servedId": "v0", "questionId": "q-x", "index": 0}))
    eng.handle(env("AnswerSubmitted", {"servedId": "v0", "questionId": "q-x", "optionId": "o", "correct": True,
                                       "stake": 1, "balanceBefore": 1000, "responseTimeMs": 9000,
                                       "timeLimitMs": None, "timedOut": False, "phase": "playing"}))
    cats = eng.sessions["s"].categories
    assert set(cats.offsets) == {"Fisica", "Analisi matematica"}  # aggiorna anche la materia collegata…
    assert cats.answers == {"Fisica": 1}  # …ma non la conta tra le risposte minime
    assert cats.history["Analisi matematica"][0][1] == 200.0  # e con peso minore (incertezza più alta)


# --- Punto debole -------------------------------------------------------------------------------------------------

def contesto_con_fisica_debole(stato_giocatore=Flow(), sbagliate_a=(900.0, 950.0)):
    from climbetter_engine.rating import Valutazione
    c = contesto(stato_giocatore)
    cats = c.sessione.categories
    cats.history = {"Fisica": [(r, 50.0, 0.0) for r in sbagliate_a], "Programmazione": [(800.0, 50.0, 1.0)] * 2}
    cats.answers = {"Fisica": len(sbagliate_a), "Programmazione": 2}
    cats.offsets = {"Fisica": Valutazione(-120, 90), "Programmazione": Valutazione(120, 90)}
    return c


def test_punto_debole_va_sulla_materia_debole_al_livello_degli_errori():
    from climbetter_engine.tattiche import PuntoDebole
    t, c = PuntoDebole(), contesto_con_fisica_debole()
    assert t.applicabile(c)
    q = t.scegli_domanda(c, c.catalogo).id
    # Fisica a 880: domanda "normale" ~730; errori a 900–950 → bersaglio spostato di 150, ~880
    assert q.startswith("Fisica") and 800 <= RATING[q] <= 950


def test_punto_debole_non_applicabile_senza_materia_chiaramente_debole():
    from climbetter_engine.rating import Valutazione
    from climbetter_engine.tattiche import PuntoDebole
    c = contesto_con_fisica_debole()
    c.sessione.categories.offsets["Fisica"] = Valutazione(-40, 90)  # poco sotto: non basta
    assert not PuntoDebole().applicabile(c)
    c = contesto_con_fisica_debole(sbagliate_a=(900.0,))  # una sola risposta: troppo presto per giudicare
    assert not PuntoDebole().applicabile(c)
    c = contesto_con_fisica_debole()
    c.sessione.categories.recent = ["Fisica", "Fisica"]  # sarebbe la 3ª di fila
    assert not PuntoDebole().applicabile(c)


def test_in_frustrazione_niente_punto_debole():
    p = nuovo_pianificatore(random.Random(0))
    for seed in range(20):
        c = contesto_con_fisica_debole(Frustrazione())
        c.rng = random.Random(seed)
        assert p.pianifica(c)[0] != "punto_debole"
