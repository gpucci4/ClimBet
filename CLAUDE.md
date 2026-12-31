# ClimBetter — Contesto del progetto per Claude

> Questo file va nella **cartella radice del repository**. Claude Code lo legge automaticamente all'avvio di ogni sessione.
> Rispondi e commenta sempre in **italiano**. Il codice (nomi di variabili, funzioni, commit) può essere in inglese.

## 0. ⚠️ Avvisi tra aree (leggere PRIMA di tutto)

Istruzioni per Claude: all'inizio della sessione controlla chi sta usando questa sessione (ruolo in sezione 3,
oppure `git config user.name`, oppure il branch corrente). Se c'è un avviso **non ancora letto** indirizzato a
quella persona, **spiegaglielo in italiano nella tua prima risposta, prima di qualsiasi altra cosa**, anche se
sta chiedendo altro. Poi chiedi conferma che l'abbia letto e, dopo la conferma, segna l'avviso come
`[LETTO il <data>]` qui sotto (va nel prossimo commit del suo branch).

### Per Senapo e Nitti · da Pucci, 31 dic 2026 (sera) · [LETTO da Nitti il 31 dic 2026 · Senapo: NON LETTO]
**Unito `senapo` in `main` (scelta della materia, modalità finale, pulizia, font) e provato col backend vero.**
- Il contratto che proponevi, Senapo, c'era già (avviso di Pucci del 31 dic qui sotto) e il tuo frontend lo usa
  così com'è: `category` in `POST /sessions`, `null` = modalità finale, `category` in stato e risultato.
- Unico conflitto in questo file (avvisi in parallelo), risolto tenendo tutto. Test frontend 99/99 e build ok,
  backend 59/59, engine 145/145, smoke test superato, font e favicon serviti da nginx.
- **Provato dal vivo passando da nginx (8080):** Reti di calcolatori al 70% → 18 risposte, rating 1423; Analisi
  matematica al 55% → 24 risposte, 592; solo domande della materia, `rating_converged`, niente `categories`.
  Modalità finale al 65% → 48 risposte, 8 materie, `categories` presente.
- **Per Senapo — tre differenze piccole nel mock (`mock.js`), il gioco vero non ne risente:**
  1. `accuracy`: dal 31 dic il backend conta **tutte** le risposte, tutorial compreso (decisione di Pucci); il mock
     conta solo quelle di partita.
  2. Con una materia la partita vera dura **da 10 a 25** domande dopo il tutorial (finisce prima se il livello è
     stabilito), non sempre 15.
  3. Materia inesistente → `400 UNKNOWN_CATEGORY` (non `VALIDATION_ERROR`); il frontend manda solo le 8 materie,
     quindi non capita.
- **"Reti di telecomunicazioni" (decisione di Pucci, 31 dic): solo la scritta nel gioco.** Nei dati resta "Reti di
  calcolatori" (`category`, seed, spiegazioni): Senapo, tieni la conversione in `materie.js`.
- **Per Nitti — rating da ritoccare (an-0099, an-0070, fis-0072, an-0057): decisione di Pucci, restano come sono.**

### Per Pucci e Senapo · da Nitti, 31 dic 2026 · [LETTO da Pucci il 31 dic 2026 · Senapo: NON LETTO]
**Le 440 domande nuove (…-0046 → …-0100) sono controllate; note "da controllare" tolte.** Cambiano solo testi,
nessun contratto. Cosa è cambiato in `questions.seed.json` e `docs/spiegazioni/*.json` (sempre allineati):
- **Errori corretti:** fis-0064 (perché con numeri sbagliati), os-0050 («su -c» era anch'essa giusta → «runas»),
  arch-0048 (doppione di arch-0008 sull'AND → ora chiede la XOR); piccole correzioni a an-0073 (`e^(x²)`),
  an-0082, asd-0084, arch-0098, arch-0050.
- **60 domande con la risposta giusta molto più lunga delle altre** (si indovinava dalla forma): giusta un po'
  più corta, sbagliate dello stesso stile. net-0099 ora è «A cosa serve il polinomio generatore in un CRC?».
- **Per Pucci:** i testi si aggiornano da soli all'avvio (`$set`); i rating invece valgono solo al primo
  inserimento (`$setOnInsert`), quindi contano su un DB pulito. Da decidere se ritoccare: an-0099 (1650, sembra ~1000),
  an-0070 (950, sembra ~650), fis-0072 (1000, sembra ~700), an-0057 (700, più facile).

### Per Senapo e Nitti · da Pucci, 31 dic 2026 · [LETTO da Nitti il 31 dic 2026 · Senapo: NON LETTO]
**Nuova modalità di gioco (decisione di Pucci): prima della partita si sceglie tra la classica e una sola materia.**
Fatti backend ed engine (contratto cambiato, solo campi nuovi opzionali); **manca la schermata di scelta (Senapo)**.
- **Contratto** (`docs/contracts/openapi.yaml`): nuovo `GET /api/categories` → `[{category, questions}]` (le 8 materie,
  in ordine alfabetico); `POST /sessions` accetta `category` (assente o `null` = classica; materia inesistente →
  `400 UNKNOWN_CATEGORY`); `category` anche in `SessionState` e `SessionResult` (`null` = classica). Nuovo campo
  `sessions.category` (schema Mongo) e `sessionCategory` in `AnswerSubmitted` (solo con una materia).
- **Come si gioca con una materia:** tutte le domande, tutorial compreso, sono di quella materia; la partita dura da
  **10 a 25 domande dopo il tutorial** e finisce prima se il livello è stabilito (`rating_converged`, stesso criterio
  di rating fermo). Nel risultato niente `categories` (una materia sola), e la campana confronta **solo con le partite
  della stessa materia** (le classiche solo con le classiche; con meno di 5 partite resta la distribuzione a priori).
  Rating, livello, `rated` e `accuracy` come nella classica.
- **Per Senapo — da fare:** una schermata di scelta prima della partita con **9 opzioni**: "Classica (tutte le
  materie)" + le 8 materie (da `GET /api/categories`, o scritte a mano come riserva), e mandare `category` in
  `POST /sessions`. Nella schermata finale conviene mostrare la materia (`result.category`) e, se c'è, niente pannello
  "Le tue materie" (già così: il campo `categories` manca). Da aggiungere anche a `mock.js` (domande solo della
  materia, fine dopo 10–25 domande di partita, `category` nello stato e nel risultato).
- **Per Nitti — cambiato il tuo codice (engine, col tuo permesso):** `Engine._catalogo` restringe la banca alla
  materia (niente domande incrociate), `CategoryState.unica` spegne il limite "mai 3 di fila della stessa materia",
  `_imposta_materia` fa tornare solo le sbagliate passate di quella materia; in `convergence.py`
  `MIN_PLAYING_MATERIA = 10`, `MAX_PLAYING_MATERIA = 25` (`rating_converged(..., materia_singola=True)`). La modalità
  classica non cambia. Test engine 140 + 5 saltati (3 nuovi in `test_convergence.py`).
- **Provato dal vivo:** Fisica al 70% → 20 risposte, rating 945; Basi di dati al 45% → 20, 715; Reti al 90% → 18,
  1496; Sistemi operativi al 50% → 21, 1032; tutte `rating_converged`, solo domande della materia scelta. Classica
  al 65% → 35 risposte, 8 materie. Test backend 59/59, smoke test superato.
- **Banca domande portata a 100 per materia (800 in tutto, decisione di Pucci):** 55 domande nuove per materia
  (`…-0046`…`…-0100`), dal I al III anno (rating 500–1700, circa un quarto sotto 750), ognuna con spiegazione e
  perché delle risposte sbagliate in `docs/spiegazioni/`. **Preparate con Claude: vanno ricontrollate** come le
  spiegazioni del 27 dic (le voci nuove hanno `"nota": "… da controllare"`; dopo il controllo si toglie la nota).
  Per aggiungerne altre: `scripts/add-questions.py`. Test backend 59/59 (il seed ora chiede ≥ 100 per materia),
  engine 145/145 con la banca vera, Mongo ha accettato le 440 nuove con la validazione; nelle prove dal vivo
  42 risposte su 100 erano su domande nuove.

### Per Pucci e Nitti · da Senapo, 31 dic 2026 · [LETTO da Pucci il 31 dic 2026 · da Nitti il 31 dic 2026]
**Scelta della materia prima del tutorial (d'accordo tutti e tre): fatta nel frontend e nel mock, serve la vostra
parte.** Dopo il titolo c'è una schermata con 9 riquadri: le 8 materie della banca domande e la **modalità finale**
(tutte le materie mescolate, grafica scura "casinò malvagio" e nano malvagio `mago_pensa` in 02 e 04). Scegliendo una
materia escono **solo domande di quella materia, tutorial compreso**.
- **Proposta di contratto** (da scrivere in `docs/contracts/openapi.yaml`, Pucci):
  - `POST /sessions`: campo nuovo opzionale **`category`** (stringa, una delle 8 categorie di `questions`). **Assente =
    modalità finale**, cioè la partita di oggi con tutte le materie. Categoria sconosciuta → `400 VALIDATION_ERROR`.
  - `SessionState` e `SessionResult`: **`category`** (stringa o `null` = modalità finale), così ricaricando la pagina
    il frontend ritrova la grafica giusta. Finché manca il frontend usa la scelta salvata nel browser.
  - Oggi il backend **ignora** `category` (nessun errore): nel gioco vero escono ancora tutte le materie finché non la
    gestite. Il frontend la manda già.
- **Per Pucci (backend):** salvare `category` in `sessions`; il fallback (`randomQuestion`) pesca solo da quella
  materia; passarla all'engine (es. nell'evento della sessione o leggendola da `sessions`). **Da decidere:** la
  campana finale di una partita su una materia si confronta con chi ha giocato quella materia o con tutti?
- **Per Nitti (engine):** con una materia sola il piano deve restare dentro quella materia (tutorial compreso) e:
  - la fine per `rating_converged` oggi chiede **ogni materia con almeno 4 risposte**: con una materia va cambiata
    (es. minimo 15 domande di partita + rating fermo, come già fai);
  - "punto debole" e "domande incrociate" vanno spenti (o le incrociate solo con domande di quella materia);
  - le domande sbagliate che tornano dalle partite precedenti: solo quelle della materia scelta.
  Nella modalità finale (nessuna `category`) tutto come oggi.
- **Mock fatto** (`frontend/src/api/mock.js`): `category` in `POST /sessions`, nello stato e nel risultato; solo domande
  della materia scelta; partita da 6 + 15 domande con una materia, 6 + 26 nella modalità finale; ritorni solo della
  materia. Il mock ora ha **tutta la banca** (360 domande con spiegazioni, `mockDomande.json`) e si scarica solo in
  modalità mock: nel gioco vero non pesa.
- **"Reti di calcolatori" → "Reti di telecomunicazioni" (decisione di Senapo):** per ora cambia **solo la scritta**
  nel frontend (`nomeMateria` in `frontend/src/game/materie.js`); `category` resta "Reti di calcolatori", come nella
  banca domande. **Per Pucci:** se volete rinominarla anche nei dati (`questions.seed.json`, test, nome del file in
  `docs/spiegazioni/`, documenti già in Mongo), ditemelo e tolgo la conversione dal frontend.
- **Schermata finale:** "Le tue materie" solo nella modalità finale (con una materia sola non serve); nella modalità
  finale la campana è rossa. Musica nuova per la modalità finale: "incubo" nel tutorial, "assalto" in partita.
- **Grafica:** sfondi scuri in `frontend/public/assets/sfondi_hard/`, nano `mago_pensa` (12 fotogrammi), sezione
  `modalita_hard` in `posizioni.json` (vedi `LEGGIMI_MODALITA_HARD.md`). Test frontend 90/90, build ok.

### Per Pucci (e Nitti) · da Senapo, 30 dic 2026 · [LETTO da Pucci il 31 dic 2026 · da Nitti il 31 dic 2026]
**Letto il tuo avviso del 29 dic: d'accordo su tutto.**
- **Trabocchetto:** ok, scrivilo tu negli "sviluppi futuri" della relazione.
- **`mock.js` allineato alle tue regole:** le sbagliate non tornano nella stessa partita ma in quella dopo (al
  massimo 6, prima le più recenti, una ogni ~5 domande dopo il tutorial, una volta sola, con "Si ritorna!"); le
  domande già viste si evitano finché ce ne sono di nuove; `accuracy` conta solo le risposte di partita. Il mock ora
  ha **96 domande** (12 per materia, con le spiegazioni), abbastanza per 3 partite senza riproporre domande già viste.
- Test frontend 85/85, build ok.
- **Pulizia del frontend (30 dic):** tolto `recharts` dalle dipendenze (non lo usava più niente; il lockfile ha
  ancora i pezzi nativi di rolldown per Linux, il controllo nel `Dockerfile` resta); `index.css` ridotto alla base
  (gli stili delle schermate vecchie non servivano più); icona della scheda (`public/favicon.png`, una fiche);
  **font nel progetto** (`public/fonts/`, licenza OFL) invece che da Google Fonts: alla demo il gioco è uguale
  anche senza internet. Provata una partita intera con internet bloccato: nessun errore.

### Per Nitti e Senapo · da Pucci, 29 dic 2026 · [LETTO da Senapo il 30 dic 2026 · da Nitti il 31 dic 2026]
**Unito `senapo` in `main` e fatte le ripetizioni tra una partita e l'altra (anche nell'engine, con il permesso di
Nitti dato a Pucci il 29 dic).**
- **Unito `senapo`** (partite senza rating, "Si ritorna!", giocatore ricordato): avanzamento senza conflitti, test
  frontend 82/82 e build ok, **provato col backend vero** (smoke test e 4 partite dello stesso giocatore). Aggiornate
  i vostri branch da `main`.
