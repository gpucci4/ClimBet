// Le canzoni del gioco, scritte come spartiti per il sequencer di music.js (chiptune generata dal browser).
//
// Ogni canzone: bpm; accordi (nome → [basso, nota1, nota2, nota3]); battute da 16 sedicesimi con l'accordo e la
// melodia ([nota, durata in sedicesimi], null = pausa); pattern di 16 caratteri per basso (R fondamentale, F quinta,
// O ottava sopra), arpeggio (1–3 = note dell'accordo) e batteria (x = colpo). "loopFrom" = da quale battuta si
// ricomincia (le battute prima sono un'introduzione suonata una volta sola).
//
// Quale canzone suona dove (App.jsx): titolo → "titolo"; schermate 01 e 02 (tutorial) → "preparazione";
// 03 e 04 (si fa sul serio) → "partita"; 05 in base al livello → "fine_basso", "fine_medio", "fine_alto".

// Schermata titolo: la musichetta di ClimBetter_schermata_animata.html, note e suoni invariati
const titolo = {
  bpm: 138,
  chords: {
    C: ['C2', 'E3', 'G3'], Am: ['A2', 'C3', 'E3'], F: ['F2', 'A2', 'C3'],
    G: ['G2', 'B2', 'D3'], Em: ['E2', 'G2', 'B2'],
  },
  bass: { pattern: 'R...F...R...F...', wave: 'triangle', len: 3.2, vol: 0.34 },
  arp: { pattern: '1.2.1.2.1.2.1.2.', wave: 'square', oct: 2, len: 1.6, vol: 0.035 },
  lead: [{ wave: 'square', vol: 0.075 }],
  drums: { kick: 'x.......x.......', snare: '....x.......x...', hat: '..x...x...x...x.' },
  bars: [
    ['C', [['E5', 2], ['G5', 2], ['C6', 4], ['G5', 2], ['E5', 2], ['G5', 4]]],
    ['Am', [['A5', 2], ['C6', 2], ['E6', 4], ['C6', 2], ['A5', 2], ['C6', 4]]],
    ['F', [['A5', 2], ['C6', 2], ['F6', 4], ['E6', 2], ['D6', 2], ['C6', 4]]],
    ['G', [['B5', 2], ['D6', 2], ['G6', 4], ['F6', 2], ['D6', 2], ['B5', 4]]],
    ['C', [['C6', 4], ['B5', 2], ['C6', 2], ['E6', 4], ['G6', 4]]],
    ['Am', [['E6', 4], ['D6', 2], ['C6', 2], ['A5', 4], ['C6', 4]]],
    ['F', [['F6', 4], ['E6', 2], ['D6', 2], ['C6', 4], ['A5', 4]]],
    ['G', [['G5', 2], ['B5', 2], ['D6', 4], ['G6', 4], [null, 4]]],
    ['F', [['A5', 4], ['C6', 4], ['F6', 4], ['C6', 4]]],
    ['G', [['B5', 4], ['D6', 4], ['G6', 4], ['D6', 4]]],
    ['Em', [['G5', 4], ['B5', 4], ['E6', 4], ['B5', 4]]],
    ['Am', [['A5', 4], ['C6', 4], ['E6', 4], ['C6', 2], ['A5', 2]]],
    ['F', [['C6', 2], ['D6', 2], ['E6', 2], ['F6', 2], ['A6', 4], ['F6', 4]]],
    ['G', [['D6', 2], ['E6', 2], ['F6', 2], ['G6', 2], ['B6', 4], ['G6', 4]]],
    ['C', [['E6', 4], ['C6', 4], ['G5', 4], ['E5', 4]]],
    ['C', [['G5', 2], ['A5', 2], ['B5', 2], ['D6', 2], ['C6', 8]]],
  ],
};

