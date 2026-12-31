# Contratti condivisi — BOZZA v0.1

> Stato: **bozza da validare** con Nitti (integrazione), Senapo e Pucci.
> Nessuna area dovrebbe implementare su questi contratti finché non sono approvati in PR.
> Ogni modifica successiva passa da una PR che tocca questa cartella.

| File | Chi lo produce | Chi lo usa |
|---|---|---|
| `openapi.yaml` | backend (area 2) | frontend (area 1) |
| `events/*.schema.json` | backend ↔ engine | area 2 e area 3 |
| `mongo/*.schema.json` | backend (+ engine per i rating) | area 2 e area 3 |

## Flusso di una partita

```
Frontend                 Backend                         Redis Streams                Engine
   │ POST /sessions         │                                 │                          │
   │───────────────────────▶│ crea player + session           │                          │
   │ POST /next-question    │                                 │                          │
   │───────────────────────▶│ usa plannedNext o caso ─────────▶ QuestionServed ─────────▶│
   │◀── domanda (no risposta giusta)                          │                          │
   │ POST /answers          │                                 │                          │
   │───────────────────────▶│ calcola punteggio, salva answer ▶ AnswerSubmitted ────────▶│ Elo, flow, tattiche
   │◀── corretta? saldo     │                                 │                          │
   │                        │◀──────────────────────────────── QuestionPlanned ◀─────────│
   │ ... ripete ...         │                                 │                          │
   │ POST /end              │────────────────────────────────▶ SessionEnded ───────────▶│ statistiche popolazione
   │ GET /result            │                                 │                          │
```

**Ciclo self-adaptive (MAPE-K):** Monitor = `AnswerSubmitted`; Analyze/Plan = engine (Elo, flow, bandit);
Execute = `QuestionPlanned` applicato dal backend; Knowledge = MongoDB (`players`, `answers`, `questions`).

**Come il backend usa `QuestionPlanned`** (implementato):
- Il backend legge `climbetter:engine` con il consumer group `backend` e salva il payload in `sessions.plannedNext`.
- Un piano vale solo se `afterIndex` = indice dell'ultima risposta data (cioè `questionsAnswered − 1`); altrimenti è ignorato.
- Alla richiesta della domanda successiva, se l'engine ha pubblicato qualcosa negli ultimi 10 minuti e il piano non è
  ancora arrivato, il backend **aspetta fino a 400 ms**; poi usa il fallback.
- Dal piano usa: `questionId`, `distractorIds` (sottoinsieme dei distrattori della domanda), `correctPosition`,
  `timeLimitMs`, `pressureLevel` e `phase`.
- **Fine della calibrazione (`phase`):** dopo la 5ª, 6ª e 7ª risposta di calibrazione (`calibrationMin`…`calibrationMax − 1`)
  il backend aspetta il piano (fino a 400 ms) prima di rispondere: `phase: "playing"` chiude la calibrazione,
  `phase: "calibration"` la allunga. Senza `phase` (o senza piano) finisce dopo `calibrationTotal` = 6 risposte;
  dopo 8 si passa comunque alla partita. Il piano con `phase: "playing"` dovrebbe già contenere `timeLimitMs`.
