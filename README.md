# ClimBetter

Quiz infinito con difficoltà adattiva (Elo, zona di flow, puntate), con architettura event-driven self-adaptive.
Progetto d'esame del corso di Architettura del Software.

## Avvio

Requisiti: Docker con il plugin Compose v2.

```bash
docker compose up --build
```

Servizi:

| Servizio | Porta | Note |
|---|---|---|
| backend (Node.js + Fastify) | 3000 | `GET /health` controlla Mongo e Redis |
| mongo (MongoDB 7) | 27017 | dati nel volume `mongo-data` |
| redis (Redis 7) | 6379 | bus di eventi (Redis Streams) |

Prova rapida: `curl localhost:3000/health` → `{"status":"ok","mongo":"up","redis":"up"}`

Configurazione opzionale: copia `.env.example` in `.env`.

## Test del backend

```bash
cd backend && npm install && npm test
# senza Node installato:
docker run --rm -v "$PWD":/app -w /app node:22-alpine sh -c "npm install && npm test"
```

## Struttura

```
backend/        API (area 2)
engine/         motore adattivo (area 3), da creare
frontend/       UI (area 1), da creare
docs/contracts/ contratti condivisi: OpenAPI, eventi, schema MongoDB
```
