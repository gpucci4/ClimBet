"""Observer (eventi.py), Template Method (ciclo.py) e Repository (repository.py): il ciclo completo senza database."""
import random

from climbetter_engine.ciclo import STATO_AGGIORNATO, costruisci_ciclo
from climbetter_engine.engine import Engine
from climbetter_engine.eventi import BusEventi, Evento, Osservatore
from climbetter_engine.repository import Esito, RepositoryInMemoria

QUESTIONS = {f"q{i}": 600.0 + 20 * i for i in range(40)}


def busta(kind, payload, event_id):
    return {"eventId": event_id, "type": kind, "version": 1, "occurredAt": "2026-12-26T10:00:00Z",
            "sessionId": "s1", "playerId": "p1", "payload": payload}


def servita(qid, i):
    return Evento.da_busta(busta("QuestionServed", {"servedId": f"v{i}", "questionId": qid, "index": i}, f"srv{i}"))


def risposta(qid, i, giusta, event_id=None):
    return Evento.da_busta(busta("AnswerSubmitted", {
        "servedId": f"v{i}", "questionId": qid, "optionId": "x", "correct": giusta, "stake": 100,
        "balanceBefore": 1000, "responseTimeMs": 3000, "timedOut": False, "phase": "calibration"},
        event_id or f"ans{i}"))


class RepositoryCheRegistra(RepositoryInMemoria):
    """Annota in un registro comune quando salva, per controllare l'ordine rispetto alla pubblicazione."""

    def __init__(self, registro):
        super().__init__()
        self.registro = registro

    def salva(self, esito):
        super().salva(esito)
        if esito.rating_finale is not None:
            self.registro.append(("salvato", esito.rating_finale))


def nuovo_ciclo(registro=None):
    registro = [] if registro is None else registro
    repo = RepositoryCheRegistra(registro)
    piani = []

    def pubblica(b):
        piani.append(b)
        registro.append(("pubblicato", b["type"]))

    engine = Engine(lambda: QUESTIONS, rng=random.Random(1))
    return engine, repo, piani, costruisci_ciclo(engine, repo, pubblica)


def test_il_bus_consegna_solo_agli_osservatori_del_tipo_giusto():
    class Conta(Osservatore):
        def __init__(self):
            self.visti = []

        def aggiorna(self, e):
            self.visti.append(e.tipo)

    bus, a, b = BusEventi(), Conta(), Conta()
    bus.sottoscrivi("A", a)
    bus.sottoscrivi("B", b)
    bus.notifica(Evento("A", "s", "1", None, {}))
    assert a.visti == ["A"] and b.visti == []
    bus.rimuovi("A", a)
    bus.notifica(Evento("A", "s", "2", None, {}))
    assert a.visti == ["A"]


def test_evento_da_busta_legge_tipo_partita_id_e_indice():
    e = servita("q3", 4)
    assert (e.tipo, e.partita_id, e.id, e.progressivo) == ("QuestionServed", "s1", "srv4", 4)


def test_una_risposta_produce_un_piano_e_salva_il_rating_prima_di_pubblicarlo():
    registro = []
    engine, repo, piani, bus = nuovo_ciclo(registro)
    bus.notifica(servita("q10", 0))
    bus.notifica(risposta("q10", 0, True))
    assert len(piani) == 1 and piani[0]["type"] == "QuestionPlanned"
    assert piani[0]["payload"]["afterIndex"] == 0
    assert registro[0][0] == "salvato" and registro[-1] == ("pubblicato", "QuestionPlanned")
    assert repo.partite["s1"]["finalRating"] == engine.final_rating("s1")
    assert all(b["type"] != STATO_AGGIORNATO for b in piani)  # l'evento interno non esce dall'engine


def test_un_evento_consegnato_due_volte_non_cambia_il_rating():
    engine, repo, piani, bus = nuovo_ciclo()
    bus.notifica(servita("q10", 0))
    bus.notifica(risposta("q10", 0, True))
    rating = engine.final_rating("s1")
    bus.notifica(risposta("q10", 0, True))  # stesso eventId: Redis può riconsegnarlo
    assert engine.final_rating("s1") == rating
    assert len(piani) == 1


def test_una_partita_intera_passa_tutta_dal_bus():
    engine, repo, piani, bus = nuovo_ciclo()
    qid = "q20"
    for i in range(10):
        bus.notifica(servita(qid, i))
        bus.notifica(risposta(qid, i, i % 3 != 0))
        qid = piani[-1]["payload"].get("questionId") or qid
    assert len(piani) == 10
    assert [p["payload"]["afterIndex"] for p in piani] == list(range(10))
    assert repo.partite["s1"]["finalRating"] == engine.final_rating("s1")


def test_repository_in_memoria_aggiorna_solo_i_dati_presenti():
    repo = RepositoryInMemoria()
    repo.salva(Esito("s1", "p1", 1100, {"Fisica": {"rating": 1050, "answers": 2}}, {"Fisica": 1050}))
    repo.salva(Esito("s1", "p1", rating_materie={"Basi di dati": 1200}))
    assert repo.partite["s1"]["finalRating"] == 1100
    assert repo.partite["s1"]["categoryResults"] == {"Fisica": {"rating": 1050, "answers": 2}}
    assert repo.giocatori["p1"]["categoryRatings"] == {"Fisica": 1050, "Basi di dati": 1200}


def test_repository_mongo_scrive_negli_stessi_campi_di_prima():
    class Collezione:
        def __init__(self):
            self.scritture = []

        def update_one(self, filtro, modifica):
            self.scritture.append((filtro, modifica))

    class Db:
        sessions, players = Collezione(), Collezione()

    from climbetter_engine.repository import RepositoryMongo
    db = Db()
    RepositoryMongo(db).salva(Esito("s1", "p1", 1100, {"Fisica": {"rating": 1050}, "a.b": {}}, {"Fisica": 1050}))
    assert db.sessions.scritture[0] == ({"_id": "s1"}, {"$set": {"finalRating": 1100}})
    assert db.sessions.scritture[1] == ({"_id": "s1"}, {"$set": {"categoryResults": {"Fisica": {"rating": 1050}}}})
    assert db.players.scritture == [({"_id": "p1"}, {"$set": {"categoryRatings.Fisica": 1050}})]
