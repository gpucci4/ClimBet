const pptxgen = require("pptxgenjs");
const { applyTheme } = require("./apply_theme.js");

const THEME = {
  name: "ClimBetter",
  headFontFace: "Cambria",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "1E1A1B", lt1: "FFFFFF", dk2: "4A1019", lt2: "F3ECEE",
    accent1: "9E1B2E", accent2: "D9A21B", accent3: "2E6B4F", accent4: "33476B",
    accent5: "6E6466", accent6: "7A4EC4", hlink: "9E1B2E", folHlink: "4A1019",
  },
};
const HEX = THEME.colors;

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = "ClimBetter — presentazione finale";
pres.author = "Gruppo ClimBetter (Nitti, Pucci, Senapo)";
const C = pres.SchemeColor;

// ---------- Layout ----------
pres.defineSlideMaster({
  title: "TITOLO_SCURO",
  background: { color: C.text2 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 2.2, w: 6.4, h: 1.4, fontSize: 54, bold: true, color: C.background1, fontFace: "Cambria", valign: "bottom", align: "left", margin: 0 }, text: "" } },
    { placeholder: { options: { name: "body", type: "body", x: 0.6, y: 3.75, w: 6.2, h: 2.4, fontSize: 18, color: C.background2, valign: "top", margin: 0 }, text: "" } },
  ],
});
pres.defineSlideMaster({
  title: "CONTENUTO",
  background: { color: C.background1 },
  margin: [0.5, 0.6, 0.6, 0.6],
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 12.1, h: 0.9, fontSize: 34, bold: true, color: C.text2, fontFace: "Cambria", valign: "middle", align: "left", margin: 0 }, text: "" } },
  ],
  slideNumber: { x: 12.3, y: 7.0, w: 0.6, h: 0.3, fontSize: 11, color: C.accent5, align: "right" },
});

// ---------- helper ----------
let n = 0;
const nome = (s) => `${s}-${++n}`;
const card = (slide, x, y, w, h, fill = C.background2) =>
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill }, line: { color: fill }, objectName: nome("card") });
const cerchio = (slide, x, y, d, fill, testo, size = 20) =>
  slide.addText(testo, { shape: pres.shapes.OVAL, x, y, w: d, h: d, fill: { color: fill }, color: C.background1, fontSize: size, bold: true, align: "center", valign: "middle", margin: 0, isTextBox: true, objectName: nome("cerchio") });
const testo = (slide, t, o) => slide.addText(t, { isTextBox: true, margin: 0, color: C.text1, fontSize: 16, valign: "top", objectName: nome("testo"), ...o });

// =====================================================================
// 1. Titolo
pres.addSection({ title: "Apertura" });
let s = pres.addSlide({ masterName: "TITOLO_SCURO", sectionTitle: "Apertura" });
s.addText("ClimBetter", { placeholder: "title" });
s.addText([
  { text: "Un quiz adattivo che cerca la zona di flow del giocatore", options: { breakLine: true, fontSize: 22, bold: true, color: C.background1 } },
  { text: " ", options: { breakLine: true, fontSize: 10 } },
  { text: "Architettura del Software · Proposta 1: Event-Driven Self-Adaptive Architecture for Gamified ITS", options: { breakLine: true } },
  { text: "Nitti (portavoce) · Pucci · Senapo", options: { breakLine: true } },
  { text: "github.com/gpucci4/ClimBet", options: { color: C.accent2 } },
], { placeholder: "body" });
s.addImage({ path: "04_domanda_puntata.jpg", x: 7.3, y: 0.9, w: 5.6, h: 3.15, objectName: "schermata-domanda", altText: "Schermata del gioco: domanda e puntata" });
s.addImage({ path: "05_fine_partita.jpg", x: 7.3, y: 4.25, w: 4.0, h: 2.25, objectName: "schermata-fine", altText: "Schermata del gioco: fine partita" });
s.addNotes("Presentiamo ClimBetter, un quiz sulle materie del DEI del Politecnico di Bari. Non premia chi risponde a più domande: cerca la sfida giusta per ogni giocatore, ne stima il livello e lo confronta con gli altri. Le immagini sono la grafica del gioco, in pixel art.");

