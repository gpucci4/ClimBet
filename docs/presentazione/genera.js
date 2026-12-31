// Genera la presentazione con pptxgenjs. Le immagini (img/) sono gli sprite di frontend/public/assets: fotogrammi dei nani
// ritagliati dai fogli in nani/ e ingranditi 4x senza sfocatura, fiche e icone ingrandite allo stesso modo.
const pptxgen = require("pptxgenjs");
const { applyTheme } = require("./apply_theme.js");

// Tutto su fondo vino scuro (come prima e ultima slide della versione precedente), oro come accento,
// i nani del gioco come "presentatori" con un fumetto color pergamena, le fiche come numeri.
const THEME = {
  name: "ClimBetter Casinò",
  headFontFace: "Cambria",
  bodyFontFace: "Calibri",
  colors: {
    dk1: "1E1A1B", lt1: "FFFFFF", dk2: "4A1019", lt2: "F6E2B8",
    accent1: "E8B23A", accent2: "D9493E", accent3: "4CB873", accent4: "5B8DEF",
    accent5: "C9AEB5", accent6: "A274E8", hlink: "E8B23A", folHlink: "C9AEB5",
  },
};
const H = THEME.colors;
const CARTA = "5E1A26";      // carte un tono più chiare del fondo
const CARTA2 = "6E2331";

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
pres.title = "ClimBetter — presentazione finale";
pres.author = "Gruppo ClimBetter (Nitti, Pucci, Senapo)";
const C = pres.SchemeColor;

pres.defineSlideMaster({
  title: "COPERTINA",
  background: { color: C.text2 },
  objects: [],
});
pres.defineSlideMaster({
  title: "CASINO",
  background: { color: C.text2 },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 9.5, h: 0.9, fontSize: 34, bold: true, color: C.accent1, fontFace: "Cambria", valign: "middle", align: "left", margin: 0 }, text: "" } },
  ],
  slideNumber: { x: 12.4, y: 7.0, w: 0.5, h: 0.3, fontSize: 11, color: C.accent5, align: "right" },
});

// ---------- helper ----------
let n = 0;
const id = (s) => `${s}-${++n}`;
const T = (slide, t, o) => slide.addText(t, { isTextBox: true, margin: 0, color: C.background1, fontSize: 16, valign: "top", objectName: id("testo"), ...o });
const carta = (slide, x, y, w, h, fill = CARTA) =>
  slide.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.12, fill: { color: fill }, line: { color: fill }, objectName: id("carta") });
const NANI = { rosso_spiega: 182, rosso_fermo: 182, verde_pensa: 150, blu_esulta: 166, mago_pensa: 149 };
const nano = (slide, nome, frame, x, y, h, flip = false) =>
  slide.addImage({ path: `img/${nome}_${frame}.png`, x, y, h, w: h * NANI[nome] / 212, flipH: flip, objectName: id("nano"), altText: `Nano del gioco (${nome.replace("_", " ")})` });
const fiche = (slide, colore, x, y, d, testo, size = 20) => {
  slide.addImage({ path: `img/x_effetto_fiche_${colore}.png`, x, y, w: d, h: d, objectName: id("fiche"), altText: "Fiche" });
  if (testo) T(slide, testo, { x, y, w: d, h: d, align: "center", valign: "middle", fontSize: size, bold: true, color: C.background1, fontFace: "Cambria" });
};
// fumetto color pergamena, con la punta verso il nano (callout di PowerPoint)
const fumetto = (slide, t, x, y, w, h, size = 16) =>
  slide.addText(t, { shape: pres.shapes.ROUNDED_RECTANGULAR_CALLOUT, x, y, w, h, fill: { color: C.background2 }, line: { color: H.dk1, width: 2 }, color: C.text1, fontSize: size, bold: true, italic: true, align: "center", valign: "middle", margin: 8, isTextBox: true, objectName: id("fumetto") });
const bottone = (slide, t, x, y, w, size = 22) => {
  const h = w * 192 / 960;
  slide.addImage({ path: "img/x_bottone_vuoto.png", x, y, w, h, objectName: id("bottone"), altText: "Pulsante del gioco" });
  T(slide, t, { x, y, w, h, align: "center", valign: "middle", fontSize: size, bold: true, color: C.text2, fontFace: "Cambria" });
};

