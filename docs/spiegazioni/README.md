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
comodità di lettura. Contano `spiegazione` (al massimo circa 200 caratteri) e `perche` (una riga), che andranno in
`questions.explanation` e `questions.distractors[].why` se la proposta del contratto viene approvata (vedi l'avviso in
CLAUDE.md).

## Come controllare
I testi sono stati preparati con l'aiuto di Claude e **vanno verificati da una persona** prima di entrare nel gioco: il
documento architetturale esclude i contenuti generati e non verificati. Per ogni domanda:
1. la spiegazione è corretta e comprensibile per uno studente del primo/secondo anno?
2. ogni `perche` descrive davvero l'errore di chi sceglie quella risposta?

Correggete direttamente il file. Quando una materia è controllata, scrivetelo nel campo `stato`.
