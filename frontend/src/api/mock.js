import { stakeError } from '../game/stakeRules.js';

// Finto backend in memoria per sviluppare il frontend senza Docker (npm run dev:mock).
// Imita backend/src/game/rules.js: saldo iniziale 1000, vincita = +stake, perdita = -stake,
// puntate a multipli di 100 (minimo 100), tutorial di 6 domande senza puntate, timer 30 o 40 s.
// Il gioco vero (docker compose up) usa il backend, non questo file.

// 6 domande per categoria (dalla più facile alla più difficile) da backend/src/db/questions.seed.json, con le
// spiegazioni di docs/spiegazioni/: 48 domande, più di quelle di una partita del mock (6 + 26), così nella stessa
// partita non se ne ripete nessuna, come nel gioco vero (l'engine non ripropone le domande già fatte)
const QUESTIONS = [
  {"questionId": "an-0016", "category": "Analisi matematica", "text": "Quanto vale ln(1)?", "options": ["0", "1", "e", "Non è definito"], "explanation": "ln(1) = 0 perché e⁰ = 1.", "why": [null, "ln(e) = 1, non ln(1).", "e è la base del logaritmo, non il suo valore in 1.", "1 è nel dominio del logaritmo (x > 0)."]},
  {"questionId": "an-0023", "category": "Analisi matematica", "text": "Quanto vale il limite di 1/x per x → +∞?", "options": ["0", "+∞", "1", "Non esiste"], "explanation": "Se x cresce senza limite, 1/x diventa piccolo a piacere: il limite è 0.", "why": [null, "+∞ è il limite di x, non di 1/x.", "1/x scende sotto qualsiasi numero positivo, non si ferma a 1.", "È per x → 0 che il limite non esiste (da destra e sinistra è diverso)."]},
  {"questionId": "an-0030", "category": "Analisi matematica", "text": "Quanto vale il limite di (1 + 1/n)ⁿ per n → ∞?", "options": ["e", "1", "+∞", "0"], "explanation": "È la definizione del numero e ≈ 2,718: un limite notevole di forma 1^∞.", "why": [null, "1^∞ è una forma indeterminata: non vale 1.", "La base si avvicina a 1 abbastanza in fretta da tenere il risultato finito.", "La base tende a 1, non a 0."]},
  {"questionId": "an-0008", "category": "Analisi matematica", "text": "Quanto vale l'integrale di x tra 0 e 1?", "options": ["1/2", "1", "2", "0"], "explanation": "Una primitiva di x è x²/2; tra 0 e 1 vale 1/2 − 0 = 1/2 (l'area di un triangolo di base e altezza 1).", "why": [null, "Manca il fattore 1/2 della primitiva x²/2.", "Hai moltiplicato invece di dividere per 2.", "x è positiva tra 0 e 1: l'area sotto il grafico non può essere 0."]},
  {"questionId": "an-0012", "category": "Analisi matematica", "text": "Quale teorema garantisce che una funzione continua su [a, b] ha massimo e minimo?", "options": ["Teorema di Weierstrass", "Teorema di Rolle", "Teorema di Lagrange", "Teorema degli zeri"], "explanation": "Il teorema di Weierstrass: una funzione continua su un intervallo chiuso e limitato ha massimo e minimo.", "why": [null, "Rolle richiede anche la derivabilità e f(a) = f(b), e parla di derivata nulla.", "Lagrange riguarda il valor medio della derivata, non l'esistenza di massimo e minimo.", "Il teorema degli zeri garantisce una radice se f cambia segno, non massimo e minimo."]},
  {"questionId": "an-0045", "category": "Analisi matematica", "text": "Qual è lo sviluppo di Taylor di sin(x) in 0 fino al terzo ordine?", "options": ["x − x³/6", "x + x³/6", "1 − x²/2", "x − x³/3"], "explanation": "sin(x) = x − x³/3! + …, e 3! = 6, quindi x − x³/6.", "why": [null, "I segni si alternano: il termine di terzo grado è negativo.", "1 − x²/2 è lo sviluppo del coseno.", "Al denominatore va il fattoriale 3! = 6, non 3."]},
  {"questionId": "fis-0016", "category": "Fisica", "text": "Qual è l'unità di misura dell'energia nel Sistema internazionale?", "options": ["Joule", "Watt", "Newton", "Pascal"], "explanation": "Il joule (J) è l'unità dell'energia e del lavoro: 1 J = 1 N·m, il lavoro di 1 newton lungo 1 metro.", "why": [null, "Il watt è l'unità della potenza, cioè energia al secondo (1 W = 1 J/s).", "Il newton è l'unità della forza, non dell'energia.", "Il pascal è l'unità della pressione (forza su superficie)."]},
  {"questionId": "fis-0023", "category": "Fisica", "text": "Come si chiama la grandezza che misura la variazione della velocità nel tempo?", "options": ["Accelerazione", "Spostamento", "Quantità di moto", "Forza"], "explanation": "L'accelerazione è la variazione della velocità nel tempo: a = Δv/Δt (in m/s²).", "why": [null, "Lo spostamento è la variazione della posizione, non della velocità.", "La quantità di moto è p = m·v, non una variazione nel tempo.", "La forza causa l'accelerazione (F = m·a), ma non è la stessa grandezza."]},
  {"questionId": "fis-0030", "category": "Fisica", "text": "Come si scrive la quantità di moto di un corpo?", "options": ["p = m·v", "p = m·a", "p = ½·m·v²", "p = m/v"], "explanation": "La quantità di moto è massa per velocità: p = m·v.", "why": [null, "Massa per accelerazione è la forza.", "½·m·v² è l'energia cinetica.", "Massa e velocità si moltiplicano, non si dividono."]},
  {"questionId": "fis-0008", "category": "Fisica", "text": "Qual è la resistenza equivalente di due resistori uguali R in parallelo?", "options": ["R/2", "2R", "2/R", "R"], "explanation": "In parallelo si sommano gli inversi: 1/R + 1/R = 2/R, quindi la resistenza equivalente è R/2.", "why": [null, "2R è il risultato in serie.", "2/R è la somma degli inversi: bisogna ancora fare l'inverso.", "In parallelo la resistenza diminuisce: non resta R."]},
  {"questionId": "fis-0012", "category": "Fisica", "text": "Qual è l'unità di misura del campo magnetico nel Sistema internazionale?", "options": ["Tesla", "Weber", "Henry", "Gauss"], "explanation": "Il tesla (T) è l'unità del campo magnetico B nel SI.", "why": [null, "Il weber è l'unità del flusso magnetico (tesla per metro quadro).", "L'henry è l'unità dell'induttanza.", "Il gauss misura il campo magnetico ma non è del SI (1 G = 10⁻⁴ T)."]},
  {"questionId": "fis-0045", "category": "Fisica", "text": "Qual è la frequenza di risonanza (in hertz) di un circuito LC?", "options": ["1/(2π·√(L·C))", "2π·√(L·C)", "1/√(L·C)", "√(L/C)"], "explanation": "La risonanza è a ω = 1/√(L·C); in hertz f = ω/2π = 1/(2π·√(L·C)).", "why": [null, "2π·√(L·C) è il periodo di oscillazione, cioè l'inverso della frequenza.", "1/√(L·C) è la pulsazione ω (in rad/s), non la frequenza in hertz.", "√(L/C) è l'impedenza caratteristica, non una frequenza."]},
  {"questionId": "prog-0016", "category": "Programmazione", "text": "In C, quale funzione si usa per stampare a video?", "options": ["printf", "scanf", "print", "System.out.println"], "explanation": "printf (print formatted, in stdio.h) stampa testo e valori a video, es. printf(\"%d\", x).", "why": [null, "scanf fa il contrario: legge un valore da tastiera.", "print è la funzione di Python, non di C.", "System.out.println è il modo di stampare in Java."]},
  {"questionId": "prog-0023", "category": "Programmazione", "text": "In C, quale funzione legge un valore inserito da tastiera?", "options": ["scanf", "printf", "input", "read_int"], "explanation": "scanf legge dati da tastiera nel formato indicato, es. scanf(\"%d\", &x).", "why": [null, "printf scrive a video, non legge.", "input è la funzione di Python.", "read_int non fa parte della libreria standard del C."]},
  {"questionId": "prog-0030", "category": "Programmazione", "text": "In C, cosa contiene argc nella funzione main(int argc, char *argv[])?", "options": ["Il numero degli argomenti da riga di comando", "Il primo argomento", "Il nome del programma", "Il codice di uscita"], "explanation": "argc (argument count) è il numero degli argomenti, nome del programma compreso.", "why": [null, "Il primo argomento è argv[1], non argc.", "Il nome del programma è argv[0].", "Il codice di uscita è il valore restituito da main, non argc."]},
  {"questionId": "prog-0008", "category": "Programmazione", "text": "In C, come vengono passati gli argomenti a una funzione?", "options": ["Per valore", "Per riferimento", "Per nome", "Gli array per valore, il resto per riferimento"], "explanation": "Il C passa sempre per valore: la funzione riceve una copia. Per modificare una variabile si passa il suo indirizzo.", "why": [null, "Il riferimento si simula passando un puntatore, che però è anch'esso copiato.", "Il passaggio per nome non esiste in C.", "Anche per gli array si passa per valore l'indirizzo del primo elemento."]},
  {"questionId": "prog-0040", "category": "Programmazione", "text": "In C, quale dichiarazione definisce un puntatore a una funzione che riceve un int e restituisce un int?", "options": ["int (*f)(int);", "int *f(int);", "int f*(int);", "(int *) f(int);"], "explanation": "Le parentesi in (*f) dicono che f è un puntatore; (int) sono i parametri, int all'inizio è il tipo restituito.", "why": [null, "Senza parentesi intorno a *f è una funzione che restituisce int *.", "Questa sintassi non è valida in C.", "Questo è un cast, non una dichiarazione di puntatore a funzione."]},
  {"questionId": "prog-0045", "category": "Programmazione", "text": "In Java, cosa stampa System.out.println(0.1 + 0.2 == 0.3);?", "options": ["false", "true", "0.3", "Errore di compilazione"], "explanation": "0.1 e 0.2 in binario non sono esatti: la somma vale 0.30000000000000004, diversa da 0.3.", "why": [null, "I double hanno errori di arrotondamento: 0.1 + 0.2 non è esattamente 0.3.", "Il confronto == restituisce un boolean, quindi si stampa true o false.", "Il codice è valido: confrontare due double compila."]},
  {"questionId": "asd-0016", "category": "Algoritmi e strutture dati", "text": "Cos'è un algoritmo?", "options": ["Una sequenza finita di passi che risolve un problema", "Un linguaggio di programmazione", "Un programma già compilato", "Un tipo di dato"], "explanation": "Un algoritmo è una sequenza finita di passi precisi che, partendo dai dati, risolve un problema; si può scrivere in qualunque linguaggio.", "why": [null, "Il linguaggio serve a scrivere l'algoritmo, non è l'algoritmo.", "Il programma compilato è una realizzazione dell'algoritmo, non l'algoritmo.", "Un tipo di dato descrive valori, non passi per risolvere un problema."]},
  {"questionId": "asd-0023", "category": "Algoritmi e strutture dati", "text": "Cosa fa l'operazione pop su una pila?", "options": ["Rimuove e restituisce l'elemento in cima", "Rimuove l'elemento in fondo", "Legge la cima senza rimuoverla", "Aggiunge un elemento"], "explanation": "pop toglie l'elemento in cima alla pila e lo restituisce.", "why": [null, "In una pila si lavora solo sulla cima, mai sul fondo.", "Leggere la cima senza toglierla è peek (o top).", "Aggiungere è push."]},
  {"questionId": "asd-0030", "category": "Algoritmi e strutture dati", "text": "Cosa caratterizza un algoritmo di ordinamento stabile?", "options": ["Mantiene l'ordine relativo degli elementi con chiavi uguali", "Ha sempre complessità O(n log n)", "Ordina senza memoria aggiuntiva", "Non usa la ricorsione"], "explanation": "Un ordinamento è stabile se elementi con chiavi uguali restano nell'ordine in cui erano.", "why": [null, "La stabilità non riguarda la complessità: insertion sort è stabile e O(n²).", "Ordinare senza memoria aggiuntiva si dice «in loco» (in place).", "La ricorsione non c'entra: merge sort è ricorsivo e stabile."]},
  {"questionId": "asd-0008", "category": "Algoritmi e strutture dati", "text": "Qual è la complessità del merge sort nel caso peggiore?", "options": ["O(n log n)", "O(n²)", "O(n)", "O(log n)"], "explanation": "Il merge sort dimezza l'array log n volte e a ogni livello fonde n elementi: O(n log n), anche nel caso peggiore.", "why": [null, "O(n²) è il caso peggiore del quicksort, non del merge sort.", "Nessun ordinamento basato su confronti può essere O(n) nel caso peggiore.", "Ogni elemento va spostato: non basta O(log n)."]},
  {"questionId": "asd-0040", "category": "Algoritmi e strutture dati", "text": "Quale tecnica salva le soluzioni dei sottoproblemi per non ricalcolarle?", "options": ["Programmazione dinamica", "Divide et impera", "Algoritmo greedy", "Backtracking"], "explanation": "La programmazione dinamica memorizza le soluzioni dei sottoproblemi (es. in una tabella) per riusarle invece di ricalcolarle.", "why": [null, "Divide et impera risolve sottoproblemi indipendenti, senza memorizzarli.", "Greedy fa una scelta alla volta senza rivedere i sottoproblemi.", "Il backtracking esplora le scelte e torna indietro, senza memorizzare."]},
  {"questionId": "asd-0045", "category": "Algoritmi e strutture dati", "text": "Cosa sostiene la congettura P ≠ NP?", "options": ["Esistono problemi verificabili in tempo polinomiale ma non risolvibili in tempo polinomiale", "Nessun problema è risolvibile in tempo polinomiale", "I problemi NP sono indecidibili", "Ogni problema NP è anche in P"], "explanation": "P ≠ NP dice che esistono problemi le cui soluzioni si verificano in tempo polinomiale ma non si trovano in tempo polinomiale. È ancora aperta.", "why": [null, "Molti problemi sono risolvibili in tempo polinomiale: è la classe P.", "I problemi NP sono decidibili: si possono sempre risolvere, magari lentamente.", "Ogni problema NP in P vorrebbe dire P = NP, il contrario della congettura."]},
  {"questionId": "db-0016", "category": "Basi di dati", "text": "Come si chiama una riga di una tabella relazionale?", "options": ["Tupla", "Attributo", "Dominio", "Schema"], "explanation": "Nel modello relazionale una riga si chiama tupla: un elenco di valori, uno per ogni attributo.", "why": [null, "L'attributo è una colonna, non una riga.", "Il dominio è l'insieme dei valori ammessi per un attributo.", "Lo schema descrive la struttura (nome e attributi), non una riga."]},
  {"questionId": "db-0023", "category": "Basi di dati", "text": "Quale comando SQL crea una nuova tabella?", "options": ["CREATE TABLE", "INSERT TABLE", "NEW TABLE", "MAKE TABLE"], "explanation": "CREATE TABLE nome (colonna tipo, …) crea una nuova tabella.", "why": [null, "INSERT aggiunge righe a una tabella che esiste già.", "NEW non è una parola chiave SQL.", "MAKE non è una parola chiave SQL."]},
  {"questionId": "db-0030", "category": "Basi di dati", "text": "Nel modello Entità-Relazione, cosa rappresenta un rombo?", "options": ["Un'associazione (relazione)", "Un'entità", "Un attributo", "Una chiave"], "explanation": "Nel diagramma ER il rombo è un'associazione (relazione) tra entità.", "why": [null, "Le entità si disegnano con i rettangoli.", "Gli attributi si disegnano con piccoli cerchi o ovali.", "La chiave si indica con un cerchio pieno o sottolineando l'attributo."]},
  {"questionId": "db-0008", "category": "Basi di dati", "text": "Come si traduce nel modello relazionale un'associazione molti a molti (N:M)?", "options": ["Con una tabella ponte che ha due chiavi esterne", "Con una chiave esterna in una delle due tabelle", "Unendo le due tabelle in una", "Con un attributo multivalore"], "explanation": "Un'associazione N:M diventa una nuova tabella con le chiavi esterne verso le due tabelle (spesso insieme sono la sua chiave).", "why": [null, "Una sola chiave esterna basta per le associazioni 1:N, non per N:M.", "Unire le tabelle crea ripetizioni e anomalie.", "Gli attributi multivalore non esistono nel modello relazionale."]},
  {"questionId": "db-0012", "category": "Basi di dati", "text": "Quale operatore dell'algebra relazionale sceglie le colonne di una relazione?", "options": ["Proiezione (π)", "Selezione (σ)", "Join", "Ridenominazione (ρ)"], "explanation": "La proiezione π sceglie le colonne (attributi) di una relazione.", "why": [null, "La selezione σ sceglie le righe, non le colonne.", "Il join combina due relazioni.", "La ridenominazione ρ cambia i nomi degli attributi."]},
  {"questionId": "db-0045", "category": "Basi di dati", "text": "Cosa garantisce una decomposizione senza perdita (lossless join)?", "options": ["Il join naturale delle relazioni ottenute ricostruisce esattamente quella originale", "Che tutte le dipendenze funzionali siano conservate", "Che ogni relazione ottenuta sia in BCNF", "Che nessun attributo compaia in più relazioni"], "explanation": "Senza perdita: facendo il join naturale delle relazioni decomposte si riottiene esattamente la relazione di partenza, senza tuple in più.", "why": [null, "Conservare le dipendenze è un'altra proprietà, indipendente da questa.", "Una decomposizione senza perdita non è per forza in BCNF.", "Gli attributi comuni servono proprio a ricostruire il join."]},
  {"questionId": "net-0016", "category": "Reti di calcolatori", "text": "Cosa significa la sigla LAN?", "options": ["Local Area Network", "Long Area Network", "Large Access Network", "Linked Area Node"], "explanation": "LAN = Local Area Network: una rete locale, che copre una casa, un ufficio o un edificio.", "why": [null, "Long non c'entra: \"Local\" indica che la rete è locale.", "La sigla è Local Area Network, non Large Access Network.", "La sigla è Local Area Network: la N sta per Network, non Node."]},
  {"questionId": "net-0023", "category": "Reti di calcolatori", "text": "Quale protocollo è pensato per trasferire file tra client e server?", "options": ["FTP", "SMTP", "DNS", "ARP"], "explanation": "FTP (File Transfer Protocol) trasferisce file tra client e server.", "why": [null, "SMTP invia la posta elettronica.", "DNS traduce i nomi di dominio in indirizzi IP.", "ARP trova l'indirizzo MAC dato l'indirizzo IP."]},
  {"questionId": "net-0030", "category": "Reti di calcolatori", "text": "Qual è l'indirizzo di loopback in IPv4?", "options": ["127.0.0.1", "192.168.1.1", "255.255.255.255", "0.0.0.0"], "explanation": "127.0.0.1 è il loopback: indica il computer stesso (localhost).", "why": [null, "192.168.1.1 è un indirizzo privato, spesso usato dai router di casa.", "255.255.255.255 è l'indirizzo di broadcast limitato.", "0.0.0.0 vuol dire \"nessun indirizzo\" o \"tutti gli indirizzi\", non il loopback."]},
  {"questionId": "net-0008", "category": "Reti di calcolatori", "text": "Quale protocollo assegna automaticamente un indirizzo IP agli host?", "options": ["DHCP", "DNS", "ARP", "ICMP"], "explanation": "Il DHCP assegna automaticamente agli host indirizzo IP, maschera, gateway e DNS.", "why": [null, "Il DNS traduce i nomi in indirizzi, non li assegna.", "ARP trova l'indirizzo MAC dato l'IP.", "ICMP manda messaggi di errore e controllo."]},
  {"questionId": "net-0040", "category": "Reti di calcolatori", "text": "Cosa fa il controllo di congestione di TCP?", "options": ["Riduce la velocità di invio quando la rete è congestionata", "Evita di saturare il buffer del ricevitore", "Corregge i bit errati", "Cifra i segmenti"], "explanation": "Il controllo di congestione rallenta l'invio quando la rete è congestionata (perdite, ritardi).", "why": [null, "Non saturare il buffer del ricevitore è il controllo di flusso.", "TCP rileva i segmenti errati col checksum e li fa ritrasmettere, ma non li corregge.", "TCP non cifra: per cifrare si usa TLS."]},
  {"questionId": "net-0045", "category": "Reti di calcolatori", "text": "Quale algoritmo usa un protocollo distance vector come RIP?", "options": ["Bellman-Ford", "Dijkstra", "Kruskal", "Prim"], "explanation": "I protocolli distance vector come RIP usano Bellman-Ford: ogni router impara le distanze dai vicini.", "why": [null, "Dijkstra lo usano i protocolli link-state come OSPF.", "Kruskal costruisce un albero di copertura minimo, non è un algoritmo di routing.", "Prim costruisce un albero di copertura minimo, non è un algoritmo di routing."]},
  {"questionId": "os-0016", "category": "Sistemi operativi", "text": "Quale di questi NON è un sistema operativo?", "options": ["Microsoft Word", "Linux", "Windows", "macOS"], "explanation": "Word è un programma applicativo (un editor di testi) che gira sopra un sistema operativo.", "why": [null, "Linux è un sistema operativo.", "Windows è un sistema operativo.", "macOS è il sistema operativo dei Mac."]},
  {"questionId": "os-0023", "category": "Sistemi operativi", "text": "Quale comando Linux elimina un file?", "options": ["rm", "del", "mv", "ls"], "explanation": "rm (remove) elimina un file, es. rm prova.txt.", "why": [null, "del è il comando di Windows, non di Linux.", "mv sposta o rinomina, non elimina.", "ls elenca i file."]},
  {"questionId": "os-0030", "category": "Sistemi operativi", "text": "Cosa fa una chiamata di sistema (system call)?", "options": ["Chiede un servizio al kernel", "Chiama una funzione di una libreria utente", "Avvia il BIOS", "Spegne il computer"], "explanation": "Una system call passa in modo kernel per chiedere un servizio al sistema, es. read, write, fork.", "why": [null, "Una funzione di libreria resta in modo utente (anche se a volte usa una system call).", "Il BIOS lavora solo all'avvio della macchina.", "Spegnere è solo uno dei tanti servizi: una system call in generale chiede un servizio al kernel."]},
  {"questionId": "os-0008", "category": "Sistemi operativi", "text": "Che cos'è la memoria virtuale?", "options": ["Uno spazio di indirizzi per processo che può superare la RAM, usando anche il disco", "La memoria cache della CPU", "La RAM di una macchina virtuale", "Una memoria di sola lettura"], "explanation": "Con la memoria virtuale ogni processo ha i suoi indirizzi; le pagine che non stanno in RAM restano su disco.", "why": [null, "La cache della CPU è hardware veloce, non memoria virtuale.", "La RAM di una macchina virtuale è un altro concetto (virtualizzazione).", "La memoria di sola lettura è la ROM."]},
  {"questionId": "os-0040", "category": "Sistemi operativi", "text": "Cosa garantisce un mutex?", "options": ["Che un solo thread alla volta entri nella sezione critica", "Che i thread entrino in ordine di arrivo", "Che non si verifichino deadlock", "Che i thread vengano eseguiti in parallelo"], "explanation": "Un mutex è un lucchetto: un solo thread alla volta lo tiene ed entra nella sezione critica.", "why": [null, "Un mutex semplice non garantisce l'ordine di arrivo.", "Con più mutex i deadlock sono ancora possibili.", "Il mutex serve proprio a impedire che più thread eseguano insieme la sezione critica."]},
  {"questionId": "os-0045", "category": "Sistemi operativi", "text": "Cos'è un i-node nei file system Unix?", "options": ["La struttura con i metadati e i puntatori ai blocchi di un file", "Il nome del file", "Una cartella", "Un processo del kernel"], "explanation": "L'i-node contiene i metadati del file (dimensione, permessi, proprietario, date) e i puntatori ai blocchi dei dati.", "why": [null, "Il nome non sta nell'i-node: sta nella cartella, che collega nome e i-node.", "Una cartella è un file speciale, che ha anche lei un i-node.", "L'i-node è una struttura dati su disco, non un processo."]},
  {"questionId": "arch-0016", "category": "Calcolatori elettronici", "text": "Quali cifre usa il sistema di numerazione binario?", "options": ["0 e 1", "Da 0 a 9", "Da 0 a F", "1 e 2"], "explanation": "Il sistema binario (base 2) usa solo due cifre: 0 e 1.", "why": [null, "Le cifre da 0 a 9 sono quelle del sistema decimale (base 10).", "Le cifre da 0 a F sono quelle dell'esadecimale (base 16).", "In base 2 le cifre sono 0 e 1: la cifra 2 non esiste."]},
  {"questionId": "arch-0023", "category": "Calcolatori elettronici", "text": "Quanti bit servono per rappresentare 16 valori diversi?", "options": ["4", "16", "8", "3"], "explanation": "Con n bit si hanno 2ⁿ valori: 2⁴ = 16, quindi bastano 4 bit.", "why": [null, "16 bit danno 2¹⁶ = 65536 valori, molti più del necessario.", "8 bit danno 256 valori: ne bastano 4.", "3 bit danno solo 2³ = 8 valori."]},
  {"questionId": "arch-0030", "category": "Calcolatori elettronici", "text": "Cosa misura la frequenza di clock di una CPU?", "options": ["Il numero di cicli al secondo", "Il numero di core", "La dimensione della cache", "Il numero di istruzioni completate per ciclo"], "explanation": "La frequenza di clock dice quanti cicli al secondo fa la CPU (es. 3 GHz = 3 miliardi di cicli al secondo).", "why": [null, "Il numero di core è un'altra caratteristica.", "La cache si misura in byte, non in hertz.", "Le istruzioni per ciclo sono l'IPC, che non dipende dal clock."]},
  {"questionId": "arch-0008", "category": "Calcolatori elettronici", "text": "Quale porta logica dà 1 solo se entrambi gli ingressi valgono 1?", "options": ["AND", "OR", "XOR", "NAND"], "explanation": "AND dà 1 solo se entrambi gli ingressi valgono 1.", "why": [null, "OR dà 1 anche se un solo ingresso vale 1.", "XOR con entrambi a 1 dà 0.", "NAND con entrambi a 1 dà 0: è l'opposto di AND."]},
  {"questionId": "arch-0040", "category": "Calcolatori elettronici", "text": "Cos'è il DMA?", "options": ["Il trasferimento di dati tra periferica e memoria senza passare dalla CPU", "Un tipo di memoria RAM", "Una modalità di indirizzamento", "Un livello di cache"], "explanation": "Con il DMA (Direct Memory Access) un controllore sposta i dati tra periferica e memoria senza far lavorare la CPU.", "why": [null, "Il DMA è un meccanismo di trasferimento, non una memoria.", "Le modalità di indirizzamento riguardano le istruzioni.", "Il DMA non è una cache."]},
  {"questionId": "arch-0045", "category": "Calcolatori elettronici", "text": "Per la legge di Amdahl, se il 50% di un programma è parallelizzabile, qual è lo speedup massimo con infiniti processori?", "options": ["2", "Infinito", "50", "1,5"], "explanation": "Amdahl: speedup = 1 / ((1 − p) + p/N). Con p = 0,5 e N infinito: 1 / 0,5 = 2.", "why": [null, "La parte sequenziale (50%) resta: lo speedup non può crescere all'infinito.", "50 è la percentuale parallelizzabile, non lo speedup.", "1,5 sarebbe con pochi processori (es. 3 processori danno 1,5)."]},
];
// La prima opzione di ogni domanda è quella giusta; il mock le mescola prima di inviarle.

