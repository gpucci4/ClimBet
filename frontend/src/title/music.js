// Musichetta chiptune della schermata titolo, generata dal browser (Web Audio).
// Portata da ClimBetter_schermata_animata.html senza cambiare note e suoni.
// Per usare un file audio invece della musica generata: mettilo in public/ e scrivi qui il percorso, es. "/title/canzone.mp3".
const MUSIC_URL = '';

const BPM = 138;
const STEP = 60 / BPM / 4;
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const midi = (n) => 12 * (parseInt(n.slice(-1)) + 1) + N[n[0]];
const hz = (n) => 440 * Math.pow(2, (midi(n) - 69) / 12);
const CH = {
  C: ['C2', 'E3', 'G3'], Am: ['A2', 'C3', 'E3'], F: ['F2', 'A2', 'C3'],
  G: ['G2', 'B2', 'D3'], Em: ['E2', 'G2', 'B2'],
};
const PROG = ['C', 'Am', 'F', 'G', 'C', 'Am', 'F', 'G', 'F', 'G', 'Em', 'Am', 'F', 'G', 'C', 'C'];
const MEL = [
  [['E5', 2], ['G5', 2], ['C6', 4], ['G5', 2], ['E5', 2], ['G5', 4]],
  [['A5', 2], ['C6', 2], ['E6', 4], ['C6', 2], ['A5', 2], ['C6', 4]],
  [['A5', 2], ['C6', 2], ['F6', 4], ['E6', 2], ['D6', 2], ['C6', 4]],
  [['B5', 2], ['D6', 2], ['G6', 4], ['F6', 2], ['D6', 2], ['B5', 4]],
  [['C6', 4], ['B5', 2], ['C6', 2], ['E6', 4], ['G6', 4]],
  [['E6', 4], ['D6', 2], ['C6', 2], ['A5', 4], ['C6', 4]],
  [['F6', 4], ['E6', 2], ['D6', 2], ['C6', 4], ['A5', 4]],
  [['G5', 2], ['B5', 2], ['D6', 4], ['G6', 4], [null, 4]],
  [['A5', 4], ['C6', 4], ['F6', 4], ['C6', 4]],
  [['B5', 4], ['D6', 4], ['G6', 4], ['D6', 4]],
  [['G5', 4], ['B5', 4], ['E6', 4], ['B5', 4]],
  [['A5', 4], ['C6', 4], ['E6', 4], ['C6', 2], ['A5', 2]],
  [['C6', 2], ['D6', 2], ['E6', 2], ['F6', 2], ['A6', 4], ['F6', 4]],
  [['D6', 2], ['E6', 2], ['F6', 2], ['G6', 2], ['B6', 4], ['G6', 4]],
  [['E6', 4], ['C6', 4], ['G5', 4], ['E5', 4]],
  [['G5', 2], ['A5', 2], ['B5', 2], ['D6', 2], ['C6', 8]],
];
const LEAD = MEL.map((bar) => {
  const row = new Array(16).fill(null);
  let p = 0;
  bar.forEach(([n, d]) => {
    row[p] = n ? [n, d] : null;
    p += d;
  });
  return row;
});

let ctx = null;
let master = null;
let audioEl = null;
let timer = null;
let noiseBuf = null;
let step = 0;
let nextT = 0;
let muted = false;

function tone(type, f, t, dur, vol, glideTo) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(t, dur, vol, hp) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = hp;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f);
  f.connect(g);
  g.connect(master);
  s.start(t);
  s.stop(t + dur + 0.02);
}

function playStep(i, t) {
  const bar = Math.floor(i / 16) % 16;
  const s = i % 16;
  const ch = CH[PROG[bar]];
  if (s % 4 === 0) {
    const root = hz(ch[0]);
    tone('triangle', s % 8 === 0 ? root : root * 1.5, t, STEP * 3.2, 0.34);
  }
  if (s % 2 === 0) {
    const notes = [ch[1], ch[2], ch[1], ch[2]];
    tone('square', hz(notes[(s / 2) % 4]) * 2, t, STEP * 1.6, 0.035);
  }
  const L = LEAD[bar][s];
  if (L) tone('square', hz(L[0]), t, STEP * L[1] * 0.92, 0.075);
  if (s === 0 || s === 8) tone('sine', 150, t, 0.13, 0.5, 42);
  if (s === 4 || s === 12) noise(t, 0.12, 0.22, 1400);
  if (s % 4 === 2) noise(t, 0.04, 0.09, 7000);
}

function scheduler() {
  while (nextT < ctx.currentTime + 0.2) {
    playStep(step, nextT);
    nextT += STEP;
    step++;
  }
}

function onVisibility() {
  if (!ctx) return;
  if (document.hidden) ctx.suspend();
  else ctx.resume();
}

// Va chiamata dentro un click: i browser fanno partire l'audio solo dopo un gesto del giocatore.
export function startMusic() {
  if (ctx || audioEl) return;
  if (MUSIC_URL) {
    audioEl = new Audio(MUSIC_URL);
    audioEl.loop = true;
    audioEl.volume = 0.7;
    audioEl.muted = muted;
    audioEl.play().catch(() => {});
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.55;
  master.connect(comp);
  comp.connect(ctx.destination);
  step = 0;
  nextT = ctx.currentTime + 0.1;
  timer = setInterval(scheduler, 25);
  document.addEventListener('visibilitychange', onVisibility);
}

export function setMuted(m) {
  muted = m;
  if (audioEl) audioEl.muted = m;
  if (master) master.gain.setTargetAtTime(m ? 0 : 0.55, ctx.currentTime, 0.05);
}

export function isMuted() {
  return muted;
}

export function stopMusic() {
  clearInterval(timer);
  timer = null;
  document.removeEventListener('visibilitychange', onVisibility);
  if (audioEl) {
    audioEl.pause();
    audioEl = null;
  }
  if (ctx) {
    ctx.close().catch(() => {});
    ctx = null;
    master = null;
    noiseBuf = null;
  }
}
