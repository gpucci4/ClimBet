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
| engine (Python 3.12) | — | motore adattivo: legge `climbetter:game`, pubblica `QuestionPlanned` (vedi `engine/README.md`) |

Prova rapida: `curl localhost:3000/health` → `{"status":"ok","mongo":"up","redis":"up"}`

Configurazione opzionale: copia `.env.example` in `.env`.

## API di gioco (backend)

Gli endpoint di `docs/contracts/openapi.yaml` sono implementati sotto `/api` (es. `POST /api/sessions`).
La domanda la sceglie l'engine (`source: "engine"`, oggi con uno scheletro che cerca il rating più vicino);
se l'engine è spento o in ritardo il backend la sceglie **a caso** (`source: "fallback"`).

- **Banca domande:** `backend/src/db/questions.seed.json`, caricata a ogni avvio del backend. Il file è
  l'elenco ufficiale: aggiunge le domande nuove (senza toccare i rating già aggiornati dall'engine) e
  **toglie dal database quelle non più presenti** (lo storico delle risposte resta).
  Contenuto: **800 domande sulle materie dei corsi DEI del Politecnico di Bari**, livello triennale
  (dal I anno, rating ~500, al III anno, rating ~1700), **100 per categoria** (circa un quarto sotto 750; le
  55 aggiunte il 31 dic per materia, da `…-0046` in poi, sono da ricontrollare, vedi `docs/spiegazioni/README.md`):
  Analisi matematica (`an-`), Fisica (`fis-`), Programmazione (`prog-`), Algoritmi e strutture dati (`asd-`),
  Basi di dati (`db-`), Reti di calcolatori (`net-`), Sistemi operativi (`os-`), Calcolatori elettronici (`arch-`).
  Per aggiungerne: nuovo `_id` (es. `net-0101`), risposta giusta con optionId `…-a`, 3 distrattori
  `…-b/-c/-d` (con `errorType` facoltativo), `relatedCategories` per le domande incrociate. Per aggiungerne molte
  insieme, con le spiegazioni: `python3 scripts/add-questions.py <file>` (formato nel commento dello script).
  `backend/test/seed.test.js` controlla che il file sia valido.
- **Regole** (saldo, calibrazione, puntata minima, timer): tutte in `backend/src/game/rules.js`.
  Puntate: **multipli di 100, minimo 100** (100, 200, 300… fino al saldo); saldo iniziale 1000 (ancora proposta).
  Timer: lo decide l'engine (`timeLimitMs` nel piano); se il piano manca il backend sceglie a caso tra 30 e 40 s.
  Calibrazione: 6 domande di default; tra la 5ª e l'8ª risposta può chiuderla (o allungarla) l'engine con
  `phase` in `QuestionPlanned` (il backend aspetta il piano fino a 400 ms). Lo stato della sessione riporta
  `calibrationMin`/`calibrationMax` (5 e 8) per il testo "il tutorial dura da 5 a 8 domande".
- **Validatori Mongo:** all'avvio il backend applica gli schemi di `docs/contracts/mongo/` come validatori delle
  collezioni (`backend/src/db/validators.js` li converte: date-time → `Date`, integer → int/long).
  `MONGO_VALIDATION=error` (default) rifiuta i documenti non validi, `warn` li accetta segnalandoli nel log di Mongo,
  `off` li disattiva. Se l'engine (o altro) scrive in Mongo, i documenti devono rispettare i contratti.
- **Eventi:** `QuestionServed`, `AnswerSubmitted`, `SessionEnded` sullo stream Redis `climbetter:game`.
  Per vederli: `docker compose exec redis redis-cli XRANGE climbetter:game - +`
- **Rating finale:** lo scrive l'engine in `sessions.finalRating` dopo ogni risposta (il suo Elo, arrotondato);
  a fine partita il backend usa quel valore. Se la partita finisce per saldo a zero, il backend aspetta (fino a
  400 ms) il piano dell'engine per quell'ultima risposta, così il rating la comprende.