const START_BALANCE = 1000;
const CALIBRATION_TOTAL = 6; // come il backend a engine spento (con l'engine: da 5 a 8)
const CALIBRATION_MIN = 5;
const CALIBRATION_MAX = 8;
const TIME_LIMITS = [30000, 40000]; // timer di riserva del backend
// Dopo 26 domande di partita il mock chiude con rating_converged: con le materie a rotazione sono 4 risposte per
// materia, come il minimo dell'engine, così la schermata finale mostra le etichette per materia.
const PLAYING_UNTIL_CONVERGED = 26;

const STAKE_MESSAGES = {
  INVALID_STAKE: 'Puntata non valida',
  STAKE_TOO_HIGH: 'Puntata superiore al saldo',
  STAKE_TOO_LOW: 'Puntata sotto il minimo',
  STAKE_NOT_MULTIPLE: 'La puntata deve essere un multiplo di 100',
};

// Le partite finte sono salvate nel browser, così sopravvivono al ricaricamento della pagina
// (serve per provare la ripresa della partita). Fuori dal browser restano solo in memoria.
const STORAGE_KEY = 'climbetter.mockSessions';

function loadSessions() {
  try {
    return new Map(JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? '[]'));
  } catch {
    return new Map();
  }
}

function persist() {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify([...sessions]));
  } catch {
    /* solo in memoria */
  }
}