// =====================================================================
// 2. L'idea
pres.addSection({ title: "Idea" });
s = pres.addSlide({ masterName: "CONTENUTO", sectionTitle: "Idea" });
s.addText("Non una classifica: la sfida giusta", { placeholder: "title" });
const idee = [
  ["1", "Zona di flow", "Né troppo facile (noia) né troppo difficile (frustrazione): domande al ~70% di successo atteso, adattate a ogni risposta.", C.accent1],
  ["2", "Livello stimato", "Rating Glicko (Elo con incertezza) del giocatore e delle domande; la partita finisce quando il livello è stabilito.", C.accent4],
  ["3", "Tu e gli altri", "Livello, rating e posizione sul grafico a campana degli altri giocatori, più punti forti e deboli per materia.", C.accent3],
];
idee.forEach(([num, tit, desc, col], i) => {
  const x = 0.6 + i * 4.1;
  card(s, x, 1.6, 3.8, 3.6);
  cerchio(s, x + 0.35, 1.9, 0.8, col, num, 24);
  testo(s, tit, { x: x + 0.35, y: 2.95, w: 3.1, h: 0.5, fontSize: 22, bold: true, color: C.text2, fontFace: "Cambria" });
  testo(s, desc, { x: x + 0.35, y: 3.5, w: 3.1, h: 1.6, fontSize: 15 });
});
card(s, 0.6, 5.55, 12.1, 1.15, C.text2);
testo(s, [
  { text: "Le puntate sono anche un sensore: ", options: { bold: true, color: C.accent2 } },
  { text: "giusta con puntata bassa = insicurezza; sbagliata con puntata alta = misconcezione. Dopo ogni risposta, il \"Perché?\" spiega la risposta giusta e l'errore.", options: { color: C.background1 } },
], { x: 0.9, y: 5.7, w: 11.5, h: 0.85, fontSize: 16, valign: "middle" });
s.addNotes("Tre obiettivi: tenere il giocatore nella zona di flow, stimarne il livello in poche decine di domande e posizionarlo rispetto agli altri, senza classifica. Le fiche puntate non sono solo un elemento di gioco: dicono al sistema quanto il giocatore è sicuro.");

// =====================================================================
// 3. La partita
s = pres.addSlide({ masterName: "CONTENUTO", sectionTitle: "Idea" });
s.addText("Una partita in cinque passi", { placeholder: "title" });
const passi = [
  ["Scelta", "Una delle 8 materie DEI o la modalità finale con tutte"],
  ["Tutorial", "5–8 domande senza timer né fiche: stima del livello iniziale"],
  ["Partita", "1000 fiche, puntate da 100 a tutto il saldo; timer 20–40 s"],
  ["Perché?", "Esito e spiegazione dopo ogni risposta; le sbagliate tornano la volta dopo"],
  ["Fine", "Livello stabilito, fiche finite o uscita: livello, campana, materie"],
];
passi.forEach(([t, d], i) => {
  const x = 0.6 + i * 2.48;
  cerchio(s, x + 0.75, 1.65, 0.8, i === 4 ? C.accent3 : C.accent1, String(i + 1), 24);
  if (i < 4) s.addShape(pres.shapes.LINE, { x: x + 1.65, y: 2.05, w: 1.5, h: 0, line: { color: HEX.accent5, width: 1.5, endArrowType: "triangle" }, objectName: nome("freccia") });
  testo(s, t, { x, y: 2.65, w: 2.3, h: 0.45, fontSize: 20, bold: true, align: "center", color: C.text2, fontFace: "Cambria" });
  testo(s, d, { x: x + 0.05, y: 3.15, w: 2.2, h: 1.3, fontSize: 14, align: "center" });
});
s.addImage({ path: "02_tutorial_domanda.jpg", x: 0.6, y: 4.6, w: 3.9, h: 2.19, objectName: "schermata-tutorial", altText: "Schermata del tutorial" });
card(s, 4.8, 4.6, 7.9, 2.19);
testo(s, [
  { text: "Numeri della banca domande", options: { bold: true, breakLine: true, fontSize: 18, color: C.text2 } },
  { text: "800 domande, 100 per materia, rating da 500 a 2000", options: { bullet: true, breakLine: true } },
  { text: "ogni distrattore ha un tipo di errore e la spiegazione del perché è sbagliato", options: { bullet: true, breakLine: true } },
  { text: "preparate in parte con un assistente AI e ricontrollate dal gruppo", options: { bullet: true } },
], { x: 5.1, y: 4.8, w: 7.4, h: 1.85, fontSize: 15, paraSpaceAfter: 4 });
s.addNotes("Prima si sceglie la modalità. Il tutorial stima il livello di partenza e dura da 5 a 8 domande: lo decide il motore quando l'incertezza è abbastanza bassa. In partita si puntano fiche. Dopo ogni risposta c'è la spiegazione. La partita finisce quando il rating è stabile.");