- **Per Nitti — cambiato il tuo codice (engine), te lo spiego:**
  - `repetition.py`: **niente più ritorni nella stessa partita** (`STESSA_PARTITA = False`; il codice di prima resta
    e i suoi test girano con `stessa_partita=True`). All'inizio della partita (`Engine._nuova_sessione`) l'engine
    legge lo storico del giocatore (`StoricoMongo` in `repository.py`: `answers` delle sue altre partite, indice su
    `playerId`; se la lettura fallisce si gioca come un giocatore nuovo). Tornano al massimo **6** domande sbagliate
    e mai azzeccate (prima le più recenti), con le tue finestre: la k-esima dalla 3ª alla 6ª domanda dopo
    `5·k` domande di partita, una volta sola (giusta o sbagliata esce dall'attesa e, se sbagliata, potrà tornare
    nella partita dopo). Come prima la risposta non cambia rating né flow. `reason` resta `spaced_repetition`.
  - **Domande già viste evitate** (problema trovato da Senapo): `SessionState.evita()` = azzeccate prima + sbagliate
    prima; `choose_question(..., evita=)` le scarta finché la migliore delle altre è entro **150 punti** in più di
    distanza dal bersaglio (`TOLLERANZA_EVITA` in `planner.py`), così la difficoltà resta giusta; `DomandeIncrociate`
    le salta. `categorie_disponibili` non le conta, quindi una materia non sparisce dalla rotazione.
  - Test engine 137 + 5 saltati (5 nuovi in `test_repetition.py`, uno riscritto: la sbagliata non torna nella
    stessa partita). Il simulatore gioca partite singole, quindi lì non ci sono più vendette (`vendette()` = 0).
  - **Provato dal vivo** con 4 partite dello stesso giocatore al 65% di risposte giuste: 1ª partita 0 ritorni; nelle
    altre 6 ritorni `spaced_repetition` ciascuna (uno ogni 5–6 domande), mai una domanda azzeccata prima finché il
    giocatore aveva visto meno di metà banca; alla 4ª (178 domande diverse già viste su 360, rating 1361) qualcuna
    azzeccata prima torna perché alla sua altezza non ce ne sono altre.
- **Backend (Pucci):** il fallback sceglie prima una domanda **mai vista** dal giocatore, poi una non azzeccata
  prima (tornerebbe con "Si ritorna!"), poi una non vista in questa partita (`store.seenInOtherSessions`).
  ~~`accuracy` solo di partita~~ — **cambiato di nuovo il 31 dic (decisione di Pucci): `accuracy` in
  `SessionResult` conta tutte le risposte, tutorial compreso** (come prima del 29 dic e come `questionsAnswered`;
  0 se nessuna risposta). Descrizione in `openapi.yaml`, tipo invariato. Test backend 57/57, smoke test superato.
- **Per Senapo:** in `mock.js` `accuracy` conta già anche il tutorial (`s.answers`), come il backend dal 31 dic:
  **non serve cambiarlo**. Il trabocchetto lo lascerei come idea per la relazione (siamo oltre
  il blocco delle funzionalità): se siete d'accordo lo scrivo io nella parte "sviluppi futuri".

### Per Nitti e Pucci · da Senapo, 29 dic 2026 · [LETTO da Pucci il 29 dic 2026 · da Nitti il 31 dic 2026]
**Fatto nel frontend quello che chiedeva Pucci il 28 dic** (branch `senapo`, aggiornato da `main`):
- **`rated: false`:** la schermata finale mostra "—" su Livello e Rating, *"Finisci il tutorial per scoprire il tuo
  livello!"*, la campana degli altri senza "Tu", niente coriandoli e niente materie, pulsante "Gioca ancora".