// =====================================================================
// 1. Copertina
pres.addSection({ title: "Apertura" });
let s = pres.addSlide({ masterName: "COPERTINA", sectionTitle: "Apertura" });
s.addImage({ path: "img/04_domanda_puntata.jpg", x: 7.0, y: 0, w: 6.33, h: 3.56, transparency: 55, objectName: "sfondo-gioco", altText: "Grafica del gioco" });
T(s, "ClimBetter", { x: 0.7, y: 1.25, w: 7, h: 1.3, fontSize: 66, bold: true, color: C.accent1, fontFace: "Cambria" });
T(s, "Un quiz che non ti classifica:\nti trova la sfida giusta.", { x: 0.7, y: 2.6, w: 6.5, h: 1.2, fontSize: 26, color: C.background1, fontFace: "Cambria", italic: true });
T(s, [
  { text: "Architettura del Software · Proposta 1: Event-Driven Self-Adaptive Architecture for Gamified ITS", options: { breakLine: true } },
  { text: "Nitti (portavoce) · Pucci · Senapo", options: { breakLine: true, bold: true } },
  { text: "github.com/gpucci4/ClimBet", options: { color: C.accent1 } },
], { x: 0.7, y: 4.15, w: 6.2, h: 1.3, fontSize: 15, color: C.accent5, paraSpaceAfter: 4 });
nano(s, "rosso_spiega", 0, 7.0, 3.6, 3.6);
nano(s, "verde_pensa", 0, 9.35, 3.75, 3.45);
nano(s, "blu_esulta", 3, 11.1, 3.6, 3.6, true);
fiche(s, "rossa", 0.7, 6.0, 0.7); fiche(s, "blu", 1.25, 6.25, 0.55); fiche(s, "verde", 1.75, 5.95, 0.6); fiche(s, "nera", 2.3, 6.3, 0.45);
s.addNotes("Presentiamo ClimBetter, un quiz sulle materie del DEI del Politecnico di Bari. Non premia chi risponde a più domande: cerca per ogni giocatore la sfida giusta, ne stima il livello e lo confronta con gli altri. I tre nani sono i personaggi del gioco: ci accompagnano anche in questa presentazione.");

// =====================================================================
// 2. Il problema: noia / flow / frustrazione
pres.addSection({ title: "Idea" });
s = pres.addSlide({ masterName: "CASINO", sectionTitle: "Idea" });
s.addText("Né troppo facile, né troppo difficile", { placeholder: "title" });
nano(s, "verde_pensa", 3, 0.5, 1.6, 3.0);
fumetto(s, "Troppo facile mi annoio,\ntroppo difficile mollo…", 2.85, 1.55, 4.2, 1.1, 16);
// barra della difficoltà in tre zone
const zone = [["NOIA", "domande troppo facili", H.accent4, 0.6], ["FLOW", "~70% di successo atteso", H.accent1, 4.75], ["FRUSTRAZIONE", "domande troppo difficili", H.accent2, 8.9]];
zone.forEach(([t, d, col, x]) => {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y: 4.95, w: 3.85, h: 0.95, rectRadius: 0.1, fill: { color: col, transparency: t === "FLOW" ? 0 : 45 }, line: { color: col }, objectName: id("zona") });
  T(s, [{ text: t, options: { bold: true, breakLine: true, fontSize: 20 } }, { text: d, options: { fontSize: 14 } }], { x, y: 4.95, w: 3.85, h: 0.95, align: "center", valign: "middle", color: t === "FLOW" ? C.text2 : C.background1 });
});
s.addImage({ path: "img/x_tu.png", x: 6.54, y: 3.9, w: 0.27, h: 1.0, objectName: "indicatore-tu", altText: "Indicatore Tu" });
T(s, "difficoltà →", { x: 0.6, y: 6.0, w: 12.1, h: 0.35, fontSize: 13, color: C.accent5, align: "right" });
carta(s, 7.6, 1.5, 5.1, 2.9);
T(s, [
  { text: "Cosa fa ClimBetter", options: { bold: true, breakLine: true, fontSize: 19, color: C.accent1 } },
  { text: "tiene il giocatore nella zona di flow", options: { bullet: true, breakLine: true } },
  { text: "stima il suo livello (rating Glicko)", options: { bullet: true, breakLine: true } },
  { text: "lo posiziona tra gli altri, senza classifica", options: { bullet: true, breakLine: true } },
  { text: "spiega ogni risposta: si gioca per imparare", options: { bullet: true } },
], { x: 7.9, y: 1.7, w: 4.6, h: 2.6, fontSize: 16, paraSpaceAfter: 6 });
s.addNotes("L'idea parte dalla teoria del flow: se la sfida è troppo bassa ci si annoia, se è troppo alta ci si arrende. ClimBetter cerca la zona in mezzo, domande con circa il 70% di probabilità di risposta giusta, e intanto stima il livello del giocatore e lo confronta con gli altri, senza classifica.");

