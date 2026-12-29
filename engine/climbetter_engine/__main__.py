"""Avvio: python -m climbetter_engine. Legge climbetter:game, pubblica QuestionPlanned su climbetter:engine."""
import json
import logging
import os
import signal
import socket
import time

import redis
from pymongo import MongoClient

from .ciclo import costruisci_ciclo
from .engine import Engine
from .eventi import Evento
from .repository import CatalogoMongo, RepositoryMongo, StoricoMongo

GAME_STREAM = "climbetter:game"
ENGINE_STREAM = "climbetter:engine"
GROUP = "engine"

log = logging.getLogger("engine")


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    r = redis.Redis.from_url(os.environ.get("REDIS_URL", "redis://localhost:6379"), decode_responses=True)
    db = MongoClient(os.environ.get("MONGO_URL", "mongodb://localhost:27017/climbetter")).get_default_database()
    catalogo = CatalogoMongo(db.questions)
    engine = Engine(catalogo, categories=catalogo.categories, related=catalogo.related_categories,
                    storico=StoricoMongo(db.answers))

    def pubblica_piano(busta: dict) -> None:
        r.xadd(ENGINE_STREAM, {"data": json.dumps(busta)}, maxlen=100000, approximate=True)
        log.info("%s %s -> %s", busta["type"], busta["sessionId"][:8],
                 busta["payload"].get("questionId", "fine partita (livello stabilito)"))

    # Observer + Template Method (ciclo.py): il bus consegna ogni evento alla fase che lo gestisce; la fase salva
    # (Repository) e poi pubblica, quindi finalRating è scritto prima del piano, come chiede il backend.
    bus = costruisci_ciclo(engine, RepositoryMongo(db), pubblica_piano)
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
                # consumatore: l'unica parte che parla col broker; trasforma il messaggio in un Evento per il bus
                bus.notifica(Evento.da_busta(json.loads(fields["data"])))
            except Exception:  # un messaggio rotto non deve fermare l'engine
                log.exception("errore gestendo il messaggio %s", msg_id)
            finally:
                r.xack(GAME_STREAM, GROUP, msg_id)
    log.info("engine fermato")


if __name__ == "__main__":
    main()