const sessions = loadSessions();

// Giocatori finti: le domande già viste servono per ServedQuestion.repeated (anche da una partita precedente)
const PLAYERS_KEY = 'climbetter.mockPlayers';
function loadPlayers() {
  try {
    return new Map(JSON.parse(globalThis.localStorage?.getItem(PLAYERS_KEY) ?? '[]'));
  } catch {
    return new Map();
  }
}
const players = loadPlayers();
function persistPlayers() {
  try {
    globalThis.localStorage?.setItem(PLAYERS_KEY, JSON.stringify([...players]));
  } catch {
    /* solo in memoria */
  }
}
let counter = 0;

// Ritardo finto della rete (niente nei test, che altrimenti durano minuti)
const delay = (ms = import.meta.env?.MODE === 'test' ? 0 : 250) => new Promise((r) => setTimeout(r, ms));
const id = (prefix) => `${prefix}-${Date.now().toString(36)}-${(counter++).toString(36)}`;
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function fail(code, message, status) {
  const err = new Error(message);
  err.code = code;
  if (status) err.status = status;
  throw err;
}

function getOrFail(sessionId) {
  const s = sessions.get(sessionId);
  if (!s) fail('SESSION_NOT_FOUND', 'Sessione non trovata');
  return s;
}

function state(s) {
  return {
    sessionId: s.sessionId,
    playerId: s.playerId,
    phase: s.phase,
    balance: s.balance,
    questionsAnswered: s.answers.length,
    calibrationTotal: CALIBRATION_TOTAL,
    calibrationMin: CALIBRATION_MIN,
    calibrationMax: CALIBRATION_MAX,
  };
}

