# ClimBetter

## Un quiz adattivo che cerca la zona di flow del giocatore

**Relazione finale — Architettura del Software, a.a. 2026/27**

Gruppo: Nitti (portavoce), Pucci, Senapo

Repository: <https://github.com/gpucci4/ClimBet>

Dicembre 2026

---

## Indice

1. Introduzione
2. Stato dell'arte, background e contesto
3. Metodologia
4. Requisiti, architettura e stili architetturali, stack tecnologico
5. Implementazione e design pattern
6. Validazione
7. Conclusioni e sviluppi futuri
8. Bibliografia

---

## 1. Introduzione

**ClimBetter** è una web app di quiz con difficoltà adattiva sulle materie dei corsi del Dipartimento di Ingegneria
Elettrica e dell'Informazione (DEI) del Politecnico di Bari: Analisi matematica, Fisica, Programmazione, Algoritmi e
strutture dati, Basi di dati, Reti di calcolatori, Sistemi operativi e Calcolatori elettronici.

Il progetto nasce dalla "Proposta 1" del corso (*Event-Driven Self-Adaptive Architecture for Gamified ITS*), con un
obiettivo preciso: invece di premiare chi risponde a più domande, il sistema cerca la **zona di flow** del giocatore
(né troppo facile e noioso, né troppo difficile e frustrante), stima il suo **livello** con un rating di tipo Elo e
alla fine lo **posiziona rispetto agli altri giocatori** con una distribuzione statistica, senza classifica.

### 1.1 Come si gioca

1. **Scelta della modalità.** Prima della partita il giocatore sceglie tra nove riquadri: una delle 8 materie, oppure
   la **modalità finale** con tutte le materie mescolate.
2. **Tutorial (calibrazione), da 5 a 8 domande.** Senza timer e senza fiche in gioco: servono a stimare il livello di
   partenza. Il numero esatto lo decide il motore adattivo, quando la stima è abbastanza sicura.
3. **Partita.** Il giocatore parte con **1000 fiche** e su ogni domanda **punta** da 100 fiche al saldo intero, a
   multipli di 100: se risponde giusto vince la puntata, se sbaglia (o scade il tempo) la perde. La puntata non è
   solo un gioco: dice al sistema quanto il giocatore è sicuro (giusta con puntata bassa = insicurezza; sbagliata con
   puntata alta = misconcezione).
4. **Dopo ogni risposta** il gioco mostra se era giusta e, nel riquadro "Perché?", perché la risposta corretta è
   corretta e, se si è sbagliato, perché quella scelta è sbagliata.
5. **Fine partita.** La partita finisce quando il motore ha **stabilito il livello** del giocatore (rating stabile),
   quando le fiche finiscono o quando il giocatore esce. La schermata finale mostra livello (Principiante, Intermedio,
   Avanzato), rating, la posizione su un **grafico a campana** costruito sulle partite degli altri giocatori e, nella
   modalità finale, i **punti forti e deboli per materia**.

### 1.2 Obiettivi

- Stimare il livello del giocatore in modo affidabile e in poche domande (decine, non centinaia).
- Tenerlo nella zona di flow, adattando difficoltà, tempo e scelta degli argomenti durante la partita.
- Farlo imparare: spiegazioni dopo ogni risposta e domande sbagliate che **ritornano** nelle partite successive.
- Realizzarlo con un'**architettura event-driven self-adaptive** (ciclo MAPE-K), che parta con un solo comando
  (`docker compose up`) su una macchina pulita.

### 1.3 Struttura della relazione

Il capitolo 2 presenta i modelli e i lavori da cui il progetto parte (flow, Elo/Glicko, sistemi self-adaptive,
bandit, ripetizione spaziata). Il capitolo 3 descrive come il gruppo ha lavorato. Il capitolo 4 riporta requisiti,
architettura e stack; il capitolo 5 l'implementazione e i design pattern; il capitolo 6 le prove fatte. Il capitolo 7
chiude con limiti e sviluppi futuri.

---

## 2. Stato dell'arte, background e contesto

### 2.1 Intelligent Tutoring Systems e gamification

Gli **Intelligent Tutoring Systems** (ITS) adattano contenuti e ritmo allo studente; le meta-analisi ne mostrano
un'efficacia vicina a quella del tutoraggio umano [VanLehn 2011]. La **gamification** usa elementi di gioco (punti,
sfide, feedback immediato) in contesti non ludici per aumentare il coinvolgimento [Deterding et al. 2011]. ClimBetter
unisce le due idee: il gioco (puntate, fiche, grafica) serve sia a motivare sia a raccogliere informazioni sullo
studente.

### 2.2 Flow e difficoltà dinamica