// =====================================================================
// 4. Architettura
pres.addSection({ title: "Architettura" });
s = pres.addSlide({ masterName: "CONTENUTO", sectionTitle: "Architettura" });
s.addText("Architettura event-driven", { placeholder: "title" });
const box = (x, y, w, h, fill, linea, tit, sub) => {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.1, fill: { color: fill }, line: { color: linea, width: 1.5 }, objectName: nome("servizio") });
  testo(s, [
    { text: tit, options: { bold: true, breakLine: true, fontSize: 16, color: C.text1 } },
    { text: sub, options: { fontSize: 13, color: C.text1 } },
  ], { x: x + 0.1, y: y + 0.05, w: w - 0.2, h: h - 0.1, align: "center", valign: "middle" });
};
const freccia = (x, y, w, h, etichetta, ex, ey, doppia = false) => {
  s.addShape(pres.shapes.LINE, { x, y, w, h, line: { color: HEX.dk1, width: 1.25, endArrowType: "triangle", ...(doppia ? { beginArrowType: "triangle" } : {}) }, objectName: nome("freccia") });
  if (etichetta) testo(s, etichetta, { x: ex, y: ey, w: 1.9, h: 0.3, fontSize: 11, align: "center", color: C.accent5 });
};
box(0.6, 1.6, 2.0, 1.3, "EEF4FF", "3B6FD8", "Frontend", "React + Vite\nnginx :8080");
box(3.3, 1.6, 2.6, 1.3, "EEFAF0", "2E9A4A", "Backend", "Node.js + Fastify\nsessioni, puntate");
box(7.5, 1.6, 2.3, 1.3, "FDEEEE", "C43C3C", "Redis Streams", "eventi di gioco\ne piani");
box(3.3, 4.4, 2.6, 1.3, "FFF8E6", "C98A00", "MongoDB", "players · sessions\nanswers · questions");
box(7.5, 4.4, 2.3, 1.3, "F3EEFC", "7A4EC4", "Engine adattivo", "Python 3.12\nGlicko, flow, tattiche");
s.addShape(pres.shapes.LINE, { x: 2.6, y: 2.25, w: 0.7, h: 0, line: { color: HEX.dk1, width: 1.25, endArrowType: "triangle", beginArrowType: "triangle" }, objectName: nome("freccia") });
testo(s, "REST", { x: 2.6, y: 1.9, w: 0.7, h: 0.3, fontSize: 11, align: "center", color: C.accent5 });
s.addShape(pres.shapes.LINE, { x: 5.9, y: 2.0, w: 1.6, h: 0, line: { color: HEX.dk1, width: 1.25, endArrowType: "triangle" }, objectName: nome("freccia") });
testo(s, "AnswerSubmitted", { x: 5.9, y: 1.65, w: 1.6, h: 0.3, fontSize: 11, align: "center", color: C.accent5 });
s.addShape(pres.shapes.LINE, { x: 5.9, y: 2.55, w: 1.6, h: 0, line: { color: HEX.dk1, width: 1.25, beginArrowType: "triangle" }, objectName: nome("freccia") });
testo(s, "QuestionPlanned", { x: 5.9, y: 2.6, w: 1.6, h: 0.3, fontSize: 11, align: "center", color: C.accent5 });
s.addShape(pres.shapes.LINE, { x: 4.6, y: 2.9, w: 0, h: 1.5, line: { color: HEX.dk1, width: 1.25, endArrowType: "triangle", beginArrowType: "triangle" }, objectName: nome("freccia") });
s.addShape(pres.shapes.LINE, { x: 8.65, y: 2.9, w: 0, h: 1.5, line: { color: HEX.dk1, width: 1.25, endArrowType: "triangle", beginArrowType: "triangle" }, objectName: nome("freccia") });
s.addShape(pres.shapes.LINE, { x: 5.9, y: 5.05, w: 1.6, h: 0, line: { color: HEX.dk1, width: 1.25, endArrowType: "triangle", beginArrowType: "triangle" }, objectName: nome("freccia") });
testo(s, "rating, storico", { x: 5.9, y: 5.15, w: 1.6, h: 0.3, fontSize: 11, align: "center", color: C.accent5 });
// colonna destra
card(s, 10.1, 1.6, 2.6, 4.1);
testo(s, [
  { text: "Perché così", options: { bold: true, breakLine: true, fontSize: 18, color: C.text2 } },
  { text: "backend ed engine non si chiamano mai: solo eventi", options: { bullet: true, breakLine: true } },
  { text: "se l'engine tace 400 ms il gioco continua (fallback)", options: { bullet: true, breakLine: true } },
  { text: "contratti OpenAPI e JSON Schema, validati anche da MongoDB", options: { bullet: true } },
], { x: 10.3, y: 1.8, w: 2.25, h: 3.8, fontSize: 14, paraSpaceAfter: 6 });
testo(s, "Avvio con un solo comando: docker compose up — verificato da un clone pulito e in CI a ogni push.", { x: 0.6, y: 6.1, w: 12.1, h: 0.5, fontSize: 15, italic: true, color: C.text2 });
s.addNotes("Cinque container. Il frontend parla solo col backend via REST. Backend ed engine comunicano solo con eventi su Redis Streams: il backend pubblica AnswerSubmitted, l'engine risponde con QuestionPlanned. MongoDB è la knowledge base. Se l'engine non risponde in 400 millisecondi il backend sceglie da solo: il gioco non si blocca mai. Rispetto al documento abbiamo sostituito RabbitMQ con Redis Streams e Elo con Glicko.");

