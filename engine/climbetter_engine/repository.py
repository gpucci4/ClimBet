"""Accesso ai dati dell'engine (pattern Repository, documento "Design Patterns", sezione 8).

La logica dell'engine non contiene query: quello che va salvato dopo una risposta (Esito) passa da un repository con due
implementazioni, RepositoryMongo in produzione e RepositoryInMemoria nei test e nel simulatore, così il ciclo completo
gira anche senza database. Anche il catalogo delle domande (CatalogoMongo) legge Mongo in un solo punto.

Nel documento il Repository riguarda soprattutto il Game service (scala_puntata, area di Pucci); qui è applicato alle
scritture dell'engine.
"""
import logging
import time
from abc import ABC, abstractmethod
from dataclasses import dataclass, field

log = logging.getLogger("engine")
REFRESH_S = 60


@dataclass
class Esito:
    """Quello che una fase del ciclo ha deciso: dati da salvare ed eventi da pubblicare."""
    partita_id: str
    giocatore_id: str | None = None
    rating_finale: int | None = None              # -> sessions.finalRating
    risultati_materie: dict | None = None         # -> sessions.categoryResults
    rating_materie: dict | None = None            # -> players.categoryRatings
    eventi: list[dict] = field(default_factory=list)  # buste da pubblicare


def chiave_valida(nome: str) -> bool:
    return "." not in nome and not nome.startswith("$")  # nomi di campo accettati da Mongo


class RepositoryEngine(ABC):
    @abstractmethod
    def salva(self, esito: Esito) -> None:
        """Salva i dati dell'esito (quelli assenti restano com'erano)."""


class RepositoryMongo(RepositoryEngine):
    def __init__(self, db):
        self.db = db

    def salva(self, esito: Esito) -> None:
        if esito.rating_finale is not None:
            self.db.sessions.update_one({"_id": esito.partita_id}, {"$set": {"finalRating": esito.rating_finale}})
            log.info("finalRating %s = %d", esito.partita_id[:8], esito.rating_finale)
        if esito.risultati_materie:
            self.db.sessions.update_one({"_id": esito.partita_id}, {"$set": {
                "categoryResults": {c: r for c, r in esito.risultati_materie.items() if chiave_valida(c)}}})
        if esito.rating_materie and esito.giocatore_id:
            # le categorie non viste in questa partita restano com'erano
            self.db.players.update_one({"_id": esito.giocatore_id}, {"$set": {
                f"categoryRatings.{c}": r for c, r in esito.rating_materie.items() if chiave_valida(c)}})


class RepositoryInMemoria(RepositoryEngine):
    """Stessi effetti di RepositoryMongo, in dizionari: per test e giocatori simulati."""

    def __init__(self):
        self.partite: dict[str, dict] = {}
        self.giocatori: dict[str, dict] = {}

    def salva(self, esito: Esito) -> None:
        partita = self.partite.setdefault(esito.partita_id, {})
        if esito.rating_finale is not None:
            partita["finalRating"] = esito.rating_finale
        if esito.risultati_materie:
            partita["categoryResults"] = dict(esito.risultati_materie)
        if esito.rating_materie and esito.giocatore_id:
            self.giocatori.setdefault(esito.giocatore_id, {}).setdefault("categoryRatings", {}).update(
                esito.rating_materie)


class StoricoMongo:
    """Risposte del giocatore nelle sue altre partite (collezione answers, indice su playerId), dalla più vecchia.

    Serve alla ripetizione spaziata tra una partita e l'altra e a non riproporre le domande già azzeccate."""

    def __init__(self, collection):
        self.collection = collection

    def __call__(self, player_id: str, session_id: str) -> list[tuple[str, bool]]:
        try:
            docs = self.collection.find({"playerId": player_id, "sessionId": {"$ne": session_id}},
                                        {"questionId": 1, "correct": 1}).sort("answeredAt", 1)
            return [(d["questionId"], bool(d.get("correct"))) for d in docs]
        except Exception:  # senza storico la partita va avanti lo stesso, come per un giocatore nuovo
            log.exception("storico di %s non letto", player_id[:8])
            return []


class CatalogoMongo:
    """Rating, categorie e materie collegate delle domande, letti da Mongo e ricaricati ogni REFRESH_S secondi
    (il seed lo fa il backend)."""

    def __init__(self, collection):
        self.collection = collection
        self.data: dict[str, float] = {}
        self.cats: dict[str, str] = {}
        self.related: dict[str, list[str]] = {}  # domande incrociate: id -> altre categorie collegate
        self.loaded_at = 0.0

    def _refresh(self) -> None:
        if not self.data or time.monotonic() - self.loaded_at > REFRESH_S:
            docs = list(self.collection.find({}, {"rating": 1, "category": 1, "relatedCategories": 1}))
            self.data = {q["_id"]: float(q["rating"]) for q in docs}
            self.cats = {q["_id"]: q["category"] for q in docs if q.get("category")}
            self.related = {q["_id"]: list(q["relatedCategories"]) for q in docs if q.get("relatedCategories")}
            self.loaded_at = time.monotonic()
            log.info("domande caricate: %d", len(self.data))

    def __call__(self) -> dict[str, float]:
        self._refresh()
        return self.data

    def categories(self) -> dict[str, str]:
        self._refresh()
        return self.cats

    def related_categories(self) -> dict[str, list[str]]:
        self._refresh()
        return self.related