Secondo Csikszentmihalyi [1990] il **flow** è lo stato di massimo coinvolgimento che si raggiunge quando la sfida è
proporzionata alle capacità: una sfida troppo bassa porta noia, una troppo alta ansia e frustrazione. Nei videogiochi
l'idea si traduce nel **Dynamic Difficulty Adjustment** (DDA), che modifica la difficoltà durante il gioco in base alle
prestazioni [Hunicke 2005; Chen 2007]. In un quiz la difficoltà "giusta" si può esprimere come **probabilità attesa di
successo**: ClimBetter punta al 70% in partita (fascia 60–80%), valore in linea con i sistemi di pratica adattiva
[Klinkenberg et al. 2011; Pelánek 2016].

### 2.3 Elo, Glicko e Item Response Theory

Il sistema **Elo** [Elo 1978], nato per gli scacchi, assegna un rating sia al giocatore sia all'avversario; qui
l'"avversario" è la domanda. La probabilità di risposta corretta è

> E = 1 / (1 + 10^((R_domanda − R_giocatore) / 400))

e dopo la risposta il rating si aggiorna con R' = R + K·(esito − E). È una versione semplice e online dell'**Item
Response Theory** (modello di Rasch) [Lord 1980], ed è molto usato nei sistemi educativi adattivi proprio perché si
aggiorna a ogni risposta senza ricalcoli costosi [Pelánek 2016]. Math Garden [Klinkenberg et al. 2011] lo combina con
una regola di punteggio che premia velocità e sicurezza [Maris e van der Maas 2012]: un'idea vicina alle nostre puntate.

**Glicko** [Glickman 1999] aggiunge al rating una **deviazione (RD)** che misura l'incertezza della stima: all'inizio è
alta e le risposte spostano molto il rating, poi scende. Ci serve per tre decisioni: quando chiudere il tutorial
(RD abbastanza bassa), quando un'etichetta per materia è affidabile, e quando il livello è stabilito.

### 2.4 Ripetizione spaziata e test-enhanced learning

Ripassare un argomento a intervalli crescenti è più efficace che concentrarlo in una sola sessione [Cepeda et al. 2006],
e il richiamo attivo (rispondere a una domanda) consolida più della rilettura [Roediger e Karpicke 2006]. Per questo le
domande sbagliate **ritornano** al giocatore (la "vendetta"), con una spiegazione subito dopo ogni risposta.

### 2.5 Multi-armed bandit

Quando il sistema può scegliere tra più tattiche e non sa quale funzioni meglio per quel giocatore, il problema è un
**multi-armed bandit**: bilanciare esplorazione e sfruttamento. Thompson sampling [Thompson 1933] e UCB1 [Auer et al.
2002] sono le soluzioni classiche; Clement et al. [2015] li applicano proprio alla scelta delle attività in un ITS.
ClimBetter usa Thompson sampling per scegliere tra le tattiche adattive.

### 2.6 Sistemi self-adaptive ed event-driven

Un sistema **self-adaptive** modifica il proprio comportamento a runtime in risposta a cambiamenti dell'ambiente.
Il riferimento è il ciclo **MAPE-K** dell'autonomic computing (Monitor, Analyze, Plan, Execute su una Knowledge
condivisa) [Kephart e Chess 2003; Weyns 2020]. Un'architettura **event-driven** collega i componenti con eventi
asincroni su un bus: chi produce non conosce chi consuma, e i componenti si possono sviluppare, scalare e riavviare
separatamente [Hohpe e Woolf 2003]. Nel nostro caso l'"ambiente" è il giocatore: le sue risposte sono gli eventi
monitorati, il motore adattivo analizza e pianifica, il backend esegue il piano.

### 2.7 Contesto

Il progetto è stato sviluppato in circa quattro settimane (3–31 dicembre 2026) da tre studenti, con vincoli fissati
dal corso: web app, Git con un branch per persona, Docker Compose, MongoDB, architettura coerente con il documento di
scelte architetturali consegnato in precedenza.

---

## 3. Metodologia

### 3.1 Divisione del lavoro

Il lavoro è diviso in tre aree, con un responsabile ciascuna:

| Area | Responsabile | Contenuto |
|---|---|---|
| 1. Frontend ed esperienza di gioco | Senapo | UI, puntate, timer, tutorial, schermata finale, grafica pixel art, musica ed effetti |
| 2. Backend, dati e infrastruttura | Pucci | API REST, sessioni, regole delle puntate, schema MongoDB, banca domande, bus di eventi, Docker Compose, CI |
| 3. Motore adattivo | Nitti (portavoce) | Rating Glicko, calibrazione, flow, stati del giocatore, tattiche, bandit, fine partita, simulatore |

### 3.2 Contratti prima del codice

La prima settimana è servita a scrivere i **contratti condivisi** in `docs/contracts/`: OpenAPI per le API REST,
JSON Schema per gli eventi su Redis e per i documenti MongoDB. Ogni area ha potuto lavorare da subito con **dati
finti**: il frontend con un mock delle API (`npm run dev:mock`), l'engine con buste di eventi nei test, il backend con
un engine assente (fallback). Ogni cambio di contratto è stato proposto, discusso e approvato da tutti prima di
essere fatto, e tutti i campi aggiunti dopo sono **opzionali**, così nessuna parte si rompe se un'altra non è ancora
aggiornata.