// =====================================================================
// 5. MAPE-K
s = pres.addSlide({ masterName: "CONTENUTO", sectionTitle: "Architettura" });
s.addText("Il ciclo self-adaptive MAPE-K", { placeholder: "title" });
const fasi = [
  ["M", "Monitor", "AnswerSubmitted: esito, tempo, puntata, saldo", C.accent4],
  ["A", "Analyze", "Glicko + scarto per materia, indice di flow, stato del giocatore", C.accent1],
  ["P", "Plan", "Il bandit sceglie la tattica, la tattica la domanda; fine tutorial e partita", C.accent3],
  ["E", "Execute", "QuestionPlanned applicato dal backend alla domanda successiva", C.accent6],
];
const pos = [[0.6, 1.6], [7.3, 1.6], [7.3, 4.3], [0.6, 4.3]];
fasi.forEach(([l, t, d, col], i) => {
  const [x, y] = pos[i];
  card(s, x, y, 5.4, 2.3);
  cerchio(s, x + 0.3, y + 0.35, 1.0, col, l, 30);
  testo(s, t, { x: x + 1.55, y: y + 0.35, w: 3.6, h: 0.5, fontSize: 22, bold: true, color: C.text2, fontFace: "Cambria" });
  testo(s, d, { x: x + 1.55, y: y + 0.9, w: 3.6, h: 1.2, fontSize: 15 });
});
s.addText("K", { shape: pres.shapes.OVAL, x: 6.1, y: 3.35, w: 1.15, h: 1.15, fill: { color: C.accent2 }, line: { color: HEX.lt1, width: 4 }, color: C.text1, fontSize: 30, bold: true, align: "center", valign: "middle", margin: 0, isTextBox: true, objectName: "knowledge" });
s.addNotes("Il giocatore è l'ambiente da monitorare. Monitor: l'evento della risposta. Analyze: rating Glicko, flow e stato del giocatore. Plan: un bandit sceglie la tattica e la tattica sceglie la domanda; qui si decide anche quando finisce il tutorial e quando il livello è stabilito. Execute: il backend applica il piano. La knowledge è MongoDB, con lo storico delle risposte.");

