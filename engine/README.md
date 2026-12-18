# Engine — motore adattivo (area 3)

Servizio Python che ascolta gli eventi di gioco e decide la prossima domanda.
**Stato: scheletro funzionante** preparato dall'area 2 per l'integrazione. La logica adattiva vera è da fare.

## Cosa fa oggi

1. Legge lo stream Redis `climbetter:game` con il consumer group `engine`.
2. `QuestionServed` → si segna la domanda fatta e il suo indice (`servedId → index`).
3. `AnswerSubmitted` → aggiorna l'Elo del giocatore (K 64 in calibrazione, 32 dopo) e pubblica su
   `climbetter:engine` un `QuestionPlanned` con `afterIndex` = indice della risposta e una domanda **non ancora fatta**
   scelta a caso tra le 3 con rating più vicino a quello del giocatore (`reason: "nearest_rating"`).
4. `SessionEnded` → dimentica la sessione.

Il backend applica il piano alla richiesta successiva (dettagli in `docs/contracts/README.md`). Se l'engine è spento
o in ritardo, il backend sceglie a caso: il gioco non si blocca mai.

## Dove mettere le mani

| File | Contenuto | Cosa c'è da fare (area 3) |
|---|---|---|
| `climbetter_engine/elo.py` | Formula Elo, K | Tarare K e start; aggiornare anche il **rating delle domande** in Mongo |
| `climbetter_engine/planner.py` | Scelta della domanda | Flow (60–80% di successo atteso + tempo + puntata), ripetizione spaziata, domande incrociate (`relatedCategories`) |
| `climbetter_engine/engine.py` | Gestione degli eventi, stato delle sessioni | Distrattori su misura (`distractorIds` da `errorType`), `correctPosition`, `timeLimitMs`/`pressureLevel` (bandit), `phase` |
| `climbetter_engine/__main__.py` | Ciclo Redis/Mongo | Scrivere `sessions.finalRating` a fine partita (oggi lo stima il backend) |

Lo stato delle sessioni è **in memoria**: se l'engine si riavvia, le partite in corso ripartono da rating 1000.
Lo storico completo è comunque in Mongo (`answers`), se serve ricostruirlo.

## Avvio e test

```bash
docker compose up --build                 # avvia tutto, engine compreso
docker compose logs -f engine             # vedere i piani pubblicati
docker compose exec redis redis-cli XRANGE climbetter:engine - +

cd engine && pip install -r requirements-dev.txt && python -m pytest
# senza Python installato:
docker run --rm -v "$PWD":/app -w /app python:3.12-slim sh -c "pip install -q -r requirements-dev.txt && python -m pytest"
```

`climbetter_engine/engine.py` non fa I/O: si testa passando buste di eventi a `Engine.handle()` (vedi `tests/`).
