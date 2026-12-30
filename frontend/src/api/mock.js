import { stakeError } from '../game/stakeRules.js';

// Finto backend in memoria per sviluppare il frontend senza Docker (npm run dev:mock).
// Imita backend/src/game/rules.js: saldo iniziale 1000, vincita = +stake, perdita = -stake,
// puntate a multipli di 100 (minimo 100), tutorial di 6 domande senza puntate, timer 30 o 40 s.
// Il gioco vero (docker compose up) usa il backend, non questo file.

// 12 domande per categoria (dalla più facile alla più difficile) da backend/src/db/questions.seed.json, con le
// spiegazioni di docs/spiegazioni/: 96 domande, abbastanza per 3 partite del mock (6 + 26) senza dover riproporre
// domande già viste, come nel gioco vero (360 domande)
const QUESTIONS = [
  {"questionId":"an-0019","category":"Analisi matematica","text":"Quanto vale sin(π/2)?","options":["1","0","π/2","−1"],"explanation":"π/2 corrisponde a 90°: il punto sulla circonferenza unitaria è (0, 1), quindi sin(π/2) = 1.","why":[null,"0 è cos(π/2), non sin(π/2).","π/2 è l'angolo, non il valore del seno.","−1 è sin(3π/2) = sin(−π/2)."]},
  {"questionId":"an-0020","category":"Analisi matematica","text":"Qual è la derivata di 5x?","options":["5","5x","x","0"],"explanation":"La derivata di k·x è k: (5x)′ = 5.","why":[null,"5x è la funzione di partenza: non è stata derivata.","Il coefficiente 5 resta; è la x che sparisce.","5x non è costante: varia con x."]},
  {"questionId":"an-0026","category":"Analisi matematica","text":"Qual è la derivata di x³?","options":["3x²","x²","3x³","x⁴/4"],"explanation":"Si abbassa l'esponente e lo si diminuisce di 1: (x³)′ = 3x².","why":[null,"Manca il coefficiente 3 portato giù dall'esponente.","L'esponente va diminuito di 1.","x⁴/4 è una primitiva di x³."]},
  {"questionId":"an-0001","category":"Analisi matematica","text":"Qual è la derivata di x²?","options":["2x","x","x³/3","2"],"explanation":"Per le potenze si abbassa l'esponente come coefficiente e lo si diminuisce di 1: (x²)′ = 2·x¹ = 2x.","why":[null,"Manca il coefficiente: l'esponente 2 va portato davanti.","Questa è una primitiva di x², non la derivata.","Hai derivato due volte: 2 è la derivata seconda."]},
  {"questionId":"an-0030","category":"Analisi matematica","text":"Quanto vale il limite di (1 + 1/n)ⁿ per n → ∞?","options":["e","1","+∞","0"],"explanation":"È la definizione del numero e ≈ 2,718: un limite notevole di forma 1^∞.","why":[null,"1^∞ è una forma indeterminata: non vale 1.","La base si avvicina a 1 abbastanza in fretta da tenere il risultato finito.","La base tende a 1, non a 0."]},
  {"questionId":"an-0005","category":"Analisi matematica","text":"Qual è la derivata di ln(x), per x > 0?","options":["1/x","eˣ","x·ln(x) − x","ln(x)/x"],"explanation":"La derivata del logaritmo naturale è 1/x (per x > 0).","why":[null,"eˣ è l'inversa di ln(x), non la sua derivata.","x·ln(x) − x è una primitiva di ln(x): hai integrato invece di derivare.","Non c'è una regola che porti a ln(x)/x: la derivata è semplicemente 1/x."]},
  {"questionId":"an-0035","category":"Analisi matematica","text":"Quale condizione è necessaria (ma non sufficiente) perché la serie Σ aₙ converga?","options":["aₙ → 0 per n → ∞","aₙ decrescente","aₙ > 0 per ogni n","aₙ → 1"],"explanation":"Se Σ aₙ converge allora aₙ → 0; il contrario non vale (vedi la serie armonica).","why":[null,"La decrescenza è un'ipotesi del criterio di Leibniz, non una condizione necessaria.","Esistono serie convergenti con termini di segno variabile.","Se aₙ → 1 la serie diverge: perché converga, i termini devono tendere a 0."]},
  {"questionId":"an-0034","category":"Analisi matematica","text":"Quanto vale il limite di (eˣ − 1)/x per x → 0?","options":["1","0","e","+∞"],"explanation":"Limite notevole: vicino a 0, eˣ − 1 ≈ x, quindi il rapporto tende a 1.","why":[null,"Sostituendo si ottiene 0/0, che è indeterminato, non 0.","e non compare nel risultato: il limite vale 1.","Anche il numeratore tende a 0: è una forma 0/0."]},
  {"questionId":"an-0011","category":"Analisi matematica","text":"Qual è il polinomio di Taylor di eˣ in 0 fino al secondo ordine?","options":["1 + x + x²/2","1 + x + x²","x + x²/2","1 + x²/2"],"explanation":"Taylor di eˣ: Σ xⁿ/n!; fino al secondo ordine 1 + x + x²/2! = 1 + x + x²/2.","why":[null,"Manca il fattoriale: il termine di secondo grado è x²/2!.","Manca il termine di grado 0: e⁰ = 1.","Manca il termine di primo grado x (la derivata prima di eˣ in 0 vale 1)."]},
  {"questionId":"an-0039","category":"Analisi matematica","text":"Quanto vale il limite di x·ln(x) per x → 0⁺?","options":["0","−∞","1","+∞"],"explanation":"È una forma 0·(−∞): x va a 0 più in fretta di quanto ln(x) vada a −∞, quindi il prodotto tende a 0.","why":[null,"ln(x) → −∞, ma x lo schiaccia: conta l'ordine di infinitesimo.","Non c'è nessun limite notevole che dia 1 qui.","x > 0 e ln(x) < 0 vicino a 0: il prodotto è negativo, non può tendere a +∞."]},
  {"questionId":"an-0043","category":"Analisi matematica","text":"Qual è il raggio di convergenza della serie di potenze Σ xⁿ?","options":["1","+∞","0","1/2"],"explanation":"Σ xⁿ è la serie geometrica: converge per |x| < 1, quindi il raggio è 1.","why":[null,"Raggio infinito ce l'ha la serie di eˣ, non questa.","Converge per tutti gli |x| < 1, non solo in 0.","Il criterio del rapporto dà |x| < 1, quindi il raggio è 1."]},
  {"questionId":"an-0014","category":"Analisi matematica","text":"Qual è la soluzione generale dell'equazione differenziale y′ = y?","options":["y = C·eˣ","y = eˣ","y = x + C","y = C·x"],"explanation":"Le funzioni uguali alla propria derivata sono i multipli di eˣ: y = C·eˣ.","why":[null,"eˣ è una soluzione, ma quella generale ha una costante arbitraria C.","Integrare y′ = y come se y fosse una costante non è corretto.","La derivata di C·x è C, che non è uguale a C·x."]},
  {"questionId":"fis-0019","category":"Fisica","text":"Un'auto percorre 120 km in 2 ore: qual è la sua velocità media?","options":["60 km/h","240 km/h","120 km/h","30 km/h"],"explanation":"Velocità media = spazio / tempo = 120 km / 2 h = 60 km/h.","why":[null,"Hai moltiplicato spazio e tempo invece di dividere.","120 km è lo spazio percorso in 2 ore, non in una.","Hai diviso per 2 due volte (120 / 2 / 2)."]},
  {"questionId":"fis-0020","category":"Fisica","text":"Qual è l'unità di misura della resistenza elettrica?","options":["Ohm","Volt","Ampere","Farad"],"explanation":"L'ohm (Ω) è l'unità della resistenza: per la legge di Ohm 1 Ω = 1 V / 1 A.","why":[null,"Il volt è l'unità della tensione.","L'ampere è l'unità della corrente.","Il farad è l'unità della capacità di un condensatore."]},
  {"questionId":"fis-0026","category":"Fisica","text":"Qual è l'energia potenziale gravitazionale di un corpo di massa m ad altezza h (vicino al suolo)?","options":["m·g·h","½·m·v²","m·g/h","m·h"],"explanation":"Vicino al suolo l'energia potenziale gravitazionale è U = m·g·h: peso per altezza.","why":[null,"½·m·v² è l'energia cinetica.","L'altezza moltiplica, non divide: più in alto, più energia.","Manca g: m·h non è un'energia."]},
  {"questionId":"fis-0001","category":"Fisica","text":"Qual è l'unità di misura della forza nel Sistema internazionale?","options":["Newton","Joule","Watt","Pascal"],"explanation":"Il newton (N) è l'unità della forza: 1 N = 1 kg·m/s², la forza che dà 1 m/s² a 1 kg.","why":[null,"Il joule è l'unità dell'energia (forza per spostamento).","Il watt è l'unità della potenza.","Il pascal è l'unità della pressione (forza su superficie)."]},
  {"questionId":"fis-0030","category":"Fisica","text":"Come si scrive la quantità di moto di un corpo?","options":["p = m·v","p = m·a","p = ½·m·v²","p = m/v"],"explanation":"La quantità di moto è massa per velocità: p = m·v.","why":[null,"Massa per accelerazione è la forza.","½·m·v² è l'energia cinetica.","Massa e velocità si moltiplicano, non si dividono."]},
  {"questionId":"fis-0005","category":"Fisica","text":"Quanto vale circa l'accelerazione di gravità sulla superficie terrestre?","options":["9,81 m/s²","9,81 km/s²","98,1 m/s²","1,62 m/s²"],"explanation":"Sulla superficie terrestre g ≈ 9,81 m/s²: ogni secondo la velocità di caduta cresce di circa 9,81 m/s.","why":[null,"L'unità è sbagliata: 9,81 km/s² sarebbe mille volte troppo.","Il valore è dieci volte troppo grande.","1,62 m/s² è l'accelerazione di gravità sulla Luna."]},
  {"questionId":"fis-0035","category":"Fisica","text":"Un corpo lasciato cadere da fermo, senza attrito, dopo 2 s ha velocità circa:","options":["19,6 m/s","9,8 m/s","39,2 m/s","4,9 m/s"],"explanation":"In caduta libera da fermo v = g·t ≈ 9,8 · 2 = 19,6 m/s.","why":[null,"9,8 m/s è la velocità dopo 1 secondo, non dopo 2.","Hai moltiplicato per t² invece che per t.","4,9 è il valore di ½·g, che compare nella formula dello spazio (½·g·t²); la velocità è g·t."]},
  {"questionId":"fis-0034","category":"Fisica","text":"Quanta energia è immagazzinata in un condensatore di capacità C alla tensione V?","options":["½·C·V²","C·V","C·V²","½·C·V"],"explanation":"L'energia in un condensatore carico è U = ½·C·V².","why":[null,"C·V è la carica Q, non l'energia.","Manca il fattore ½.","La tensione va al quadrato."]},
  {"questionId":"fis-0011","category":"Fisica","text":"Quanto vale il lavoro di una forza conservativa lungo un percorso chiuso?","options":["Zero","Dipende dal percorso","È sempre positivo","È pari all'energia cinetica finale"],"explanation":"Una forza conservativa ha lavoro nullo su ogni percorso chiuso: dipende solo dai punti di partenza e arrivo.","why":[null,"È proprio la definizione: il lavoro di una forza conservativa non dipende dal percorso.","Tornando al punto di partenza il lavoro totale è zero.","Il lavoro di una forza conservativa è −ΔU: tornando al punto di partenza ΔU = 0, quindi il lavoro è zero, qualunque sia l'energia cinetica."]},
  {"questionId":"fis-0039","category":"Fisica","text":"Che direzione ha la forza di Lorentz su una carica in moto in un campo magnetico?","options":["Perpendicolare sia alla velocità sia al campo","Parallela al campo magnetico","Parallela alla velocità","Opposta alla velocità"],"explanation":"La forza di Lorentz F = q·v × B è perpendicolare sia alla velocità sia al campo magnetico.","why":[null,"Una carica che si muove parallela a B non subisce forza: F non è mai parallela a B.","La forza è perpendicolare alla velocità, per questo non fa lavoro.","Non frena la carica: è perpendicolare alla velocità e ne cambia solo la direzione."]},
  {"questionId":"fis-0043","category":"Fisica","text":"Cosa afferma il secondo principio della termodinamica (enunciato di Clausius)?","options":["Il calore non passa spontaneamente da un corpo freddo a uno caldo","L'energia di un sistema isolato si conserva","L'entropia di un sistema isolato diminuisce sempre","Una macchina termica può avere rendimento 1"],"explanation":"Enunciato di Clausius: il calore non passa spontaneamente da un corpo freddo a uno più caldo.","why":[null,"La conservazione dell'energia è il primo principio, non il secondo.","In un sistema isolato l'entropia non diminuisce mai: aumenta o resta costante.","Rendimento 1 è proprio ciò che il secondo principio esclude."]},
  {"questionId":"fis-0014","category":"Fisica","text":"Secondo la legge di Faraday-Neumann, la f.e.m. indotta in un circuito è uguale a:","options":["−dΦ(B)/dt","−dB/dt","Φ(B)","μ₀·I"],"explanation":"Faraday-Neumann: la f.e.m. indotta è meno la derivata nel tempo del flusso di B: −dΦ(B)/dt.","why":[null,"Conta il flusso del campo attraverso il circuito, non solo il campo.","Non conta il flusso, ma come varia nel tempo.","μ₀·I compare nella legge di Ampère, non in quella di Faraday."]},
  {"questionId":"prog-0019","category":"Programmazione","text":"In C, quanto vale l'espressione 3 > 5?","options":["0 (falso)","1 (vero)","−1","2"],"explanation":"In C i confronti valgono 1 se veri e 0 se falsi: 3 > 5 è falso, quindi vale 0.","why":[null,"3 non è maggiore di 5: il confronto è falso.","Un confronto in C vale solo 0 o 1, mai −1.","Un confronto in C vale solo 0 o 1, mai 2."]},
  {"questionId":"prog-0020","category":"Programmazione","text":"In C, quale istruzione fa uscire subito da un ciclo?","options":["break","continue","exit","stop"],"explanation":"break interrompe subito il ciclo (o lo switch) e prosegue con l'istruzione dopo.","why":[null,"continue salta solo al giro successivo, senza uscire dal ciclo.","exit termina tutto il programma, non solo il ciclo.","stop non è una parola chiave del C."]},
  {"questionId":"prog-0026","category":"Programmazione","text":"In Java, da quale metodo parte l'esecuzione di un programma?","options":["main","start","run","init"],"explanation":"Un programma Java parte da public static void main(String[] args).","why":[null,"start avvia un thread, non il programma.","run è il metodo che un thread esegue, non il punto di partenza del programma.","init si usava nelle applet, non nei programmi normali."]},
  {"questionId":"prog-0001","category":"Programmazione","text":"In C, con quale simbolo termina un'istruzione?","options":[";",":",".","}"],"explanation":"In C ogni istruzione termina con il punto e virgola, es. x = 5;.","why":[null,"I due punti servono per le etichette e i case dello switch.","Il punto serve per accedere ai campi di una struct.","La graffa chiude un blocco di istruzioni, non una singola istruzione."]},
  {"questionId":"prog-0030","category":"Programmazione","text":"In C, cosa contiene argc nella funzione main(int argc, char *argv[])?","options":["Il numero degli argomenti da riga di comando","Il primo argomento","Il nome del programma","Il codice di uscita"],"explanation":"argc (argument count) è il numero degli argomenti, nome del programma compreso.","why":[null,"Il primo argomento è argv[1], non argc.","Il nome del programma è argv[0].","Il codice di uscita è il valore restituito da main, non argc."]},
  {"questionId":"prog-0005","category":"Programmazione","text":"Quante volte viene eseguito il corpo di for (i = 0; i < 10; i++)?","options":["10","11","9","Infinite volte"],"explanation":"i vale 0, 1, …, 9: sono 10 giri; quando i arriva a 10 la condizione i < 10 è falsa.","why":[null,"Con i < 10 il giro con i = 10 non si fa: sarebbero 11 con i <= 10.","Si parte da 0, non da 1: i valori 0…9 sono 10.","i cresce a ogni giro e raggiunge 10: il ciclo finisce."]},
  {"questionId":"prog-0035","category":"Programmazione","text":"In Java, quale parola chiave indica che una classe eredita da un'altra?","options":["extends","implements","inherits","super"],"explanation":"class B extends A: B eredita attributi e metodi di A.","why":[null,"implements si usa per le interfacce, non per ereditare da una classe.","inherits non è una parola chiave di Java.","super serve per richiamare la superclasse, non per dichiarare l'eredità."]},
  {"questionId":"prog-0034","category":"Programmazione","text":"In C, quale carattere termina una stringa?","options":["'\\0'","'\\n'","' '","EOF"],"explanation":"Le stringhe del C terminano con il carattere nullo '\\0', che indica dove finisce il testo.","why":[null,"'\\n' è l'a capo: può stare dentro la stringa.","Lo spazio è un carattere normale della stringa.","EOF segnala la fine di un file in lettura, non di una stringa."]},
  {"questionId":"prog-0011","category":"Programmazione","text":"Come si chiama la ridefinizione, in una sottoclasse, di un metodo della superclasse?","options":["Overriding","Overloading","Incapsulamento","Ereditarietà multipla"],"explanation":"L'overriding ridefinisce, nella sottoclasse, un metodo con la stessa firma della superclasse.","why":[null,"L'overloading è avere metodi con lo stesso nome ma parametri diversi.","L'incapsulamento è nascondere i dati dietro i metodi.","L'ereditarietà multipla è ereditare da più classi."]},
  {"questionId":"prog-0039","category":"Programmazione","text":"In C, cosa contiene argv[0]?","options":["Il nome (percorso) del programma","Il primo argomento passato","Il numero degli argomenti","Sempre NULL"],"explanation":"argv[0] contiene il nome (o il percorso) con cui il programma è stato avviato.","why":[null,"Il primo argomento passato è argv[1].","Il numero degli argomenti è argc.","NULL è in argv[argc], dopo l'ultimo argomento."]},
  {"questionId":"prog-0043","category":"Programmazione","text":"In Java, cos'è il binding dinamico dei metodi?","options":["Il metodo eseguito dipende dal tipo reale dell'oggetto a runtime","Il metodo eseguito dipende dal tipo dichiarato della variabile","Metodi con lo stesso nome e parametri diversi","La conversione automatica tra tipi primitivi"],"explanation":"Con il binding dinamico Java sceglie il metodo da eseguire in base al tipo reale dell'oggetto, anche se la variabile è della superclasse.","why":[null,"Quello è il binding statico, che Java usa per i metodi static e private.","Quello è l'overloading.","Quello è il casting (o promozione) dei tipi primitivi."]},
  {"questionId":"prog-0014","category":"Programmazione","text":"Cosa succede eseguendo una funzione ricorsiva senza caso base?","options":["Ricorsione infinita fino allo stack overflow","Errore di compilazione","Restituisce 0","Viene eseguita una sola volta"],"explanation":"Senza caso base la funzione richiama se stessa all'infinito; ogni chiamata usa lo stack, che a un certo punto si riempie.","why":[null,"Il compilatore non controlla se la ricorsione termina.","Senza caso base la funzione non arriva mai a restituire un valore.","La funzione richiama se stessa: non si ferma dopo una volta."]},
  {"questionId":"asd-0019","category":"Algoritmi e strutture dati","text":"Quanti confronti servono, nel caso peggiore, per trovare il massimo in un array di n elementi?","options":["n − 1","n²","log n","n/2"],"explanation":"Si tiene il massimo provvisorio e lo si confronta con gli altri n − 1 elementi: n − 1 confronti.","why":[null,"Non serve confrontare ogni coppia: basta un confronto per elemento.","log n basta per cercare in un array ordinato, non per trovare il massimo di uno qualunque.","Ogni elemento va guardato almeno una volta: la metà non basta."]},
  {"questionId":"asd-0020","category":"Algoritmi e strutture dati","text":"Cosa contiene un nodo di una lista concatenata semplice?","options":["Un valore e un riferimento al nodo successivo","Solo un valore","Un valore e i riferimenti al precedente e al successivo","Un valore e il suo indice"],"explanation":"Ogni nodo di una lista semplice contiene il dato e il riferimento (puntatore) al nodo successivo.","why":[null,"Senza il riferimento al successivo i nodi non sarebbero collegati.","Il riferimento anche al precedente c'è nelle liste doppie, non in quelle semplici.","Le liste non hanno indici: si scorre da un nodo al successivo."]},
  {"questionId":"asd-0026","category":"Algoritmi e strutture dati","text":"Qual è la complessità per accedere al primo elemento di una lista concatenata?","options":["O(1)","O(n)","O(log n)","O(n²)"],"explanation":"La lista ha sempre il riferimento alla testa: il primo elemento si raggiunge subito, O(1).","why":[null,"O(n) è il costo per arrivare a un elemento qualunque, non al primo.","Non c'è niente da dimezzare: il primo è già raggiungibile.","Basta un passo, non n²."]},
  {"questionId":"asd-0001","category":"Algoritmi e strutture dati","text":"Quale struttura dati segue la regola LIFO (Last In, First Out)?","options":["Pila (stack)","Coda (queue)","Albero binario","Tabella hash"],"explanation":"La pila è LIFO: l'ultimo elemento inserito è il primo a uscire, come una pila di piatti.","why":[null,"La coda è FIFO: esce per primo il primo inserito.","Un albero binario non ha una regola fissa di uscita.","Una tabella hash accede per chiave, non per ordine di inserimento."]},
  {"questionId":"asd-0030","category":"Algoritmi e strutture dati","text":"Cosa caratterizza un algoritmo di ordinamento stabile?","options":["Mantiene l'ordine relativo degli elementi con chiavi uguali","Ha sempre complessità O(n log n)","Ordina senza memoria aggiuntiva","Non usa la ricorsione"],"explanation":"Un ordinamento è stabile se elementi con chiavi uguali restano nell'ordine in cui erano.","why":[null,"La stabilità non riguarda la complessità: insertion sort è stabile e O(n²).","Ordinare senza memoria aggiuntiva si dice «in loco» (in place).","La ricorsione non c'entra: merge sort è ricorsivo e stabile."]},
  {"questionId":"asd-0005","category":"Algoritmi e strutture dati","text":"Quale condizione serve per applicare la ricerca binaria su un array?","options":["L'array deve essere ordinato","L'array non deve avere duplicati","La lunghezza deve essere una potenza di 2","Gli elementi devono essere numeri"],"explanation":"La ricerca binaria decide se andare a destra o a sinistra confrontando con l'elemento centrale: funziona solo se l'array è ordinato.","why":[null,"I duplicati non impediscono la ricerca binaria.","La lunghezza può essere qualunque: si prende il centro arrotondato.","Basta che gli elementi si possano confrontare e ordinare (anche stringhe)."]},
  {"questionId":"asd-0035","category":"Algoritmi e strutture dati","text":"In un max-heap, dove si trova l'elemento più grande?","options":["Nella radice","In una foglia","Nell'ultimo nodo dell'array","Nel figlio sinistro della radice"],"explanation":"In un max-heap ogni padre è maggiore o uguale ai figli: il massimo è nella radice.","why":[null,"Nelle foglie stanno gli elementi più piccoli, non il massimo.","L'ultimo nodo dell'array è una foglia.","Il figlio sinistro è minore o uguale alla radice."]},
  {"questionId":"asd-0034","category":"Algoritmi e strutture dati","text":"Qual è la complessità dell'insertion sort su un array già ordinato?","options":["O(n)","O(n²)","O(log n)","O(n log n)"],"explanation":"Su un array ordinato l'insertion sort fa un solo confronto per elemento, senza spostamenti: O(n).","why":[null,"O(n²) è il caso peggiore (array al contrario), non quello già ordinato.","Ogni elemento va comunque guardato: almeno O(n).","Non divide l'array: fa un passo per elemento."]},
  {"questionId":"asd-0011","category":"Algoritmi e strutture dati","text":"Qual è l'altezza minima di un albero binario con n nodi?","options":["Θ(log n)","Θ(n)","Θ(1)","Θ(n log n)"],"explanation":"L'altezza è minima quando l'albero è il più pieno possibile: ogni livello raddoppia i nodi, quindi altezza circa log₂ n.","why":[null,"Θ(n) è l'altezza massima, con l'albero ridotto a una catena.","Con n che cresce cresce anche l'altezza: non può restare costante.","L'altezza non può superare n − 1."]},
  {"questionId":"asd-0039","category":"Algoritmi e strutture dati","text":"Qual è la complessità della ricerca in un albero AVL con n nodi?","options":["O(log n)","O(n)","O(1)","O(n log n)"],"explanation":"Un AVL resta bilanciato dopo ogni inserimento, quindi la sua altezza è O(log n) e la ricerca costa O(log n).","why":[null,"O(n) è il caso peggiore di un BST non bilanciato; l'AVL lo evita.","Bisogna scendere lungo l'albero: non basta un passo.","La ricerca segue un solo cammino: non n log n."]},
  {"questionId":"asd-0043","category":"Algoritmi e strutture dati","text":"Qual è il limite inferiore, nel caso peggiore, per gli ordinamenti basati su confronti?","options":["Ω(n·log n)","Ω(n)","Ω(n²)","Ω(log n)"],"explanation":"Ogni ordinamento basato su confronti deve distinguere n! permutazioni: servono almeno log(n!) ≈ n·log n confronti.","why":[null,"Ω(n) è il minimo per leggere gli elementi, ma con i soli confronti non basta.","Ω(n²) è troppo: merge sort ordina in O(n log n).","Ogni elemento va almeno letto: non basta log n."]},
  {"questionId":"asd-0014","category":"Algoritmi e strutture dati","text":"In quale caso l'algoritmo di Dijkstra può dare risultati sbagliati?","options":["Con archi di peso negativo","Con grafi che contengono cicli","Con grafi non orientati","Con archi di peso zero"],"explanation":"Dijkstra considera definitiva la distanza di un nodo appena lo estrae: un arco negativo trovato dopo potrebbe accorciarla.","why":[null,"Dijkstra funziona con i cicli, purché i pesi non siano negativi.","Funziona anche sui grafi non orientati.","I pesi zero non sono negativi: vanno bene."]},
  {"questionId":"db-0019","category":"Basi di dati","text":"Quale comando SQL modifica righe già presenti in una tabella?","options":["UPDATE","ALTER","MODIFY","CHANGE"],"explanation":"UPDATE tabella SET colonna = valore WHERE … cambia i valori delle righe esistenti.","why":[null,"ALTER modifica la struttura della tabella (colonne, vincoli), non i dati.","MODIFY si usa dentro ALTER TABLE in alcuni DBMS, non per cambiare righe.","CHANGE non è un comando SQL per modificare righe."]},
  {"questionId":"db-0020","category":"Basi di dati","text":"Quale clausola SQL ordina il risultato di una query?","options":["ORDER BY","GROUP BY","SORT BY","ARRANGE"],"explanation":"ORDER BY colonna ordina il risultato (ASC crescente, il default, o DESC decrescente).","why":[null,"GROUP BY raggruppa le righe, non le ordina.","SORT BY non fa parte dello standard SQL.","ARRANGE non è una clausola SQL."]},
  {"questionId":"db-0026","category":"Basi di dati","text":"In SQL standard, quale parola chiave elimina le righe duplicate dal risultato?","options":["DISTINCT","UNIQUE","GROUP","DIFFERENT"],"explanation":"SELECT DISTINCT colonna restituisce ogni valore una volta sola.","why":[null,"UNIQUE è un vincolo sulla tabella, non una parola chiave della SELECT standard.","GROUP BY raggruppa per calcolare aggregati, non è la parola chiave per i duplicati.","DIFFERENT non è una parola chiave SQL."]},
  {"questionId":"db-0001","category":"Basi di dati","text":"Quale comando SQL si usa per leggere dati da una tabella?","options":["SELECT","GET","READ","FETCH"],"explanation":"SELECT legge i dati: SELECT colonne FROM tabella.","why":[null,"GET non è un comando SQL.","READ non è un comando SQL.","FETCH si usa con i cursori o per limitare le righe, non per leggere da una tabella."]},
  {"questionId":"db-0030","category":"Basi di dati","text":"Nel modello Entità-Relazione, cosa rappresenta un rombo?","options":["Un'associazione (relazione)","Un'entità","Un attributo","Una chiave"],"explanation":"Nel diagramma ER il rombo è un'associazione (relazione) tra entità.","why":[null,"Le entità si disegnano con i rettangoli.","Gli attributi si disegnano con piccoli cerchi o ovali.","La chiave si indica con un cerchio pieno o sottolineando l'attributo."]},
  {"questionId":"db-0005","category":"Basi di dati","text":"Cos'è una chiave esterna?","options":["Un attributo che fa riferimento alla chiave primaria di un'altra tabella","Un attributo che identifica ogni riga in modo univoco","Una chiave cifrata","Un attributo che non può mai essere NULL"],"explanation":"Una chiave esterna contiene valori della chiave primaria di un'altra tabella: collega le tabelle (integrità referenziale).","why":[null,"Identificare ogni riga in modo univoco è il compito della chiave primaria.","\"Esterna\" vuol dire che rimanda a un'altra tabella, non che è cifrata.","Una chiave esterna può essere NULL, se non si collega a nessuna riga."]},
  {"questionId":"db-0035","category":"Basi di dati","text":"In SQL standard, quale comando rende definitive le modifiche di una transazione?","options":["COMMIT","ROLLBACK","SAVE","END"],"explanation":"COMMIT conferma la transazione: le modifiche diventano permanenti e visibili agli altri.","why":[null,"ROLLBACK annulla le modifiche, il contrario.","SAVE non è il comando standard (esiste SAVEPOINT, che crea un punto intermedio).","END non è il comando dello standard SQL per confermare."]},
  {"questionId":"db-0034","category":"Basi di dati","text":"In un diagramma ER, cosa indica la cardinalità (1,N) di un'entità in un'associazione?","options":["Partecipa almeno una volta e al massimo molte volte","Partecipa esattamente una volta","Partecipa al massimo una volta","Può non partecipare mai"],"explanation":"(1,N): ogni istanza dell'entità partecipa almeno una volta (minimo 1) e al massimo molte volte (N).","why":[null,"Esattamente una volta è (1,1).","Al massimo una volta è (0,1).","Può non partecipare se il minimo è 0, come in (0,N)."]},
  {"questionId":"db-0039","category":"Basi di dati","text":"Cosa restituisce SELECT AVG(voto) se alcuni voti sono NULL?","options":["La media dei soli valori non NULL","NULL","La media contando i NULL come 0","Un errore"],"explanation":"Le funzioni di aggregazione ignorano i NULL: AVG fa la media dei soli valori presenti.","why":[null,"AVG dà NULL solo se tutti i valori sono NULL.","I NULL non valgono 0: vengono saltati.","La query è valida: i NULL sono gestiti."]},
  {"questionId":"db-0011","category":"Basi di dati","text":"In SQL, quale valore di verità ha il confronto NULL = NULL?","options":["UNKNOWN","TRUE","FALSE","Dà errore"],"explanation":"In SQL NULL vuol dire valore sconosciuto: confrontarlo con qualcosa dà UNKNOWN. Per controllarlo si usa IS NULL.","why":[null,"Due valori sconosciuti non si possono dire uguali.","Non si possono nemmeno dire diversi: il risultato è sconosciuto.","Il confronto è valido: dà UNKNOWN, non un errore."]},
  {"questionId":"db-0043","category":"Basi di dati","text":"Cosa garantisce il protocollo di locking a due fasi (2PL)?","options":["La serializzabilità delle transazioni","L'assenza di deadlock","Che non servano lock in lettura","Che ogni transazione termini con COMMIT"],"explanation":"Con il 2PL una transazione prima acquisisce tutti i lock e poi li rilascia: le esecuzioni sono serializzabili.","why":[null,"Il 2PL non evita i deadlock: due transazioni possono aspettarsi a vicenda.","Il 2PL usa lock anche in lettura (condivisi).","Una transazione può comunque fallire e fare ROLLBACK."]},
  {"questionId":"db-0014","category":"Basi di dati","text":"Cosa elimina la terza forma normale (3NF)?","options":["Le dipendenze transitive dalla chiave","Le dipendenze parziali","Gli attributi non atomici","Le dipendenze multivalore"],"explanation":"La 3NF elimina le dipendenze transitive: un attributo non chiave non deve dipendere da un altro attributo non chiave.","why":[null,"Le dipendenze parziali le elimina la 2NF, che viene prima.","Gli attributi non atomici li elimina la 1NF.","Le dipendenze multivalore le elimina la 4NF."]},
  {"questionId":"net-0019","category":"Reti di calcolatori","text":"Quale protocollo si usa per inviare la posta elettronica?","options":["SMTP","POP3","FTP","DNS"],"explanation":"SMTP (Simple Mail Transfer Protocol) invia la posta, dal client al server e tra server.","why":[null,"POP3 serve a scaricare la posta dal server, non a inviarla.","FTP trasferisce file, non posta.","DNS traduce i nomi in indirizzi IP."]},
  {"questionId":"net-0020","category":"Reti di calcolatori","text":"Qual è la porta TCP predefinita di HTTP?","options":["80","443","21","25"],"explanation":"La porta predefinita di HTTP è la 80.","why":[null,"443 è la porta di HTTPS.","21 è la porta di FTP (comandi).","25 è la porta di SMTP."]},
  {"questionId":"net-0026","category":"Reti di calcolatori","text":"Quale protocollo permette a un client di scaricare la posta dal server?","options":["POP3","SMTP","SNMP","DHCP"],"explanation":"POP3 (Post Office Protocol 3) scarica la posta dal server al client.","why":[null,"SMTP serve a inviare la posta, non a scaricarla.","SNMP serve a gestire e controllare i dispositivi di rete.","DHCP assegna gli indirizzi IP."]},
  {"questionId":"net-0001","category":"Reti di calcolatori","text":"Cosa significa la sigla \"HTTP\"?","options":["HyperText Transfer Protocol","High Transfer Text Protocol","Hyperlink Text Transport Program","Host Transfer Type Protocol"],"explanation":"HTTP = HyperText Transfer Protocol: il protocollo per trasferire le pagine web (ipertesti).","why":[null,"Le parole sono mescolate: HyperText Transfer Protocol.","HTTP è un protocollo, non un programma: HyperText Transfer Protocol.","Host non c'entra: HyperText Transfer Protocol."]},
  {"questionId":"net-0030","category":"Reti di calcolatori","text":"Qual è l'indirizzo di loopback in IPv4?","options":["127.0.0.1","192.168.1.1","255.255.255.255","0.0.0.0"],"explanation":"127.0.0.1 è il loopback: indica il computer stesso (localhost).","why":[null,"192.168.1.1 è un indirizzo privato, spesso usato dai router di casa.","255.255.255.255 è l'indirizzo di broadcast limitato.","0.0.0.0 vuol dire \"nessun indirizzo\" o \"tutti gli indirizzi\", non il loopback."]},
  {"questionId":"net-0005","category":"Reti di calcolatori","text":"Quanti livelli ha il modello ISO/OSI?","options":["7","4","5","6"],"explanation":"Il modello ISO/OSI ha 7 livelli: fisico, collegamento, rete, trasporto, sessione, presentazione, applicazione.","why":[null,"4 livelli è il modello TCP/IP.","5 livelli è il modello ibrido dei libri di testo (TCP/IP col livello fisico separato).","I livelli dell'OSI sono 7."]},
  {"questionId":"net-0035","category":"Reti di calcolatori","text":"Cosa indica il campo TTL di un pacchetto IP?","options":["Quanti router può ancora attraversare prima di essere scartato","Il tempo di vita della connessione TCP","La porta di destinazione","Il controllo degli errori"],"explanation":"Il TTL scende di 1 a ogni router: a 0 il pacchetto viene scartato. Così un pacchetto non gira per sempre.","why":[null,"Il TTL è nell'intestazione IP e riguarda il pacchetto, non la connessione TCP.","La porta di destinazione è nell'intestazione TCP o UDP.","Il controllo degli errori è il campo checksum."]},
  {"questionId":"net-0034","category":"Reti di calcolatori","text":"A cosa serve il NAT?","options":["A tradurre indirizzi privati in indirizzi pubblici","A tradurre nomi di dominio in indirizzi IP","Ad assegnare gli indirizzi IP agli host","A cifrare il traffico"],"explanation":"Il NAT traduce gli indirizzi privati della rete locale in un indirizzo pubblico per uscire su Internet.","why":[null,"Tradurre i nomi in indirizzi IP è il compito del DNS.","Assegnare gli indirizzi è il compito del DHCP.","Il NAT cambia gli indirizzi, non cifra il traffico."]},
  {"questionId":"net-0011","category":"Reti di calcolatori","text":"Quanti indirizzi utilizzabili dagli host ha una sottorete /24?","options":["254","256","255","24"],"explanation":"/24 lascia 8 bit agli host: 2⁸ = 256 indirizzi, meno rete e broadcast = 254.","why":[null,"256 sono tutti gli indirizzi: vanno tolti quello di rete e quello di broadcast.","Va tolto anche l'indirizzo di rete, non solo il broadcast.","24 sono i bit della parte di rete."]},
  {"questionId":"net-0039","category":"Reti di calcolatori","text":"Qual è l'indirizzo di broadcast della rete 192.168.1.0/24?","options":["192.168.1.255","192.168.1.0","255.255.255.0","192.168.1.1"],"explanation":"Il broadcast ha tutti i bit degli host a 1: in 192.168.1.0/24 è 192.168.1.255.","why":[null,"192.168.1.0 è l'indirizzo della rete (bit degli host a 0).","255.255.255.0 è la maschera /24, non un indirizzo.","192.168.1.1 è il primo indirizzo utilizzabile, spesso il router."]},
  {"questionId":"net-0043","category":"Reti di calcolatori","text":"Quale campo dell'intestazione TCP permette di riordinare i segmenti ricevuti?","options":["Numero di sequenza","Porta di destinazione","Checksum","Finestra di ricezione"],"explanation":"Il numero di sequenza dice la posizione dei byte nel flusso: così il ricevitore rimette i segmenti in ordine.","why":[null,"La porta di destinazione indica l'applicazione, non l'ordine.","Il checksum controlla gli errori.","La finestra di ricezione serve al controllo di flusso."]},
  {"questionId":"net-0014","category":"Reti di calcolatori","text":"Che tipo di indirizzo è 192.168.1.10?","options":["Privato","Pubblico","Di loopback","Multicast"],"explanation":"192.168.0.0/16 è uno dei blocchi privati (con 10.0.0.0/8 e 172.16.0.0/12): non va su Internet senza NAT.","why":[null,"Gli indirizzi 192.168.x.x sono riservati alle reti private, quindi non sono pubblici.","Il loopback è 127.0.0.0/8.","Il multicast è 224.0.0.0–239.255.255.255."]},
  {"questionId":"os-0019","category":"Sistemi operativi","text":"Cosa fa il comando Linux mkdir?","options":["Crea una cartella","Elimina una cartella","Elenca i file","Sposta un file"],"explanation":"mkdir (make directory) crea una nuova cartella.","why":[null,"Una cartella vuota si elimina con rmdir (o rm -r).","I file si elencano con ls.","I file si spostano con mv."]},
  {"questionId":"os-0020","category":"Sistemi operativi","text":"Quale comando Linux copia un file?","options":["cp","mv","rm","cat"],"explanation":"cp (copy) copia un file: cp origine destinazione.","why":[null,"mv sposta o rinomina: l'originale non resta.","rm elimina i file.","cat stampa il contenuto di un file."]},
  {"questionId":"os-0026","category":"Sistemi operativi","text":"In che stato è un processo pronto per l'esecuzione che aspetta solo la CPU?","options":["Pronto (ready)","In esecuzione (running)","Bloccato (waiting)","Terminato"],"explanation":"Pronto (ready): il processo ha tutto per andare avanti e aspetta solo che lo scheduler gli dia la CPU.","why":[null,"In esecuzione il processo ha già la CPU.","Bloccato vuol dire che aspetta un evento (es. I/O), non la CPU.","Un processo terminato non verrà più eseguito."]},
  {"questionId":"os-0001","category":"Sistemi operativi","text":"Quale di questi è un sistema operativo?","options":["Linux","Python","Firefox","MySQL"],"explanation":"Linux è un sistema operativo.","why":[null,"Python è un linguaggio di programmazione.","Firefox è un browser, cioè un'applicazione.","MySQL è un sistema per gestire basi di dati (DBMS)."]},
  {"questionId":"os-0030","category":"Sistemi operativi","text":"Cosa fa una chiamata di sistema (system call)?","options":["Chiede un servizio al kernel","Chiama una funzione di una libreria utente","Avvia il BIOS","Spegne il computer"],"explanation":"Una system call passa in modo kernel per chiedere un servizio al sistema, es. read, write, fork.","why":[null,"Una funzione di libreria resta in modo utente (anche se a volte usa una system call).","Il BIOS lavora solo all'avvio della macchina.","Spegnere è solo uno dei tanti servizi: una system call in generale chiede un servizio al kernel."]},
  {"questionId":"os-0005","category":"Sistemi operativi","text":"Come sceglie il prossimo processo lo scheduling FCFS?","options":["In ordine di arrivo","Il più breve per primo","A turno, con un quanto di tempo","Per priorità"],"explanation":"FCFS (First Come, First Served) esegue i processi in ordine di arrivo, come una coda.","why":[null,"Il più breve per primo è SJF.","A turno con un quanto è il Round Robin.","Per priorità è lo scheduling a priorità."]},
  {"questionId":"os-0035","category":"Sistemi operativi","text":"Cosa fa la chiamata di sistema exec in Unix?","options":["Sostituisce il programma del processo con un altro","Crea un processo figlio","Termina il processo","Attende la fine di un figlio"],"explanation":"exec carica un nuovo programma nel processo: stesso PID, codice e dati nuovi.","why":[null,"Il processo figlio lo crea fork().","Il processo termina con exit().","La fine di un figlio si aspetta con wait()."]},
  {"questionId":"os-0034","category":"Sistemi operativi","text":"Cos'è un'interruzione (interrupt)?","options":["Un segnale che sospende l'esecuzione per gestire un evento","Un errore che termina il sistema","Un comando della shell","Un'istruzione di salto del programma"],"explanation":"Un interrupt è un segnale (es. dal disco o dal timer) che sospende il programma per eseguire il gestore dell'evento.","why":[null,"Dopo la gestione l'esecuzione riprende: il sistema non termina.","Gli interrupt arrivano dall'hardware o dal processore, non dalla shell.","Un salto lo decide il programma; l'interrupt arriva da fuori, in qualunque momento."]},
  {"questionId":"os-0011","category":"Sistemi operativi","text":"Quale di queste NON è una delle condizioni necessarie per il deadlock?","options":["Possibilità di prelazione delle risorse","Mutua esclusione","Possesso e attesa","Attesa circolare"],"explanation":"Le 4 condizioni sono: mutua esclusione, possesso e attesa, nessuna prelazione, attesa circolare. La prelazione possibile lo evita.","why":[null,"La mutua esclusione è una delle 4 condizioni.","Possesso e attesa è una delle 4 condizioni.","L'attesa circolare è una delle 4 condizioni."]},
  {"questionId":"os-0039","category":"Sistemi operativi","text":"Che cos'è il thrashing?","options":["Il sistema passa più tempo a gestire page fault che a eseguire i processi","Un processo che non ottiene mai la CPU","La frammentazione del disco","Il surriscaldamento della CPU"],"explanation":"Thrashing: troppi page fault, il sistema passa il tempo a spostare pagine tra RAM e disco e i processi quasi non avanzano.","why":[null,"Un processo che non ottiene mai la CPU è in starvation.","La frammentazione del disco è un altro problema.","Il thrashing riguarda la memoria, non la temperatura."]},
  {"questionId":"os-0043","category":"Sistemi operativi","text":"Con indirizzi logici a 32 bit e pagine da 4 KB, quanti bit formano l'offset nella pagina?","options":["12","20","4","32"],"explanation":"4 KB = 4096 = 2¹² byte: servono 12 bit per indicare un byte dentro la pagina.","why":[null,"20 sono i bit del numero di pagina (32 − 12).","4 sono i KB della pagina, non i bit dell'offset.","32 sono i bit di tutto l'indirizzo."]},
  {"questionId":"os-0014","category":"Sistemi operativi","text":"Con quale algoritmo di sostituzione delle pagine si può verificare l'anomalia di Belady?","options":["FIFO","LRU","OPT","Con nessun algoritmo"],"explanation":"Con FIFO, dare più frame può aumentare i page fault: è l'anomalia di Belady.","why":[null,"LRU è un algoritmo a pila: con più frame i page fault non aumentano mai.","OPT è un algoritmo a pila: non ha l'anomalia di Belady.","Con FIFO l'anomalia si verifica."]},
  {"questionId":"arch-0019","category":"Calcolatori elettronici","text":"Quale porta logica inverte il suo ingresso?","options":["NOT","AND","OR","XOR"],"explanation":"La porta NOT inverte l'ingresso: 0 diventa 1 e 1 diventa 0.","why":[null,"AND dà 1 solo se tutti gli ingressi sono 1.","OR dà 1 se almeno un ingresso è 1.","XOR dà 1 se gli ingressi sono diversi."]},
  {"questionId":"arch-0020","category":"Calcolatori elettronici","text":"Come si scrive 13 in binario?","options":["1101","1011","1110","1100"],"explanation":"13 = 8 + 4 + 1, quindi in binario è 1101.","why":[null,"1011 vale 8 + 2 + 1 = 11.","1110 vale 8 + 4 + 2 = 14.","1100 vale 8 + 4 = 12."]},
  {"questionId":"arch-0026","category":"Calcolatori elettronici","text":"Quale porta logica dà 1 solo se i due ingressi sono diversi?","options":["XOR","OR","AND","NAND"],"explanation":"XOR (OR esclusivo) dà 1 solo se i due ingressi sono diversi.","why":[null,"OR dà 1 anche se gli ingressi sono entrambi 1.","AND dà 1 solo se sono entrambi 1.","NAND dà 1 anche con entrambi gli ingressi a 0."]},
  {"questionId":"arch-0001","category":"Calcolatori elettronici","text":"Cosa significa la sigla \"CPU\"?","options":["Central Processing Unit","Computer Personal Unit","Central Program Utility","Control Power Unit"],"explanation":"CPU = Central Processing Unit: l'unità centrale che esegue le istruzioni dei programmi.","why":[null,"Non c'entra il personal computer: Central Processing Unit.","La sigla è Central Processing Unit: Processing, non Program.","La sigla è Central Processing Unit: non riguarda l'alimentazione."]},
  {"questionId":"arch-0030","category":"Calcolatori elettronici","text":"Cosa misura la frequenza di clock di una CPU?","options":["Il numero di cicli al secondo","Il numero di core","La dimensione della cache","Il numero di istruzioni completate per ciclo"],"explanation":"La frequenza di clock dice quanti cicli al secondo fa la CPU (es. 3 GHz = 3 miliardi di cicli al secondo).","why":[null,"Il numero di core è un'altra caratteristica.","La cache si misura in byte, non in hertz.","Le istruzioni per ciclo sono l'IPC, che non dipende dal clock."]},
  {"questionId":"arch-0005","category":"Calcolatori elettronici","text":"Quanto vale il numero esadecimale FF in decimale?","options":["255","256","15","1515"],"explanation":"FF = 15·16 + 15 = 255, il valore più grande di un byte.","why":[null,"256 è 100 in esadecimale: FF è uno in meno.","15 è una sola cifra F.","FF non si legge come \"15 e 15\" affiancati: va fatto 15·16 + 15."]},
  {"questionId":"arch-0035","category":"Calcolatori elettronici","text":"Come sono di solito le istruzioni di un'architettura RISC?","options":["Poche, semplici e di lunghezza fissa","Molte, complesse e di lunghezza variabile","Operano solo sulla memoria, senza registri","Vengono eseguite senza pipeline"],"explanation":"RISC (Reduced Instruction Set Computer): poche istruzioni semplici, di lunghezza fissa, facili da mettere in pipeline.","why":[null,"Molte istruzioni complesse e di lunghezza variabile è CISC.","RISC usa molto i registri: in memoria si va solo con load e store.","Le istruzioni RISC sono pensate proprio per la pipeline."]},
  {"questionId":"arch-0034","category":"Calcolatori elettronici","text":"Quanto vale l'esadecimale 0x1F in decimale?","options":["31","15","115","32"],"explanation":"0x1F = 1·16 + 15 = 31.","why":[null,"15 è solo la cifra F: manca 1·16.","1F non si legge come \"1 e 15\" affiancati: va fatto 1·16 + 15.","32 è 0x20: 0x1F è uno in meno."]},
  {"questionId":"arch-0011","category":"Calcolatori elettronici","text":"Quale registro contiene l'indirizzo della prossima istruzione da eseguire?","options":["Program Counter","Instruction Register","Stack Pointer","Accumulatore"],"explanation":"Il Program Counter (PC) contiene l'indirizzo della prossima istruzione da eseguire.","why":[null,"L'Instruction Register contiene l'istruzione in esecuzione, non l'indirizzo della prossima.","Lo Stack Pointer punta alla cima dello stack.","L'accumulatore contiene i risultati dei calcoli."]},
  {"questionId":"arch-0039","category":"Calcolatori elettronici","text":"Che differenza c'è tra un circuito combinatorio e uno sequenziale?","options":["L'uscita del sequenziale dipende anche dallo stato memorizzato","Solo il combinatorio usa il clock","Il sequenziale usa solo porte NAND","Nessuna"],"explanation":"L'uscita di un circuito sequenziale dipende dagli ingressi e dallo stato memorizzato; quella di un combinatorio solo dagli ingressi.","why":[null,"È il contrario: il clock serve ai circuiti sequenziali.","Qualunque circuito si può fare con le NAND: non è questa la differenza.","La differenza c'è: il sequenziale ha memoria."]},
  {"questionId":"arch-0043","category":"Calcolatori elettronici","text":"In una cache a indirizzamento diretto con 64 linee, quanti bit dell'indirizzo servono per l'indice?","options":["6","64","8","32"],"explanation":"Con 64 linee l'indice deve scegliere tra 64 = 2⁶ posizioni: servono 6 bit.","why":[null,"64 è il numero di linee: i bit sono log₂ 64 = 6.","8 bit indicherebbero 256 linee.","32 bit è un indirizzo intero."]},
  {"questionId":"arch-0014","category":"Calcolatori elettronici","text":"Come si chiama il conflitto che nasce quando un'istruzione legge un registro non ancora scritto dalla precedente?","options":["Hazard sui dati (RAW)","Hazard strutturale","Hazard di controllo","Cache miss"],"explanation":"RAW (Read After Write): un'istruzione legge un registro che la precedente non ha ancora scritto. È un hazard sui dati.","why":[null,"L'hazard strutturale nasce quando due istruzioni vogliono la stessa risorsa hardware.","L'hazard di controllo nasce dai salti.","Un cache miss riguarda la memoria, non i registri."]},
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
      accuracy: 0, // il tutorial non fa punteggio (come il backend dal 29 dic)
      finalBalance: s.balance,
      endReason: s.endReason ?? null,
      population: { percentile: null, ...popolazione() },
    };
  }
  // % di risposte giuste solo sulle risposte di partita, come il backend dal 29 dic (il tutorial non fa punteggio)
  const inGame = s.answers.filter((a, i) => (a.phase ?? (i < CALIBRATION_TOTAL ? 'calibration' : 'playing')) === 'playing');
  const accuracy = inGame.length ? inGame.filter((a) => a.correct).length / inGame.length : 0;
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