// =====================================================================
// 6. Motore adattivo
pres.addSection({ title: "Motore adattivo" });
s = pres.addSlide({ masterName: "CONTENUTO", sectionTitle: "Motore adattivo" });
s.addText("Stati del giocatore e tattiche", { placeholder: "title" });
testo(s, "State: successo atteso per stato", { x: 0.6, y: 1.5, w: 5.8, h: 0.4, fontSize: 18, bold: true, color: C.text2 });
const stati = [["Calibrazione", 50], ["Flow", 70], ["Noia", 55], ["Frustrazione", 80], ["Disattenzione", 70]];
stati.forEach(([st, p], i) => {
  const y = 2.05 + i * 0.78;
  testo(s, st, { x: 0.6, y, w: 1.9, h: 0.55, fontSize: 15, bold: true, valign: "middle" });
  s.addShape(pres.shapes.RECTANGLE, { x: 2.55, y: y + 0.1, w: 3.5, h: 0.35, fill: { color: C.background2 }, line: { color: HEX.lt2 }, objectName: nome("barra-fondo") });
  s.addShape(pres.shapes.RECTANGLE, { x: 2.55, y: y + 0.1, w: 3.5 * p / 100, h: 0.35, fill: { color: st === "Flow" ? C.accent3 : C.accent1 }, line: { color: st === "Flow" ? HEX.accent3 : HEX.accent1 }, objectName: nome("barra") });
  testo(s, `${p}%`, { x: 6.1, y, w: 0.6, h: 0.55, fontSize: 14, valign: "middle", color: C.accent5 });
});
card(s, 7.0, 1.5, 5.7, 4.6);
testo(s, "Strategy + bandit (Thompson)", { x: 7.3, y: 1.7, w: 5.2, h: 0.4, fontSize: 18, bold: true, color: C.text2 });
testo(s, [
  { text: "Pressione sulla materia — ", options: { bold: true } }, { text: "la più debole esce più spesso", options: { breakLine: true } },
  { text: "Punto debole — ", options: { bold: true } }, { text: "alla difficoltà delle domande sbagliate", options: { breakLine: true } },
  { text: "Domande incrociate — ", options: { bold: true } }, { text: "collegano più materie", options: { breakLine: true } },
  { text: "Ripetizione spaziata — ", options: { bold: true } }, { text: "le sbagliate tornano la partita dopo", options: { breakLine: true } },
  { text: "Domanda di prova — ", options: { bold: true } }, { text: "ogni 4–5, più difficile (35%)", options: {} },
], { x: 7.3, y: 2.25, w: 5.2, h: 2.75, fontSize: 14, paraSpaceAfter: 4 });
testo(s, "Ricompensa del bandit: 1 se dopo la risposta il giocatore è in Flow, non se risponde giusto (renderebbe il gioco sempre più facile).", { x: 7.3, y: 5.1, w: 5.2, h: 0.9, fontSize: 13, italic: true, color: C.text2 });
testo(s, "Fine partita: ultime 8 stime del rating in una fascia di 80 punti, almeno 15 domande e 4 per materia; con una materia sola 10–25 domande.", { x: 0.6, y: 6.15, w: 12.1, h: 0.6, fontSize: 15, color: C.text2 });
s.addNotes("Il motore riconosce cinque stati dai segnali di correttezza, tempo e puntata: per esempio quattro risposte giuste e velocissime di fila indicano noia, e la difficoltà sale. Ogni stato fissa il successo atteso delle domande. Le tattiche sono classi intercambiabili; quando più di una è applicabile, un bandit con Thompson sampling sceglie, e viene premiato se il giocatore resta in flow.");

// =====================================================================
// 7. Design pattern
s = pres.addSlide({ masterName: "CONTENUTO", sectionTitle: "Motore adattivo" });
s.addText("Design pattern nel codice", { placeholder: "title" });
const pattern = [
  ["Observer", "Bus degli eventi: ogni fase riceve i tipi a cui è iscritta"],
  ["Template Method", "Ciclo fisso: duplicati → osserva → decidi → salva → pubblica"],
  ["Strategy", "Una classe per tattica; aggiungerne una non tocca il resto"],
  ["State", "Cinque stati decidono difficoltà, tattiche e transizioni"],
  ["Adapter", "Glicko ed Elo dietro la stessa interfaccia"],
  ["Factory Method", "Domanda standard o incrociata, con le materie da aggiornare"],
  ["Repository", "Accesso a MongoDB in un posto; in memoria per test e simulatore"],
  ["Idempotent Receiver", "Un evento riconsegnato non conta due volte nel rating"],
];
pattern.forEach(([t, d], i) => {
  const col = i % 4, riga = Math.floor(i / 4);
  const x = 0.6 + col * 3.07, y = 1.6 + riga * 2.55;
  card(s, x, y, 2.85, 2.3);
  testo(s, t, { x: x + 0.25, y: y + 0.2, w: 2.4, h: 0.75, fontSize: 18, valign: "top", bold: true, color: i < 4 ? C.accent1 : C.accent4, fontFace: "Cambria" });
  testo(s, d, { x: x + 0.25, y: y + 1.0, w: 2.4, h: 1.2, fontSize: 14 });
});
s.addNotes("I pattern previsti nel documento di design sono tutti nel codice dell'engine. Il Template Method garantisce anche un ordine importante: il rating viene salvato prima di pubblicare il piano, perché il backend usa l'arrivo del piano per chiudere la partita col rating giusto. L'Idempotent Receiver protegge dalle riconsegne di Redis.");

