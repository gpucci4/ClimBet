"""Factory Method: i creatori costruiscono il tipo giusto di Domanda."""
from climbetter_engine.domande import (CROSS_RD, CreatoreIncrociato, CreatoreStandard, DomandaIncrociata,
                                       DomandaStandard, creatore_per)
from climbetter_engine.tattiche import Catalogo

CAT = Catalogo({"q-std": 900.0, "q-x": 1200.0}, {"q-std": "Fisica", "q-x": "Algoritmi e strutture dati"},
               {"q-x": ["Analisi matematica"]})


def test_ogni_creatore_produce_il_suo_tipo():
    assert isinstance(CreatoreStandard().prepara(CAT, "q-std"), DomandaStandard)
    assert isinstance(CreatoreIncrociato().prepara(CAT, "q-x"), DomandaIncrociata)
    assert isinstance(creatore_per(CAT, "q-x").prepara(CAT, "q-x"), DomandaIncrociata)
    assert isinstance(creatore_per(CAT, "q-std").prepara(CAT, "q-std"), DomandaStandard)


def test_la_standard_aggiorna_solo_la_sua_materia():
    [agg] = CreatoreStandard().prepara(CAT, "q-std").aggiornamenti()
    assert (agg.categoria, agg.domanda.rating, agg.conta) == ("Fisica", 900.0, True)


def test_l_incrociata_aggiorna_entrambe_le_materie_la_collegata_con_meno_peso():
    principale, collegata = CreatoreIncrociato().prepara(CAT, "q-x").aggiornamenti()
    assert (principale.categoria, principale.conta) == ("Algoritmi e strutture dati", True)
    assert (collegata.categoria, collegata.conta, collegata.domanda.rd) == ("Analisi matematica", False, CROSS_RD)
    assert collegata.domanda.rd > principale.domanda.rd
