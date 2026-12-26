"""Tattiche (Strategy), pianificatore e bandit (Thompson sampling)."""
import random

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
        return self.domanda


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
    assert tattica is None and domanda in RATING
    tattica, domanda = p.pianifica(contesto(Flow()))
    assert (tattica, domanda) == (RIPETIZIONE_SPAZIATA, "Fisica-0")


def test_pianificatore_salta_le_tattiche_non_applicabili_o_senza_domanda():
    p = PianificatoreAdattivo(SelettoreBandit(random.Random(0)))
    p.registra(Fissa(RIPETIZIONE_SPAZIATA, "Fisica-0", applicabile=False))
    p.registra(Fissa(PRESSIONE_CATEGORIA, None))
    tattica, domanda = p.pianifica(contesto())
    assert tattica is None and domanda in RATING and p.ultima is None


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
    assert p.pianifica(contesto()) == (RIPETIZIONE_SPAZIATA, "Fisica-1") and p.ultima is None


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
    assert tattica is None and domanda in RATING


def test_pressione_categoria_scelta_in_partita_quando_non_c_e_altro():
    p = nuovo_pianificatore(random.Random(0))
    for _ in range(5):
        tattica, _ = p.pianifica(contesto())
        assert tattica == PRESSIONE_CATEGORIA  # nessuna domanda da ripetere: unica applicabile
