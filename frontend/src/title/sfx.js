// Effetti sonori del gioco, generati dal browser come la musica (nessun file audio).
// suona('seleziona' | 'avanti' | 'giusta' | 'sbagliata' | 'fiche_tick' | 'jackpot'), puntata(livello 0–3).
import { audioEffetti } from './music.js';

let rumore = null; // un secondo di rumore bianco, riusato da tutti gli effetti

function base() {
  const a = audioEffetti();
  if (!a) return null;
  if (!rumore || rumore.sampleRate !== a.ctx.sampleRate) {
    rumore = a.ctx.createBuffer(1, a.ctx.sampleRate, a.ctx.sampleRate);
    const d = rumore.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return a;
}

function nota({ ctx, uscita }, type, f, t, dur, vol, glide) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(uscita);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function soffio({ ctx, uscita }, t, dur, vol, tipo, freq, q = 1) {
  const s = ctx.createBufferSource();
  s.buffer = rumore;
  s.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ctx.createBiquadFilter();
  f.type = tipo;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f);
  f.connect(g);
  g.connect(uscita);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.02);
}

// Il "clac" di una fiche di plastica che ne colpisce un'altra: rumore stretto sugli acuti + un tic metallico
function clac(a, t, vol) {
  soffio(a, t, 0.018 + Math.random() * 0.025, vol, 'bandpass', 2600 + Math.random() * 2600, 4);
  nota(a, 'sine', 3000 + Math.random() * 1800, t, 0.03, vol * 0.25);
}

// Tante fiche in "durata" secondi, più fitte all'inizio (cadono e poi si assestano)
function mucchio(a, t, quante, durata, vol) {
  for (let i = 0; i < quante; i++) {
    const p = (i / quante) ** 1.6;
    clac(a, t + p * durata + Math.random() * 0.02, vol * (1 - 0.5 * p) * (0.7 + Math.random() * 0.3));
  }
}

const EFFETTI = {
  // risposta scelta: blip corto e morbido
  seleziona(a, t) {
    nota(a, 'square', 660, t, 0.06, 0.06);
    nota(a, 'square', 990, t + 0.045, 0.07, 0.05);
  },
  // pulsanti (Avanti, Inizia, Home…): clic legnoso
  avanti(a, t) {
    nota(a, 'triangle', 520, t, 0.05, 0.25, 380);
    soffio(a, t, 0.03, 0.12, 'highpass', 3000);
    nota(a, 'square', 880, t + 0.05, 0.08, 0.04);
  },
  // risposta giusta: arpeggio che sale e scintilla finale
  giusta(a, t) {
    [1047, 1319, 1568].forEach((f, i) => nota(a, 'square', f, t + i * 0.07, 0.12, 0.07)); // Do Mi Sol
    nota(a, 'square', 2093, t + 0.21, 0.35, 0.07);
    nota(a, 'triangle', 1047, t + 0.21, 0.35, 0.12);
  },
  // risposta sbagliata (o tempo scaduto): due note che scendono, un po' stonate
  sbagliata(a, t) {
    nota(a, 'square', 311, t, 0.16, 0.08, 294);
    nota(a, 'square', 233, t + 0.16, 0.4, 0.08, 196);
    nota(a, 'triangle', 116, t + 0.16, 0.4, 0.2, 98);
  },
  // una fiche sola: quando si sposta la puntata
  fiche_tick(a, t) {
    clac(a, t, 0.22);
  },
  // vincita enorme: cascata di fiche lunga e fanfara
  jackpot(a, t) {
    mucchio(a, t, 70, 2.2, 0.5);
    soffio(a, t, 1.2, 0.08, 'lowpass', 900);
    [523, 659, 784, 1047, 784, 1047, 1319, 1568].forEach((f, i) =>
      nota(a, 'square', f, t + i * 0.09, i === 7 ? 0.6 : 0.14, 0.07),
    );
    nota(a, 'triangle', 262, t + 0.63, 0.6, 0.2);
  },
};

export function suona(nome) {
  const a = base();
  if (a && EFFETTI[nome]) EFFETTI[nome](a, a.ctx.currentTime + 0.01);
}

// Fiche puntate sul tavolo: 0 minimo, 1 circa metà, 2 circa tre quarti, 3 tutto il saldo
const PUNTATE = [
  { quante: 3, durata: 0.12, vol: 0.3 },
  { quante: 7, durata: 0.32, vol: 0.4 },
  { quante: 12, durata: 0.55, vol: 0.5 },
  { quante: 26, durata: 1.0, vol: 0.65, tonfo: true },
];

export function livelloPuntata(stake, saldo) {
  const f = saldo > 0 ? stake / saldo : 0;
  if (f >= 0.999) return 3;
  if (f >= 0.7) return 2;
  if (f >= 0.45) return 1;
  return 0;
}

export function puntata(livello) {
  const a = base();
  if (!a) return;
  const p = PUNTATE[Math.max(0, Math.min(3, livello))];
  const t = a.ctx.currentTime + 0.01;
  if (p.tonfo) {
    // tutto il saldo: le fiche vengono lanciate, tonfo sul tavolo e strisciata sul panno
    nota(a, 'sine', 120, t, 0.25, 0.5, 50);
    soffio(a, t, 0.5, 0.12, 'lowpass', 700);
  }
  mucchio(a, t, p.quante, p.durata, p.vol);
}
