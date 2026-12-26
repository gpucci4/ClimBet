"""Avvio: python -m climbetter_engine. Legge climbetter:game, pubblica QuestionPlanned su climbetter:engine."""
import json
import logging
import os
import signal
import socket
import time

import redis
from pymongo import MongoClient

from .engine import Engine

GAME_STREAM = "climbetter:game"
ENGINE_STREAM = "climbetter:engine"
GROUP = "engine"
REFRESH_S = 60

log = logging.getLogger("engine")


class QuestionCache:
    """Rating e categorie delle domande letti da Mongo, ricaricati ogni REFRESH_S secondi (il seed lo fa il backend)."""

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


def write_final_rating(db, engine: Engine, session_id: str) -> None:
    """Aggiorna sessions.finalRating dopo ogni risposta (vedi Engine.final_rating)."""
    rating = engine.final_rating(session_id)
    if rating is None:
        return
    db.sessions.update_one({"_id": session_id}, {"$set": {"finalRating": rating}})
    log.info("finalRating %s = %d", session_id[:8], rating)


def valid_key(name: str) -> bool:
    return "." not in name and not name.startswith("$")  # nomi di campo accettati da Mongo


def write_category_ratings(db, engine: Engine, session_id: str, player_id: str) -> None:
    """Aggiorna players.categoryRatings (le categorie non viste restano com'erano) e sessions.categoryResults."""
    results = engine.category_results(session_id)
    if results:
        db.sessions.update_one({"_id": session_id}, {"$set": {
            "categoryResults": {c: r for c, r in results.items() if valid_key(c)}}})
    ratings = engine.category_ratings(session_id)
    if not ratings or not player_id:
        return
    db.players.update_one({"_id": player_id}, {"$set": {f"categoryRatings.{c}": r for c, r in ratings.items() if valid_key(c)}})


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    r = redis.Redis.from_url(os.environ.get("REDIS_URL", "redis://localhost:6379"), decode_responses=True)
    db = MongoClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017/climbetter")).get_default_database()
    cache = QuestionCache(db.questions)
    engine = Engine(cache, categories=cache.categories, related=cache.related_categories)
    consumer = socket.gethostname()

    # Al primo avvio il gruppo legge lo stream dall'inizio ("0", non "$"): gli eventi pubblicati prima che
    # l'engine fosse pronto (partita iniziata durante l'avvio, smoke test del CI) non vanno persi.
    # Ai riavvii successivi il gruppo esiste già e Redis riparte da dove era arrivato.
    try:
        r.xgroup_create(GAME_STREAM, GROUP, id="0", mkstream=True)
    except redis.ResponseError as err:
        if "BUSYGROUP" not in str(err):
            raise

    running = True

    def stop(*_):
        nonlocal running
        running = False

    signal.signal(signal.SIGTERM, stop)
    signal.signal(signal.SIGINT, stop)
    log.info("engine in ascolto su %s (gruppo %s, consumer %s)", GAME_STREAM, GROUP, consumer)

    pending = True  # prima i messaggi consegnati ma non confermati (es. dopo un crash), poi quelli nuovi
    while running:
        try:
            res = r.xreadgroup(GROUP, consumer, {GAME_STREAM: "0" if pending else ">"},
                               count=50, block=None if pending else 5000)
        except redis.ConnectionError as err:
            log.warning("redis non raggiungibile: %s", err)
            time.sleep(2)
            continue
        messages = res[0][1] if res else []
        if pending and not messages:
            pending = False
            continue
        for msg_id, fields in messages:
            try:
                env = json.loads(fields["data"])
                outs = engine.handle(env)
                # Prima finalRating, poi il piano: il backend, a fine partita (balance_zero), usa l'arrivo del
                # piano come segnale che finalRating è aggiornato anche con l'ultima risposta.
                if env.get("type") == "AnswerSubmitted":
                    write_final_rating(db, engine, env["sessionId"])
                    write_category_ratings(db, engine, env["sessionId"], env.get("playerId"))
                for out in outs:
                    r.xadd(ENGINE_STREAM, {"data": json.dumps(out)}, maxlen=100000, approximate=True)
                    log.info("%s %s -> %s", out["type"], out["sessionId"][:8],
                             out["payload"].get("questionId", "fine partita (livello stabilito)"))
            except Exception:  # un messaggio rotto non deve fermare l'engine
                log.exception("errore gestendo il messaggio %s", msg_id)
            finally:
                r.xack(GAME_STREAM, GROUP, msg_id)
    log.info("engine fermato")


if __name__ == "__main__":
    main()