// 01–02 (tutorial): tranquilla, accordi morbidi in settima e un motivo che sale e resta in sospeso sulla
// dominante, come un "pronti…": prepara senza mettere fretta
const preparazione = {
  bpm: 88,
  volume: 0.9,
  chords: {
    Fmaj7: ['F2', 'A3', 'C4', 'E4'], Em7: ['E2', 'G3', 'B3', 'D4'], Dm7: ['D2', 'F3', 'A3', 'C4'],
    Cmaj7: ['C2', 'E3', 'G3', 'B3'], G7: ['G2', 'B3', 'D4', 'F4'],
  },
  pad: { wave: 'triangle', vol: 0.045, attack: 0.35 },
  bass: { pattern: 'R.........R.....', wave: 'triangle', len: 5, vol: 0.26 },
  arp: { pattern: '1...3...2...3...', wave: 'sine', oct: 2, len: 3, vol: 0.06 },
  lead: [{ wave: 'triangle', vol: 0.11, attack: 0.03 }],
  drums: {
    kick: 'x.........x.....', kickVol: 0.32,
    snare: '....x.......x...', snareVol: 0.08,
    hat: '..x...x...x...x.', hatVol: 0.035,
  },
  bars: [
    ['Fmaj7', [['A4', 4], ['C5', 4], ['E5', 6], [null, 2]]],
    ['Em7', [['D5', 4], ['B4', 4], ['G4', 8]]],
    ['Dm7', [['F4', 4], ['A4', 4], ['C5', 6], [null, 2]]],
    ['Cmaj7', [['B4', 4], ['G4', 4], ['E4', 8]]],
    ['Fmaj7', [['A4', 2], ['C5', 2], ['E5', 4], ['F5', 4], ['E5', 4]]],
    ['Em7', [['D5', 4], ['E5', 4], ['G5', 8]]],
    ['Dm7', [['F5', 4], ['E5', 2], ['D5', 2], ['C5', 4], ['A4', 4]]],
    ['G7', [['B4', 4], ['D5', 4], ['G5', 4], [null, 4]]],
  ],
};

// 03–04 (si fa sul serio): la minore, 152 bpm, cassa dritta, arpeggi a sedicesimi e una melodia eroica che
// sale; la battuta 8 e le ultime due restano sul Mi maggiore per tenere la tensione
const partita = {
  bpm: 152,
  chords: {
    Am: ['A2', 'A3', 'C4', 'E4'], F: ['F2', 'F3', 'A3', 'C4'], C: ['C2', 'G3', 'C4', 'E4'],
    G: ['G2', 'G3', 'B3', 'D4'], E: ['E2', 'G#3', 'B3', 'E4'], Em: ['E2', 'G3', 'B3', 'E4'],
  },
  bass: { pattern: 'R.R.O.R.R.R.O.R.', wave: 'triangle', len: 1.8, vol: 0.34 },
  arp: { pattern: '1231123112311231', wave: 'square', oct: 2, len: 0.9, vol: 0.026 },
  lead: [{ wave: 'square', vol: 0.07 }],
  drums: {
    kick: 'x...x...x...x...', kickVol: 0.5,
    snare: '....x.......x..x', snareVol: 0.22,
    hat: 'x.x.x.x.x.x.x.x.', hatVol: 0.06,
  },
  bars: [
    ['Am', [['A4', 2], ['C5', 2], ['E5', 4], ['D5', 2], ['C5', 2], ['B4', 2], ['C5', 2]], { crash: true }],
    ['F', [['A4', 4], ['F4', 2], ['A4', 2], ['C5', 6], [null, 2]]],
    ['C', [['G4', 2], ['C5', 2], ['E5', 4], ['G5', 4], ['E5', 4]]],
    ['G', [['D5', 4], ['B4', 2], ['D5', 2], ['G5', 6], [null, 2]]],
    ['Am', [['E5', 2], ['E5', 2], ['A5', 4], ['G5', 2], ['E5', 2], ['C5', 4]]],
    ['F', [['F5', 4], ['E5', 2], ['C5', 2], ['A4', 4], ['C5', 4]]],
    ['G', [['B4', 2], ['D5', 2], ['G5', 4], ['F5', 2], ['D5', 2], ['B4', 4]]],
    ['E', [['G#4', 4], ['B4', 4], ['E5', 4], ['G#5', 4]], { drums: { snare: '....x...x.x.xxxx' } }],
    ['F', [['A5', 4], ['G5', 2], ['F5', 2], ['E5', 4], ['C5', 4]], { crash: true }],
    ['G', [['D5', 4], ['E5', 2], ['F5', 2], ['G5', 8]]],
    ['Em', [['E5', 2], ['G5', 2], ['B5', 4], ['A5', 2], ['G5', 2], ['E5', 4]]],
    ['Am', [['A5', 6], ['E5', 2], ['C5', 4], ['A4', 4]]],
    ['F', [['C5', 2], ['F5', 2], ['A5', 4], ['G5', 2], ['F5', 2], ['C5', 4]]],
    ['G', [['B4', 2], ['D5', 2], ['G5', 4], ['A5', 2], ['B5', 2], ['G5', 4]]],
    ['E', [['G#5', 4], ['E5', 4], ['B4', 4], ['E5', 4]]],
    ['E', [['G#5', 2], ['A5', 2], ['B5', 4], [null, 8]], { drums: { snare: 'x.x.x.x.xxxxxxxx' } }],
  ],
};

