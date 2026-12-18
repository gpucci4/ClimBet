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
  `timeLimitMs`, `pressureLevel`. Il campo `phase` per ora è **ignorato**: la calibrazione finisce dopo
  `calibrationTotal` risposte (domanda aperta n. 5).
- Un piano con domanda inesistente viene ignorato (fallback). Le domande pianificate possono ripetersi
  (ripetizione spaziata), quelle del fallback no.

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
3. **Saldo a zero:** fine partita (`balance_zero`) o "ricarica" minima? Il progetto dice "niente vite".
4. **Timeout:** se il timer scade, conta come risposta sbagliata con perdita della puntata?
5. **Calibrazione:** quante domande (5–8) e chi decide quando finisce — proposta: l'engine, tramite `phase` in `QuestionPlanned`.
6. **Giocatori:** solo anonimi con nickname (proposta) o login?
