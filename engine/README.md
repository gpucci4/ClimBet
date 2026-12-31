# Engine — motore adattivo (area 3)

Servizio Python che ascolta gli eventi di gioco e decide la prossima domanda.
**Stato: scheletro funzionante** preparato dall'area 2 per l'integrazione. La logica adattiva vera è da fare.

## Cosa fa oggi

1. Legge lo stream Redis `climbetter:game` con il consumer group `engine`.
2. `QuestionServed` → si segna la domanda fatta e il suo indice (`servedId → index`).
3. `AnswerSubmitted` → aggiorna il rating **Glicko** del giocatore (rating + incertezza RD, che parte da 350 e scende
   a ogni risposta; in partita non sotto 70) e la **stima del flow**,
   poi pubblica su `climbetter:engine` un `QuestionPlanned` con `afterIndex` = indice della risposta e una domanda
   **non ancora fatta** scelta a caso tra le 3 con rating più vicino al **rating obiettivo**.
   **Prima sceglie la categoria** (`climbetter_engine/categories.py`), poi la domanda dentro quella categoria, con il
   rating obiettivo calcolato dal **rating del giocatore in quella categoria** = rating generale + **scarto** della
   categoria (stima Glicko dello scarto da 0 ± 150, ricalcolata a ogni risposta da tutte le risposte della materia
   rispetto al rating generale attuale, quindi l'ordine non conta; gli scarti hanno media 0, quindi dicono solo quale
   materia va meglio o peggio delle altre e seguono il rating generale anche se la materia è uscita poche volte):
   - nel tutorial: una delle categorie viste meno volte (così il giocatore viene stimato su tante materie);
   - in partita: tutte le categorie girano; la più debole esce fino al doppio delle altre, la più forte almeno la
     metà (tattica "pressione sulla categoria debole"); mai la stessa categoria 3 volte di fila.
   Obiettivo per fase:
   - calibrazione (`reason: "calibration"`): domanda con il 50% di successo atteso (la più informativa);
   - **fine della calibrazione** (`phase`): l'engine manda `"playing"` quando l'RD è sotto 150 e il rating è stabile
     (le ultime due variazioni in direzioni opposte), non prima della 5ª risposta e comunque alla 8ª; altrimenti
     `"calibration"`. Il backend ascolta `phase` solo dopo la 5ª, 6ª e 7ª risposta (`calibrationMin`/`Max`).
   - partita (`reason: "flow"`): successo atteso tra 60% e 80%, spostato dal *flow index* (`climbetter_engine/flow.py`).
     Ogni risposta dà un segnale da −1 (troppo difficile) a +1 (troppo facile) che combina sorpresa rispetto all'Elo,
     tempo di risposta relativo al limite e puntata relativa (`stake / balanceBefore`); la media mobile dei segnali
     abbassa l'obiettivo se il giocatore si annoia (domande più difficili) e lo alza se è in difficoltà.
     I parametri sono in cima a `flow.py`, da tarare col simulatore.
   - **tempo per rispondere** (`timeLimitMs`, solo in partita): 30 s di base, fino a 20 s se il giocatore va bene
     e veloce, fino a 40 s se è in difficoltà (segue il flow index). Viene mandato anche per la prima domanda della
     partita; in calibrazione no: il backend lascia la domanda senza timer.
   - **ripetizione spaziata, la "vendetta"** (`reason: "spaced_repetition"`, `climbetter_engine/repetition.py`):
     **dal 29 dic tra una partita e l'altra** (decisione di Pucci dopo i test, con il permesso di Nitti): all'inizio
     della partita l'engine legge da `answers` le risposte del giocatore nelle sue partite precedenti
     (`StoricoMongo` in `repository.py`); tornano al massimo 6 domande sbagliate e mai azzeccate (le più recenti),
     una ogni ~5 domande dall'inizio della partita, una volta sola. Le domande già viste (azzeccate o sbagliate)
     non le scelgono le altre tattiche finché ce ne sono altre entro 150 punti dal bersaglio (`choose_question`,
     parametro `evita`). Il ritorno nella stessa partita resta nel codice (`STESSA_PARTITA`, spento) con le regole
     di prima: una domanda sbagliata torna più avanti nella partita, dentro una finestra (dalla 3ª alla 6ª domanda dopo
     l'errore; se sbaglia ancora, dalla 6ª alla 10ª; massimo 2 ritorni). Dentro la finestra arriva con probabilità
     crescente e non mentre il giocatore è in difficoltà; all'ultima domanda torna comunque. Tra due ripetizioni
     ci sono almeno 2 domande nuove (al massimo una su tre è già vista); gli errori della calibrazione tornano in
     partita, scaglionati. La risposta a una domanda ripetuta **non cambia rating né flow** (misura la memoria).
   - **domanda di prova** (`reason: "domanda_di_prova"`, `DomandaDiProva` in `climbetter_engine/tattiche.py`, dal
     27 dic): ogni 4–5 domande di partita una domanda più difficile (35% di successo atteso per il modello invece
     del 70%), così il livello può salire anche se il tutorial è andato male. Mai nel tutorial, in Frustrazione o in
     Disattenzione; se nello stesso momento deve tornare una "vendetta", slitta di una domanda. Se è sbagliata non
     cambia flow né stato del giocatore (era prevista); il rating si aggiorna sempre. Nel simulatore il successo in
     partita è contato senza le prove.
   - **fine della partita** (`ratingConverged: true`, `reason: "rating_converged"`, senza `questionId`,
     `climbetter_engine/convergence.py`): quando il livello è stabilito, cioè almeno 15 domande di partita, ogni
     materia con almeno 4 risposte e rating fermo (ultime 8 stime in una fascia di 80 punti); al massimo dopo 50
     domande di partita. Con 200 partite simulate per profilo una partita dura in mediana 42–55 domande in tutto.
   - **modalità a materia singola** (31 dic, `AnswerSubmitted.sessionCategory`): la banca vista dalla partita è solo
     quella materia (`Engine._catalogo`), niente domande incrociate né limite di 2 di fila (`CategoryState.unica`),
     tornano solo le sbagliate passate di quella materia; fine tra **10 e 25** domande di partita
     (`MIN/MAX_PLAYING_MATERIA`), con lo stesso criterio di rating fermo.
   - la scelta della materia in partita è una **rotazione bilanciata** con un po' di caso (le materie rimaste
     indietro recuperano); una domanda della "vendetta" aspetta se sarebbe la 3ª di fila della stessa materia.
   - **stato del giocatore** (pattern State, `climbetter_engine/stato_giocatore.py`, nomi del documento):
     `ProfiloGiocatore` delega allo stato corrente la probabilità bersaglio, le tattiche ammesse e lo stato
     successivo (`valuta` sugli ultimi segnali). Stati e probabilità: `Calibrazione` 0,50 → `Flow` 0,70,
     `Noia` 0,55, `Frustrazione` 0,80, `Disattenzione` 0,70. Segnali: noia = giusta, veloce e puntata ≥ 30% del
     saldo; errore = sbagliata o tempo scaduto; distrazione = sbagliata in meno del 15% del tempo. Da Flow: 3 noie,
     3 errori o 2 distrazioni di fila, oppure (dal 27 dic) 4 risposte giuste e veloci di fila (entro il 35% del
     tempo) con qualunque puntata; ritorno a Flow dopo 2 segnali nella norma (da Noia: 2 risposte non più giuste e
     veloci). In Frustrazione niente vendetta né
     pressione sulla materia debole; in Disattenzione una risposta giusta velocissima non fa salire il rating.
     `reason` del piano = stato che ha deciso la difficoltà (`flow`, `noia`, `frustrazione`, `disattenzione`).
   - **tattiche** (pattern Strategy, `climbetter_engine/tattiche.py`, nomi del documento): ogni tattica è una classe
     `Tattica` (`nome`, `applicabile(stato)`, `scegli_domanda(stato, catalogo)`). Il `PianificatoreAdattivo` (uno per
     partita) prende le tattiche ammesse dallo stato e applicabili ora, ne fa scegliere una al `SelettoreBandit`
     (Thompson sampling: per tattica due contatori `alfa`/`beta`, estrae da Beta(α, β) e prende il più alto) e le
     fa scegliere la domanda; se nessuna serve usa la scelta base (rotazione bilanciata senza pressione).
     Ricompensa: 1 se dopo la risposta il giocatore è in `Flow`, 0 altrimenti, e solo quando il bandit ha scelto tra
     almeno due tattiche. Il primo ritorno di una domanda sbagliata è garantito (tattica obbligatoria all'ultima
     domanda della finestra); il secondo lo decide il bandit. Simulato: 8–10 vendette per partita. Tattiche fatte: `RipetizioneSpaziata`,
     `PressioneCategoria`, `DomandeIncrociate` (domande con `relatedCategories` alla difficoltà giusta, preferendo la
     materia più debole; la risposta aggiorna anche la materia collegata, con peso minore e senza contare tra le 4
     risposte minime) e `PuntoDebole` (la materia con scarto ≤ −75 e almeno 2 risposte, a una difficoltà vicina a
     quella delle domande sbagliate, al massimo ±150 dal livello normale; non in Frustrazione). Da fare: distrattori
     su misura, bias di posizione (servono `distractorIds`/`correctPosition` nel backend).