### 3.3 Flusso di lavoro

- **Git con un branch per persona** (`pucci`, `nitti`, `senapo`) e unioni frequenti in `main`; circa 120 commit.
- **Integrazione continua** su GitHub Actions: test del backend, test e build del frontend, test dell'engine e una
  partita di prova con `docker compose up` (smoke test) a ogni push.
- **Avvisi tra aree**: in un file condiviso nel repository ognuno lasciava agli altri le modifiche che li riguardavano,
  con lo stato "letto/non letto". È stato il nostro modo di coordinare decisioni e cambi di contratto in modo
  tracciabile.
- **Prima semplice, poi intelligente**: nella seconda settimana la partita era già completa con domande scelte a caso;
  poi l'engine è stato sostituito pezzo per pezzo (Elo → Glicko, flow, stati, tattiche, fine partita).
- **Taratura con simulatore ed export**: i parametri dell'engine sono stati tarati con un simulatore di giocatori finti
  e con l'export CSV delle partite vere (`scripts/export-data.sh`).
- **Uso di un assistente AI** (Claude Code) per scrivere codice, test e bozze di contenuti. Le domande e le spiegazioni
  preparate con l'assistente sono state **ricontrollate da una persona** prima di entrare nella banca.

### 3.4 Calendario

| Periodo | Risultato |
|---|---|
| 3–6 dic | Stack deciso, contratti, Docker Compose con i servizi che si avviano |
| 7–13 dic | Partita completa giocabile end-to-end con domande a caso |
| 14–20 dic | Engine Python: Elo, poi Glicko, flow, calibrazione variabile, timer; CI verde |
| 20–24 dic | Rating per materia, fine partita a rating stabile, stati del giocatore, tattiche e bandit |
| 26–29 dic | Spiegazioni dopo ogni risposta, nuova grafica, domande sbagliate che tornano nella partita dopo |
| 30–31 dic | Modalità a materia singola, banca da 800 domande, verifica finale, relazione |

---

## 4. Requisiti, architettura e stili architetturali, stack tecnologico

### 4.1 Requisiti funzionali

| ID | Requisito |
|---|---|
| RF1 | Il giocatore inizia una partita con un nickname e sceglie la modalità (una materia o tutte) |
| RF2 | Il sistema stima il livello con un tutorial di 5–8 domande senza fiche in gioco |
| RF3 | In partita il giocatore punta fiche (multipli di 100, minimo 100, massimo il saldo) su ogni domanda |
| RF4 | La difficoltà, il tempo e la materia della domanda successiva si adattano alle risposte |
| RF5 | Dopo ogni risposta si mostrano esito e spiegazione |
| RF6 | Le domande sbagliate ritornano nelle partite successive dello stesso giocatore |
| RF7 | La partita finisce a livello stabilito, a fiche finite, per uscita o dopo 30 minuti di inattività |
| RF8 | Il risultato mostra livello, rating, posizione rispetto agli altri e punti forti/deboli per materia |
| RF9 | Una partita interrotta si può riprendere ricaricando la pagina |
| RF10 | I dati delle partite si possono esportare per la taratura |

### 4.2 Requisiti non funzionali e attributi di qualità

| Attributo | Requisito | Come è soddisfatto |
|---|---|---|
| Disponibilità | Il gioco non si blocca se il motore adattivo è spento o lento | Il backend aspetta il piano al massimo 400 ms, poi sceglie da solo (fallback) |
| Modificabilità | Aggiungere una tattica senza toccare il resto | Pattern Strategy + bandit: una classe nuova e una riga di registrazione |
| Integrità | Le regole di gioco non si aggirano dal browser | Puntate, saldo, esito e risposta giusta solo lato server; gli id delle opzioni cambiano a ogni domanda |
| Correttezza dei dati | Documenti coerenti con i contratti | Validatori MongoDB generati dagli stessi JSON Schema dei contratti |
| Robustezza | Eventi duplicati o persi non falsano il rating | Consumer group Redis, piani legati all'indice della risposta, ricevitore idempotente nell'engine |
| Prestazioni | Domanda successiva senza attese percepibili | Piano calcolato in modo asincrono mentre il giocatore legge l'esito |
| Deployability | Avvio con un comando da una macchina pulita | `docker compose up`, verificato in CI e da un clone nuovo |
| Testabilità | Logica adattiva testabile senza infrastruttura | Engine senza I/O, repository in memoria, simulatore |

### 4.3 Architettura

![Architettura di ClimBetter](architettura.svg)

Il sistema è composto da **cinque container** Docker:

- **frontend** — app React servita da nginx sulla porta 8080, che inoltra `/api` al backend;
- **backend** (Game service) — Node.js + Fastify: API REST, sessioni, regole di gioco, scelta di riserva della
  domanda, risultato e statistiche della popolazione;
