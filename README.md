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
| frontend (React + Vite, servito da nginx) | 8080 | apri http://localhost:8080 — `/api` è inoltrato al backend |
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

## Frontend in sviluppo

```bash
cd frontend && npm install
npm run dev     # http://localhost:5173, ricarica a ogni modifica
npm test        # test della logica di gioco (Vitest)
```

Finché gli endpoint `/api/sessions...` non esistono, il frontend usa un **finto backend** (`frontend/src/api/mock.js`)
con le stesse risposte di `docs/contracts/openapi.yaml`. Per usare il backend vero:
`VITE_USE_MOCK=false npm run dev` (backend su localhost:3000), oppure `VITE_USE_MOCK=false` nel `.env` per Docker.

## Struttura

```
backend/        API (area 2)
engine/         motore adattivo (area 3), da creare
frontend/       UI (area 1): React + Vite, schermate in src/screens, stati di gioco in src/game
docs/contracts/ contratti condivisi: OpenAPI, eventi, schema MongoDB
```