// =====================================================================
// 3. La partita con le fiche
s = pres.addSlide({ masterName: "CASINO", sectionTitle: "Idea" });
s.addText("Una partita, cinque fiche", { placeholder: "title" });
const passi = [
  ["rossa", "Scegli", "una delle 8 materie DEI o la modalità finale"],
  ["blu", "Tutorial", "5–8 domande senza fiche: stima del livello"],
  ["verde", "Punta", "1000 fiche, da 100 a tutto il saldo, timer 20–40 s"],
  ["nera", "Perché?", "esito e spiegazione dopo ogni risposta"],
  ["rossa", "Fine", "quando il livello è stabilito: rating e campana"],
];
passi.forEach(([col, t, d], i) => {
  const x = 0.6 + i * 2.5, y = 1.75 + (i % 2) * 0.55;
  fiche(s, col, x + 0.55, y, 1.15, String(i + 1), 28);
  if (i < 4) s.addShape(pres.shapes.LINE, { x: x + 1.8, y: y + (i % 2 ? 0.15 : 0.45), w: 1.15, h: 0.5, flipV: i % 2 === 1, line: { color: H.accent1, width: 2, dashType: "dash", endArrowType: "triangle" }, objectName: id("freccia") });
  T(s, t, { x, y: y + 1.25, w: 2.25, h: 0.45, fontSize: 21, bold: true, align: "center", color: C.accent1, fontFace: "Cambria" });
  T(s, d, { x: x + 0.05, y: y + 1.7, w: 2.15, h: 0.9, fontSize: 14, align: "center" });
});
carta(s, 0.6, 5.15, 8.6, 1.6);
T(s, [
  { text: "La puntata è un sensore", options: { bold: true, breakLine: true, color: C.accent1, fontSize: 18 } },
  { text: "Giusta con puntata bassa = insicurezza. Sbagliata con puntata alta = misconcezione. Il motore usa anche questo per capire lo stato del giocatore.", options: {} },
], { x: 0.9, y: 5.3, w: 8.1, h: 1.35, fontSize: 15 });
nano(s, "blu_esulta", 0, 10.95, 4.4, 2.75);
fumetto(s, "Tutto su questa!", 9.45, 4.75, 1.75, 0.8, 14);
s.addNotes("Una partita: si sceglie la materia, il tutorial stima il livello senza rischiare fiche, poi si punta su ogni domanda. Dopo ogni risposta il gioco spiega perché. La partita finisce quando il livello è stabilito. Le puntate non sono solo gioco: dicono al sistema quanto il giocatore è sicuro.");

// =====================================================================
// 4. Il gruppo: tre persone, tre aree, ognuno col suo personaggio (personaggi/, 690 px di altezza; scelta di Senapo,
// 31 dic: Senapo il bardo, Pucci lo stregone, Nitti la guerriera)
pres.addSection({ title: "Metodo" });
s = pres.addSlide({ masterName: "CASINO", sectionTitle: "Metodo" });
s.addText("Tre persone, un contratto", { placeholder: "title" });
const aree = [
  ["bardo_senapo", 559, "il bardo", "Senapo", "Frontend", "React + Vite, grafica pixel art, musica, puntate e schermate"],
  ["stregone_pucci", 485, "lo stregone", "Pucci", "Backend e dati", "Node.js + Fastify, MongoDB, Redis, Docker, CI, banca domande"],
  ["guerriera_nitti", 467, "la guerriera", "Nitti", "Motore adattivo", "Python: Glicko, flow, stati, tattiche, bandit, simulatore"],
];
aree.forEach(([img, larg, ruolo, chi, area, cosa], i) => {
  const x = 0.6 + i * 4.1;
  carta(s, x, 1.55, 3.85, 3.9);
  s.addImage({ path: `personaggi/${img}.png`, x: x + 0.2, y: 1.7, h: 2.3, w: 2.3 * larg / 690, objectName: id("nano"), altText: `${chi}, ${ruolo} (${area.toLowerCase()})` });
  T(s, chi, { x: x + 2.15, y: 1.9, w: 1.6, h: 0.5, fontSize: 22, bold: true, color: C.accent1, fontFace: "Cambria" });
  T(s, area, { x: x + 2.15, y: 2.45, w: 1.6, h: 0.8, fontSize: 15, bold: true });
  T(s, cosa, { x: x + 0.3, y: 4.15, w: 3.3, h: 1.5, fontSize: 14 });
});
bottone(s, "Contratti prima del codice", 0.6, 5.75, 6.0, 20);
T(s, "OpenAPI per le API, JSON Schema per eventi e documenti. Un branch a testa, CI a ogni push.", { x: 7.0, y: 5.85, w: 5.7, h: 1.0, fontSize: 15, color: C.accent5, italic: true });
s.addNotes("Ci siamo divisi in tre aree, una per persona, con linguaggi diversi. Per lavorare in parallelo abbiamo scritto prima i contratti: OpenAPI per le API, JSON Schema per eventi e documenti. Ognuno lavorava con dati finti finché gli altri non erano pronti. Un branch a testa, CI su ogni push, e un file di avvisi per coordinare i cambi.");