// 05, livello basso: calma e incoraggiante, niente fanfara; chiude sul Sol (non del tutto risolta: "si può fare meglio")
const fineBasso = {
  bpm: 84,
  volume: 0.9,
  chords: {
    C: ['C2', 'C4', 'E4', 'G4'], Am: ['A2', 'A3', 'C4', 'E4'], F: ['F2', 'A3', 'C4', 'F4'],
    G: ['G2', 'G3', 'B3', 'D4'], Dm7: ['D2', 'F3', 'A3', 'C4'],
  },
  pad: { wave: 'triangle', vol: 0.04, attack: 0.4 },
  bass: { pattern: 'R.......R.......', wave: 'triangle', len: 6, vol: 0.25 },
  arp: { pattern: '1...2...3...2...', wave: 'triangle', oct: 2, len: 3, vol: 0.045 },
  lead: [{ wave: 'triangle', vol: 0.11, attack: 0.03 }],
  drums: { kick: 'x...............', kickVol: 0.25, hat: '........x.......', hatVol: 0.03 },
  bars: [
    ['C', [['E5', 4], ['D5', 4], ['C5', 8]]],
    ['Am', [['C5', 4], ['B4', 4], ['A4', 8]]],
    ['F', [['A4', 4], ['C5', 4], ['F5', 4], ['E5', 4]]],
    ['G', [['D5', 12], [null, 4]]],
    ['C', [['E5', 4], ['G5', 4], ['E5', 4], ['C5', 4]]],
    ['Am', [['C5', 4], ['E5', 4], ['A4', 8]]],
    ['Dm7', [['F4', 4], ['A4', 4], ['D5', 4], ['C5', 4]]],
    ['G', [['B4', 8], ['G4', 8]]],
  ],
};

// 05, livello medio: trionfale. Due battute di squilli con rullante (una volta sola), poi marcia in Do maggiore
const fineMedio = {
  bpm: 116,
  loopFrom: 2,
  chords: {
    C: ['C2', 'C4', 'E4', 'G4'], F: ['F2', 'A3', 'C4', 'F4'], G: ['G2', 'B3', 'D4', 'G4'],
    Am: ['A2', 'A3', 'C4', 'E4'],
  },
  bass: { pattern: 'R...F...R...F...', wave: 'triangle', len: 3, vol: 0.32 },
  arp: { pattern: '1.2.3.2.1.2.3.2.', wave: 'square', oct: 2, len: 1.6, vol: 0.03 },
  lead: [
    { wave: 'square', vol: 0.075 },
    { wave: 'square', vol: 0.03, mult: 0.5 },
  ],
  drums: {
    kick: 'x.......x.......', kickVol: 0.45,
    snare: '....x.......x.x.', snareVol: 0.2,
    hat: '..x...x...x...x.', hatVol: 0.06,
  },
  bars: [
    ['C', [['G4', 2], ['G4', 2], ['G4', 2], ['C5', 10]], { drums: { kick: 'x...............', snare: 'xxxxxxxxxxxxxxxx', hat: '................' } }],
    ['G', [['D5', 2], ['D5', 2], ['D5', 2], ['G5', 10]], { drums: { kick: 'x...............', snare: 'xxxxxxxxxxxxxxxx', hat: '................' } }],
    ['C', [['C5', 3], ['E5', 1], ['G5', 4], ['E5', 4], ['G5', 4]], { crash: true }],
    ['F', [['A5', 4], ['G5', 2], ['F5', 2], ['A5', 4], ['C6', 4]]],
    ['G', [['B5', 4], ['A5', 2], ['G5', 2], ['D5', 4], ['G5', 4]]],
    ['C', [['C6', 8], ['G5', 4], ['E5', 4]]],
    ['Am', [['E5', 4], ['A5', 4], ['C6', 4], ['A5', 4]]],
    ['F', [['C6', 4], ['A5', 2], ['F5', 2], ['A5', 4], ['C6', 4]]],
    ['G', [['D6', 4], ['B5', 2], ['G5', 2], ['D6', 4], ['F6', 4]]],
    ['C', [['E6', 8], ['C6', 4], [null, 4]]],
  ],
};