// Materia a rotazione (quella uscita meno volte), poi dentro la materia prima le domande mai viste dal giocatore;
// quelle già viste in una partita precedente (azzeccate o sbagliate) solo quando le altre sono finite. Le sbagliate
// tornano con la ripetizione spaziata qui sotto, non scelte a caso. Mai una domanda già uscita in questa partita
// (finché ce ne sono). Come l'engine e il fallback del backend dal 29 dic.
function nextMockQuestion(answers, player, inAttesa) {
  const done = new Set(answers.map((a) => a.questionId));
  const seen = new Set(player?.seen ?? []);
  const count = (cat) => answers.filter((a) => a.category === cat).length;
  const open = QUESTIONS.filter((q) => !done.has(q.questionId) && !inAttesa.has(q.questionId));
  const pool = open.length ? open : QUESTIONS;
  const min = Math.min(...pool.map((q) => count(q.category)));
  const inCategory = pool.filter((q) => count(q.category) === min);
  const fresh = inCategory.filter((q) => !seen.has(q.questionId));
  const notRight = inCategory.filter((q) => !(player?.right ?? []).includes(q.questionId));
  return pick(fresh.length ? fresh : notRight.length ? notRight : inCategory);
}

// Ripetizione spaziata come l'engine dal 29 dic (engine/climbetter_engine/repetition.py, semplificata): le domande
// sbagliate **non tornano nella stessa partita** ma nella partita successiva dello stesso giocatore. All'inizio della
// partita si prendono le sbagliate e mai azzeccate nelle partite precedenti (prima le più recenti, al massimo 6);
// tornano dopo il tutorial, una ogni ~5 domande (la k-esima tra la 3ª e la 6ª domanda dopo 5·k domande di partita),
// con almeno 2 domande nuove tra due ritorni, una volta sola: se sbagliata di nuovo tornerà nella partita dopo.
const RITORNI_MAX = 6;
const RITORNI_PASSO = 5;
const RITORNI_FINESTRA = [3, 6];
const RITORNI_STACCO = 2;