// =====================================================================
// 5. Architettura
pres.addSection({ title: "Architettura" });
s = pres.addSlide({ masterName: "CASINO", sectionTitle: "Architettura" });
s.addText("Architettura event-driven", { placeholder: "title" });
const box = (x, y, w, h, col, tit, sub) => {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, rectRadius: 0.1, fill: { color: CARTA }, line: { color: col, width: 2.25 }, objectName: id("servizio") });
  T(s, [{ text: tit, options: { bold: true, breakLine: true, fontSize: 17, color: col } }, { text: sub, options: { fontSize: 13 } }], { x: x + 0.1, y: y + 0.05, w: w - 0.2, h: h - 0.1, align: "center", valign: "middle" });
};
const linea = (x, y, w, h, doppia, col = H.lt2) => s.addShape(pres.shapes.LINE, { x, y, w, h, line: { color: col, width: 1.5, endArrowType: "triangle", ...(doppia ? { beginArrowType: "triangle" } : {}) }, objectName: id("freccia") });
const eti = (t, x, y, w) => T(s, t, { x, y, w, h: 0.3, fontSize: 12, align: "center", color: C.accent5 });
box(0.6, 1.6, 2.1, 1.3, H.accent4, "Frontend", "React + Vite\nnginx :8080");
box(3.4, 1.6, 2.6, 1.3, H.accent3, "Backend", "Node.js + Fastify\nsessioni, puntate");
box(7.6, 1.6, 2.4, 1.3, H.accent2, "Redis Streams", "eventi di gioco\ne piani");
box(3.4, 4.5, 2.6, 1.3, H.accent1, "MongoDB", "players · sessions\nanswers · questions");
box(7.6, 4.5, 2.4, 1.3, H.accent6, "Engine", "Python 3.12\nil motore adattivo");
linea(2.7, 2.25, 0.7, 0, true); eti("REST", 2.7, 1.9, 0.7);
linea(6.0, 2.0, 1.6, 0, false); eti("AnswerSubmitted", 6.0, 1.65, 1.6);
s.addShape(pres.shapes.LINE, { x: 6.0, y: 2.55, w: 1.6, h: 0, line: { color: H.lt2, width: 1.5, beginArrowType: "triangle" }, objectName: id("freccia") });
eti("QuestionPlanned", 6.0, 2.6, 1.6);
linea(4.7, 2.9, 0, 1.6, true); linea(8.8, 2.9, 0, 1.6, true);
linea(6.0, 5.15, 1.6, 0, true); eti("rating, storico", 6.0, 5.25, 1.6);
nano(s, "mago_pensa", 6, 10.35, 3.7, 3.1);
fumetto(s, "Senza di me il gioco va avanti lo stesso. Con me, si adatta.", 10.1, 1.55, 2.85, 1.7, 14);
T(s, "Backend ed engine non si chiamano mai: solo eventi. Se il piano non arriva in 400 ms, il backend sceglie da solo.", { x: 0.6, y: 6.15, w: 9.5, h: 0.7, fontSize: 15, italic: true, color: C.background2 });
s.addNotes("Cinque container. Il frontend parla col backend via REST. Backend ed engine comunicano solo con eventi su Redis Streams: il backend pubblica AnswerSubmitted, l'engine risponde con QuestionPlanned. MongoDB è la knowledge base. Se l'engine non risponde in 400 millisecondi il backend sceglie da solo: il gioco non si blocca mai. Rispetto al documento: Redis al posto di RabbitMQ, Glicko al posto di Elo. Tutto parte con docker compose up.");