4. Dopo ogni `AnswerSubmitted` scrive il proprio rating (arrotondato) in **`sessions.finalRating`**: quando il backend
   chiude la partita usa quel valore, quindi il risultato mostra il rating dell'engine. Va scritto a ogni risposta e
   non a fine partita, perché il backend calcola il risultato subito alla chiusura. Se l'engine non ha visto la
   partita dalla domanda 0 (avviato o riavviato a partita in corso) non scrive niente e resta la stima del backend.
5. `SessionEnded` → dimentica la sessione.

Il backend applica il piano alla richiesta successiva (dettagli in `docs/contracts/README.md`). Se l'engine è spento
o in ritardo, il backend sceglie a caso: il gioco non si blocca mai.

## Dove mettere le mani

| File | Contenuto | Cosa c'è da fare (area 3) |
|---|---|---|
| `climbetter_engine/categories.py` | Rating per categoria e scelta della categoria (fatti) | Tarare pesi col simulatore; domande incrociate (`relatedCategories`) |
| `climbetter_engine/tattiche.py` | Pattern Strategy: `Tattica`, `PianificatoreAdattivo`, `SelettoreBandit` (fatti) con ripetizione spaziata e pressione sulla materia | Punto debole, domande incrociate (`relatedCategories`), distrattori su misura, bias di posizione |
| `climbetter_engine/stato_giocatore.py` | Pattern State: 5 stati, segnali e transizioni (fatto) | Tarare soglie col simulatore; salvare lo stato per la ripresa della partita |
| `climbetter_engine/simulatore.py` | Giocatori simulati con i 4 profili del documento (esperto, distratto, troppo sicuro, debole in una materia), contro l'`Engine` vero (stesso percorso del gioco: bus, fasi, `RepositoryInMemoria`) e con le regole di puntata del backend; confronto Glicko/Elo (fatto) | Usarlo per tarare i parametri; aggiungere profili se servono |
| `climbetter_engine/convergence.py` | Fine partita quando il livello è stabilito (fatta) | Tarare minimo/massimo e stabilità col simulatore e con l'export |
| `climbetter_engine/rating.py` | Pattern **Adapter**: `ModelloRating` con `AdattatoreGlicko` (usato) e `AdattatoreElo`; `Valutazione` (rating, RD, rating prudente θ−2RD) | Livello finale = media dei rating prudenti per categoria (da concordare); aggiornare il **rating delle domande** in Mongo |
| `climbetter_engine/glicko.py`, `elo.py` | Formule Glicko e Elo (le classi "adattate") | Tarare RD iniziale, minimo e soglia di calibrazione col simulatore |
| `climbetter_engine/flow.py` | Stima del flow e tempo per rispondere (fatti, prima versione) | Tarare i parametri col simulatore |
| `climbetter_engine/repetition.py` | Ripetizione spaziata (fatta) | Tarare finestre e ritmo col simulatore |
| `climbetter_engine/planner.py` | Scelta della domanda vicino al rating obiettivo | Domande incrociate (`relatedCategories`) |
| `climbetter_engine/engine.py` | Gestione degli eventi, stato delle sessioni | Distrattori su misura (`distractorIds` da `errorType`), `correctPosition`, `pressureLevel` (bandit); `phase` fatto |
| `climbetter_engine/eventi.py`, `ciclo.py`, `repository.py`, `domande.py` | Observer, Template Method (MAPE-K), Repository, Factory Method (fatti, vedi sopra) | Domanda trabocchetto (serve `correctPosition`) |
| `climbetter_engine/__main__.py` | Legge Redis e passa gli eventi al bus; `RepositoryMongo` scrive `sessions.finalRating`, `sessions.categoryResults` (rating, RD, prudente e risposte per categoria) e `players.categoryRatings` dopo ogni risposta | Rating globale del giocatore (`players.rating`); usare `categoryRatings` nella partita successiva |

