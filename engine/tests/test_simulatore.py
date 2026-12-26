"""Giocatori simulati in CI (documento architetturale, sfida S7): l'adattamento funziona sui quattro profili.

Poche partite per profilo, così il test resta veloce; le soglie sono larghe di proposito (il simulatore completo,
`python -m climbetter_engine.simulatore`, ne gioca 200 per profilo e dà i numeri per la taratura).
"""
import statistics

import pytest

from climbetter_engine.simulatore import SEED_PATH, simula

pytestmark = pytest.mark.skipif(not SEED_PATH.exists(), reason="banca domande del backend non disponibile")


@pytest.fixture(scope="module")
def rapporti():
    return {r.profilo: r for r in simula(partite=40, seed=3)}


def test_ogni_partita_finisce_per_decisione_dell_engine_o_saldo_a_zero(rapporti):
    for r in rapporti.values():
        assert set(r.fini()) <= {"rating_converged", "balance_zero"}, r.profilo


def test_ogni_profilo_converge_verso_il_tasso_di_successo_bersaglio(rapporti):
    """Documento (stato dell'arte): ciascun profilo converge verso il tasso di successo bersaglio (0,70 in Flow).
    Chi risponde a caso o è troppo sicuro di sé resta un po' sotto: la fascia accettata è 0,55–0,85."""
    for r in rapporti.values():
        assert 0.55 <= r.successo() <= 0.85, (r.profilo, r.successo())


def test_il_rating_finale_rispetta_l_ordine_dei_livelli_veri(rapporti):
    media = {n: statistics.mean(p.rating_finale for p in r.partite) for n, r in rapporti.items()}
    assert media["esperto"] > media["debole in Fisica"] > media["troppo sicuro di sé"]
    assert media["esperto"] > media["distratto"]


def test_gli_stati_riconoscono_il_profilo(rapporti):
    stati = {n: r.quota_stati() for n, r in rapporti.items()}
    assert stati["distratto"]["disattenzione"] > 0.05
    assert all(stati[n]["disattenzione"] < 0.02 for n in stati if n != "distratto")
    assert stati["troppo sicuro di sé"]["noia"] > 0.2
    assert stati["esperto"]["flow"] > 0.85


def test_la_materia_debole_viene_riconosciuta(rapporti):
    _, trovata = rapporti["debole in Fisica"].etichette("mediana")
    assert trovata >= 0.4