function ritornoDovuto(s) {
  if (s.phase !== 'playing' || (s.sinceRepeat ?? RITORNI_STACCO) < RITORNI_STACCO) return null;
  const next = s.answers.length; // indice della prossima domanda
  const v = (s.ritorni ?? []).find((r) => r.da !== null && r.da + RITORNI_FINESTRA[0] <= next);
  if (!v) return null;
  const [lo, hi] = RITORNI_FINESTRA.map((k) => v.da + k);
  // probabilità crescente nella finestra, certa all'ultima domanda
  return next >= hi || Math.random() < (next - lo + 1) / (hi - lo + 1) ? v.questionId : null;
}

// Dopo ogni risposta: il ritorno esce dall'attesa; con la prima risposta di partita si aprono le finestre
function ritorniDopoRisposta(s, questionId, index) {
  s.ritorni = (s.ritorni ?? []).filter((r) => r.questionId !== questionId);
  if (s.phase === 'playing') {
    s.ritorni.filter((r) => r.da === null).forEach((r, k) => {
      r.da = index + k * RITORNI_PASSO;
    });
  }
}

export const mockApi = {
  // Come il backend: con playerId continua lo stesso giocatore (404 PLAYER_NOT_FOUND se non c'è), senza ne crea uno
  async createSession({ playerId, nickname } = {}) {
    await delay();
    if (playerId && !players.has(playerId)) fail('PLAYER_NOT_FOUND', 'Giocatore non trovato', 404);
    if (!playerId) {
      playerId = id('player');
      players.set(playerId, { nickname: nickname ?? 'Anonimo', seen: [], right: [], wrong: [] });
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
    // Sbagliate nelle partite precedenti e mai azzeccate (prima le più recenti): tornano in questa partita
    const player = players.get(playerId);
    s.ritorni = (player?.wrong ?? [])
      .filter((q) => !(player.right ?? []).includes(q))
      .reverse()
      .slice(0, RITORNI_MAX)
      .map((questionId) => ({ questionId, da: null }));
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
      const ritorno = ritornoDovuto(s);
      const inAttesa = new Set((s.ritorni ?? []).map((r) => r.questionId));
      const q = (ritorno && QUESTIONS.find((d) => d.questionId === ritorno)) || nextMockQuestion(s.answers, players.get(s.playerId), inAttesa);
      s.sinceRepeat = q.questionId === ritorno ? 0 : (s.sinceRepeat ?? RITORNI_STACCO) + 1;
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
    s.answers.push({ questionId: s.pending.questionId, category: s.pending.category, correct, stake, phase: s.phase });
    // Storico del giocatore (anche il tutorial): le giuste non gli si ripropongono, le sbagliate tornano nella
    // partita dopo (wrong: dalla più vecchia alla più recente)
    const player = players.get(s.playerId);
    if (player) {
      const qid = s.pending.questionId;
      if (correct && !(player.right ??= []).includes(qid)) player.right.push(qid);
      if (!correct) player.wrong = [...(player.wrong ?? []).filter((q) => q !== qid), qid];
      persistPlayers();
    }
    const correctOptionId = s.pending.correctOptionId;
    // Spiegazioni (proposta del 26 dic, campi opzionali): tutte le domande del mock le hanno
    const explanation = s.pending.explanation ?? undefined;
    const chosenWhy = (!correct && s.pending.why?.[optionId]) || undefined;
    // Prima di cambiare fase: le finestre dei ritorni si aprono con la prima risposta di partita
    ritorniDopoRisposta(s, s.pending.questionId, s.answers.length - 1);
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