- **engine** (Adaptation engine + Player model) — servizio Python che ascolta gli eventi di gioco e pianifica la
  domanda successiva;
- **mongo** — MongoDB 7 con collezioni `players`, `sessions`, `answers`, `questions`;
- **redis** — Redis 7 usato come bus di eventi (Redis Streams).

**Flusso di una risposta.** Il frontend chiama `POST /sessions/{id}/answers`; il backend controlla la puntata,
calcola esito e saldo, salva la risposta e pubblica `AnswerSubmitted` sullo stream `climbetter:game`. L'engine lo
legge, aggiorna rating, flow e stato del giocatore, scrive in MongoDB il rating della partita e pubblica
`QuestionPlanned` su `climbetter:engine` (domanda, tempo, fase, oppure "livello stabilito"). Il backend salva il piano
nella sessione e lo usa alla richiesta della domanda successiva. Se il piano non arriva entro 400 ms, il backend
sceglie da solo una domanda non ancora vista.

### 4.4 Stili architetturali

- **Event-driven** (publish/subscribe su Redis Streams con consumer group): backend ed engine non si chiamano mai
  direttamente. Gli eventi sono `QuestionServed`, `AnswerSubmitted`, `SessionEnded` (dal backend) e `QuestionPlanned`
  (dall'engine), con una busta comune (`eventId`, `type`, `occurredAt`, `payload`).
- **Self-adaptive con ciclo MAPE-K esterno**: Monitor = `AnswerSubmitted`; Analyze = rating Glicko, stima del flow,
  stato del giocatore; Plan = tattiche scelte dal bandit e criterio di fine partita; Execute = il backend applica
  `QuestionPlanned`; Knowledge = MongoDB (storico risposte, rating delle domande, risultati per materia).
- **Microservizi leggeri / client-server**: tre servizi applicativi con responsabilità separate, ciascuno nel proprio
  linguaggio e container, che condividono solo contratti e database.
- **REST** tra frontend e backend, descritto in OpenAPI.

### 4.5 Differenze rispetto al documento architetturale

| Documento consegnato | Realizzato | Motivo |
|---|---|---|
| Broker RabbitMQ | Redis Streams | Un servizio in meno da gestire; consumer group e persistenza bastano per i nostri volumi. La struttura publish/subscribe è la stessa |
| Rating Elo | Glicko (Elo resta disponibile dietro un Adapter) | Serve l'incertezza della stima per chiudere tutorial e partita e per le etichette per materia |
| Partita "infinita" | Fine partita quando il rating è stabile | Decisione del gruppo dopo le prime prove: la partita deve avere una conclusione chiara |
| Ripetizione nella stessa partita | Le domande sbagliate tornano nella partita successiva | Nei test le ripetizioni ravvicinate sembravano un errore del gioco |
| — | Spiegazioni dopo ogni risposta, modalità a materia singola | Aggiunte durante lo sviluppo, coerenti con lo scenario "mostra l'esito" |

### 4.6 Stack tecnologico

| Componente | Tecnologia | Perché |
|---|---|---|
| Frontend | React 19 + Vite, scena 16:9 in pixel art, grafico a campana in SVG, musica generata nel browser | Componenti semplici e build veloce; nessuna libreria di grafici necessaria |
| Backend | Node.js 22 + Fastify 5 | Leggero, validazione degli input con JSON Schema integrata |
| Motore adattivo | Python 3.12 (`redis`, `pymongo`), test con `pytest` | Linguaggio naturale per la parte statistica e per il simulatore |
| Database | MongoDB 7 con validatori `$jsonSchema` | Documenti flessibili; i validatori impediscono dati incoerenti |
| Bus di eventi | Redis 7 Streams | Persistenza, consumer group, riconsegna |
| Infrastruttura | Docker Compose, nginx, GitHub Actions | Avvio con un comando; CI con test e partita di prova |

### 4.7 Dati

- **`questions`** — 800 domande, 100 per materia, rating da 500 a 2000 (circa un quarto sotto 750, per i giocatori
  alle prime armi). Ogni domanda ha la risposta corretta e tre distrattori, ciascuno con un **tipo di errore**
  (`errorType`) e una spiegazione del perché è sbagliato, eventuali materie collegate (`relatedCategories`) e una
  spiegazione generale. Le spiegazioni stanno in `docs/spiegazioni/*.json` e il backend le unisce alle domande al
  caricamento.
- **`players`** — giocatore, rating per materia, numero di partite.
- **`sessions`** — saldo, fase, domanda in corso, piano dell'engine, modalità, rating finale e risultati per materia.
- **`answers`** — storico completo: puntata, tempo, timer, esito, fonte della domanda (engine o riserva), motivo del
  piano. È la base per le domande che tornano e per l'export.

---

## 5. Implementazione e design pattern

### 5.1 Backend (Game service)

Il backend espone le API di `docs/contracts/openapi.yaml`:

| Metodo | Percorso | Funzione |
|---|---|---|
| GET | `/api/categories` | Le 8 materie con il numero di domande |
| POST | `/api/sessions` | Nuova partita (nickname o `playerId`, materia opzionale) |
| GET | `/api/sessions/{id}` | Stato della partita (per riprenderla) |
| POST | `/api/sessions/{id}/next-question` | Domanda successiva, senza la risposta giusta |
| POST | `/api/sessions/{id}/answers` | Risposta e puntata; restituisce esito, saldo e spiegazione |
| POST | `/api/sessions/{id}/end` | Uscita dalla partita |
| GET | `/api/sessions/{id}/result` | Livello, rating, posizione tra gli altri, materie |

Scelte principali:

- **Regole di gioco in un solo modulo** (`backend/src/game/rules.js`): saldo iniziale, puntata minima e multipli,
  durata del tutorial, timer di riserva. Le puntate non valide vengono rifiutate con codici precisi
  (`STAKE_TOO_LOW`, `STAKE_NOT_MULTIPLE`, `STAKE_TOO_HIGH`).
- **La risposta giusta non lascia mai il server**: il client riceve opzioni con id casuali, diversi a ogni domanda.
- **Fallback a tre livelli** se l'engine non risponde: prima una domanda mai vista dal giocatore, poi una non
  azzeccata in passato, poi una non vista in questa partita; sempre della materia scelta.
- **Popolazione** (`population.js`): il grafico a campana usa i rating delle partite concluse dagli altri giocatori
  della **stessa modalità**; con meno di 5 partite usa una distribuzione a priori (media 1000, deviazione 200).
  Le partite chiuse prima della fine del tutorial non hanno rating e non entrano nella popolazione.
- **Etichette per materia** (`categories.js`): una materia è "punto forte" o "da rinforzare" se si scosta dalla
  **mediana** delle materie di almeno max(100, RD); con meno di 3 risposte è "poche domande".
- **Chiusura per inattività** dopo 30 minuti e **export CSV** di partite, risposte e domande.

### 5.2 Motore adattivo (engine)

Per ogni `AnswerSubmitted` l'engine:

1. **aggiorna il rating Glicko** del giocatore e lo **scarto per materia** (rating della materia = rating generale +
   scarto; gli scarti hanno media zero, quindi dicono quale materia va meglio o peggio delle altre);
2. **stima il flow**: un segnale da −1 (troppo difficile) a +1 (troppo facile) che combina sorpresa rispetto al
   modello, tempo di risposta rispetto al limite e puntata rispetto al saldo; la media mobile sposta la difficoltà
   bersaglio e il tempo per rispondere (20–40 s);
3. **aggiorna lo stato del giocatore**: Calibrazione, Flow, Noia, Frustrazione, Disattenzione, ognuno con la sua
   probabilità di successo bersaglio (0,50 / 0,70 / 0,55 / 0,80 / 0,70);
4. **decide la fase**: chiude il tutorial quando la RD scende sotto 150 e il rating è stabile (tra la 5ª e l'8ª
   domanda); chiude la partita quando il livello è stabilito;
5. **pianifica la domanda**: il bandit sceglie una tattica tra quelle ammesse dallo stato, la tattica sceglie la
   domanda, e il piano viene pubblicato.

**Tattiche realizzate:**

| Tattica | Cosa fa |
|---|---|
| Pressione sulla materia | Rotazione bilanciata delle materie; la più debole esce fino al doppio delle altre; mai 3 di fila della stessa |
| Punto debole | Domanda della materia nettamente più debole, alla difficoltà delle domande sbagliate lì |
| Domande incrociate | Domande che collegano più materie; la risposta aggiorna anche le materie collegate |
| Ripetizione spaziata | Fino a 6 domande sbagliate in partite precedenti ritornano, una ogni ~5 domande |
| Domanda di prova | Ogni 4–5 domande una più difficile (35% atteso), così il livello può salire anche dopo un tutorial andato male |

**Fine partita** (`convergence.py`): nella modalità finale almeno 15 domande di partita, almeno 4 risposte per materia
e ultime 8 stime del rating entro 80 punti, al massimo 50 domande; con una materia sola da 10 a 25 domande, con lo
stesso criterio di stabilità.

### 5.3 Frontend

Il frontend è una macchina a stati (`gameReducer.js`): titolo → scelta della materia → introduzione al tutorial →
domanda ⇄ esito → fine tutorial → domanda ⇄ esito → risultato. La fase arriva sempre dal backend: il client non
decide niente delle regole. Le schermate sono scene 16:9 in pixel art con personaggi animati, timer a clessidra,
puntata con barra e scelte rapide, riquadro "Perché?", cartellino "Si ritorna!" per le domande già viste, musica
diversa per fase e modalità ed effetti sonori. I font e le immagini sono serviti dal progetto: la demo funziona anche
senza internet. Il giocatore viene ricordato tra una partita e l'altra (`playerId` nel browser), e una partita
interrotta riprende ricaricando la pagina.

### 5.4 Design pattern

| Pattern | Dove | Ruolo |
|---|---|---|
| **Observer** | `engine/eventi.py` (`BusEventi`, `Osservatore`) | Gli eventi letti da Redis vengono consegnati alle fasi iscritte a quel tipo |
| **Template Method** | `engine/ciclo.py` (`FaseAdattiva.gestisci`) | Sequenza fissa del ciclo MAPE-K: scarta duplicati → osserva → decidi → salva → pubblica. Garantisce che il rating sia salvato **prima** del piano |
| **Strategy** | `engine/tattiche.py` (`Tattica`, `PianificatoreAdattivo`) | Ogni tattica ha la stessa interfaccia; aggiungerne una non tocca il resto |
| **State** | `engine/stato_giocatore.py` | Ogni stato del giocatore decide difficoltà bersaglio, tattiche ammesse e transizioni |
| **Adapter** | `engine/rating.py` (`AdattatoreGlicko`, `AdattatoreElo`) | Glicko ed Elo dietro la stessa interfaccia; il simulatore li confronta |
| **Factory Method** | `engine/domande.py` (`CreatoreStandard`, `CreatoreIncrociato`) | Crea la domanda giusta, che sa quali materie aggiornare dopo la risposta |
| **Repository** | `engine/repository.py`, `backend/src/store/` | Tutto l'accesso a MongoDB in un posto; nei test e nel simulatore si usa la versione in memoria |
| **Idempotent Receiver** | `engine/ciclo.py` | Un evento riconsegnato da Redis non aggiorna due volte il rating |
| **Competing Consumers / consumer group** | Redis Streams | Ogni servizio legge con un gruppo e riprende da dove si era fermato dopo un riavvio |
| **Fallback (degradazione controllata)** | `backend/src/services/gameService.js` | Se il piano non arriva entro 400 ms il gioco continua con una scelta di riserva |
| **Selettore bandit (Thompson sampling)** | `engine/tattiche.py` (`SelettoreBandit`) | Sceglie la tattica; ricompensa 1 se dopo la risposta il giocatore è in Flow |

**Esempio: Strategy + bandit.** Il `PianificatoreAdattivo` prende le tattiche ammesse dallo stato corrente (State) e
applicabili in quel momento; se ce n'è più di una, il `SelettoreBandit` estrae per ciascuna un valore da una
distribuzione Beta(α, β) e sceglie il più alto; la tattica scelta propone la domanda. Alla risposta successiva il
bandit aggiorna α o β. La ricompensa non è "risposta giusta" (renderebbe il gioco sempre più facile) ma "giocatore
in Flow": si premia la tattica che lo tiene nella sfida giusta.

---

## 6. Validazione

### 6.1 Test automatici

| Parte | Test | Cosa coprono |
|---|---|---|
| Backend | 59 | Regole delle puntate, sessioni complete, uso dei piani dell'engine e fallback, partite senza rating, popolazione per modalità, materia singola, spiegazioni, coerenza della banca domande |
| Engine | 145 | Glicko ed Elo, flow, stati, tattiche e bandit, ripetizioni, fine partita, ciclo MAPE-K con eventi duplicati, simulatore, banca vera |
| Frontend | 99 | Reducer degli stati, regole della puntata, spiegazioni, mock delle API, materie, musica ed effetti |

Tutti i test passano e girano in CI a ogni push, insieme alla build del frontend e a uno **smoke test** che avvia
l'intero sistema con `docker compose up`, gioca una partita breve attraverso nginx e controlla che MongoDB, Redis e
l'engine abbiano lavorato (validatori attivi, eventi pubblicati, domande servite dal piano dell'engine).