// 05, livello alto: super trionfale. Re maggiore, più veloce, squilli d'apertura, melodia raddoppiata all'ottava,
// arpeggi a sedicesimi, cassa dritta e piatti ogni quattro battute
const fineAlto = {
  bpm: 132,
  loopFrom: 2,
  chords: {
    D: ['D2', 'D4', 'F#4', 'A4'], G: ['G2', 'G3', 'B3', 'D4'], A: ['A2', 'A3', 'C#4', 'E4'],
    Bm: ['B2', 'B3', 'D4', 'F#4'],
  },
  bass: { pattern: 'R.R.O.R.R.R.O.R.', wave: 'triangle', len: 1.8, vol: 0.34 },
  arp: { pattern: '1231123112311231', wave: 'square', oct: 2, len: 0.9, vol: 0.026 },
  lead: [
    { wave: 'square', vol: 0.075 },
    { wave: 'square', vol: 0.035, mult: 0.5 },
    { wave: 'triangle', vol: 0.05, mult: 2 },
  ],
  drums: {
    kick: 'x...x...x...x...', kickVol: 0.5,
    snare: '....x.......x...', snareVol: 0.24,
    hat: 'x.x.x.x.x.x.x.x.', hatVol: 0.06,
  },
  bars: [
    ['A', [['A4', 2], ['A4', 2], ['A4', 2], ['D5', 4], ['A4', 2], ['D5', 2], ['F#5', 2]], { drums: { kick: 'x.......x.......', snare: 'x.x.x.x.x.x.x.x.', hat: '................' } }],
    ['A', [['E5', 2], ['E5', 2], ['E5', 2], ['A5', 10]], { drums: { kick: 'x...............', snare: 'xxxxxxxxxxxxxxxx', hat: '................' } }],
    ['D', [['D5', 2], ['F#5', 2], ['A5', 4], ['D6', 6], ['A5', 2]], { crash: true }],
    ['G', [['B5', 4], ['A5', 2], ['G5', 2], ['B5', 4], ['D6', 4]]],
    ['A', [['C#6', 4], ['B5', 2], ['A5', 2], ['E5', 4], ['A5', 4]]],
    ['D', [['D6', 8], ['F#5', 4], ['A5', 4]]],
    ['Bm', [['F#5', 4], ['D5', 2], ['B4', 2], ['D5', 4], ['F#5', 4]], { crash: true }],
    ['G', [['G5', 4], ['F#5', 2], ['E5', 2], ['D5', 4], ['B4', 4]]],
    ['A', [['A4', 2], ['B4', 2], ['C#5', 2], ['D5', 2], ['E5', 4], ['A5', 4]]],
    ['D', [['D6', 4], ['A5', 2], ['D6', 2], ['F#6', 8]], { drums: { snare: '....x.......xxxx' } }],
  ],
};

// Modalità finale (grafica scura, nano malvagio), tutorial 01–02: cattiva e lenta. Re minore a 72 bpm, battito di
// cuore nella cassa, carillon stonato in alto e una melodia che scivola sul tritono (Sol# sul Re minore) e sul Mi
// bemolle napoletano
const incubo = {
  bpm: 72,
  chords: {
    Dm: ['D2', 'D3', 'F3', 'A3'], Bb: ['Bb1', 'Bb2', 'D3', 'F3'], Gm: ['G1', 'G2', 'Bb2', 'D3'],
    A: ['A1', 'A2', 'C#3', 'E3'], Eb: ['Eb2', 'Eb3', 'G3', 'Bb3'],
  },
  pad: { wave: 'sawtooth', vol: 0.022, attack: 0.8 },
  bass: { pattern: 'R.......R.......', wave: 'triangle', len: 8, vol: 0.3 },
  arp: { pattern: '3..2..1..2..3...', wave: 'triangle', oct: 4, len: 2.5, vol: 0.03 },
  lead: [
    { wave: 'square', vol: 0.045, attack: 0.04 },
    { wave: 'sawtooth', vol: 0.018, mult: 0.5, attack: 0.04 },
  ],
  drums: { kick: 'x..x............', kickVol: 0.45 },
  bars: [
    ['Dm', [['D5', 6], ['F5', 2], ['E5', 4], ['C#5', 4]]],
    ['Bb', [['D5', 4], ['A4', 4], ['Bb4', 6], [null, 2]]],
    ['Gm', [['G4', 4], ['Bb4', 2], ['D5', 2], ['C#5', 4], ['Bb4', 4]]],
    ['A', [['A4', 8], ['C#5', 4], ['E5', 4]]],
    ['Dm', [['F5', 4], ['E5', 2], ['F5', 2], ['G#5', 6], [null, 2]]],
    ['Eb', [['G5', 4], ['F5', 2], ['Eb5', 2], ['D5', 8]]],
    ['Gm', [['Bb4', 4], ['A4', 2], ['G4', 2], ['F4', 4], ['E4', 4]]],
    ['A', [['C#5', 4], ['D5', 2], ['E5', 2], ['A4', 6], [null, 2]], { drums: { kick: 'x..x....x..x....' } }],
  ],
};