function result(s) {
  // Partita finita prima della fine del tutorial: niente rating (contratto del 28 dic, SessionResult.rated)
  if (s.answers.length < CALIBRATION_TOTAL) {
    return {
      sessionId: s.sessionId,
      playerId: s.playerId,
      rated: false,
      rating: null,
      level: null,
      questionsAnswered: s.answers.length,
      accuracy: s.answers.length ? s.answers.filter((a) => a.correct).length / s.answers.length : 0,
      finalBalance: s.balance,
      endReason: s.endReason ?? null,
      population: { percentile: null, ...popolazione() },
    };
  }
  const correct = s.answers.filter((a) => a.correct).length;
  const accuracy = s.answers.length ? correct / s.answers.length : 0;
  const rating = Math.round(1000 + (accuracy - 0.5) * 600);
  const { mean, stdDev, histogram } = popolazione();
  // Percentile dalla normale (approssimazione di erf)
  const z = (rating - mean) / (stdDev * Math.SQRT2);
  const t = 1 / (1 + 0.3275911 * Math.abs(z));
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  const percentile = Math.round(50 * (1 + Math.sign(z) * erf));
  return {
    sessionId: s.sessionId,
    playerId: s.playerId,
    rated: true,
    rating,
    level: rating < 900 ? 'Principiante' : rating < 1100 ? 'Intermedio' : 'Avanzato',
    questionsAnswered: s.answers.length,
    accuracy,
    finalBalance: s.balance,
    endReason: s.endReason ?? null,
    population: { percentile, mean, stdDev, histogram },
    categories: mockCategories(s.answers, rating),
  };
}