### 6.2 Simulatore di giocatori

Il simulatore (`engine/climbetter_engine/simulatore.py`) gioca partite contro l'engine vero, con le regole di puntata
del backend e la banca vera. I profili sono quelli previsti nel documento: **esperto** (livello 1400), **distratto**
(1000, un terzo delle risposte a caso e velocissime), **troppo sicuro di sé** (900, punta il 45% del saldo) e
**debole in una materia** (600 in Fisica, 1100 nel resto). Risultati con 200 partite per profilo (31 dic, banca da 800
domande, modalità finale):

| Profilo | Domande per partita (mediana) | Fine per livello stabilito | Risposte giuste in partita | Errore medio del rating | Stato riconosciuto |
|---|---|---|---|---|---|
| Esperto | 37 | 100% | 74% | 70 | Flow 94% |
| Distratto | 38 | 96% | 60% | 134 | Disattenzione 11% |
| Troppo sicuro | 34 | 48% (52% fiche finite) | 58% | 130 | Noia 46% |
| Debole in Fisica | 38 | 99% | 64% | 104 | Fisica "da rinforzare" nel 52% |

Osservazioni:

- **La zona di flow è rispettata**: le risposte giuste in partita stanno tra il 58% e il 74%, intorno al bersaglio del
  70% e dentro la fascia 60–80% per tutti i profili tranne il troppo sicuro, che sbaglia per scelta (risponde in
  fretta e punta molto).