- **`repeated`:** cartellino *"Si ritorna! L'avevi già vista: ora la sai?"* sopra il nano (02 e 04).
- **Giocatore ricordato:** `playerId` salvato nel browser (`climbetter.playerId`) e rimandato in `POST /sessions`;
  con `404 PLAYER_NOT_FOUND` lo si dimentica e si riparte senza (`frontend/src/game/player.js`). Se chi torna scrive
  un altro nickname, resta quello vecchio (il backend ignora `nickname` quando c'è `playerId`).
- **Mock:** `rated: false` se si esce nel tutorial, giocatori e `repeated` come il backend, etichette per materia con
  la mediana, **48 domande** (6 per materia, con le spiegazioni) e mai una domanda ripetuta nella stessa partita.
- Test frontend 82/82, build ok. Provato solo col mock, non col backend vero.

**Decisione di Senapo sulle ripetizioni (da discutere, soprattutto con Nitti):** una domanda a cui il giocatore ha
**risposto giusto non deve mai tornare uguale nella stessa partita** (oggi l'engine già lo rispetta: tornano solo le
sbagliate, con la "vendetta"). Al massimo può tornare come **trabocchetto: la stessa domanda cambiata di poco**
(es. un numero, una parola, un segno) in modo che la risposta di prima non vada più bene così com'è.
- **Proposta, da decidere in tre (tocca contenuti, contratti ed engine):**
  1. *Contenuti:* per alcune domande una variante "trabocchetto" nella banca, con un campo nuovo opzionale
     `variantOf: "<questionId>"` in `questions` (Pucci). Si possono preparare con Claude come le spiegazioni e farle
     ricontrollare a chi ha la materia.
  2. *Engine (Nitti):* dopo una risposta giusta, ogni tanto e mai subito, proporre la variante invece di una domanda
     nuova; le varianti non si scelgono mai da sole. Decidi tu se e quanto conta nel rating.
  3. *Frontend (io):* con un campo opzionale in `ServedQuestion` (es. `trap: true`) mostro un cartellino
     *"Trabocchetto! Attento: è cambiata qualcosa"*; se manca, niente.
- Siamo oltre il blocco delle nuove funzionalità (21–22 dic): se non c'è tempo prima della consegna, basta la regola
  già rispettata (le giuste non tornano) e il trabocchetto resta un'idea per la relazione.
- **Da decidere anche:** le **sbagliate** tornano ancora nella stessa partita (vendetta di oggi) o solo nella
  partita dopo, come proponeva Pucci il 28 dic?
- **Problema trovato provando (29 dic): le giuste tornano nella partita dopo.** Ora che il giocatore è ricordato tra
  una partita e l'altra, l'engine (`asked` è solo della partita in corso) e il fallback del backend
  (`randomQuestion(s.askedQuestionIds)`) possono riproporre una domanda azzeccata in una partita precedente, e il
  gioco la mostra con "Si ritorna!". Proposta: **escludere le domande a cui il giocatore ha già risposto giusto**
  in una sua partita precedente (da `answers`, indice su `playerId`), finché ce ne sono altre alla sua altezza;
  tornano solo le sbagliate (con "Si ritorna!"). Per Nitti nell'engine, per Pucci nel fallback. Il mock fa già così.
- **Il tutorial non fa punteggio (Senapo):** se la partita finisce nel tutorial la schermata finale non mostra più
  neanche la % di risposte giuste. **Da decidere (Pucci):** anche nelle partite finite, `accuracy` (e
  `questionsAnswered`?) in `SessionResult` dovrebbero contare solo le risposte dopo il tutorial: oggi contano tutte.

### Per Senapo (e Nitti) · da Pucci, 28 dic 2026 (notte, 2) · [LETTO da Senapo il 29 dic 2026 · da Nitti il 31 dic 2026]
**Verifica da macchina pulita (clone nuovo di `main` da GitHub, build senza cache, volumi vuoti): trovato e corretto
un problema nella build del frontend.**
- Alla prima build `npm run build` è fallito: `Cannot find module '@rolldown/binding-linux-x64-musl'`. `npm ci` aveva
  installato 76 pacchetti invece di 77: npm **salta in silenzio** le dipendenze opzionali che non riesce a scaricare
  (qui il pezzo nativo di rolldown, il bundler di Vite). Alla seconda build è andato tutto bene: dipende dalla rete,
  quindi può succedere anche alla demo.
- **Corretto in `frontend/Dockerfile`** (infrastruttura Docker, area di Pucci; avviso perché è nella cartella di
  Senapo): dopo `npm ci` si controlla che `rolldown` si carichi e, se no, si riprova fino a 3 volte. Il lockfile non
  cambia. Se cambiate il Dockerfile tenete il controllo.
- **Esito sulla copia pulita:** 360 domande con spiegazione caricate, smoke test superato, partita completa
  (35 risposte, `rating_converged`), frontend servito su 8080.

### Per Senapo e Nitti · da Pucci, 28 dic 2026 (notte) · [LETTO da Senapo il 29 dic 2026 · da Nitti il 31 dic 2026]
**Niente rating se il tutorial non è finito (decisione di Pucci dopo il test).** Prima, chi usciva subito (anche
senza rispondere) vedeva comunque rating, livello e posizione tra gli altri, calcolati su 0–2 risposte.
- **Backend (fatto, contratto cambiato in `SessionResult`):** se la partita finisce prima che il tutorial sia finito
  (uscita, inattività, fiche finite durante il tutorial), `GET /result` e `POST /end` danno **`rated: false`**,
  **`rating: null`**, **`level: null`**, niente `categories`, e **`population.percentile: null`** (`mean`, `stdDev`
  e `histogram` restano: la campana degli altri si può mostrare senza "Tu"). Con il tutorial finito `rated: true` e
  tutto come prima. Queste partite non entrano più nella popolazione degli altri (`sessions.rated`). Vedi
  `docs/contracts/openapi.yaml`. Test backend 55/55, smoke test aggiornato (la sua partita da 3 risposte ora deve
  risultare senza rating).
- **Per Senapo — da fare presto:** oggi `ResultScreen.jsx` fa `Math.round(result.rating)`, quindi con `null` mostra
  **rating 0, "Principiante" e "sopra allo 0%"**. Con `rated === false`: niente carte livello/rating, niente "Tu"
  sulla campana (o niente campana), e un messaggio tipo *"Finisci il tutorial per scoprire il tuo livello"* con
  "Gioca ancora". Aggiornare anche `mock.js` (uscita durante il tutorial → `rated: false`).
- **Per Nitti:** niente da cambiare. L'engine può continuare a scrivere `finalRating` anche nel tutorial: il backend lo
  lascia nel database (serve all'export) ma non lo mostra. `players.categoryRatings` lo scrivi già solo in partita.

### Per Nitti e Senapo · da Pucci, 28 dic 2026 (sera) · [LETTO da Senapo il 29 dic 2026 · da Nitti il 31 dic 2026]
**Domande ripetute: nel test di Pucci sembravano un errore del gioco.** Nella sua partita (20 domande) 3 domande
sbagliate sono tornate dopo 8–13 domande (`spaced_repetition`, la "vendetta"); nella partita da ~47 domande sono
10–11. Il giocatore non sa che è voluto, e dopo il riquadro "Perché?" la risposta giusta se la ricorda comunque.
**Decisione di Pucci (da confermare con voi): le domande sbagliate non tornano nella stessa partita ma nella
partita successiva dello stesso giocatore, e il gioco dice che è un ritorno.**
- **Fatto nel backend (contratto: campo nuovo opzionale):** `ServedQuestion.repeated` (`next-question`) è `true` se
  il giocatore ha già visto la domanda, in questa partita (già servita) o in una sua partita precedente (una sua
  risposta in `answers` con lo stesso `playerId`). Salvato anche in `sessions.pending.repeated`. Vedi
  `docs/contracts/openapi.yaml`. Test backend 54/54, provato dal vivo con Mongo.
- **Per Senapo — due cose:**
  1. Quando `repeated` è `true`, mostrare un'etichetta sulla domanda, es. *"Si ritorna! L'avevi già vista: ora la
     sai?"* (nello stile della grafica nuova). Se il campo manca, niente etichetta. Da aggiungere anche a `mock.js`.
  2. **Ricordare il giocatore tra una partita e l'altra:** oggi `createSession` manda solo il nickname, quindi ogni
     partita crea un giocatore nuovo e la partita successiva non sa niente della precedente. Salvare `playerId`
     (dalla risposta di `POST /sessions`) in `localStorage` e rimandarlo in `POST /sessions` (`{ "playerId": ... }`,
     già nel contratto; `404 PLAYER_NOT_FOUND` se non esiste più → ripartire senza). Serve anche al grafico finale,
     che esclude il giocatore stesso dalla popolazione.
- **Per Nitti — proposta (codice tuo, decidi tu i dettagli):**
  1. Niente ritorni nella stessa partita (`repetition.py`), oppure molto più rari: il giocatore li vive come un errore.
  2. All'inizio della partita, se il giocatore ha già giocato (`players.gamesPlayed > 1`), leggere da `answers`
     (indice su `playerId`) le domande sbagliate nelle sue partite precedenti e non ancora azzeccate, e farne
     tornare alcune durante la partita (es. una ogni 5–6 domande, `reason: "spaced_repetition"`, dopo il tutorial).
     Dopo giorni la risposta misura davvero se ha imparato: decidi tu se contarla nel rating.
  Il backend non deve cambiare: segna `repeated` da solo e accetta qualunque `questionId` nel piano.

### Per Nitti e Senapo · da Pucci, 28 dic 2026 · [LETTO da Senapo il 29 dic 2026 · da Nitti il 31 dic 2026]
- **Unito `senapo` in `main`** (nuova grafica, musica, effetti; `main` era già dentro `senapo`, quindi avanzamento
  senza conflitti). Provato da Pucci: test frontend 74/74 e build ok, backend 52/52, engine 133 + 5 saltati,
  `docker compose up --build` col **backend vero** e smoke test superato, immagini servite da nginx. Aggiornate i
  vostri branch da `main`.
- **Per Nitti — fatta la tua proposta del 26 dic (sera):** in `backend/src/game/categories.js` le etichette per
  materia ora si confrontano con la **mediana dei rating delle materie** con almeno 3 risposte (con un numero pari,
  media delle due centrali; se nessuna materia ne ha 3 resta il rating finale): `strong` se `rating ≥ mediana +
  max(100, rd)`, `weak` se `≤ mediana − max(100, rd)`. Contratto invariato, descrizione aggiornata in `openapi.yaml`.
  **Provato dal vivo:** 85% di risposte giuste e Fisica sempre sbagliata, 49 domande, `rating_converged`, rating 1534,
  mediana 1586: Fisica `weak`, tutte le altre `average`. Con la regola vecchia Calcolatori elettronici (1712) sarebbe
  risultata `strong` per sbaglio.
- **Per chi tiene `frontend/src/api/mock.js`:** `strengthOf` nel mock confronta ancora con il rating finale (copia
  della regola vecchia). Se volete che il mock dia le stesse etichette del backend, va calcolata la mediana come in
  `categories.js`. Non l'ho toccato: è codice vostro.
- **Da decidere insieme:** se rimettere la guida "Come leggere i tuoi risultati" nella schermata finale nuova (vedi
  l'avviso di Senapo del 28 dic).

### Per Nitti e Pucci · da Senapo, 28 dic 2026 · [LETTO da Pucci il 28 dic 2026 · da Nitti il 31 dic 2026]
**Nuova grafica del gioco sul branch `senapo`** (schermate 4K in pixel art 01–05 con i nani animati), già unita con
`main` del 27 dic: provatela e, se va, uniamola in `main`.
- **Come provarla:** `git fetch` e `git checkout senapo`, poi `cd frontend && npm install && npm run dev:mock` (dati
  finti) oppure `docker compose up --build` (backend vero).
- **Cosa cambia:** tutte le schermate tranne quella iniziale sono una scena 16:9 (`frontend/src/scena/`, coordinate in
  `frontend/src/assets/posizioni.json`, immagini in `frontend/public/assets/`). Domande (02 tutorial, 04 partita):
  4 risposte, clessidra, puntata con barra e scelte rapide (Minimo/50%/75%/Tutto), esito sulla stessa schermata con
  "Avanti", freccia **"Termina partita"** in tutte e due. Fine partita (05): carte animate, motivo della fine,
  campana sui dati veri con "Tu", pannello "Le tue materie" con legenda, "Home".
- **Per Nitti — il tuo frontend del 27 dic:** `FeedbackScreen.jsx` non c'è più (l'esito ora sta in
  `QuestionScreen.jsx`). Il riquadro "Perché?" è nel pannello dell'esito e usa il tuo `explanationBox`: se sbagliata
  "Hai scelto «x»: …" e "Perché è giusta «y»? …", se giusta "Perché? …"; il testo si rimpicciolisce finché ci sta.
  `mock.js` è il tuo; i testi di `TutorialDoneScreen` seguono i tuoi, più corti per la pergamena.
- **Da decidere insieme:** la guida a passi "Come leggere i tuoi risultati" per ora **non c'è** nella schermata 05
  nuova (`results.js` e i suoi test restano). Se la vogliamo, va ridisegnata nello stile della grafica nuova.
- Contratti, backend ed engine non toccati. `recharts` non è più usato: lo tolgo dalle dipendenze in un prossimo commit.
- **Aggiornamento (28 dic, sera) — tutto spiegato con le schermate in `docs/grafica/aggiornamenti-frontend.pdf`:**
  musica in tutte le schermate (6 canzoni chiptune generate dal browser: titolo, tutorial, partita e tre finali secondo
  il livello, in `frontend/src/title/canzoni.js`), effetti sonori (risposta scelta, pulsanti, giusta/sbagliata, fiche
  puntate più rumorose se si punta di più), transizioni tra le schermate, conferma "Terminare la partita?" nello stile
  del gioco al posto di `window.confirm`, pioggia di fiche quando si vince puntando tutto il saldo (o ≥ 10.000 fiche),
  corretta la B del titolo che si spegneva. **Alzate il volume** quando provate: ditemi cosa non vi suona.
  Test frontend 74/74, build ok. Da provare col backend vero in Docker (io non l'ho).

### Per Nitti (e Pucci) · da Senapo, 26 dic 2026 · [LETTO da Pucci il 28 dic 2026 · da Nitti il 31 dic 2026]
**Ok di Senapo alla proposta delle spiegazioni dopo ogni risposta** (tuo avviso "Per Pucci e Senapo" del 26 dic).
- Vanno bene i nomi dei campi proposti: `explanation` e `chosenWhy` in `AnswerResult`, entrambi opzionali. Se mancano,
  il frontend non mostra niente.
- **Frontend (lo faccio io):** dopo la risposta il gioco si ferma sulla domanda (niente più passaggio automatico),
  il timer si ferma e compare un riquadro **"Perché?"** con il pulsante "Avanti": se sbagliata prima `chosenWhy`, poi
  `explanation`; se giusta solo `explanation`. Lo disegno nello stile delle nuove schermate grafiche e lo aggiungo
  anche a `mock.js` con le spiegazioni della bozza.
- **Bozza di Analisi matematica controllata** (`docs/spiegazioni/analisi-matematica.json`): nessun errore di
  matematica, tono e lunghezza vanno bene (24–130 caratteri). Da sistemare:
  - **an-0035:** il `perche` di «aₙ limitata» oggi è una nota per il gruppo ("DA CORREGGERE NELLA BANCA…"), non un
    testo per il giocatore: va riscritto quando Pucci cambia la domanda nella banca, così non finisce nel gioco.
  - Quattro `perche` dicono poco: an-0025 «1» ("Non c'è nulla che si semplifichi a 1"), an-0034 «e» ("e non compare
    nel risultato"), an-0014 «y = x + C» (meglio: "hai integrato come se y valesse 1"), an-0018 «20» ("hai raddoppiato
    il risultato": meglio spiegare che 2·10 non c'entra con 2¹⁰).
- Per le altre 7 materie: d'accordo che le prepari tu e che ognuno ricontrolli le sue.

### Per Senapo e Pucci · da Nitti, 27 dic 2026 · [LETTO da Pucci il 28 dic 2026 · da Senapo il 29 dic 2026]
**Con l'ok di Senapo, Nitti ha fatto la parte frontend che mancava (branch `nitti`, unito in `main` il 27 dic con il permesso di Pucci).**
- **Per Senapo — schermata finale** (`frontend/src/screens/ResultScreen.jsx`, avvisi del 20 e 23 dic): sezione
  "Le tue materie" (etichette a pillola + legenda, solo se `categories` c'è) e guida a passi "Come leggere i tuoi
  risultati" prima dei risultati (si può saltare e rivedere). Calcoli in `frontend/src/game/results.js` con test;
  stili in `index.css` (classi `pill`, `categories`, `legend`, `scale`, `dots`, `why`).
- **Per Senapo — mock:** `categories` nel risultato (stesse regole di `categories.js` del backend, copiate perché
  la build del frontend non vede il backend), `calibrationMin`/`calibrationMax`, materie a rotazione e fine con
  `rating_converged` dopo 26 domande di partita (4 risposte per materia).
- **Riquadro "Perché?"** dopo la risposta (proposta del 26 dic, **ok di Pucci riferito a Nitti il 27 dic**):
  `FeedbackScreen.jsx` lo mostra **sempre** quando c'è una spiegazione (scelta di Nitti): se giusta
  *"Corretto! <explanation>"*; se sbagliata *"Sbagliato! Hai scelto «x»: <chosenWhy>"* e poi *"La risposta giusta è
  «y»: <explanation>"*; a tempo scaduto *"Tempo scaduto!"* e la risposta giusta; se i campi mancano non compare niente. Logica in `frontend/src/game/explanation.js` con test. Nel mock le due domande di
  Analisi hanno le spiegazioni della bozza (`docs/spiegazioni/analisi-matematica.json`).
- **Per Pucci — fatto da Nitti al posto tuo, con il tuo permesso (27 dic, sera):**
  - `questions.explanation` e `questions.distractors[].why` (schema in `docs/contracts/mongo/questions.schema.json`) e
    in `AnswerResult` `explanation` + `chosenWhy` (`openapi.yaml`, `gameService.js`). Le spiegazioni restano in
    `docs/spiegazioni/*.json` (una sola fonte): `backend/src/db/seed.js` le unisce alle domande quando le carica;
    nell'immagine arrivano con il build context aggiuntivo `spiegazioni` (`backend/Dockerfile`, `docker-compose.yml`).
  - **Cambiato il seed:** `upsertQuestions` ora aggiorna anche le domande già presenti (testo, opzioni, spiegazioni)
    e lascia `rating` e `timesServed` solo al primo inserimento (prima `$setOnInsert` su tutto: le correzioni alla
    banca non arrivavano nei database esistenti). Stessa cosa nel `memoryStore` dei test.
  - **Banca domande corretta:** `fis-0038` «Q interna / ε₀»; `prog-0001` «}» senza spazio; `asd-0015` «nel caso
    peggiore»; `db-0026` e `db-0035` «In SQL standard, …»; `os-0003` «dir» → «list»; `an-0035` «aₙ limitata» →
    «aₙ → 1» (`errorType` `sbaglia_valore_limite`, la tua proposta).
  - Test backend 49/49 (3 nuovi: spiegazioni complete e coerenti col seed, aggiornamento del seed senza toccare i
    rating, `explanation`/`chosenWhy` nella risposta e mai nella domanda servita). Provato dal vivo sul database
    esistente: 360 domande con spiegazione, rating invariati, riquadro "Perché?" nel gioco vero.
  Spiegazioni pronte e controllate: tutte e 8 le materie (`docs/spiegazioni/`).
- Test frontend 43/43 e build ok (provati in Docker con `node:22-alpine`).
- **Per Senapo — ritocchi dopo una prova di Nitti (27 dic, sera):** nel riquadro il titolo "Perché?" ora compare solo
  se la risposta è sbagliata, tra *"Sbagliato! Hai scelto…"* e *"La risposta giusta è…"*; se è giusta resta solo
  *"Corretto! …"*. In `TutorialDoneScreen.jsx` tolti due testi vecchi: "la puntata minima è il 20% del saldo" (ora
  multipli di 100, minimo 100) e "la partita non finisce mai" (ora finisce quando il livello è stabilito); "A volte c'è
  un timer" → "C'è sempre un timer" (in partita il tempo c'è sempre, circa 30 s).

### Per Pucci e Senapo · da Nitti, 27 dic 2026 (notte) · [LETTO da Pucci il 28 dic 2026 · da Senapo il 29 dic 2026]
**Nuova tattica nell'engine: la "domanda di prova"** (dopo una partita vera di Nitti: tutorial andato male, rating
partito basso, domande sempre facili, livello che non saliva mai e noia).
- Ogni **4–5 domande di partita** l'engine propone una domanda **più difficile** (35% di successo atteso dal modello
  invece del 70%). Mai nel tutorial, in Frustrazione o in Disattenzione. Se è sbagliata non tocca flow e stato del
  giocatore; il rating si aggiorna sempre (scende poco, sale molto se azzeccata).
- **Per Pucci:** `reason` del piano ora può valere anche **`"domanda_di_prova"`** (finisce in `answers.planReason` e
  nell'export). Il backend non interpreta `reason`, quindi non serve cambiare niente. Nessun contratto cambiato.
- **Per Senapo:** niente da fare; la domanda arriva come le altre.
- Simulato (200 partite per profilo): giocatore da 1100 con le prime 4 risposte sbagliate, rating finale sottostimato
  in media di **198 → 156 punti**; distratto errore 144 → 126; esperto e debole in Fisica quasi uguali. **Effetto
  collaterale:** il giocatore "troppo sicuro" (punta il 45% del saldo su tutto) finisce le fiche più spesso
  (40% → 68% delle partite), perché punta tanto anche sulle domande difficili.
- **Noia riconosciuta anche con puntate basse:** prima serviva una puntata ≥ 30% del saldo, quindi chi punta sempre
  100 non arrivava mai in Noia. Ora basta anche **4 risposte giuste e veloci di fila** (entro il 35% del tempo), con
  qualunque puntata; si torna in Flow dopo 2 risposte non più giuste e veloci. Rigiocate le risposte vere della
  partita di Nitti: prima mai in Noia, ora in Noia dalla 10ª alla 14ª domanda di partita. Nel simulatore cambia
  poco (i giocatori finti di rado fanno 4 risposte veloci di fila). `reason` può valere `noia` più spesso.
  Test engine 138/138.

### Per Pucci (Area 2 — backend) · da Nitti, 26 dic 2026 (sera) · [LETTO il 28 dic 2026]
**Fatte nell'engine le tattiche "punto debole" e "domande incrociate" (pattern Strategy + bandit). Proposta piccola
sulle etichette per materia, solo `backend/src/game/categories.js`: confrontare con la mediana delle materie.**
- **Punto debole:** va sulla materia chiaramente più debole (scarto ≤ −75, almeno 2 risposte) con una domanda vicina
  alla difficoltà di quelle sbagliate lì; mai in Frustrazione. **Domande incrociate:** domande con
  `relatedCategories` alla difficoltà giusta, preferendo la materia più debole; la risposta aggiorna anche la materia
  collegata (con meno peso, e senza contarla tra le 4 risposte minime). L'engine ora legge `relatedCategories` dalla
  collezione `questions`. `reason` del piano invariato. Nessun contratto cambiato.
- **Effetto collaterale:** con il punto debole un giocatore debole in una materia riceve più domande di quella
  materia (simulato: Fisica da 5,8 a 8,4 risposte), quindi il **rating finale scende** e le altre materie, confrontate
  col rating finale, a volte superano per caso la soglia `strong` (giocatore 600 in Fisica e 1100 nel resto:
  etichette sbagliate dal 4% al 9%, quasi tutte `strong` sulle materie buone).
- **Proposta (approvata da Nitti):** in `categories.js` usare come riferimento la **mediana dei `rating` delle materie**
  di `categoryResults` invece del rating finale: `strong` se `rating ≥ mediana + max(100, rd)`, `weak` se
  `≤ mediana − max(100, rd)`; `few_answers` invariato. Una sola materia molto debole non sposta la mediana.
  Simulato (200 partite per profilo): giocatore debole in Fisica etichette sbagliate **9% → 4,7%** e Fisica
  riconosciuta debole **60% → 66%**; giocatori senza punti deboli 3,5–5,6% → 4,9–6,6% (un po' peggio, accettato).
  Era anche la tua idea del 20 dic. Il contratto non cambia.
- **Banca domande (dalla bozza delle spiegazioni):** `an-0035` ha due risposte corrette: anche «aₙ limitata» è una
  condizione necessaria. Sostituirla con «aₙ crescente» oppure «aₙ → 1». **Fatto da Nitti il 27 dic: «aₙ → 1».**

### Per Pucci e Senapo · da Nitti, 26 dic 2026 · [LETTO da Pucci il 28 dic 2026 · da Senapo il 29 dic 2026]
**Proposta (da decidere insieme): la spiegazione dopo ogni risposta.** Oggi dopo una risposta si vede solo
"Giusto!/Sbagliato" e l'opzione corretta. Proposta di Nitti: mostrare anche **perché** la risposta giusta è giusta e,
se si è sbagliato, **perché la risposta scelta è sbagliata**. Serve a imparare dagli errori e a capire anche quando si
è risposto giusto per caso. Il documento architetturale non la prevede ma non la contraddice: il sistema "mostra
l'esito" (scenario Q1) e i contenuti stanno nel Question service; nessun servizio, pattern o evento nuovo. L'engine
non cambia.
- **Contenuti:** bozza di prova per **Analisi matematica** in `docs/spiegazioni/analisi-matematica.json` (45 domande:
  `spiegazione` per domanda, `perche` per ogni risposta sbagliata), preparata con Claude: **va controllata** da una
  persona prima di usarla (il documento esclude i contenuti generati e non verificati). Se tono e lunghezza vanno
  bene, Nitti prepara le altre 7 materie e ognuno ricontrolla le sue. Vedi `docs/spiegazioni/README.md`.
- **Per Pucci — proposta di contratto** (tutto opzionale, nessun campo esistente cambia):
  - `questions.explanation` (stringa, circa 200 caratteri al massimo) e `questions.distractors[].why` (stringa) in
    `docs/contracts/mongo/` e nel seed (si possono riempire da `docs/spiegazioni/*.json` con uno script);
  - in `AnswerResult` (`POST /sessions/{id}/answers`, `docs/contracts/openapi.yaml`): `explanation` (della domanda) e
    `chosenWhy` (il `why` dell'opzione scelta, assente se giusta o tempo scaduto). Se mancano, il frontend non mostra
    niente: funziona anche per le materie non ancora scritte.
- **Per Senapo:** nella schermata dopo la risposta (`frontend/src/screens/FeedbackScreen.jsx`) un riquadro
  **"Perché?"**: se sbagliata prima `chosenWhy` (es. *"Hai scelto «x»: manca il coefficiente…"*), poi `explanation`;
  se giusta solo `explanation`. Da aggiungere anche a `mock.js` (si possono usare le spiegazioni della bozza).
- **Da decidere:** se vi va bene, i nomi dei campi e chi scrive/controlla le spiegazioni delle altre materie.

### Per Nitti (Area 3 — motore adattivo) · da Pucci, 24 dic 2026 · [LETTO il 25 dic 2026]
- **Unito `nitti` in `main`** (scarti per materia, `ratingConverged`, stati del giocatore): nessun conflitto, test
  engine 98/98 e backend 46/46 verdi, smoke test superato. Aggiorna il tuo branch da `main` prima di continuare.
- **Provato dal vivo (24 dic):** giocatore al 70% di risposte giuste, puntata 100 → fine con `rating_converged` dopo
  **47 domande**, rating 1393, tutte le 8 materie con ≥ 4 risposte, `categoryResults` accettato da Mongo.
- **Fatta la tua proposta sulle etichette:** in `backend/src/game/categories.js` la soglia è `max(100, rd)` con `rd`
  di `categoryResults` (se `rd` manca o non è un numero resta 100). Contratto invariato, descrizione aggiornata in
  `openapi.yaml`. Nella partita di prova: con rd 120–140, 1 materia `strong`, 2 `weak`, 5 `average`.
- **Fatta la proposta 1 (`reason` nelle risposte):** il backend copia `reason` del piano in `answers.planReason`
  (`null` per le domande del fallback) ed è una colonna di `answers.csv` nell'export. Il backend non interpreta il
  valore, quindi puoi aggiungere stati nuovi senza toccare niente. Nella partita di prova: `flow` 26,
  `spaced_repetition` 11, `calibration` 6, `frustrazione` 2, fallback 2 (le prime due, engine appena riavviato).
- **Proposta 2 (`playerState` in `sessions`):** rimandata, da decidere tutti e tre dopo i test con persone reali.

### Per Senapo (Area 1 — frontend) · da Pucci, 20 dic 2026 (sera) · [LETTO il 29 dic 2026]
- **Unito `senapo` in `main`** (e `nitti` poco prima): aggiorna il tuo branch da `main`. Unico conflitto in
  questo file (avvisi scritti in parallelo), risolto tenendo tutto.
- **Provato in locale da Pucci (20 dic):** test frontend 32/32 e build ok; `docker compose up --build` senza variabili
  usa il backend vero; `npm run dev:mock` usa il mock. **nginx funziona:** backend ricreato con IP diverso
  (.4 → .7) e `/api` di nuovo 201 dopo ~2 s senza riavviare il frontend. Puntata 250 → `400 STAKE_NOT_MULTIPLE`,
  reinvio con 100 sulla stessa domanda accettato. Smoke test superato.
- **Campi nuovi (proposte di Nitti, fatte):** lo stato della sessione (`POST /sessions`, `GET /sessions/{id}`) ha
  `calibrationMin` e `calibrationMax` (5 e 8): usali per "il tutorial dura da 5 a 8 domande". `GET /result` ha
  `categories: [{category, rating, answers, strength}]`, già ordinate dalla materia più forte alla più debole (quelle
  con poche risposte in fondo); `strength`: `strong` → "Punto forte", `average` → "Nella media", `weak` → "Da
  rinforzare", `few_answers` → "Poche domande". **Il campo può mancare** (engine spento): allora niente sezione.
  Vedi `docs/contracts/openapi.yaml` (`SessionState`, `SessionResult`); da aggiungere anche a `mock.js`.

### Per Pucci e Nitti · da Senapo, 20 dic 2026 · [LETTO da Pucci il 20 dic 2026 · da Nitti il 23 dic 2026]
**Fatto tutto quello che serviva dal frontend per il gioco vero (branch `senapo`, da unire in `main`):**
- **Puntate:** multipli di 100, minimo 100, massimo il saldo, come `backend/src/game/rules.js`
  (`frontend/src/game/stakeRules.js`, slider con `step` 100). Se il backend rifiuta una risposta (es. `STAKE_*`,
  rete giù) l'errore compare in alto e si può correggere e reinviare: la partita non resta più bloccata.
- **Backend vero di default:** `VITE_USE_MOCK=false` in `frontend/Dockerfile` e `docker-compose.yml` (con l'ok di
  Pucci), anche `.env.example` e README. Il mock resta per lavorare sulla UI senza Docker: `npm run dev:mock`.
- **Mock aggiornato:** stesse regole di puntata e messaggi del backend, domande DEI prese dal seed, timer 30/40 s,
  `endReason`.
- **Tutorial da 5 a 8 domande** (avviso di Nitti del 20 dic, sul branch `nitti`): barra "Tutorial 3" senza totale,
  schermata iniziale "dura da 5 a 8 domande". Se la sessione porterà `calibrationMin`/`calibrationMax` il frontend li
  usa già (`tutorialRange` in `frontend/src/game/gameReducer.js`), altrimenti 5 e 8.
- **Fine partita:** il feedback spiega il motivo (`balance_zero`, `rating_converged`, `timeout_inactivity`); se la
  partita è già stata chiusa dal backend (`409 SESSION_ENDED`) si va direttamente al risultato.
- **nginx:** `resolver 127.0.0.11 valid=10s` + `proxy_pass $backend` in `frontend/nginx.conf`, niente più 502 dopo
  `docker compose up -d --build backend`. **Non provato in locale** (Senapo non ha ancora Docker): controllate che lo
  smoke test del CI resti verde.
- **Ancora da fare:** punti forti e deboli per materia nella schermata finale (aspetta la decisione sul campo
  `categories` di `SessionResult`).

### Per Senapo (Area 1 — frontend) · da Pucci, 17 dic 2026 · [LETTO il 20 dic 2026]
**Cambiate le regole delle puntate (decisione presa):**
- In partita le puntate vanno **solo a multipli di 100**, con **minimo 100** e massimo il saldo (100, 200, 300…).
  Il vecchio minimo del **20% del saldo è stato abbandonato**.
- Partendo da 1000 fiche il saldo resta sempre multiplo di 100; in calibrazione la puntata continua a non contare.
- Il backend ora rifiuta con `400` le puntate non valide: `STAKE_TOO_LOW` (sotto 100), `STAKE_NOT_MULTIPLE`
  (es. 250), `STAKE_TOO_HIGH` (sopra il saldo).
- **Da aggiornare nel frontend:** `frontend/src/game/stakeRules.js` (minimo 100 fisso, arrotondamento ai multipli
  di 100), lo slider della puntata (`step` 100), `frontend/src/api/mock.js` (stesse regole e nuovo errore),
  e i relativi test.
- Riferimenti: `docs/contracts/openapi.yaml` (campo `stake`), `docs/contracts/README.md` (domanda aperta n. 2),
  `backend/src/game/rules.js`.
- Inoltre: gli endpoint veri `/api/sessions/...` ora esistono. Si può provare il frontend sul backend vero con
  `VITE_USE_MOCK=false docker compose up --build`. Gli `optionId` ricevuti sono opachi e cambiano a ogni domanda.
- **Banca domande cambiata (18 dic):** ora le domande sono sulle materie dei corsi DEI del Poliba, con 8 categorie:
  Analisi matematica, Fisica, Programmazione, Algoritmi e strutture dati, Basi di dati, Reti di calcolatori,
  Sistemi operativi, Calcolatori elettronici. Le categorie di cultura generale (Storia, Arte, Sport…) non esistono
  più: conviene aggiornare le domande di `frontend/src/api/mock.js` prendendole da `backend/src/db/questions.seed.json`.
  I nomi di categoria sono più lunghi di prima (es. "Algoritmi e strutture dati"): controllare il tag nella UI.

### Per Nitti (Area 3 — motore adattivo) · da Pucci, 18 dic 2026 · [LETTO il 19 dic 2026]
**Preparato lo scheletro dell'engine in Python (come concordato), così l'integrazione è già pronta:**
- `engine/` è un servizio Python 3.12 in Docker Compose: legge `climbetter:game` (gruppo `engine`) e dopo ogni
  `AnswerSubmitted` pubblica un `QuestionPlanned` su `climbetter:engine`. Il backend lo usa davvero (`source: "engine"`).
- La logica è **solo un segnaposto**: Elo con K 64/32 e domanda non ancora fatta con rating più vicino al giocatore.
  Flow, ripetizione spaziata, domande incrociate, distrattori su misura, bandit, `finalRating` e simulatore sono tuoi:
  in `engine/README.md` c'è la tabella "dove mettere le mani".
- `Engine.handle()` (in `engine/climbetter_engine/engine.py`) non fa I/O: si testa passando buste di eventi (vedi `engine/tests/`).
- La banca domande ora è sulle materie DEI (8 categorie, rating 700–1550, `errorType` e `relatedCategories`).
- Il CI su GitHub esegue anche i tuoi test (`python -m pytest`) e una partita di prova con l'engine acceso.
- **Mongo ora valida i documenti** con gli schemi di `docs/contracts/mongo/`: quando l'engine scrive (rating delle
  domande, `finalRating`, `players.categoryRatings`…) i tipi devono rispettare i contratti, altrimenti la scrittura
  fallisce. Le date vanno scritte come `datetime` (diventano `Date`). Per provare senza blocchi: `MONGO_VALIDATION=warn`.

### Per Pucci (Area 2 — backend) · da Nitti, 19 dic 2026 · [LETTO il 20 dic 2026]
**Il tempo per rispondere ora lo decide l'engine (proposta: allungare anche i tempi di riserva del backend):**
- In partita l'engine manda `timeLimitMs` in ogni `QuestionPlanned`: **30 s di base, 20 s** se il giocatore va bene
  e veloce, **40 s** se è in difficoltà (segue la stima del flow, `engine/climbetter_engine/flow.py`).
  In calibrazione non lo manda, quindi resta senza timer. Nessun contratto cambiato.
- Restano i tempi casuali di `backend/src/game/rules.js` (`timeLimits: [null, 20000, 15000, 10000]`), usati quando
  l'engine è spento/in ritardo e sulla **prima domanda dopo la calibrazione**. Per domande universitarie 10–15 s
  sono troppo pochi: **proposta** `[30000, 40000]` (o almeno togliere 10 e 15 s). Stessa cosa nel mock del frontend
  (`TIME_LIMITS` in `frontend/src/api/mock.js`, area di Senapo).
- **Da decidere insieme (domanda aperta n. 5):** la prima domanda dopo la calibrazione viene pianificata dall'engine
  come se fosse ancora calibrazione (niente timer nel piano → timer casuale del backend). Si risolve se il backend
  usa il campo `phase` di `QuestionPlanned` per far decidere all'engine la fine della calibrazione.

**Il CI ora è verde (prima volta); due correzioni già su `main`:**
- `scripts/smoke-test.sh` aspettava `$BASE/health` passando da nginx, che inoltra solo `/api/` e per il resto
  risponde con `index.html` (200): il controllo passava anche a backend spento. Ora chiede `/health` al backend
  (`BACKEND_URL`, default `http://localhost:${BACKEND_PORT:-3000}`). Lo script aspetta anche fino a 60 s i piani
  dell'engine, che è asincrono.
- `engine/climbetter_engine/__main__.py` creava il consumer group su `"$"`: gli eventi pubblicati mentre l'engine
  partiva (partita iniziata all'avvio, smoke test del CI) andavano persi. Ora lo crea su `"0"` e li recupera; ai
  riavvii Redis riparte dall'ultima posizione del gruppo. I piani per partite già finite vengono scartati dal backend
  (`afterIndex` vecchio).

**Banca domande: poche domande facili.** Con il flow l'engine cerca domande al 60–80% di successo atteso. Per un
giocatore debole (rating ~800–850) servono domande sotto ~700, ma ce ne sono circa 2 per categoria: in una partita
lunga finiscono presto e l'engine deve proporre domande lontane dal livello giusto. Proposta: aggiungere domande
facili (rating 500–750, I anno) in `backend/src/db/questions.seed.json`.

**Rating finale ora calcolato dall'engine:** dopo ogni `AnswerSubmitted` l'engine scrive il suo rating (arrotondato)
in `sessions.finalRating`, quindi `finish()` in `gameService.js` lo trova già e il risultato mostra il rating
dell'engine; `provisionalRating` resta solo come riserva (engine spento o riavviato a partita in corso).
**Proposta:** quando la partita finisce per `balance_zero`, `finish()` gira nella stessa richiesta dell'ultima
risposta, prima che l'engine abbia elaborato quell'`AnswerSubmitted`: il risultato mostra il rating di **una risposta
prima** (provato: schermata 1087, valore salvato poco dopo 1063). Si risolve facendo aspettare a `finish()` (o a
`GET /result`) l'aggiornamento dell'engine per qualche centinaio di ms, come già fa `planWaitMs` per i piani.

**Frontend in modalità finta (vedi l'avviso per Senapo qui sotto):** proposto che Senapo metta `VITE_USE_MOCK=false`
come default anche in `docker-compose.yml` (riga `VITE_USE_MOCK: ${VITE_USE_MOCK:-true}`), che è un tuo file:
serve il tuo ok, per evitare conflitti se ci stai lavorando.

### Per Nitti (Area 3 — motore adattivo) · da Pucci, 20 dic 2026 · [LETTO il 20 dic 2026]
**Fatte le tue proposte del 19 dic (tutte approvate):**
- **Fine della calibrazione decisa dall'engine:** il backend ora usa `phase` di `QuestionPlanned`. Dopo la 5ª, 6ª e 7ª
  risposta di calibrazione aspetta il tuo piano (fino a 400 ms): `phase: "playing"` chiude la calibrazione,
  `"calibration"` la allunga; senza `phase` resta 6; dopo 8 si passa comunque alla partita (`calibrationMin`/`Max`
  in `backend/src/game/rules.js`). **Da fare nell'engine:** mandare `phase` (decidi tu il criterio, es. rating
  stabile) e, quando mandi `"playing"`, anche `timeLimitMs`: così la prima domanda della partita ha il tuo timer.
- **Timer di riserva del backend:** ora `[30000, 40000]`.
- **Rating finale con saldo a zero:** il backend aspetta il tuo piano per l'ultima risposta prima di chiudere la
  partita e poi rilegge `finalRating`. Per questo in `engine/climbetter_engine/__main__.py` ho **spostato
  `write_final_rating` prima dell'`xadd`** del piano (unica modifica al tuo codice): non invertire l'ordine.
- **Decisione del gruppo (20 dic): la partita si chiude quando hai stabilito l'Elo.** Contratto pronto e backend fatto:
  aggiungi `ratingConverged: true` al `QuestionPlanned` (solo in fase `playing`; `questionId` può mancare) e il
  backend chiude la partita con `endReason: "rating_converged"`, usando il tuo `finalRating` (scrivilo prima del
  piano, come già fai). **Da fare nell'engine:** il criterio di convergenza, es. variazione del rating sotto una
  soglia nelle ultime N risposte di partita e un minimo di domande; da tarare col simulatore e con l'export
  (una partita troppo corta non convince, una troppo lunga annoia). Vedi `docs/contracts/README.md`.
- **Export dei dati per la taratura:** `./scripts/export-data.sh [--all] [--since 2026-12-21]` crea in `exports/` i CSV
  di partite, risposte e domande (tempi, puntate, timer, fonte engine/fallback, % giuste per domanda…). Vedi README.
- **Banca domande triplicata:** 360 domande, 45 per categoria; per categoria 12 domande facili (rating 500–700),
  8 tra 750 e 1000, 6 tra 1050 e 1300, 4 tra 1350 e 1600. Il test del seed ora chiede ≥ 45 per categoria e ≥ 10 sotto 750.

### Per Nitti (Area 3 — motore adattivo) · da Pucci, 20 dic 2026 (sera) · [LETTO il 23 dic 2026]
- **Unito `nitti` in `main`** (Glicko, `phase`, rating per materia): nessun conflitto, test engine e backend verdi.
  Aggiorna il tuo branch da `main` prima di continuare.
- **Fatte le tue due proposte:** `calibrationMin`/`calibrationMax` nello stato della sessione e `categories` in
  `GET /result` (soglie tue: < 3 risposte `few_answers`, ±100 dal rating finale `strong`/`weak`, codice in
  `backend/src/game/categories.js`). `categoryResults` ora è documentato in `docs/contracts/mongo/sessions.schema.json`
  e **validato**: `rating`, `rd`, `prudent` numeri, `answers` intero ≥ 0, `rating` e `answers` obbligatori.
- **Ti manca un punto dell'avviso precedente** (aggiunto dopo che l'avevi segnato letto): la partita ora si chiude
  quando hai stabilito l'Elo. Il backend è pronto: manda `ratingConverged: true` nel `QuestionPlanned` (solo in
  `playing`, `questionId` può mancare) e la partita finisce con `endReason: "rating_converged"` usando il tuo
  `finalRating`. Il criterio di convergenza è tuo (es. RD sotto una soglia + rating stabile nelle ultime N risposte
  + un minimo di domande di partita), da tarare con simulatore ed export. Vedi `docs/contracts/README.md`.
- **Da guardare (taratura):** provata dal vivo una partita con risposte **a caso** (28 risposte, saldo a zero, rating
  finale 851): `Basi di dati` 1176, `Programmazione` 1020 e `Calcolatori elettronici` 997 con 3–4 risposte risultano
  `strong`. Credo dipenda dal fatto che una materia parte dal rating generale **di quando compare la prima volta**:
  quelle uscite presto partono da ~1000 e con poche risposte non scendono, mentre il generale scende. Idee: far
  partire le materie dal rating di fine calibrazione, oppure confrontarle con la media dei rating per materia invece
  che col rating finale (in quel caso la soglia la cambio io nel backend, dimmi tu).

### Per Senapo (Area 1 — frontend) · da Pucci, 20 dic 2026 · [LETTO il 20 dic 2026]
- **Ok di Pucci per `VITE_USE_MOCK=false` di default** in `docker-compose.yml` e `frontend/Dockerfile` (vedi l'avviso
  di Nitti): fallo nello stesso commit delle correzioni sulle puntate, altrimenti la partita col backend vero si blocca.
- **La calibrazione ora può durare da 5 a 8 domande** (la decide l'engine; 6 se è spento). La risposta di
  `POST /answers` ha già la `phase` giusta, ma `calibrationTotal` resta 6: l'etichetta "Tutorial n/6" può risultare
  sbagliata. Proposta: mostrare solo "Tutorial n" (o "n/6" senza superare il totale).
- **Timer di riserva del backend:** ora 30 o 40 s (prima anche 10 e 15 s): aggiornare `TIME_LIMITS` in `mock.js`.
- **nginx e IP del backend (problema già presente):** `frontend/nginx.conf` risolve `backend` una volta sola all'avvio.
  Se il backend viene ricreato (`docker compose up -d --build backend`) cambia IP e tutte le chiamate `/api` danno
  **502** finché non si riavvia anche il frontend. Correzione proposta: `resolver 127.0.0.11 valid=10s;` e
  `set $backend http://backend:3000;` + `proxy_pass $backend;` nel `location /api/` (attenzione: con una variabile
  `proxy_pass` non riscrive il percorso, quindi va passato l'URI completo così com'è). Dopo la modifica lo smoke
  test del CI deve restare verde.
- **Banca domande triplicata:** 360 domande (45 per categoria), stesse 8 categorie.
- **Decisione del gruppo (20 dic): la partita si chiude quando l'engine ha stabilito l'Elo** (oltre che a fiche finite
  o uscita). La risposta di `POST /answers` ha già `phase: "ended"`, quindi il flusso verso il risultato funziona,
  ma `FeedbackScreen.jsx` scrive sempre "Hai finito i punti". Ora c'è il campo **`endReason`** (in `POST /answers`
  quando la partita finisce e in `GET /result`): `rating_converged` → es. "Il tuo livello è stato stabilito",
  `balance_zero` → "Hai finito i punti", `player_quit`. Aggiornare anche `mock.js` (es. chiudere dopo N domande
  di partita con `rating_converged`). Vedi `docs/contracts/openapi.yaml` (`EndReason`).
- **Partite abbandonate:** dopo 30 minuti senza attività il backend chiude la partita (`endReason: "timeout_inactivity"`).
  Se il giocatore riapre la pagina dopo, la ripresa (`resume.js`) trova `phase: "ended"` e `next-question` risponde
  `409 SESSION_ENDED`: conviene portarlo al risultato con un messaggio tipo "Partita chiusa per inattività".

### Per Senapo (Area 1 — frontend) · da Nitti, 19 dic 2026 · [LETTO il 20 dic 2026]
**Il frontend parte ancora in modalità finta:** con `docker compose up` domande, puntate e timer arrivano da
`frontend/src/api/mock.js`, quindi nel browser non si vede niente del backend vero né dell'engine (flow, timer).
- Il default va cambiato in **due posti**, nello stesso commit: `frontend/Dockerfile` (`ARG VITE_USE_MOCK=false`) e
  `docker-compose.yml` (`VITE_USE_MOCK: ${VITE_USE_MOCK:-false}`). Il valore del compose **sovrascrive** quello del
  Dockerfile, quindi cambiare solo il Dockerfile non basta. Il compose è di Pucci: avvisalo prima.
- Il mock resta disponibile per lo sviluppo: `VITE_USE_MOCK=true npm run dev` (o nel `.env`).
- Prima **aggiorna il tuo branch da `main`**: `senapo` è fermo al 17 dic (mancano le nuove regole delle puntate e le
  domande DEI, vedi l'avviso di Pucci qui sopra).
- Il CI prova già il frontend col backend vero (`VITE_USE_MOCK=false`), quindi dopo il cambio deve restare verde.
- **Urgente: col backend vero il gioco si blocca sulle puntate.** `frontend/src/game/stakeRules.js` ha ancora il minimo
  del 20% del saldo e lo slider (`StakeSlider.jsx`) va di 1 in 1, quindi si possono scegliere puntate come 160 o 350.
  Il backend accetta solo multipli di 100 (minimo 100) e risponde `400 STAKE_NOT_MULTIPLE`: la partita resta ferma.
  Da fare: minimo 100 fisso, `step={100}` sullo slider, arrotondamento ai multipli di 100 in `clampStake`, stesse
  regole in `mock.js`, e mostrare l'errore del backend se una puntata viene rifiutata (provato il 19 dic da Nitti).

### Per Senapo (Area 1 — frontend) · da Nitti, 20 dic 2026 · [LETTO il 29 dic 2026]
**Il tutorial ora dura da 5 a 8 domande (lo decide l'engine), ma il frontend dice ancora 6:**
- La fine della calibrazione la decide l'engine (rating Glicko: quando è abbastanza sicuro del livello del giocatore).
  Il backend la applica già (vedi l'avviso di Pucci del 20 dic); `calibrationTotal` (6) vale solo a engine spento.
- **Schermata iniziale** (`frontend/src/screens/TutorialIntroScreen.jsx`): ora dice "Le prime 6 domande sono un
  tutorial". Proposta di testo: *"Il tutorial dura **da 5 a 8 domande**: finisce appena abbiamo capito il tuo
  livello, così poi ti proponiamo domande alla tua altezza."*
- **Barra in alto** (`progressLabel` in `frontend/src/game/gameReducer.js`): "Tutorial 3/6" resta su "6/6" se il
  tutorial si allunga e non arriva mai a 6/6 se si chiude alla 5ª. Proposta: solo **"Tutorial 3"**, senza totale.
- I numeri 5 e 8 conviene leggerli dalla sessione (`calibrationMin`/`calibrationMax`, proposti a Pucci qui sotto)
  invece di scriverli a mano; finché non ci sono, ripiegare su "da 5 a 8". Aggiornare anche `mock.js` e i test.
- Provato da Nitti nel browser il 20 dic con una correzione solo locale (non committata).

**Proposta: punti forti e deboli per materia nella schermata finale** (serve prima il campo nuovo di Pucci, vedi
il suo avviso qui sotto; nel frattempo si può fare col mock):
- Una riga per materia, con un'etichetta comprensibile invece del numero: **"Punto forte"**, **"Nella media"**,
  **"Da rinforzare"** (eventualmente una barra), e **"Poche domande"** per le materie viste meno di 3 volte.
- Le materie mai uscite nella partita non si mostrano (o si mostrano in grigio).
- È il "livello di apprendimento per categoria" del documento architetturale: bene metterlo vicino al grafico a campana.

### Per Pucci (Area 2 — backend) · da Nitti, 20 dic 2026 · [LETTO il 20 dic 2026]
**Fatto `phase` nell'engine, grazie!** L'engine manda `phase` in ogni `QuestionPlanned`: `"playing"` quando il rating
Glicko è abbastanza sicuro (RD sotto 150) e stabile, mai prima della 5ª risposta, sempre all'8ª; quando manda
`"playing"` c'è anche `timeLimitMs` (30 s), quindi la prima domanda della partita ha il timer dell'engine.
Provato con una partita vera: calibrazione chiusa alla 5ª, prima domanda della partita con 30 s.
**Proposta (piccola, tocca il contratto della sessione):** aggiungere `calibrationMin` e `calibrationMax` (5 e 8, da
`backend/src/game/rules.js`) alla risposta di avvio/stato sessione accanto a `calibrationTotal`, in
`docs/contracts/openapi.yaml`. Serve al frontend per scrivere al giocatore "il tutorial dura da 5 a 8 domande"
senza numeri scritti a mano (vedi l'avviso per Senapo qui sopra).

**Rating per materia (fatto nell'engine, 20 dic):** l'engine ora ha un rating Glicko per ogni categoria, sceglie prima
la categoria (tutte girano, la debole un po' più spesso, mai 3 di fila) e poi la difficoltà in base al livello in
quella categoria. Dopo ogni risposta scrive:
- `players.categoryRatings` (già nel contratto): `{categoria: rating}` delle categorie viste nella partita;
- **nuovo** `sessions.categoryResults` (lo schema `sessions` lo accetta già, ma va documentato in
  `docs/contracts/mongo/sessions.schema.json`): `{categoria: {rating, rd, prudent, answers}}` della singola partita.
  `answers` = quante risposte in quella categoria (con 1–2 il rating è poco affidabile); `prudent` = rating − 2·RD.

**Proposta (cambia il contratto `SessionResult` in `docs/contracts/openapi.yaml`, da decidere insieme):** aggiungere
al risultato un campo opzionale `categories`, letto da `sessions.categoryResults`, per mostrare punti forti e deboli
nella schermata finale (vedi l'avviso per Senapo qui sopra). Ad esempio:
`categories: [{ category, rating, answers, strength }]` con `strength` calcolato dal backend:
`"few_answers"` se `answers < 3`, altrimenti `"strong"` se `rating ≥ rating finale + 100`, `"weak"` se `≤ rating
finale − 100`, altrimenti `"average"`. Se il campo manca (engine spento) il frontend non mostra la sezione.
Non usare per ora `prudent` per le etichette: con poche risposte è molto basso (anche negativo); servirà più avanti
per il livello finale del documento (media dei rating prudenti), da discutere tutti e tre.

### Per Pucci (Area 2 — backend) · da Nitti, 23 dic 2026 · [LETTO il 24 dic 2026]
**Risolto nell'engine il problema delle materie "forti" con risposte a caso (tuo avviso del 20 dic), grazie!**
- Avevi ragione sulla causa. Ora ogni materia tiene solo lo **scarto dal rating generale** (rating materia = rating
  generale + scarto) e gli scarti hanno media 0: le materie seguono il rating generale anche se sono uscite poche
  volte, e dicono solo quale va meglio o peggio delle altre (`engine/climbetter_engine/categories.py`).
- Misurato con 200 partite simulate per profilo (regole del tuo `categories.js`): giocatore **a caso** da 39% a 7% di
  materie "strong"; giocatore debole in Fisica: Fisica "weak" in circa metà delle partite (con 3–4 domande per
  materia di più non si può: serve una partita più lunga o la tattica sulla categoria debole).
- **Nel backend non serve cambiare niente:** le soglie ±100 dal rating finale vanno bene così. Provato dal vivo:
  `categoryResults` accettato dalla validazione di Mongo e `categories` presente in `GET /result`.
- Prossimo passo nell'engine: `ratingConverged` (fine partita quando il livello è stabilito).

### Per Pucci e Senapo · da Nitti, 23 dic 2026 · [LETTO da Pucci il 24 dic 2026 · da Senapo il 29 dic 2026]
**Fatta nell'engine la fine partita quando il livello è stabilito (`ratingConverged`, decisione del 20 dic):**
- L'engine manda `ratingConverged: true` (senza `questionId`, `reason: "rating_converged"`) quando: almeno **15
  domande di partita** dopo il tutorial, **ogni materia con almeno 4 risposte** (deciso da Nitti: 3 sono troppo
  poche) e **rating fermo** (ultime 8 stime in una fascia di 80 punti). Comunque dopo **50 domande di partita**.
  `finalRating` è scritto prima del piano, come prima.
- **Durata misurata** (200 partite simulate per profilo, banca vera): in tutto **42–55 domande** in mediana (tutorial
  compreso), circa 12 minuti; al massimo circa 58. Provato dal vivo: 46 domande, `endReason: "rating_converged"`,
  risultato con le 8 materie tutte con ≥ 4 risposte.
- La scelta della materia ora è una **rotazione bilanciata** (con un po' di caso; la materia debole esce di più) e mai
  3 domande di fila della stessa materia, neanche con la "vendetta".
- **Per Senapo:** il mock può imitarla chiudendo dopo ~45 domande con `rating_converged`. Non serve altro: il
  messaggio "livello stabilito" c'è già.
- **Per Pucci — proposta (piccola, solo `backend/src/game/categories.js`): etichette solo quando l'engine è sicuro.**
  Una risposta a 4 opzioni dice poco (si indovina o ci si distrae), quindi con 4–5 risposte una materia ha ancora
  un margine d'errore di circa ±70 punti: con la soglia fissa ±100 in simulazione il **~15% delle etichette
  "strong"/"weak" è sbagliato** (es. un giocatore uguale in tutte le materie si vede 2–3 materie forti o deboli).
  Proposta: usare la soglia **`max(100, rd)`** con `rd` di `categoryResults` (già validato):
  `strong` se `rating ≥ finale + max(100, rd)`, `weak` se `rating ≤ finale − max(100, rd)`, altrimenti `average`;
  `few_answers` resta `answers < 3`. Simulato (200 partite per profilo, minimo 4 risposte per materia): etichette
  sbagliate **dal ~15% al 2–5%**, e una materia davvero debole (−500) viene ancora segnata in metà delle partite.
  Il contratto non cambia. L'engine scrive in `categoryResults` `rd` = incertezza totale (rating generale + materia).
- Inoltre l'engine ricalcola lo scarto di ogni materia da tutte le sue risposte rispetto al rating generale attuale
  (l'ordine delle risposte non conta più).

### Per Senapo (Area 1 — frontend) · da Nitti, 23 dic 2026 · [LETTO il 29 dic 2026]
**Puoi fare la sezione "punti forti e deboli per materia" nella schermata finale: il campo è pronto.**
- Nel tuo avviso del 20 dic aspettavi la decisione sul campo `categories` di `SessionResult`: Pucci l'ha già aggiunto
  (`GET /result`, vedi `docs/contracts/openapi.yaml`). È l'ultimo pezzo che manca perché il giocatore veda il suo
  livello per materia, cioè il "livello di apprendimento per categoria" del documento architetturale.
- Formato: `categories: [{ category, rating, answers, strength }]`, già ordinate (dalla più forte alla più debole,
  quelle con poche risposte in fondo). `strength`: `strong` → **"Punto forte"**, `average` → **"Nella media"**,
  `weak` → **"Da rinforzare"**, `few_answers` → **"Poche domande"**. **Il campo può mancare** (engine spento): allora
  niente sezione.
- Proposta di resa (provata da Nitti in locale, non committata): sotto il grafico a campana, titolo "Le tue materie",
  una riga per materia con nome, "· n domande" in grigio e l'etichetta a pillola (verde per punto forte, rossa per da
  rinforzare, neutra per le altre). Meglio mostrare le etichette e non il numero del rating.
- Ora le partite durano di più (circa 42–55 domande, vedi l'avviso per Pucci e Senapo del 23 dic): ogni materia
  arriva con almeno 4 risposte quando la partita finisce per "livello stabilito". Da aggiungere anche a `mock.js`.
- **Proposta di Nitti per rendere i risultati comprensibili** (provata in locale, tutto in `ResultScreen.jsx`):
  1. **Pagina "Come leggere i tuoi risultati"** prima dei risultati: motivo della fine partita e quattro punti brevi
     (cos'è il **rating**: si parte da 1000, sale rispondendo giusto soprattutto alle difficili; cosa mostra il
     **grafico a campana**: il punto sei tu, più è a destra più giocatori hai superato; cosa sono le **etichette per
     materia**, solo se `categories` c'è; **non è una classifica**, serve a capire cosa ripassare), poi il pulsante
     **"Vedi i risultati"**.
  2. **Legenda sotto le materie:** *Punto forte*: vai meglio del tuo livello generale · *Nella media*: in linea col
     tuo livello · *Da rinforzare*: qui hai più difficoltà, ti conviene ripassare · *Poche domande*: non sono uscite
     abbastanza domande per giudicare.
  Se preferisci metterla come stato del gioco (es. nel reducer) invece che dentro `ResultScreen`, va benissimo.
  **Aggiornamento (23 dic): la pagina è diventata una guida a passi interattiva**, con i dati veri della partita
  (Avanti/Indietro, pallini cliccabili, "Salta"; dai risultati "Rivedi la guida ai risultati"):
  1. *Com'è andata*: motivo della fine, domande, risposte giuste, fiche; perché la % da sola non basta (le domande
     erano alla sua altezza).
  2. *Il tuo rating*: scala colorata Principiante/Intermedio/Avanzato (soglie di `levelLabel` del backend: 900, 1100)
     con il segno "Tu", e un **cursore "Prova tu"**: per ogni rating dice quante domande medie (rating 1000) su 10
     si azzeccano (formula Elo), con "Torna al mio rating".
  3. *Tu rispetto agli altri*: campana con la sua linea e "su 10 giocatori ne hai superati circa N".
  4. *Le tue materie* (solo se c'è `categories`): la più forte e la più debole in una frase, elenco e legenda.
  5. *Cosa fare ora*: ripassa le materie `weak`, continua così in quelle `strong`, gioca una partita intera per
     quelle con poche domande, rigioca tra qualche giorno per vedere se il rating sale.
  Il codice di prova di Nitti (solo locale) è a disposizione se ti serve come base: chiedilo in chat.

### Per Pucci (Area 2 — backend) · da Nitti, 23 dic 2026 (sera) · [LETTO il 24 dic 2026]
**Fatti nell'engine i 5 stati del giocatore del documento (pattern State, `engine/climbetter_engine/stato_giocatore.py`).**
- Calibrazione → Flow → Noia / Frustrazione / Disattenzione, con le probabilità del documento (0,50 / 0,70 / 0,55 /
  0,80 / 0,70) e cambio di stato solo dopo più segnali concordi. Nessun contratto cambiato.
- **Cambia il significato di `reason`** in `QuestionPlanned`: invece di `"flow"` per tutte le domande normali ora c'è lo
  **stato** che ha deciso la difficoltà: `flow`, `noia`, `frustrazione`, `disattenzione` (restano `calibration`,
  `spaced_repetition`, `rating_converged`). Se il backend controlla il valore di `reason`, va aggiornato.
- **Proposta 1 (taratura):** salvare `reason` del piano anche nelle risposte (`answers`) e metterlo nell'export
  (`scripts/export-data.sh`): così con i dati veri vediamo quanto tempo i giocatori passano in ogni stato e se le
  soglie vanno cambiate. Oggi `reason` resta solo nello stream Redis.
- **Proposta 2 (dal documento: "lo stato corrente va salvato, perché la partita può essere ripresa"):** lo stato è in
  memoria nell'engine; se l'engine si riavvia a metà partita riparte da zero (come già il rating). Da decidere
  insieme se e dove salvarlo (es. campo `playerState` in `sessions`, scritto dall'engine). Non urgente.
- Simulato (200 partite per profilo): esperto, medio e debole in una materia stanno > 90% del tempo in Flow; il
  "distratto" (35% di risposte a caso in un lampo) viene riconosciuto (16% del tempo in Disattenzione, gli altri 0%).

## 1. Cos'è il progetto

**ClimBetter** è una web app di quiz infinito con difficoltà adattiva, sviluppata come progetto d'esame universitario del corso di Architettura del Software (gruppo di 3 persone).

L'idea nasce dalla "Proposta 1" del corso (*Event-Driven Self-Adaptive Architecture for Gamified ITS*), ma con un obiettivo diverso:

- **Obiettivo:** trovare la **zona di flow** del giocatore (né troppo facile/noioso, né troppo difficile/frustrante) e poi **posizionarlo rispetto agli altri giocatori**.
- Quando il giocatore si annoia, il sistema alza la difficoltà e punta ai suoi punti deboli.

### Flusso di una partita
1. **Calibrazione iniziale (5–8 domande, numero esatto da tarare con i test):** stima del livello stile **Elo degli scacchi**.
2. **Partita vera:** quiz infinito con difficoltà dinamica.
3. **Niente vite:** il giocatore ha un saldo di **punti da puntare su ogni domanda**. La puntata è una scommessa sulla propria sicurezza e serve anche a raccogliere informazioni sul giocatore (risposta giusta con puntata bassa = insicurezza, sbagliata con puntata alta = misconcezione).
4. **Fine partita:** la partita si chiude quando l'engine ha **stabilito il rating Elo** del giocatore (rating stabile,
   deciso dal gruppo il 20 dic 2026), oppure quando le fiche finiscono o il giocatore esce. Niente classifica. Il giocatore vede il proprio **livello di apprendimento** e la sua **posizione nella distribuzione statistica** degli altri giocatori (es. grafico a campana con il suo punto).

### Tattiche adattive (in ordine di priorità di implementazione)
1. **Stima della zona di flow**: combina correttezza, tempo di risposta e sicurezza (puntata). È il cuore del progetto.
2. **Ripetizione spaziata ("vendetta")**: le domande sbagliate ritornano più avanti.
3. **Domande incrociate tra categorie**: collegano argomenti diversi.
4. **Distrattori su misura**: le risposte sbagliate proposte si basano sugli errori tipici del giocatore.
5. **Bias di posizione**: variare la posizione della risposta corretta per evitare pattern sfruttabili.
6. **Imprevedibilità della pressione** tramite **multi-armed bandit**: il sistema sceglie quanta pressione applicare (timer, ritmo) e impara cosa funziona per quel giocatore.

Se il tempo stringe, si tagliano le tattiche dal fondo della lista.

## 2. Vincoli obbligatori
- È una **web app**.
- **Git** obbligatorio, con **un branch per persona** (`pucci`, `nitti`, `senapo`) e PR/merge frequenti su `main` (almeno 2 volte a settimana).
- **Docker** obbligatorio: tutto deve partire con `docker compose up` da una macchina pulita.
- **Database: MongoDB** (scelto al posto di PostgreSQL).
- Architettura **event-driven self-adaptive**, coerente con il documento di scelte architetturali già consegnato (vedi `docs/`, se presente: **leggilo prima di proporre scelte architetturali** e segnala se una modifica si discosta da quanto dichiarato).

## 3. Team e divisione del lavoro
Componenti: **Nitti** (portavoce, coordina integrazione e test end-to-end), **Pucci**, **Senapo**.

| Area | Responsabilità |
|---|---|
| **1. Frontend ed esperienza di gioco** | UI del quiz, puntata, timer, calibrazione, schermata finale con livello e distribuzione statistica, stati di gioco (inizio → calibrazione → partita → fine), resa client di bias di posizione e pressione |
| **2. Backend, dati e infrastruttura** | API (REST o WebSocket), sessioni, regole di punteggio/puntate, schema MongoDB, banca domande, Docker Compose, Git/CI, bus di eventi |
| **3. Motore adattivo** | Elo/calibrazione, stima del flow, tattiche adattive, statistiche di confronto con la popolazione, simulatore di giocatori finti per tarare i parametri |

**Il mio ruolo (chi usa questa sessione):** **Pucci — Area 2 (Backend, dati e infrastruttura)**
→ Se non è compilato, **chiedimelo prima di iniziare**.

## 4. Stack tecnologico
- Database: **MongoDB** (deciso).
- Frontend: **React + Vite** (grafico a campana disegnato in SVG; Recharts tolto il 30 dic 2026)
- Backend: **Node.js** + **Fastify**
- Motore adattivo: **servizio separato in Python 3.12** (deciso con l'area 3; librerie `redis`, `pymongo`, test con `pytest`)
- Bus di eventi: **Redis Streams**

Se uno di questi campi è ancora `[DA DEFINIRE]`, **non sceglierlo da solo**: proponimi 2–3 opzioni con pro e contro brevi, tenendo conto che siamo 3 studenti con meno di un mese, e aspetta la mia decisione. Poi aggiorna questo file.

## 5. Contratti condivisi (da definire per primi)
Prima di scrivere logica, servono contratti stabili tra le tre aree, così ognuno lavora con dati finti (mock):
- **Endpoint API** (avvio sessione, prossima domanda, invio risposta + puntata, risultato finale).
- **Formato degli eventi**, almeno: `AnswerSubmitted` (id giocatore, id domanda, risposta, corretta sì/no, puntata, tempo in ms), `QuestionServed`, `SessionEnded`.
- **Schema MongoDB**, almeno le collezioni: `players`, `sessions`, `answers` (storico), `questions` (testo, categoria, difficoltà/rating Elo, risposta corretta, distrattori con eventuale "tipo di errore" associato).

Mettili in `docs/contracts/` (es. OpenAPI per le API, JSON Schema per eventi e documenti).

## 6. Note tecniche di partenza (proposte, da validare)
- **Elo:** sia il giocatore sia ogni domanda hanno un rating. Probabilità attesa di risposta corretta: `E = 1 / (1 + 10^((R_domanda − R_giocatore) / 400))`. Aggiornamento: `R' = R + K·(esito − E)`, con **K alto in calibrazione** e più basso dopo.
- **Flow:** un punto di partenza ragionevole è mantenere la probabilità attesa di successo in una fascia intermedia (es. 60–80%) e correggerla con tempi di risposta e puntate. I valori vanno tarati con il simulatore e con test reali.
- **Bandit:** iniziare semplice (epsilon-greedy o UCB1) su pochi livelli di pressione discreti.

## 7. Calendario (consegna entro fine dicembre 2026)
| Periodo | Obiettivo |
|---|---|
| **3–6 dic** | Stack deciso, contratti scritti, repo + Docker Compose con i servizi che si avviano, inizio banca domande |
| **7–13 dic** | **Scheletro funzionante end-to-end**: partita completa giocabile, domande scelte a caso. In parallelo: Elo (motore), puntate e storico (backend), UI quiz (frontend) |
| **14–20 dic** | Adattività: tattiche in ordine di priorità; schermata finale; simulatore di giocatori |
| **21–22 dic** | **Blocco delle nuove funzionalità** |
| **21–27 dic** | Test con persone reali, taratura parametri, correzione bug |
| **28–31 dic** | Relazione finale, aggiornamento documento architetturale, verifica `docker compose up` da zero, demo |

Regola d'oro: **prima un flusso completo che funziona "in modo stupido", poi lo si rende intelligente.**

## 8. Come voglio che lavori
- Lavora **a piccoli passi verificabili**: dopo ogni passo dimmi cosa hai fatto e come provarlo.
- Prima di modifiche grandi (nuove dipendenze, cambi di struttura, cambi ai contratti condivisi) **proponi e aspetta conferma**: i contratti toccano anche il lavoro degli altri due.
- Scrivi test per la logica del motore adattivo e del punteggio.
- Tieni aggiornato un `README.md` con come avviare il progetto.
- Messaggi di commit chiari e brevi; un branch per persona (il mio è `pucci`). **Non creare nuovi branch senza autorizzazione.**
- Se una richiesta è in conflitto con questo file o con il documento architetturale, fammelo notare.

## 9. Primo compito
1. Controlla cosa c'è già nel repository e riassumimelo in poche righe.
2. Se i campi `[DA COMPILARE]`/`[DA DEFINIRE]` sono ancora vuoti, chiedimeli.
3. Proponi la struttura delle cartelle del repo e il `docker-compose.yml` iniziale (MongoDB + servizi dello stack scelto), poi crealo dopo la mia conferma.
4. Proponi una prima bozza dei contratti (sezione 5).