- **Rating stabilito (`ratingConverged`):** in partita (`phase` = playing) il backend aspetta il piano di ogni risposta
  (fino a 400 ms, solo se l'engine è attivo). Se il piano ha `ratingConverged: true` la partita si chiude subito con
  `endReason: "rating_converged"`: la risposta a `POST /answers` ha già `phase: "ended"` ed `endReason`, e
  `GET /result` riporta `endReason`. In calibrazione il segnale è ignorato. Con `ratingConverged` il `questionId`
  può mancare. Il criterio di convergenza è dell'engine.
- **Modalità a materia singola (31 dic):** `POST /sessions` con `category` (una di `GET /categories`; altrimenti
  `400 UNKNOWN_CATEGORY`). Il backend la salva in `sessions.category`, serve solo domande di quella materia nel
  fallback e la passa all'engine in ogni `AnswerSubmitted` (`sessionCategory`); l'engine pianifica solo in quella
  materia (niente domande incrociate né limite di domande di fila della stessa materia) e chiude con
  `ratingConverged` tra 10 e 25 domande di partita. `SessionState.category` e `SessionResult.category` (null =
  classica); nel risultato niente `categories` e `population` solo dalle partite della stessa modalità.
- **Partite abbandonate:** ogni minuto il backend chiude le partite senza attività (inizio, domanda servita o risposta)
  da `INACTIVITY_TIMEOUT_MIN` minuti (default 30) con `endReason: "timeout_inactivity"` e pubblica `SessionEnded`.
  Chi torna riceve `409 SESSION_ENDED` su next-question/answers e può leggere `GET /result`.
- **Saldo a zero:** prima di chiudere la partita il backend aspetta (fino a 400 ms) il piano dell'ultima risposta,
  segnale che l'engine ha già aggiornato `sessions.finalRating`: l'engine deve scrivere `finalRating` **prima** di
  pubblicare il piano.
- **Rating per materia:** dopo ogni risposta l'engine scrive `sessions.categoryResults`
  (`{materia: {rating, rd, prudent, answers}}`, vedi `mongo/sessions.schema.json`); `GET /result` ne ricava
  `categories` con `strength` (`strong`, `average`, `weak`, `few_answers`; soglia `max(100, rd)` dalla mediana
  dei rating delle materie con almeno 3 risposte),
  vedi `openapi.yaml`.
- **`reason` del piano:** il backend lo copia in `pending.planReason` e poi in `answers.planReason` (per l'export
  e la taratura degli stati del giocatore); non lo interpreta, quindi l'engine può aggiungere valori nuovi.
- Un piano con domanda inesistente viene ignorato (fallback). Le domande pianificate possono ripetersi
  (ripetizione spaziata, dal 29 dic solo quelle delle partite precedenti), quelle del fallback no: il fallback
  sceglie prima tra le domande mai viste dal giocatore, poi tra quelle non azzeccate prima, poi tra quelle non viste
  in questa partita.

**Fallback "stupido":** se l'engine è spento o non ha ancora risposto, il backend sceglie una domanda a caso
(`source: "fallback"`). Così frontend e backend funzionano anche senza engine (scheletro end-to-end della settimana 7–13 dic).

## Redis Streams

| Stream | Direzione | Eventi |
|---|---|---|
| `climbetter:game` | backend → engine | `QuestionServed`, `AnswerSubmitted`, `SessionEnded` |
| `climbetter:engine` | engine → backend | `QuestionPlanned` |

Ogni messaggio ha un solo campo `data` contenente il JSON della busta (`events/envelope.schema.json`),
con `payload` conforme allo schema del `type`. Ogni servizio legge con un **consumer group** (`backend`, `engine`).

## Convenzioni

- Id come **stringhe** (UUID; domande con id leggibili tipo `hist-0012`), così sono uguali in JS e Python.
- Date in ISO 8601 UTC nei contratti (in Mongo salvate come `Date`).
- Gli schemi `mongo/*.schema.json` sono **applicati davvero** come validatori MongoDB dal backend all'avvio
  (conversione in `backend/src/db/validators.js`): modificarli cambia cosa Mongo accetta.
- Nomi dei campi in `camelCase`.
- La risposta corretta non lascia mai il backend prima che il giocatore abbia risposto.

## Domande aperte (da decidere insieme)

1. **Come l'engine sceglie la prossima domanda:** proposta = evento `QuestionPlanned` (asincrono, con fallback casuale).
   Alternativa: chiamata HTTP sincrona backend → engine (più semplice, ma meno event-driven).
2. **Regole delle puntate:** saldo iniziale (proposta 1000), vincita = +stake / perdita = −stake?
   Moltiplicatore in base alla difficoltà?
   ✅ **Deciso — puntate a multipli di 100, minimo 100** (100, 200, 300… fino al saldo).
   Con saldo iniziale multiplo di 100 il saldo resta sempre multiplo di 100. In calibrazione la puntata non conta.
   Errori: `STAKE_TOO_LOW`, `STAKE_NOT_MULTIPLE`, `STAKE_TOO_HIGH`.
3. **Fine partita:** ✅ **Deciso (20 dic)** — finisce quando l'engine stabilisce il rating (`rating_converged`), quando
   le fiche finiscono (`balance_zero`, niente ricarica) o quando il giocatore esce (`player_quit`).
4. **Timeout:** se il timer scade, conta come risposta sbagliata con perdita della puntata?
5. **Calibrazione:** ✅ **Deciso — la decide l'engine** con `phase` in `QuestionPlanned`, tra 5 e 8 risposte
   (default 6 se l'engine non la manda o è spento).
6. **Giocatori:** solo anonimi con nickname (proposta) o login?