// =====================================================================
// 6. MAPE-K come una ruota
s = pres.addSlide({ masterName: "CASINO", sectionTitle: "Architettura" });
s.addText("Il ciclo MAPE-K, a ogni risposta", { placeholder: "title" });
const cx = 4.2, cy = 4.15, R = 1.95;
s.addShape(pres.shapes.OVAL, { x: cx - R, y: cy - R, w: 2 * R, h: 2 * R, fill: { color: H.dk2 }, line: { color: H.accent1, width: 2, dashType: "dash" }, objectName: "ruota" });
const fasi = [
  ["M", "Monitor", "AnswerSubmitted: esito, tempo, puntata", "blu", -90],
  ["A", "Analyze", "Glicko, scarto per materia, flow, stato", "rossa", 0],
  ["P", "Plan", "bandit → tattica → domanda; fine partita", "verde", 90],
  ["E", "Execute", "il backend applica QuestionPlanned", "nera", 180],
];
fasi.forEach(([l, t, d, col, ang]) => {
  const a = ang * Math.PI / 180, fx = cx + R * Math.cos(a) - 0.55, fy = cy + R * Math.sin(a) - 0.55;
  fiche(s, col, fx, fy, 1.1, l, 28);
});
s.addText("K\nMongoDB", { shape: pres.shapes.OVAL, x: cx - 0.8, y: cy - 0.8, w: 1.6, h: 1.6, fill: { color: C.accent1 }, line: { color: H.accent1 }, color: C.text2, fontSize: 16, bold: true, align: "center", valign: "middle", isTextBox: true, objectName: "knowledge" });
fasi.forEach(([l, t, d], i) => {
  const y = 1.55 + i * 1.12;
  carta(s, 7.0, y, 5.7, 0.95);
  T(s, [{ text: `${l} · ${t}   `, options: { bold: true, color: C.accent1, fontSize: 17 } }, { text: d, options: { fontSize: 15 } }], { x: 7.25, y, w: 5.3, h: 0.95, valign: "middle" });
});
T(s, "Il giocatore è l'ambiente da osservare: ogni sua risposta fa girare la ruota una volta.", { x: 7.0, y: 6.15, w: 5.7, h: 0.7, fontSize: 15, italic: true, color: C.background2 });
s.addNotes("Il ciclo self-adaptive gira a ogni risposta. Monitor: l'evento della risposta. Analyze: rating Glicko, flow e stato del giocatore. Plan: un bandit sceglie la tattica e la tattica la domanda; qui si decide anche la fine del tutorial e della partita. Execute: il backend applica il piano. La knowledge è MongoDB.");