// =====================================================================
// 8. Validazione
pres.addSection({ title: "Validazione" });
s = pres.addSlide({ masterName: "CONTENUTO", sectionTitle: "Validazione" });
s.addText("Validazione", { placeholder: "title" });
const stat = [["303", "test automatici in CI\n(59 backend · 145 engine · 99 frontend)"], ["~37", "domande per stabilire il livello\n(mediana nel simulatore)"], ["70–134", "punti di errore medio del rating\n(una fascia di livello = 200)"]];
stat.forEach(([v, l], i) => {
  const y = 1.55 + i * 1.75;
  testo(s, v, { x: 0.6, y, w: 4.2, h: 0.85, fontSize: 48, bold: true, color: C.accent1, fontFace: "Cambria" });
  testo(s, l, { x: 0.6, y: y + 0.85, w: 4.2, h: 0.75, fontSize: 14, color: C.accent5 });
});
s.addChart([
  { type: pres.charts.BAR, data: [{ name: "Risposte giuste in partita", labels: ["Esperto", "Distratto", "Troppo sicuro", "Debole in Fisica"], values: [74, 60, 58, 64] }], options: { chartColors: [HEX.accent1], barGapWidthPct: 60 } },
], {
  x: 5.2, y: 1.5, w: 7.5, h: 4.6, objectName: "grafico-simulatore",
  showTitle: true, title: "Simulatore: % di risposte giuste in partita (bersaglio 70%, 200 partite per profilo)", titleFontSize: 14, titleColor: HEX.dk2, titleFontFace: "+mn-lt",
  showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 12, dataLabelColor: HEX.dk1, dataLabelFontFace: "+mn-lt",
  valAxisMinVal: 0, valAxisMaxVal: 100, valAxisLabelColor: HEX.accent5, catAxisLabelColor: HEX.dk1, catAxisLabelFontSize: 13, valAxisLabelFontSize: 11,
  catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt",
  valGridLine: { color: HEX.lt2, size: 1 }, catGridLine: { style: "none" },
  showLegend: false,
});
testo(s, "Stati riconosciuti: distratto 11% in Disattenzione, troppo sicuro 46% in Noia. Dal vivo, da un clone pulito: partite chiuse a livello stabilito, con una materia o tutte e 8.", { x: 5.2, y: 6.2, w: 7.5, h: 0.7, fontSize: 14, color: C.text2 });
s.addNotes("Tre livelli di prova. I test automatici girano in CI a ogni push, insieme a una partita di prova con docker compose. Il simulatore gioca 200 partite per ognuno dei quattro profili del documento contro l'engine vero: le risposte giuste restano vicine al bersaglio del 70%, tranne il giocatore troppo sicuro, che sbaglia perché risponde in fretta e punta molto; il sistema lo riconosce come annoiato. Con Elo l'errore è un po' più basso, ma senza incertezza non si possono dare le etichette per materia: per questo Glicko.");