- **Fine partita:** quando l'engine ha stabilito il rating (`ratingConverged` nel piano → `endReason: rating_converged`),
  quando le fiche finiscono (`balance_zero`) o quando il giocatore esce (`player_quit`). Senza engine si gioca
  finché finiscono le fiche o si esce. Le partite **abbandonate** (nessuna attività da `INACTIVITY_TIMEOUT_MIN`
  minuti, default 30; 0 = mai) vengono chiuse dal backend con `timeout_inactivity` (controllo ogni minuto).
- **Confronto con la popolazione** (grafico a campana del risultato): usa solo le partite che hanno finito la
  calibrazione (almeno 6 risposte), **una per giocatore** (l'ultima) ed **esclude il giocatore stesso**. Con meno
  di 5 partite valide usa una distribuzione a priori (media 1000, dev. std 200): le partite di prova e gli smoke
  test (3 risposte) non sporcano le statistiche. La stima segnaposto del backend resta solo come riserva, se l'engine
  non ha seguito la partita dall'inizio (spento o riavviato a partita in corso).
- **Rating solo dopo il tutorial:** se la partita finisce prima della fine del tutorial (uscita, inattività, fiche
  finite) il risultato ha `rated: false`, `rating` e `level` a `null`, niente `categories` e `population.percentile`
  a `null`; la partita non entra nella popolazione del grafico degli altri (`sessions.rated`, scritto a fine partita).
- **Domande che tornano:** la domanda servita ha `repeated: true` se il giocatore l'ha già vista, in questa partita
  o in una sua partita precedente (stesso `playerId`, da rimandare in `POST /sessions`), così il frontend può dire
  che è un ritorno e non sembra un errore. Quali domande far tornare lo decide l'engine: dal 29 dic **niente
  ritorni nella stessa partita**; nella partita dopo tornano al massimo 6 domande sbagliate prima e mai azzeccate,
  circa una ogni 5 domande, e le domande già viste (soprattutto quelle azzeccate) non vengono riproposte finché ce
  ne sono altre alla sua altezza (anche nel fallback del backend: prima le mai viste).
- **Modalità a materia singola (31 dic):** prima della partita si sceglie tra la modalità **classica** (tutte le
  materie) e una delle 8 materie (`GET /api/categories`, poi `POST /api/sessions` con `category`). Con una materia
  tutte le domande, tutorial compreso, sono di quella materia (anche nel fallback del backend); la partita dura da
  **10 a 25 domande** dopo il tutorial e finisce prima se il livello è stabilito; il risultato ha `category`, niente
  `categories`, e la campana confronta solo con le partite della stessa materia (le classiche solo con le classiche).
  Nel gioco la scelta è una schermata con 9 riquadri dopo il titolo; la classica lì si chiama **modalità finale**
  (grafica scura, nano mago, musiche proprie). "Reti di calcolatori" è mostrata come "Reti di telecomunicazioni".
- **% di risposte giuste:** `accuracy` nel risultato conta tutte le risposte, **tutorial compreso**,
  come `questionsAnswered`.
- **Punti forti e deboli per materia:** l'engine scrive in `sessions.categoryResults` il rating di ogni materia
  della partita; `GET /result` lo restituisce in `categories` con un'etichetta (`backend/src/game/categories.js`):
  `few_answers` sotto 3 risposte, `strong` / `weak` se il rating della materia è sopra / sotto la **mediana dei rating
  delle materie** (quelle con almeno 3 risposte) di almeno `max(100, rd)` (`rd` = incertezza della materia scritta dall'engine: con poche risposte serve uno scarto
  più grande), altrimenti `average`. Si confronta con la mediana e non col rating finale perché la tattica "punto
  debole" fa uscire più spesso la materia debole, che abbassa il rating finale: le altre sembrerebbero forti per sbaglio. Senza dati dell'engine il campo manca.

Prova rapida:

```bash
curl -s -XPOST localhost:3000/api/sessions -H 'content-type: application/json' -d '{"nickname":"prova"}'
curl -s -XPOST localhost:3000/api/sessions/<sessionId>/next-question
```

## Test del backend

```bash
cd backend && npm install && npm test
# senza Node installato:
docker run --rm -v "$PWD":/app -w /app node:22-alpine sh -c "npm install && npm test"
```

## Verifica da macchina pulita (prima della consegna)

Ultima prova: 20 dic 2026, superata (build senza cache ~2 min, avvio ~30 s).

```bash
git clone <repo> climbet-pulito && cd climbet-pulito    # niente .env, niente node_modules
docker compose build --no-cache --pull && docker compose up -d
curl localhost:3000/health                              # {"status":"ok","mongo":"up","redis":"up"}
./scripts/smoke-test.sh                                 # partita di prova con engine
docker compose down && docker compose up -d             # i dati restano, il seed non duplica (added: 0)
docker compose down -v                                  # pulizia
```

Controllare anche: http://localhost:8080 si apre e si gioca una partita completa; `docker compose logs` senza errori.

## Export dei dati (taratura e relazione)

```bash
./scripts/export-data.sh                     # partite con calibrazione completa (≥ 6 risposte)
./scripts/export-data.sh --all               # tutte, anche quelle di prova
./scripts/export-data.sh --since 2026-12-21  # solo le partite iniziate da quella data (es. i test con persone reali)
```

Crea `exports/<data-ora>/` (ignorata da git, contiene i nickname) con:
- `sessions.csv`: una riga per partita (durata, risposte di calibrazione, accuratezza in partita, timeout, domande
  scelte dall'engine, saldo finale e massimo, rating finale);
- `answers.csv`: una riga per risposta (domanda, categoria, esito, errore, puntata e quota del saldo puntata,
  tempo di risposta, timer, fonte engine/fallback, `planReason` = stato del giocatore secondo l'engine — `flow`,
  `noia`, `frustrazione`, `disattenzione` — o tattica — `calibration`, `spaced_repetition` —, vuoto per il fallback,
  rating finale della partita);
- `questions.csv`: una riga per domanda (rating del seed e attuale, volte risposta, % giuste, tempo medio, timeout,
  errore più frequente): utile per correggere i rating delle domande troppo facili o difficili;
- `summary.json`: filtri usati e conteggi.

I CSV usano la virgola e il punto decimale (pandas: `pd.read_csv(...)`; Excel: Dati → Da testo/CSV).

## Prova dello stack completo e CI

Con lo stack avviato (`docker compose up -d --build`), una partita di prova end-to-end passando da nginx:

```bash
./scripts/smoke-test.sh          # default http://localhost:8080; serve python3 e curl
```

Su GitHub (`.github/workflows/ci.yml`) a ogni push e a ogni PR verso `main` girano:
test del backend, test + build del frontend, test dell'engine (pytest), e `docker compose up` con lo smoke test (backend vero, `VITE_USE_MOCK=false`).
Prima di un merge su `main` controllate che il CI sia verde (tab **Actions** del repo).

## Frontend in sviluppo

```bash
cd frontend && npm install
npm run dev       # http://localhost:5173, usa il backend vero su localhost:3000 (docker compose up)
npm run dev:mock  # stesso, ma con il finto backend: niente Docker
npm test          # test della logica di gioco (Vitest)
```

Di default il frontend usa il **backend vero**, anche in Docker. Il **finto backend** (`frontend/src/api/mock.js`)
imita le regole di `backend/src/game/rules.js` e serve solo per lavorare sulla UI senza Docker
(`npm run dev:mock`, oppure `VITE_USE_MOCK=true` nel `.env` per Docker).

## Struttura

```
backend/        API (area 2)
.github/        CI (GitHub Actions)
scripts/        smoke-test.sh: partita di prova sullo stack avviato; export-data.sh: dati in CSV
engine/         motore adattivo (area 3): Python, scheletro funzionante — vedi engine/README.md
frontend/       UI (area 1): React + Vite, schermate in src/screens, stati di gioco in src/game
docs/contracts/ contratti condivisi: OpenAPI, eventi, schema MongoDB
```