// Modalità finale, partita 03–04: cattiva ma movimentata. Mi minore armonico a 168 bpm, basso al galoppo, doppia cassa,
// charleston a sedicesimi e un riff tagliente (Fa = secondo grado abbassato, Si maggiore con il Re# che "punge")
const assalto = {
  bpm: 168,
  chords: {
    Em: ['E2', 'E3', 'G3', 'B3'], F: ['F2', 'F3', 'A3', 'C4'], C: ['C2', 'C3', 'E3', 'G3'],
    B: ['B1', 'B2', 'D#3', 'F#3'], Am: ['A1', 'A2', 'C3', 'E3'], D: ['D2', 'D3', 'F#3', 'A3'],
  },
  bass: { pattern: 'R.RRO.RRR.RRO.RR', wave: 'sawtooth', len: 0.8, vol: 0.13 },
  arp: { pattern: '3.2.1.2.3.2.1.2.', wave: 'square', oct: 2, len: 0.9, vol: 0.022 },
  lead: [
    { wave: 'sawtooth', vol: 0.05 },
    { wave: 'square', vol: 0.028, mult: 0.5 },
  ],
  drums: {
    kick: 'x.x.x.x.x.x.x.x.', kickVol: 0.45,
    snare: '....x.......x...', snareVol: 0.24,
    hat: 'xxxxxxxxxxxxxxxx', hatVol: 0.04,
  },
  bars: [
    ['Em', [['E5', 2], ['F5', 2], ['E5', 2], ['B4', 2], ['E5', 2], ['G5', 2], ['F#5', 2], ['E5', 2]], { crash: true }],
    ['F', [['F5', 2], ['A5', 2], ['G5', 2], ['F5', 2], ['E5', 4], ['C5', 4]]],
    ['Em', [['B4', 2], ['E5', 2], ['G5', 2], ['B5', 2], ['A5', 2], ['G5', 2], ['F#5', 2], ['G5', 2]]],
    ['B', [['D#5', 4], ['F#5', 4], ['B5', 6], [null, 2]]],
    ['C', [['G5', 2], ['E5', 2], ['C5', 2], ['E5', 2], ['G5', 4], ['C6', 4]]],
    ['Am', [['A5', 2], ['C6', 2], ['B5', 2], ['A5', 2], ['E5', 4], ['C5', 4]]],
    ['F', [['F5', 4], ['E5', 2], ['F5', 2], ['A5', 4], ['G5', 4]]],
    ['B', [['F#5', 2], ['D#5', 2], ['B4', 2], ['D#5', 2], ['F#5', 2], ['A5', 2], ['B5', 4]], { drums: { snare: '....x...x.x.xxxx' } }],
    ['Em', [['E6', 4], ['D#6', 2], ['E6', 2], ['B5', 4], ['G5', 4]], { crash: true }],
    ['F', [['A5', 4], ['G5', 2], ['F5', 2], ['E5', 4], ['F5', 4]]],
    ['D', [['F#5', 2], ['A5', 2], ['D6', 4], ['C6', 2], ['A5', 2], ['F#5', 4]]],
    ['B', [['B5', 4], ['A5', 2], ['G5', 2], ['F#5', 2], ['D#5', 2], ['B4', 4]], { drums: { snare: 'x.x.x.x.xxxxxxxx' } }],
  ],
};

export const CANZONI = {
  titolo,
  preparazione,
  partita,
  fine_basso: fineBasso,
  fine_medio: fineMedio,
  fine_alto: fineAlto,
  incubo,
  assalto,
};