// =====================================================================
// 7. Il motore: stati + tattiche come carte da gioco
pres.addSection({ title: "Motore adattivo" });
s = pres.addSlide({ masterName: "CASINO", sectionTitle: "Motore adattivo" });
s.addText("Il motore gioca le sue carte", { placeholder: "title" });
T(s, "State: successo atteso per stato", { x: 0.6, y: 1.45, w: 5.2, h: 0.4, fontSize: 16, bold: true, color: C.accent1 });
const stati = [["Calibrazione", 50, H.accent5], ["Flow", 70, H.accent3], ["Noia", 55, H.accent4], ["Frustrazione", 80, H.accent2], ["Disattenzione", 70, H.accent6]];
stati.forEach(([st, p, col], i) => {
  const y = 1.95 + i * 0.62;
  T(s, st, { x: 0.6, y, w: 1.8, h: 0.45, fontSize: 15, bold: true, valign: "middle" });
  s.addShape(pres.shapes.RECTANGLE, { x: 2.45, y: y + 0.08, w: 2.8, h: 0.3, fill: { color: CARTA2 }, line: { color: CARTA2 }, objectName: id("barra-fondo") });
  s.addShape(pres.shapes.RECTANGLE, { x: 2.45, y: y + 0.08, w: 2.8 * p / 100, h: 0.3, fill: { color: col }, line: { color: col }, objectName: id("barra") });
  T(s, `${p}%`, { x: 5.3, y, w: 0.6, h: 0.45, fontSize: 14, valign: "middle", color: C.accent5 });
});
// tattiche come carte da gioco
const carte = [["♠", "Pressione", "materia debole più spesso"], ["♥", "Punto debole", "dove sbagli di più"], ["♦", "Incrociate", "più materie insieme"], ["♣", "Ripetizione", "le sbagliate tornano"], ["★", "Prova", "una più difficile"]];
carte.forEach(([seme, t, d], i) => {
  const x = 6.35 + i * 1.29, y = 1.55 + (i % 2) * 0.25, rot = -6 + i * 3;
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w: 1.2, h: 2.4, rectRadius: 0.1, rotate: rot, fill: { color: "FFFFFF" }, line: { color: H.dk1, width: 1 }, shadow: { type: "outer", color: "000000", opacity: 0.35, blur: 4, offset: 2, angle: 45 }, objectName: id("carta-gioco") });
  T(s, [{ text: seme, options: { fontSize: 26, breakLine: true, color: i % 2 ? C.accent2 : C.text1 } }, { text: t, options: { fontSize: 11, bold: true, breakLine: true, color: C.text1 } }, { text: d, options: { fontSize: 10, color: C.text1 } }], { x: x + 0.08, y: y + 0.15, w: 1.04, h: 2.1, align: "center", rotate: rot });
});
carta(s, 6.35, 4.45, 6.35, 1.35);
T(s, [
  { text: "Chi sceglie la carta? Un bandit (Thompson sampling). ", options: { bold: true, color: C.accent1 } },
  { text: "Premio = il giocatore resta in Flow, non \"risponde giusto\": altrimenti il gioco diventerebbe sempre più facile.", options: {} },
], { x: 6.6, y: 4.6, w: 5.9, h: 1.1, fontSize: 15, valign: "middle" });
nano(s, "rosso_spiega", 3, 0.6, 5.2, 1.85);
T(s, "Fine partita: ultime 8 stime del rating entro 80 punti, almeno 15 domande e 4 per materia (con una materia: 10–25).", { x: 2.3, y: 5.55, w: 3.75, h: 1.4, fontSize: 13, color: C.background2, italic: true });
s.addNotes("Il motore riconosce cinque stati da correttezza, tempo e puntata, e ogni stato fissa la difficoltà bersaglio: per esempio quattro risposte giuste e velocissime di fila indicano noia. Le tattiche sono come carte: classi intercambiabili, pattern Strategy. Quando più di una è giocabile, un bandit con Thompson sampling sceglie, e viene premiato se il giocatore resta in flow. La partita finisce quando il rating smette di muoversi.");

// =====================================================================
// 8. Design pattern su fiche
s = pres.addSlide({ masterName: "CASINO", sectionTitle: "Motore adattivo" });
s.addText("Otto design pattern nel codice", { placeholder: "title" });
const pattern = [
  ["rossa", "Observer", "bus degli eventi"], ["blu", "Template Method", "ciclo fisso: osserva → decidi → salva → pubblica"],
  ["verde", "Strategy", "una classe per tattica"], ["nera", "State", "cinque stati del giocatore"],
  ["blu", "Adapter", "Glicko ed Elo, stessa interfaccia"], ["rossa", "Factory Method", "domanda standard o incrociata"],
  ["nera", "Repository", "MongoDB o memoria (test, simulatore)"], ["verde", "Idempotent Receiver", "un evento ripetuto conta una volta"],
];
pattern.forEach(([col, t, d], i) => {
  const c = i % 2, r = Math.floor(i / 2);
  const x = 0.6 + c * 4.75, y = 1.5 + r * 1.32;
  fiche(s, col, x, y + 0.05, 0.95);
  T(s, t, { x: x + 1.15, y: y + 0.05, w: 3.45, h: 0.45, fontSize: 19, bold: true, color: C.accent1, fontFace: "Cambria" });
  T(s, d, { x: x + 1.15, y: y + 0.5, w: 3.45, h: 0.6, fontSize: 14 });
});
nano(s, "verde_pensa", 9, 10.4, 3.4, 3.4);
fumetto(s, "Aggiungere una tattica? Una classe e una riga.", 10.0, 1.55, 2.9, 1.4, 14);
s.addNotes("Tutti i pattern del documento di design sono nel codice. Il Template Method garantisce anche un ordine importante: il rating viene salvato prima di pubblicare il piano. L'Idempotent Receiver protegge dalle riconsegne di Redis. Grazie a Strategy, aggiungere una tattica vuol dire scrivere una classe e registrarla.");