// =====================================================================
// 9. Lezioni dalle prove
s = pres.addSlide({ masterName: "CONTENUTO", sectionTitle: "Validazione" });
s.addText("Cosa abbiamo cambiato dopo le prove", { placeholder: "title" });
const lezioni = [
  ["Domande sbagliate ripetute nella stessa partita", "Sembravano un errore: ora tornano nella partita dopo, con \"Si ritorna!\""],
  ["Rating anche a chi usciva subito", "Senza tutorial finito niente rating, e la partita non entra nella campana"],
  ["Livello bloccato dopo un tutorial andato male", "Domanda di prova più difficile ogni 4–5: errore 198 → 156 punti"],
  ["Materie \"forti\" per caso con risposte a caso", "Scarti per materia a media zero e confronto con la mediana: 39% → 7%"],
];
testo(s, "Problema", { x: 0.6, y: 1.45, w: 5.6, h: 0.4, fontSize: 16, bold: true, color: C.accent5 });
testo(s, "Correzione", { x: 7.1, y: 1.45, w: 5.6, h: 0.4, fontSize: 16, bold: true, color: C.accent5 });
lezioni.forEach(([p, c], i) => {
  const y = 1.95 + i * 1.2;
  card(s, 0.6, y, 5.6, 1.0);
  testo(s, p, { x: 0.85, y: y + 0.1, w: 5.2, h: 0.8, fontSize: 15, bold: true, valign: "middle", color: C.text2 });
  s.addShape(pres.shapes.LINE, { x: 6.35, y: y + 0.5, w: 0.6, h: 0, line: { color: HEX.accent3, width: 2, endArrowType: "triangle" }, objectName: nome("freccia") });
  card(s, 7.1, y, 5.6, 1.0, "E6F0EA");
  testo(s, c, { x: 7.35, y: y + 0.1, w: 5.2, h: 0.8, fontSize: 15, valign: "middle" });
});
s.addNotes("Giocare davvero ha cambiato il progetto. Quattro esempi: ripetizioni ravvicinate percepite come bug, un rating mostrato su una sola risposta, il livello che non risaliva dopo un tutorial sfortunato, e materie segnate come forti per caso. Ognuna è stata corretta e misurata col simulatore.");

// =====================================================================
// 10. Conclusioni
pres.addSection({ title: "Chiusura" });
s = pres.addSlide({ masterName: "TITOLO_SCURO", sectionTitle: "Chiusura" });
s.addText("Conclusioni", { placeholder: "title" });
s.addText([
  { text: "Gioco completo, adattivo e tollerante ai guasti: senza engine si gioca lo stesso", options: { bullet: true, breakLine: true } },
  { text: "Tre persone, tre linguaggi, legate solo da contratti ed eventi", options: { bullet: true, breakLine: true } },
  { text: "Limiti: stato dell'engine in memoria, rating delle domande fissi, prove solo nel gruppo", options: { bullet: true } },
], { placeholder: "body", paraSpaceAfter: 8 });
card(s, 7.4, 1.2, 5.3, 4.2, "5E1A26");
testo(s, "Sviluppi futuri", { x: 7.75, y: 1.45, w: 4.7, h: 0.5, fontSize: 22, bold: true, color: C.accent2, fontFace: "Cambria" });
testo(s, [
  { text: "Domanda \"trabocchetto\": la stessa domanda cambiata di poco", options: { bullet: true, breakLine: true } },
  { text: "Distrattori su misura dai tipi di errore del giocatore", options: { bullet: true, breakLine: true } },
  { text: "Rating delle domande ricalcolato dalle risposte vere", options: { bullet: true, breakLine: true } },
  { text: "Studio con studenti esterni: adattivo contro casuale", options: { bullet: true } },
], { x: 7.75, y: 2.05, w: 4.7, h: 3.2, fontSize: 16, color: C.background1, paraSpaceAfter: 8 });
s.addText("Ora la demo", { shape: pres.shapes.ROUNDED_RECTANGLE, rectRadius: 0.15, x: 7.4, y: 5.75, w: 5.3, h: 0.8, fill: { color: C.accent2 }, color: C.text1, fontSize: 22, bold: true, align: "center", valign: "middle", isTextBox: true, objectName: "demo" });
s.addNotes("In sintesi: il gioco è completo e si avvia con un comando; l'architettura a eventi ci ha permesso di lavorare in parallelo e rende il sistema robusto. I limiti principali sono lo stato dell'engine in memoria e i rating delle domande assegnati a mano. Come sviluppi futuri: la domanda trabocchetto, i distrattori su misura, la taratura delle domande dai dati e uno studio con utenti esterni. Passiamo alla demo.");

(async () => {
  await pres.writeFile({ fileName: "ClimBetter-presentazione.pptx" });
  await applyTheme("ClimBetter-presentazione.pptx", THEME);
  console.log("ok");
})();