// Gli "altri giocatori" finti: normale con media 1000 e deviazione 200
function popolazione() {
  const mean = 1000;
  const stdDev = 200;
  const histogram = [];
  for (let from = 400; from < 1600; from += 100) {
    const mid = from + 50;
    histogram.push({ from, to: from + 100, count: Math.round(500 * Math.exp(-((mid - mean) ** 2) / (2 * stdDev ** 2))) });
  }
  return { mean, stdDev, histogram };
}

// Etichette con le stesse regole di backend/src/game/categories.js (copiate: la build del frontend non vede il backend)
// (riferimento = mediana delle materie con almeno 3 risposte, dal 28 dic; il rating finale solo se non ce ne sono)
function strengthOf({ rating, rd, answers }, reference) {
  if (answers < 3) return 'few_answers';
  const margin = Number.isFinite(rd) && rd > 100 ? rd : 100;
  if (rating >= reference + margin) return 'strong';
  if (rating <= reference - margin) return 'weak';
  return 'average';
}

export function median(values) {
  if (values.length === 0) return null;
  const v = [...values].sort((a, b) => a - b);
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : (v[mid - 1] + v[mid]) / 2;
}

// Rating per materia finto (rating generale spostato dalla % di giuste nella materia), già ordinato come fa il
// backend: dalla più forte alla più debole, quelle con poche risposte in fondo.
function mockCategories(answers, rating) {
  const accuracy = answers.length ? answers.filter((a) => a.correct).length / answers.length : 0;
  const byCategory = {};
  for (const a of answers) {
    const c = (byCategory[a.category] ??= { right: 0, answers: 0 });
    c.answers += 1;
    if (a.correct) c.right += 1;
  }
  const items = Object.entries(byCategory).map(([category, c]) => ({
    category,
    rating: Math.round(rating + (c.right / c.answers - accuracy) * 600),
    answers: c.answers,
  }));
  const reference = median(items.filter((c) => c.answers >= 3).map((c) => c.rating)) ?? rating;
  const results = items.map((item) => ({ ...item, strength: strengthOf({ ...item, rd: 80 }, reference) }));
  const few = (c) => (c.strength === 'few_answers' ? 1 : 0);
  return results.sort((x, y) => few(x) - few(y) || y.rating - x.rating || x.category.localeCompare(y.category));
}

