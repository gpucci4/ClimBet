# Modalità hard – grafica

## Come metterla nel progetto (VS Code)
1. Scompatta lo zip nella cartella che **contiene** `esame mongello` e accetta di sostituire i file
   (oppure trascina la cartella `esame mongello` dello zip sopra quella aperta in VS Code).
2. In VS Code, pannello **Controllo del codice sorgente**: vedrai i file nuovi/modificati elencati qui sotto.
3. `cd frontend && npm run dev:mock` per provare.

## Cosa contiene
| File | Cosa è |
|---|---|
| `frontend/public/assets/sfondi_hard/*.webp` | le 5 schermate senza nani in versione "casinò malvagio" (4K) |
| `frontend/public/assets/nani/mago_pensa.png` | nano malvagio col libro in fiamme: 12 fotogrammi, 10 al secondo, pixel art da ingrandire x8 (respira, tamburella le dita, muove la testa, sbatte gli occhi) |
| `frontend/src/assets/posizioni.json` | aggiunta l'animazione `mago_pensa` e la sezione `modalita_hard`; il resto è invariato |
| `docs/grafica/mago_pensa_anteprima.gif` | anteprima dell'animazione |

## Uso nel codice
- Sfondo: `sfondo(nome)` → in modalità hard usare `/assets/sfondi_hard/<nome>.webp` (stesse coordinate).
- Nano: `<NanoAnimato schermata="04_domanda_puntata" animazione="mago_pensa" />`
  (il componente accetta già la prop `animazione`; la posizione è la stessa del nano verde).