- **Gli stati riconoscono i profili**: il distratto passa l'11% del tempo in Disattenzione, il troppo sicuro il 46% in
  Noia; gli altri profili restano in Flow oltre il 90% del tempo.
- **Il rating converge** in circa 37 domande nella quasi totalità delle partite, con un errore medio di 70–134 punti
  (meno di una fascia di livello, che è larga 200 punti).
- **Glicko o Elo** (pattern Adapter, stesso simulatore): con Elo l'errore medio è più basso (53–117 punti), ma senza
  incertezza non si possono dare etichette per materia (la materia debole viene segnata nello 0–4% delle partite
  invece che nel 52%) e l'esperto risponde giusto all'83%, fuori dalla fascia di flow. Per questo è stato scelto Glicko.
- **Limite noto**: la materia davvero debole viene riconosciuta in circa metà delle partite. Con 4–5 risposte per
  materia l'incertezza resta alta: servirebbe una partita più lunga, oppure più partite dello stesso giocatore.

### 6.3 Prove dal vivo

Oltre ai test, il sistema è stato provato con partite vere giocate dal gruppo e con partite automatiche che passano
per l'interfaccia vera (nginx → backend → Redis → engine → MongoDB). Il database di prova contiene 73 partite concluse
e circa 1000 risposte. Alcuni esempi del 31 dicembre:

| Modalità | Risposte giuste | Domande in tutto | Rating finale | Fine |
|---|---|---|---|---|
| Reti di calcolatori | 70% | 18 | 1423 | livello stabilito |
| Analisi matematica | 55% | 24 | 592 | livello stabilito |
| Sistemi operativi | 50% | 21 | 1032 | livello stabilito |
| Modalità finale | 65% | 48 | 1111 | livello stabilito, 8 materie |

Con una materia sola tutte le domande, tutorial compreso, erano di quella materia; nella modalità finale tutte le 8
materie avevano almeno 4 risposte.

### 6.4 Problemi trovati con le prove e corretti

Le prove con persone vere hanno cambiato il progetto più del previsto:

- **Domande ripetute nella stessa partita** (la "vendetta" dopo 8–13 domande) sembravano un errore del gioco: ora le
  sbagliate tornano nella partita successiva, segnalate con "Si ritorna!".
- **Rating mostrato anche a chi usciva subito** (calcolato su 0–2 risposte): ora senza tutorial finito non c'è rating.
- **Livello che non saliva mai dopo un tutorial andato male**: aggiunta la "domanda di prova" più difficile ogni 4–5
  domande (errore medio del rating per questo caso da 198 a 156 punti nel simulatore).
- **Noia non riconosciuta per chi punta sempre il minimo**: aggiunto il segnale "4 risposte giuste e veloci di fila".
- **Materie "forti" per caso** con risposte a caso (39% delle materie): risolto con gli scarti per materia a media
  zero (7%) e con il confronto con la mediana delle materie.
- **Risposta giusta riconoscibile dalla lunghezza** in 60 domande: riscritte le opzioni.
- **Build del frontend instabile** su una macchina pulita (dipendenza nativa scaricata a volte sì e a volte no):
  aggiunto un controllo con nuovi tentativi nel Dockerfile.
- **Proxy nginx con errore 502** quando il backend veniva ricreato: risoluzione DNS dinamica.

### 6.5 Verifica da macchina pulita

La verifica è stata fatta il 28 dicembre e ripetuta il 31 dicembre sulla versione consegnata: clone nuovo del
repository da GitHub, build di tutte le immagini senza cache e volumi vuoti. `docker compose up` avvia i cinque
servizi e carica le 800 domande, tutte con la spiegazione, accettate dai validatori di MongoDB; nginx serve il
frontend con font e immagini. Lo smoke test è superato, e due partite complete giocate attraverso nginx si chiudono
con il livello stabilito: modalità finale (37 risposte, tutte le 8 materie, punti forti e deboli presenti) e Basi di
dati (20 risposte, solo domande di quella materia).

---

## 7. Conclusioni e sviluppi futuri

### 7.1 Risultati

ClimBetter è una web app completa e funzionante: si avvia con un comando, si gioca dall'inizio alla fine, e il motore
adattivo realizza le tattiche principali previste (stima del flow, ripetizione spaziata, domande incrociate, punto
debole, scelta delle tattiche con un bandit), oltre a calibrazione e fine partita basate sull'incertezza del rating.
L'architettura event-driven ha permesso a tre persone di lavorare in parallelo su tre linguaggi diversi, legate solo da
contratti scritti, e ha reso il sistema tollerante ai guasti: senza engine il gioco continua, in modo meno
intelligente.

