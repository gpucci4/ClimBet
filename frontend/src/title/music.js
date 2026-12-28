// Musica chiptune del gioco, generata dal browser (Web Audio): un piccolo sequencer che suona gli spartiti di
// canzoni.js. La musica parte al primo click (i browser non fanno partire l'audio da soli) e continua tra le
// schermate; playTrack() passa da una canzone all'altra con una breve dissolvenza.
import { CANZONI } from './canzoni.js';

const VOLUME = 0.55;
const VOLUME_EFFETTI = 0.8;
const CHIAVE_MUTO = 'climbetter.musicaMuta';
const SEMITONI = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

// "C#5" → frequenza in Hz
export function hz(nota) {
  const m = /^([A-G])([#b]?)(\d)$/.exec(nota);
  if (!m) throw new Error(`Nota non valida: ${nota}`);
  const midi = 12 * (Number(m[3]) + 1) + SEMITONI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  return 440 * 2 ** ((midi - 69) / 12);
}

// Melodia di una battuta ([nota, durata], …) → 16 caselle: in ogni casella la nota che parte lì, o null
export function righeMelodia(melodia) {
  const riga = new Array(16).fill(null);
  let p = 0;
  for (const [nota, durata] of melodia) {
    if (nota && p < 16) riga[p] = [nota, durata];
    p += durata;
  }
  return riga;
}

let ctx = null;
let master = null;
let effetti = null; // uscita degli effetti sonori (sfx.js), spenta insieme alla musica
let timer = null;
let noiseBuf = null;
let attiva = null; // { nome, def, gain, righe, step, nextT, passo }
let richiesta = 'titolo';
let muted = (() => {
  try {
    return localStorage.getItem(CHIAVE_MUTO) === '1';
  } catch {
    return false;
  }
})();

function tone(out, type, f, t, dur, vol, { glide, attack = 0.008, sustain = false } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  if (sustain) g.gain.setValueAtTime(vol, t + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(out, t, dur, vol, hp) {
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
  g.connect(out);
  s.start(t);
  s.stop(t + dur + 0.02);
}

// Indice della battuta da suonare al passo i: dopo l'ultima si ricomincia da loopFrom (l'intro non si ripete)
export function battutaAlPasso(def, i) {
  const n = def.bars.length;
  const da = def.loopFrom ?? 0;
  const b = Math.floor(i / 16);
  return b < n ? b : da + ((b - da) % (n - da));
}

const colpo = (pattern, s) => Boolean(pattern) && pattern[s] !== undefined && pattern[s] !== '.';

function suonaPasso(a, i, t) {
  const { def, gain: out, passo } = a;
  const bi = battutaAlPasso(def, i);
  const s = i % 16;
  const [nomeAccordo, , opzioni = {}] = def.bars[bi];
  const ch = def.chords[nomeAccordo];

  if (def.pad && s === 0) {
    ch.slice(1).forEach((n) => tone(out, def.pad.wave, hz(n), t, passo * 16, def.pad.vol, { attack: def.pad.attack, sustain: true }));
  }
  if (def.bass && colpo(def.bass.pattern, s)) {
    const r = hz(ch[0]);
    const c = def.bass.pattern[s];
    tone(out, def.bass.wave, c === 'F' ? r * 1.5 : c === 'O' ? r * 2 : r, t, passo * def.bass.len, def.bass.vol);
  }
  if (def.arp && colpo(def.arp.pattern, s)) {
    const k = ((Number(def.arp.pattern[s]) - 1) % (ch.length - 1)) + 1;
    tone(out, def.arp.wave, hz(ch[k]) * (def.arp.oct ?? 1), t, passo * def.arp.len, def.arp.vol);
  }
  const nota = a.righe[bi][s];
  if (nota) {
    def.lead.forEach((v) =>
      tone(out, v.wave, hz(nota[0]) * (v.mult ?? 1), t, passo * nota[1] * 0.92, v.vol, { attack: v.attack }),
    );
  }
  const dr = { ...def.drums, ...opzioni.drums };
  if (colpo(dr.kick, s)) tone(out, 'sine', 150, t, 0.13, dr.kickVol ?? 0.5, { glide: 42 });
  if (colpo(dr.snare, s)) noise(out, t, 0.12, dr.snareVol ?? 0.22, 1400);
  if (colpo(dr.hat, s)) noise(out, t, 0.04, dr.hatVol ?? 0.09, 7000);
  if (opzioni.crash && s === 0) noise(out, t, 1.4, 0.16, 4000);
}

function scheduler() {
  const a = attiva;
  if (!a) return;
  while (a.nextT < ctx.currentTime + 0.2) {
    suonaPasso(a, a.step, a.nextT);
    a.nextT += a.passo;
    a.step++;
  }
}

function avviaCanzone(nome) {
  const def = CANZONI[nome];
  if (!def) return;
  const ora = ctx.currentTime;
  if (attiva) {
    // la canzone di prima sfuma (le note già programmate finiscono dentro la dissolvenza)
    const vecchio = attiva.gain;
    vecchio.gain.cancelScheduledValues(ora);
    vecchio.gain.setTargetAtTime(0, ora, 0.25);
    setTimeout(() => vecchio.disconnect(), 2500);
  }
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, ora);
  gain.gain.setTargetAtTime(def.volume ?? 1, ora + 0.2, 0.15);
  gain.connect(master);
  attiva = {
    nome, def, gain, righe: def.bars.map(([, melodia]) => righeMelodia(melodia)),
    step: 0, nextT: ora + 0.3, passo: 60 / def.bpm / 4,
  };
}

function onVisibility() {
  if (!ctx) return;
  if (document.hidden) ctx.suspend();
  else ctx.resume();
}

// Va chiamata dentro un click o un tasto: i browser fanno partire l'audio solo dopo un gesto del giocatore.
export function startMusic() {
  if (ctx) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : VOLUME;
  master.connect(comp);
  effetti = ctx.createGain();
  effetti.gain.value = muted ? 0 : VOLUME_EFFETTI;
  effetti.connect(comp);
  comp.connect(ctx.destination);
  avviaCanzone(richiesta);
  timer = setInterval(scheduler, 25);
  document.addEventListener('visibilitychange', onVisibility);
}

// Sceglie la canzone (nomi in canzoni.js). Se la musica non è ancora partita, la ricorda per quando partirà.
export function playTrack(nome) {
  richiesta = nome;
  if (ctx && attiva?.nome !== nome) avviaCanzone(nome);
}

export function setMuted(m) {
  muted = m;
  try {
    localStorage.setItem(CHIAVE_MUTO, m ? '1' : '0');
  } catch {
    // localStorage non disponibile (es. navigazione privata): vale solo per questa visita
  }
  if (master) master.gain.setTargetAtTime(m ? 0 : VOLUME, ctx.currentTime, 0.05);
  if (effetti) effetti.gain.setTargetAtTime(m ? 0 : VOLUME_EFFETTI, ctx.currentTime, 0.05);
}

export function isMuted() {
  return muted;
}

export function stopMusic() {
  clearInterval(timer);
  timer = null;
  document.removeEventListener('visibilitychange', onVisibility);
  if (ctx) {
    ctx.close().catch(() => {});
    ctx = null;
    master = null;
    effetti = null;
    noiseBuf = null;
    attiva = null;
  }
}

// Per gli effetti sonori (sfx.js): contesto audio e uscita. Se l'audio non è ancora partito lo avvia (gli effetti
// arrivano sempre da un click, quindi il browser lo permette). null se il browser non ha Web Audio.
export function audioEffetti() {
  startMusic();
  return ctx ? { ctx, uscita: effetti } : null;
}

// Nome della canzone che sta suonando (null se la musica non è partita): per le prove e il debug
export function canzoneAttiva() {
  return attiva?.nome ?? null;
}