### Come è organizzato il codice (pattern del documento "Design Patterns")

Il percorso di ogni evento è: stream Redis → `__main__.py` → **bus** → **fasi del ciclo MAPE-K** → **repository** → piano
pubblicato su Redis.

| Pattern | File | Classi | Cosa fa |
|---|---|---|---|
| Observer | `eventi.py` | `Evento`, `Osservatore`, `BusEventi` (`sottoscrivi`, `rimuovi`, `notifica`) | `__main__.py` trasforma ogni messaggio in un `Evento` e lo passa al bus, che lo consegna a chi è iscritto a quel tipo. Nel documento il broker è RabbitMQ, qui Redis Streams: la struttura è la stessa |
| Template Method | `ciclo.py` | `FaseAdattiva.gestisci` → `FaseMonitorAnalyze`, `FasePlanExecute` | Sequenza fissa per ogni evento: scarta i duplicati → `osserva` → `decidi` → salva → pubblica. Monitor/Analyze aggiorna rating, materie e stato e pubblica l'evento interno `StatoAggiornato`; Plan/Execute sceglie tattica e domanda e pubblica `QuestionPlanned`. Garantisce che `finalRating` sia salvato **prima** del piano e che un evento riconsegnato non conti due volte |
| Repository | `repository.py` | `RepositoryEngine`, `RepositoryMongo`, `RepositoryInMemoria`, `CatalogoMongo` | Tutte le query a Mongo sono qui. Il simulatore e i test usano `RepositoryInMemoria`: il ciclo completo gira senza database |
| Factory Method | `domande.py` | `CreatoreDomanda.prepara` → `crea`; `CreatoreStandard`/`CreatoreIncrociato`, `DomandaStandard`/`DomandaIncrociata` | La domanda sa quali materie aggiornare dopo la risposta (`aggiornamenti()`): la standard la sua, l'incrociata anche quelle collegate con peso minore. Il documento prevede anche la domanda "trabocchetto": serve `correctPosition` dal backend, non fatta |
| State | `stato_giocatore.py` | 5 stati del giocatore | vedi sopra |
| Strategy | `tattiche.py` | `Tattica`, `PianificatoreAdattivo`, `SelettoreBandit` | vedi sopra |
| Adapter | `rating.py` | `ModelloRating`, `AdattatoreGlicko`, `AdattatoreElo` | Glicko (usato) o Elo dietro la stessa interfaccia |