### 7.2 Limiti

- **Stato dell'engine in memoria**: se l'engine si riavvia durante una partita, quella partita riparte da una stima
  nuova (lo storico in MongoDB resta).
- **Rating delle domande fissi**: sono stati assegnati a mano; con abbastanza partite andrebbero ricalcolati dai dati.
- **Banca domande preparata in parte con un assistente AI**: ricontrollata, ma da validare con i docenti delle materie.
- **Test con utenti limitati**: le prove con persone sono state fatte dal gruppo; manca uno studio con studenti esterni.
- **Distrattori su misura e bias di posizione** non realizzati (ultimi della lista delle priorità).

### 7.3 Sviluppi futuri

- **Domanda "trabocchetto"**: dopo una risposta giusta, riproporre più avanti la stessa domanda cambiata di poco (un
  numero, un segno), così che la risposta ricordata non basti più. Richiede varianti nella banca (`variantOf`), una
  tattica nell'engine e un cartellino nel frontend.
- **Distrattori su misura**: scegliere i distrattori in base ai tipi di errore (`errorType`) già commessi dal giocatore.
- **Taratura delle domande dai dati**: aggiornare il rating di ogni domanda con le risposte vere (Elo sulle domande).
- **Stato dell'engine persistente** in MongoDB, per riprendere anche lo stato adattivo dopo un riavvio.
- **Studio con utenti**: confrontare apprendimento e coinvolgimento tra la versione adattiva e una con domande a caso.
- **Più partite, una stima migliore**: usare i rating per materia delle partite precedenti come punto di partenza.

---

## 8. Bibliografia

1. Auer, P., Cesa-Bianchi, N., Fischer, P. (2002). *Finite-time analysis of the multiarmed bandit problem*.
   Machine Learning, 47, 235–256.
2. Cepeda, N. J., Pashler, H., Vul, E., Wixted, J. T., Rohrer, D. (2006). *Distributed practice in verbal recall
   tasks: A review and quantitative synthesis*. Psychological Bulletin, 132(3), 354–380.
3. Chen, J. (2007). *Flow in games (and everything else)*. Communications of the ACM, 50(4), 31–34.
4. Clement, B., Roy, D., Oudeyer, P.-Y., Lopes, M. (2015). *Multi-Armed Bandits for Intelligent Tutoring Systems*.
   Journal of Educational Data Mining, 7(2), 20–48.
5. Csikszentmihalyi, M. (1990). *Flow: The Psychology of Optimal Experience*. Harper & Row.
6. Deterding, S., Dixon, D., Khaled, R., Nacke, L. (2011). *From game design elements to gamefulness: defining
   "gamification"*. Proceedings of MindTrek '11, 9–15.
7. Elo, A. E. (1978). *The Rating of Chessplayers, Past and Present*. Arco.
8. Gamma, E., Helm, R., Johnson, R., Vlissides, J. (1994). *Design Patterns: Elements of Reusable Object-Oriented
   Software*. Addison-Wesley.
9. Glickman, M. E. (1999). *Parameter estimation in large dynamic paired comparison experiments*. Journal of the
   Royal Statistical Society: Series C (Applied Statistics), 48(3), 377–394.
10. Hohpe, G., Woolf, B. (2003). *Enterprise Integration Patterns*. Addison-Wesley.
11. Hunicke, R. (2005). *The case for dynamic difficulty adjustment in games*. Proceedings of ACE '05, 429–433.
12. Kephart, J. O., Chess, D. M. (2003). *The vision of autonomic computing*. Computer, 36(1), 41–50.
13. Klinkenberg, S., Straatemeier, M., van der Maas, H. L. J. (2011). *Computer adaptive practice of Maths ability
    using a new item response model for on the fly ability and difficulty estimation*. Computers & Education,
    57(2), 1813–1824.
14. Lord, F. M. (1980). *Applications of Item Response Theory to Practical Testing Problems*. Lawrence Erlbaum.
15. Maris, G., van der Maas, H. (2012). *Speed-accuracy response models: Scoring rules based on response time and
    accuracy*. Psychometrika, 77(4), 615–633.
16. Pelánek, R. (2016). *Applications of the Elo rating system in adaptive educational systems*. Computers &
    Education, 98, 169–179.
17. Roediger, H. L., Karpicke, J. D. (2006). *Test-enhanced learning: Taking memory tests improves long-term
    retention*. Psychological Science, 17(3), 249–255.
18. Thompson, W. R. (1933). *On the likelihood that one unknown probability exceeds another in view of the evidence
    of two samples*. Biometrika, 25(3/4), 285–294.
19. VanLehn, K. (2011). *The relative effectiveness of human tutoring, intelligent tutoring systems, and other
    tutoring systems*. Educational Psychologist, 46(4), 197–221.
20. Weyns, D. (2020). *An Introduction to Self-adaptive Systems: A Contemporary Software Engineering Perspective*.
    Wiley / IEEE Press.
