# Spiegazioni delle risposte (proposta del 26 dic 2026)

Dopo ogni risposta, giusta o sbagliata, il giocatore vede **perché** la risposta corretta è quella giusta e, se ha
sbagliato, **perché la sua scelta è sbagliata**. Rispondere giusto per caso diventa così un'occasione per imparare.

## Stato
- `analisi-matematica.json`: **bozza** (45 domande), controllata da Nitti il 26 dic (correzioni applicate).
- `fisica.json`: **bozza** (45 domande), controllata da Nitti il 27 dic (correzioni applicate).
- `programmazione.json`: **bozza** (45 domande), controllata da Nitti il 27 dic.
- `algoritmi-e-strutture-dati.json`: **bozza** (45 domande), controllata da Nitti il 27 dic.
- `basi-di-dati.json`: **bozza** (45 domande), controllata da Nitti il 27 dic.
- `reti-di-calcolatori.json`: **bozza** (45 domande), controllata da Nitti il 27 dic.
- `sistemi-operativi.json`: **bozza** (45 domande), controllata da Nitti il 27 dic (correzioni applicate).
- `calcolatori-elettronici.json`: **bozza** (45 domande), controllata da Nitti il 27 dic.
- Proposta approvata (Pucci 27 dic): le altre materie si preparano una alla volta, ognuna va controllata.
- **31 dic 2026 — banca portata a 100 domande per materia (decisione di Pucci):** 55 domande nuove per materia
  (da `…-0046` a `…-0100`, 440 in tutto), con spiegazione e perché, preparate con Claude e aggiunte con
  `scripts/add-questions.py`. **Da controllare:** ogni voce nuova ha `"nota": "aggiunta il 31 dic 2026 con Claude:
  da controllare"`; dopo il controllo di chi ha la materia si toglie la nota (il backend la ignora).
  **Controllate da Nitti il 31 dic 2026:** corretti gli errori (fis-0064, os-0050, arch-0048 che era un doppione
  di arch-0008, più piccole correzioni), rese di lunghezza simile le risposte di 60 domande; note tolte.

## Formato (una voce per domanda, ordinate per difficoltà)
```json
{
  "id": "an-0001",
  "domanda": "Qual è la derivata di x²?",
  "risposta_corretta": "2x",
  "spiegazione": "Per le potenze si abbassa l'esponente ... = 2x.",
  "risposte_sbagliate": [
    { "optionId": "an-0001-b", "testo": "x", "perche": "Manca il coefficiente: ..." }
  ]
}
```
`domanda`, `risposta_corretta` e `testo` sono copiati dalla banca (`backend/src/db/questions.seed.json`) solo per
comodità di lettura. Contano `id`, `optionId`, `spiegazione` (al massimo 200 caratteri) e `perche` (una riga).

## Come arrivano nel gioco (dal 27 dic)
Il backend legge questi file a ogni avvio (`backend/src/db/seed.js`) e li unisce alle domande del seed: `spiegazione` →
`questions.explanation`, `perche` → `questions.distractors[].why`. Dopo una risposta `POST /answers` restituisce
`explanation` e, se la risposta è sbagliata, `chosenWhy` (vedi `docs/contracts/openapi.yaml`). Nell'immagine Docker la
cartella arriva con il build context aggiuntivo `spiegazioni` (`docker-compose.yml`).
- Per correggere una spiegazione basta modificare il file e riavviare il backend (`docker compose up -d --build backend`):
  il seed aggiorna anche le domande già nel database, senza toccare i rating.
- Se si cambia il testo di una domanda o di un'opzione nel seed, aggiornare anche qui `domanda`/`testo`.
- Il test `backend/test/seed.test.js` controlla che ogni domanda abbia la spiegazione (≤ 200 caratteri), ogni risposta
  sbagliata il suo `perche` e che gli id corrispondano al seed.

## Come controllare
I testi sono stati preparati con l'aiuto di Claude e **vanno verificati da una persona** prima di entrare nel gioco: il
documento architetturale esclude i contenuti generati e non verificati. Per ogni domanda:
1. la spiegazione è corretta e comprensibile per uno studente del primo/secondo anno?
2. ogni `perche` descrive davvero l'errore di chi sceglie quella risposta?

Correggete direttamente il file. Quando una materia è controllata, scrivetelo nel campo `stato`.
