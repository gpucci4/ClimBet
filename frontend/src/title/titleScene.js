// Costruisce la scena animata della schermata titolo dentro l'elemento `world`.
// Portata da ClimBetter_schermata_animata.html: stessa logica, ma restituisce una funzione
// che ferma timer e animazioni quando React smonta la schermata.
import CFG from './titleConfig.json';

const U = (n) => `calc(var(--u) * ${n})`;
const rnd = (a, b) => a + Math.random() * (b - a);

// Punti dove compaiono le scintille (coordinate dell'immagine originale)
const HOT = [[835, 335], [650, 360], [750, 365], [920, 365], [1010, 365], [700, 320], [975, 320], [840, 290], [840, 105], [800, 150], [880, 150], [250, 285], [1370, 285]];

export function buildTitleScene(world) {
  const cleanups = [];

  function place(el, [x, y, w, h]) {
    el.style.left = U(x);
    el.style.top = U(y);
    if (w != null) {
      el.style.width = U(w);
      el.style.height = U(h);
    }
    return el;
  }

  function add(tag, cls, box, src) {
    const el = document.createElement(tag);
    el.className = 'layer ' + (cls || '');
    if (src) {
      el.src = src;
      if (tag === 'img') el.alt = '';
    }
    if (box) place(el, box);
    world.appendChild(el);
    return el;
  }

  // 1) sfondo
  const base = add('img', '', null, CFG.base);
  base.id = 'base';

  // 2) nuvole: ognuna scorre con la sua velocità
  CFG.clouds.forEach((c, i) => {
    const el = add('img', 'cloud', c.box, c.src);
    const [bx, , bw] = c.box;
    let a1 = -60;
    let a2 = 60;
    if (bx <= 0) { a1 = -80; a2 = 0; } // tagliata dal bordo sinistro
    else if (bx + bw >= CFG.W) { a1 = 0; a2 = 80; } // tagliata dal bordo destro
    else if (i % 2) { a1 = 60; a2 = -60; }
    el.style.setProperty('--dur', 22 + ((i * 7) % 17) + 's');
    el.style.setProperty('--delay', -i * 4.7 + 's');
    el.style.setProperty('--a1', a1);
    el.style.setProperty('--a2', a2);
  });

  // 3) sole
  add('div', '').id = 'rays';
  add('div', '').id = 'glow';

  // 4) alberi che ondeggiano ancorati alla base
  CFG.trees.forEach((t, i) => {
    const [x, y, w, h] = t.box;
    const el = add('img', 'tree', t.box, t.src);
    el.style.transformOrigin = `${(((t.anchor[0] - x) / w) * 100).toFixed(1)}% ${(((t.anchor[1] - y) / h) * 100).toFixed(1)}%`;
    el.style.setProperty('--dur', 2.9 + i * 0.6 + 's');
    el.style.setProperty('--delay', -i * 1.3 + 's');
  });

  // 5) gradini che si accendono
  Object.entries(CFG.stairs).forEach(([id, s]) => {
    add('img', 'stairs', s.box, s.src).id = id;
  });

  // 6) rombo sulla i
  add('img', '', CFG.diamond.box, CFG.diamond.src).id = 'diamond';

  // 7) bandiera: onda calcolata colonna per colonna
  const F = CFG.flag;
  const PAD = 16;
  const fc = add('canvas', '', [F.box[0], F.box[1] - PAD, F.box[2] + PAD, F.box[3] + PAD * 2]);
  fc.width = F.box[2] + PAD;
  fc.height = F.box[3] + PAD * 2;
  const fctx = fc.getContext('2d');
  fctx.imageSmoothingEnabled = false;
  const fimg = new Image();
  fimg.src = F.src;
  const t0 = performance.now();
  let raf = 0;
  function drawFlag(now) {
    const t = (now - t0) / 1000;
    fctx.clearRect(0, 0, fc.width, fc.height);
    if (fimg.complete && fimg.naturalWidth) {
      const w = fimg.naturalWidth;
      const h = fimg.naturalHeight;
      const pole = F.pole;
      for (let sx = pole; sx < w; sx++) {
        const d = (sx - pole) / (w - pole); // 0 al palo, 1 alla punta
        const amp = 2 + 7 * d;
        const wave = Math.sin(t * 7.5 - d * 6.2) + 0.45 * Math.sin(t * 11.7 - d * 10.5 + 1.3) + 0.25 * Math.sin(t * 17 - d * 15);
        const gust = 0.75 + 0.25 * Math.sin(t * 1.3); // raffica lenta
        const dy = amp * wave * gust;
        const sc = 1 + d * 0.16 * Math.sin(t * 7.5 - d * 6.2 + 1.6) * gust; // il tessuto si gonfia
        const dx = -d * d * 5 * (0.5 + 0.5 * Math.sin(t * 7.5 - d * 6.2 + 0.8));
        fctx.drawImage(fimg, sx, 0, 1, h, sx + dx, PAD + dy + (h * (1 - sc)) / 2, 1.05, h * sc);
      }
    }
    raf = requestAnimationFrame(drawFlag);
  }
  raf = requestAnimationFrame(drawFlag);
  cleanups.push(() => cancelAnimationFrame(raf));

  // 8) nani con occhiolino
  ['gl', 'gr'].forEach((k, i) => {
    const g = CFG[k];
    const w = CFG[i ? 'winkR' : 'winkL'];
    const el = add('div', 'gnome', g.box);
    el.id = k;
    const a = document.createElement('img');
    a.src = g.src;
    a.alt = '';
    el.appendChild(a);
    const wk = document.createElement('img');
    wk.className = 'wink';
    wk.src = w.src;
    wk.alt = '';
    wk.style.left = ((w.box[0] - g.box[0]) / g.box[2]) * 100 + '%';
    wk.style.top = ((w.box[1] - g.box[1]) / g.box[3]) * 100 + '%';
    wk.style.width = (w.box[2] / g.box[2]) * 100 + '%';
    wk.style.height = (w.box[3] / g.box[3]) * 100 + '%';
    el.appendChild(wk);
  });

  // 9) riflesso sulla scritta
  const sh = add('div', '', CFG.logo.box);
  sh.id = 'shine';
  sh.style.webkitMaskImage = sh.style.maskImage = `url(${CFG.logo.src})`;

  // 10) scintille
  const sparks = document.createElement('div');
  world.appendChild(sparks);
  const timeouts = new Set();
  function later(fn, ms) {
    const id = setTimeout(() => {
      timeouts.delete(id);
      fn();
    }, ms);
    timeouts.add(id);
  }
  function spark(x, y, size, dur) {
    const s = document.createElement('div');
    s.className = 'spark';
    s.style.left = U(x);
    s.style.top = U(y);
    s.style.width = s.style.height = U(size);
    s.style.setProperty('--d', dur + 's');
    sparks.appendChild(s);
    later(() => s.remove(), dur * 1000 + 200);
  }
  const sparkTimer = setInterval(() => {
    if (document.hidden) return;
    const [x, y] = HOT[Math.floor(Math.random() * HOT.length)];
    spark(x + rnd(-15, 15), y + rnd(-12, 12), rnd(14, 38), rnd(0.9, 2));
  }, 280);
  // una scintilla su ogni gradino che si accende (stesso ciclo di 7 s dell'animazione CSS)
  function stairCycle() {
    if (document.hidden) return;
    CFG.stairPts.forEach(([x, y, t]) => later(() => spark(x, y, 26, 0.7), t * 1000));
  }
  stairCycle();
  const stairTimer = setInterval(stairCycle, 7000);

  cleanups.push(() => {
    clearInterval(sparkTimer);
    clearInterval(stairTimer);
    timeouts.forEach(clearTimeout);
    world.replaceChildren();
  });

  return {
    // scoppio di scintille quando il giocatore preme per iniziare
    burst() {
      for (let i = 0; i < 8; i++) {
        later(() => spark(...HOT[i % HOT.length], rnd(20, 40), 1.2), i * 70);
      }
    },
    destroy() {
      cleanups.forEach((fn) => fn());
    },
  };
}

export const TITLE_SIZE = { W: CFG.W, H: CFG.H };