`Engine` (`engine.py`) resta senza I/O, con due metodi pubblici usati dalle fasi: `analizza` (Monitor/Analyze) e
`pianifica` (Plan); `handle()` li chiama in sequenza ed è comodo nei test.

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

## Giocatori simulati

```bash
cd engine
python -m climbetter_engine.simulatore                  # 200 partite per profilo, Glicko (circa 12 s)
python -m climbetter_engine.simulatore --modello elo    # stessi giocatori con Elo (pattern Adapter)
python -m climbetter_engine.simulatore --partite 50 --seed 1
```

Quattro profili, come nella "Validazione prevista" dello stato dell'arte: **esperto** (1400, risponde presto, punta il
20%), **distratto** (1000, un terzo delle risposte a caso in un lampo), **troppo sicuro di sé** (900, risponde in
fretta e punta il 45%), **debole in Fisica** (600 in Fisica, 1100 nel resto). La probabilità di rispondere giusto è
quella di Elo più 1/4 di risposte indovinate a caso. Per ogni profilo stampa: durata e motivo di fine partita, risposte
giuste in partita (bersaglio 70% in Flow), distanza del rating finale dal livello vero, tempo in ogni stato, tattiche
scelte dal bandit, vendette, etichette per materia con riferimento rating finale (regola attuale del backend) e mediana
delle materie (proposta del 26 dic).

`tests/test_simulatore.py` gioca 40 partite per profilo in CI (sfida S7 del documento architetturale) e controlla che
ogni partita finisca, che ogni profilo resti tra il 55% e l'85% di risposte giuste, l'ordine dei rating finali, che gli
stati riconoscano il distratto (Disattenzione) e il troppo sicuro (Noia), e che la materia debole venga segnata.

Risultati del 26 dic (200 partite per profilo, Glicko): domande per partita 44–52; risposte giuste in partita 73%
(esperto), 59–62% (gli altri); rating finale in media a 70–155 punti dal livello vero; distratto 15% del tempo in
Disattenzione, troppo sicuro 40% in Noia (e 43% delle sue partite finisce a saldo zero); Fisica riconosciuta debole nel
60% delle partite (64% con la mediana). Con Elo il rating finale è un po' più vicino al livello vero (61–106 punti),
ma senza incertezza (RD fissa) non si possono dare etichette per materia e l'esperto risponde giusto all'84%, lontano
dal bersaglio.