// Materia a rotazione (quella uscita meno volte), poi dentro la materia:
// 1. mai una domanda già uscita in questa partita (finché ce ne sono);
// 2. prima quelle che il giocatore non ha mai visto;
// 3. poi quelle viste e sbagliate in una partita precedente (arrivano con "Si ritorna!");
// mai quelle a cui ha già risposto giusto, se non quando le altre sono finite (decisione di Senapo, 29 dic).
function nextMockQuestion(answers, player) {
  const done = new Set(answers.map((a) => a.questionId));
  const seen = new Set(player?.seen ?? []);
  const right = new Set(player?.right ?? []);
  const count = (cat) => answers.filter((a) => a.category === cat).length;
  const open = QUESTIONS.filter((q) => !done.has(q.questionId));
  const pool = open.length ? open : QUESTIONS;
  const min = Math.min(...pool.map((q) => count(q.category)));
  const inCategory = pool.filter((q) => count(q.category) === min);
  const fresh = inCategory.filter((q) => !seen.has(q.questionId));
  const wrongBefore = inCategory.filter((q) => !right.has(q.questionId));
  return pick(fresh.length ? fresh : wrongBefore.length ? wrongBefore : inCategory);
}

export const mockApi = {
  // Come il backend: con playerId continua lo stesso giocatore (404 PLAYER_NOT_FOUND se non c'è), senza ne crea uno
  async createSession({ playerId, nickname } = {}) {
    await delay();
    if (playerId && !players.has(playerId)) fail('PLAYER_NOT_FOUND', 'Giocatore non trovato', 404);
    if (!playerId) {
      playerId = id('player');
      players.set(playerId, { nickname: nickname ?? 'Anonimo', seen: [], right: [] });
      persistPlayers();
    }
    const s = {
      sessionId: id('sess'),
      playerId,
      phase: 'calibration',
      balance: START_BALANCE,
      answers: [],
      pending: null,
    };
    sessions.set(s.sessionId, s);
    persist();
    return state(s);
  },

  async getSession(sessionId) {
    await delay();
    return state(getOrFail(sessionId));
  },

  async nextQuestion(sessionId) {
    await delay();
    const s = getOrFail(sessionId);
    if (s.phase === 'ended') fail('SESSION_ENDED', 'La partita è finita');
    if (!s.pending) {
      const q = nextMockQuestion(s.answers, players.get(s.playerId));
      const options = q.options.map((text, i) => ({ optionId: `${q.questionId}-o${i}`, text }));
      // Già vista: in questa partita o (stesso giocatore) in una precedente
      const player = players.get(s.playerId);
      const repeated = s.answers.some((a) => a.questionId === q.questionId) || Boolean(player?.seen.includes(q.questionId));
      if (player && !player.seen.includes(q.questionId)) {
        player.seen.push(q.questionId);
        persistPlayers();
      }
      s.pending = {
        servedId: id('served'),
        questionId: q.questionId,
        category: q.category,
        correctOptionId: options[0].optionId,
        explanation: q.explanation ?? null,
        why: Object.fromEntries(options.map((o, i) => [o.optionId, q.why?.[i] ?? null])),
        served: {
          questionId: q.questionId,
          text: q.text,
          category: q.category,
          options: shuffle(options),
          timeLimitMs: s.phase === 'calibration' ? null : pick(TIME_LIMITS),
          repeated,
        },
      };
      persist();
    }
    return { servedId: s.pending.servedId, ...s.pending.served, phase: s.phase, balance: s.balance };
  },

  async submitAnswer(sessionId, { servedId, optionId, stake }) {
    await delay();
    const s = getOrFail(sessionId);
    if (!s.pending) fail('NO_PENDING_QUESTION', 'Nessuna domanda in attesa');
    if (servedId !== s.pending.servedId) fail('STALE_SERVED_ID', 'Domanda non più valida');
    // Stesse regole del backend; nel tutorial (calibration) la puntata non conta e il saldo non cambia
    const err = stakeError(stake, s.balance, s.phase);
    if (err) fail(err, STAKE_MESSAGES[err]);
    const isTutorial = s.phase === 'calibration';

    const correct = optionId === s.pending.correctOptionId;
    const delta = isTutorial ? 0 : correct ? stake : -stake;
    s.balance += delta;
    s.answers.push({ questionId: s.pending.questionId, category: s.pending.category, correct, stake });
    // Risposte giuste del giocatore (anche nel tutorial): quelle domande non gli si ripropongono
    const player = players.get(s.playerId);
    if (player && correct && !(player.right ??= []).includes(s.pending.questionId)) {
      player.right.push(s.pending.questionId);
      persistPlayers();
    }
    const correctOptionId = s.pending.correctOptionId;
    // Spiegazioni (proposta del 26 dic, campi opzionali): tutte le domande del mock le hanno
    const explanation = s.pending.explanation ?? undefined;
    const chosenWhy = (!correct && s.pending.why?.[optionId]) || undefined;
    s.pending = null;

    if (s.phase === 'calibration' && s.answers.length >= CALIBRATION_TOTAL) s.phase = 'playing';
    let endReason = null;
    if (s.balance === 0) endReason = 'balance_zero';
    // Come se l'engine avesse stabilito il rating dopo un po' di domande di partita
    else if (s.phase === 'playing' && s.answers.length >= CALIBRATION_TOTAL + PLAYING_UNTIL_CONVERGED) {
      endReason = 'rating_converged';
    }
    if (endReason) {
      s.phase = 'ended';
      s.endReason = endReason;
    }
    persist();

    return { correct, correctOptionId, stake, delta, balance: s.balance, phase: s.phase, endReason, explanation, chosenWhy };
  },

  async endSession(sessionId) {
    await delay();
    const s = getOrFail(sessionId);
    if (s.phase !== 'ended') {
      s.phase = 'ended';
      s.endReason = 'player_quit';
    }
    s.pending = null;
    persist();
    return result(s);
  },

  async getResult(sessionId) {
    await delay();
    const s = getOrFail(sessionId);
    if (s.phase !== 'ended') fail('SESSION_NOT_ENDED', 'La partita non è ancora finita');
    return result(s);
  },
};