// =====================================================================
// 9. Validazione
pres.addSection({ title: "Validazione" });
s = pres.addSlide({ masterName: "CASINO", sectionTitle: "Validazione" });
s.addText("Funziona? Messo alla prova", { placeholder: "title" });
const stat = [["303", "test automatici in CI"], ["~37", "domande per stabilire il livello"], ["70–134", "punti di errore medio (fascia = 200)"]];
stat.forEach(([v, l], i) => {
  const x = 0.6 + i * 2.55;
  carta(s, x, 1.5, 2.35, 1.75);
  T(s, v, { x, y: 1.6, w: 2.35, h: 0.9, fontSize: 40, bold: true, color: C.accent1, fontFace: "Cambria", align: "center" });
  T(s, l, { x: x + 0.15, y: 2.5, w: 2.05, h: 0.7, fontSize: 13, align: "center", color: C.accent5 });
});
s.addChart(pres.charts.BAR, [{ name: "Risposte giuste in partita (%)", labels: ["Esperto", "Distratto", "Troppo sicuro", "Debole in Fisica"], values: [74, 60, 58, 64] }], {
  x: 0.6, y: 3.45, w: 7.5, h: 3.5, objectName: "grafico-simulatore",
  chartColors: [H.accent1], barGapWidthPct: 55,
  showTitle: true, title: "Simulatore: % di risposte giuste per profilo (bersaglio 70%)", titleFontSize: 14, titleColor: H.lt1, titleFontFace: "+mn-lt",
  showValue: true, dataLabelPosition: "outEnd", dataLabelFontSize: 13, dataLabelColor: H.lt1, dataLabelFontFace: "+mn-lt",
  valAxisMinVal: 0, valAxisMaxVal: 100, valAxisLabelColor: H.accent5, catAxisLabelColor: H.lt1, catAxisLabelFontSize: 13, valAxisLabelFontSize: 11,
  catAxisLabelFontFace: "+mn-lt", valAxisLabelFontFace: "+mn-lt", catAxisLineShow: false,
  valGridLine: { color: CARTA2, size: 1 }, catGridLine: { style: "none" }, showLegend: false,
});
carta(s, 8.5, 1.5, 4.2, 3.0);
s.addImage({ path: "img/x_curva.png", x: 8.7, y: 2.35, w: 3.8, h: 1.09, objectName: "campana", altText: "Curva dei giocatori del gioco" });
s.addImage({ path: "img/x_tu.png", x: 10.95, y: 1.75, w: 0.27, h: 1.0, objectName: "tu", altText: "Indicatore Tu" });
T(s, "Stati riconosciuti: il distratto finisce in Disattenzione, il troppo sicuro in Noia.", { x: 8.75, y: 3.55, w: 3.75, h: 0.85, fontSize: 14 });
nano(s, "blu_esulta", 6, 8.7, 4.6, 2.55);
fumetto(s, "Da un clone pulito: docker compose up e via!", 10.9, 4.75, 2.0, 1.45, 13);
s.addNotes("Tre livelli di prova. 303 test automatici girano in CI a ogni push, insieme a una partita completa con docker compose. Il simulatore gioca 200 partite per ognuno dei quattro profili del documento contro l'engine vero: le risposte giuste stanno vicino al 70% e i profili vengono riconosciuti. Infine il 31 dicembre abbiamo rifatto tutto da un clone pulito di GitHub: si avvia e le partite si chiudono a livello stabilito.");

// =====================================================================
// 10. Lezioni dalle prove
s = pres.addSlide({ masterName: "CASINO", sectionTitle: "Validazione" });
s.addText("Giocandoci, abbiamo cambiato idea", { placeholder: "title" });
const lez = [
  ["Domande sbagliate che tornavano nella stessa partita: sembravano un bug", "Tornano la partita dopo, con \"Si ritorna!\""],
  ["Rating mostrato a chi usciva dopo una risposta", "Niente rating senza tutorial finito"],
  ["Livello bloccato dopo un tutorial sfortunato", "Domanda di prova ogni 4–5: errore 198 → 156"],
  ["Materie \"forti\" per caso, rispondendo a caso", "Scarti a media zero + mediana: 39% → 7%"],
];
lez.forEach(([p, c], i) => {
  const y = 1.5 + i * 1.3;
  carta(s, 0.6, y, 5.25, 1.1);
  s.addImage({ path: "img/x_icona_croce.png", x: 0.8, y: y + 0.25, w: 0.6, h: 0.6, objectName: id("croce"), altText: "Croce" });
  T(s, p, { x: 1.6, y, w: 4.1, h: 1.1, fontSize: 15, valign: "middle" });
  carta(s, 6.15, y, 4.4, 1.1, "2F4A35");
  s.addImage({ path: "img/x_icona_spunta.png", x: 6.35, y: y + 0.25, w: 0.6, h: 0.6, objectName: id("spunta"), altText: "Spunta" });
  T(s, c, { x: 7.15, y, w: 3.25, h: 1.1, fontSize: 15, valign: "middle", bold: true });
});
nano(s, "rosso_fermo", 6, 10.75, 3.3, 3.0);
fumetto(s, "Il gioco vero insegna più del simulatore.", 10.6, 1.55, 2.3, 1.4, 14);
s.addNotes("Giocarci davvero ha cambiato il progetto. Quattro esempi: ripetizioni ravvicinate percepite come errori, un rating mostrato dopo una sola risposta, il livello che non risaliva dopo un tutorial sfortunato, materie segnate come forti per caso. Ognuna è stata corretta e misurata col simulatore.");

// =====================================================================
// 11. Conclusioni + demo
pres.addSection({ title: "Chiusura" });
s = pres.addSlide({ masterName: "COPERTINA", sectionTitle: "Chiusura" });
s.addImage({ path: "img/05_hard.jpg", x: 7.0, y: 0, w: 6.33, h: 3.56, transparency: 60, objectName: "sfondo-finale", altText: "Grafica della modalità finale" });
T(s, "In sintesi", { x: 0.7, y: 0.6, w: 6, h: 0.9, fontSize: 40, bold: true, color: C.accent1, fontFace: "Cambria" });
T(s, [
  { text: "Gioco completo, adattivo e tollerante ai guasti", options: { bullet: true, breakLine: true } },
  { text: "Tre persone, tre linguaggi, legate solo da contratti ed eventi", options: { bullet: true, breakLine: true } },
  { text: "Limiti: stato dell'engine in memoria, rating delle domande fissi, prove solo nel gruppo", options: { bullet: true } },
], { x: 0.7, y: 1.65, w: 6.0, h: 2.1, fontSize: 17, paraSpaceAfter: 8 });
carta(s, 0.7, 3.95, 6.0, 2.65);
T(s, "Prossime mani", { x: 1.0, y: 4.1, w: 5.4, h: 0.45, fontSize: 20, bold: true, color: C.accent1, fontFace: "Cambria" });
T(s, [
  { text: "Domanda \"trabocchetto\": la stessa, cambiata di poco", options: { bullet: true, breakLine: true } },
  { text: "Distrattori su misura dagli errori del giocatore", options: { bullet: true, breakLine: true } },
  { text: "Rating delle domande ricalcolato dai dati veri", options: { bullet: true, breakLine: true } },
  { text: "Studio con studenti: adattivo contro casuale", options: { bullet: true } },
], { x: 1.0, y: 4.6, w: 5.5, h: 1.9, fontSize: 15, paraSpaceAfter: 4 });
nano(s, "mago_pensa", 3, 7.3, 3.5, 2.9);
nano(s, "blu_esulta", 3, 9.4, 3.35, 3.05);
fiche(s, "rossa", 11.75, 3.8, 0.75); fiche(s, "verde", 12.2, 4.45, 0.6); fiche(s, "blu", 11.55, 4.75, 0.55);
bottone(s, "Ora la demo!", 8.3, 6.45, 4.2, 24);
s.addNotes("In sintesi: il gioco è completo, si avvia con un comando e continua a funzionare anche senza motore adattivo. L'architettura a eventi ci ha permesso di lavorare in parallelo. I limiti principali: stato dell'engine in memoria e rating delle domande assegnati a mano. Come sviluppi futuri: la domanda trabocchetto, i distrattori su misura, la taratura delle domande dai dati e uno studio con studenti. E ora, la demo.");

(async () => {
  await pres.writeFile({ fileName: "ClimBetter-presentazione.pptx" });
  await applyTheme("ClimBetter-presentazione.pptx", THEME);
  console.log("ok");
})();
