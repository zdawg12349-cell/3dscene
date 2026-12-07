// Every surface texture in the scene is painted here on a canvas at load time.
// No image files, no downloaded models: wood, stone, knit, plaid, needles,
// frost and paper are all drawn procedurally.
import * as THREE from 'three';
import { rng, fbm, clamp } from './util.js';

let ANISO = 8;
export function setAnisotropy(n) { ANISO = n; }

export function makeCanvas(w, h = w) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function toTex(c, { srgb = true, repeat = [1, 1], wrap = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (wrap) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = ANISO;
  return t;
}

const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

// Tileable grayscale fbm, reused as an overlay on many textures.
const noiseCache = new Map();
function noiseTile(size = 256, scale = 8, oct = 4, seed = 1) {
  const key = `${size}-${scale}-${oct}-${seed}`;
  if (noiseCache.has(key)) return noiseCache.get(key);
  const c = makeCanvas(size), g = c.getContext('2d');
  const img = g.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const v = fbm((x / size) * scale, (y / size) * scale, oct, seed, scale);
      const i = (y * size + x) * 4;
      const b = clamp((v - 0.5) * 2.2 + 0.5, 0, 1) * 255;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = b;
      img.data[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  noiseCache.set(key, c);
  return c;
}

function overlayNoise(g, w, h, { alpha = 0.25, mode = 'overlay', scale = 8, seed = 1, stretchX = 1, stretchY = 1 } = {}) {
  const n = noiseTile(256, scale, 4, seed);
  g.save();
  g.globalAlpha = alpha;
  g.globalCompositeOperation = mode;
  const tw = 256 * stretchX * (w / 512), th = 256 * stretchY * (h / 512);
  for (let y = 0; y < h; y += th) for (let x = 0; x < w; x += tw) g.drawImage(n, x, y, tw, th);
  g.restore();
}

// ---------------------------------------------------------------- wood floor
export function floorPlanks({ seed = 3, hue = 24, light = 30, rows = 7, size = 1024 } = {}) {
  const r = rng(seed);
  const W = size, H = size;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  const rowH = H / rows;
  for (let row = 0; row < rows; row++) {
    const y0 = row * rowH;
    // Joints across the row, cyclic so the texture tiles.
    const joints = [];
    let x = r() * W;
    const start = x;
    while (x < start + W - 180) { joints.push(x % W); x += 260 + r() * 420; }
    joints.sort((a, b) => a - b);
    for (let j = 0; j < joints.length; j++) {
      const xa = joints[j];
      let xb = j + 1 < joints.length ? joints[j + 1] : joints[0] + W;
      const base = { h: hue + (r() - 0.5) * 8, s: 36 + r() * 14, l: light + (r() - 0.5) * 12 };
      for (const off of [0, -W]) {
        const px = xa + off, pw = xb - xa;
        if (px + pw < 0 || px > W) continue;
        g.save();
        g.beginPath(); g.rect(px, y0, pw, rowH); g.clip();
        const grad = g.createLinearGradient(0, y0, 0, y0 + rowH);
        grad.addColorStop(0, hsl(base.h, base.s, base.l + 2));
        grad.addColorStop(0.5, hsl(base.h + 2, base.s, base.l));
        grad.addColorStop(1, hsl(base.h, base.s, base.l - 3));
        g.fillStyle = grad; g.fillRect(px, y0, pw, rowH);
        // Grain: long wavy streaks.
        const pr = rng(Math.floor(xa * 13 + row * 101 + seed));
        for (let k = 0; k < 70; k++) {
          const yy = y0 + pr() * rowH;
          const amp = 1 + pr() * 4, fr = 0.004 + pr() * 0.01, ph = pr() * 6.28;
          g.beginPath();
          for (let xx = px - 10; xx <= px + pw + 10; xx += 12) {
            const yv = yy + Math.sin(xx * fr + ph) * amp + Math.sin(xx * fr * 3.1 + ph) * amp * 0.3;
            if (xx === px - 10) g.moveTo(xx, yv); else g.lineTo(xx, yv);
          }
          const dark = pr() < 0.7;
          g.strokeStyle = dark ? `rgba(35,16,6,${0.05 + pr() * 0.14})` : `rgba(255,214,160,${0.03 + pr() * 0.06})`;
          g.lineWidth = 0.6 + pr() * 2.2;
          g.stroke();
        }
        // Occasional knot.
        if (pr() < 0.45) {
          const kx = px + 40 + pr() * (pw - 80), ky = y0 + rowH * (0.3 + pr() * 0.4);
          const kr = 6 + pr() * 10;
          const kg = g.createRadialGradient(kx, ky, 0, kx, ky, kr * 2.2);
          kg.addColorStop(0, 'rgba(30,12,4,0.85)');
          kg.addColorStop(0.35, 'rgba(60,28,10,0.5)');
          kg.addColorStop(1, 'rgba(60,28,10,0)');
          g.fillStyle = kg;
          g.beginPath(); g.ellipse(kx, ky, kr * 2.6, kr, 0, 0, Math.PI * 2); g.fill();
        }
        g.restore();
        // End joint.
        g.fillStyle = 'rgba(18,8,3,0.85)';
        g.fillRect(px - 1, y0, 2.5, rowH);
      }
    }
    // Long seam between rows, with a faint highlight below it.
    g.fillStyle = 'rgba(14,6,2,0.9)';
    g.fillRect(0, y0, W, 3);
    g.fillStyle = 'rgba(255,200,150,0.07)';
    g.fillRect(0, y0 + 3, W, 2);
  }
  overlayNoise(g, W, H, { alpha: 0.18, scale: 16, seed: seed + 5, stretchX: 4, stretchY: 0.5 });
  return toTex(c);
}

// ---------------------------------------------------------------- log wall wood
// Canvas x wraps around the log, canvas y runs along its length.
export function logWood({ seed = 7, hue = 28, light = 42 } = {}) {
  const r = rng(seed);
  const W = 512, H = 1024;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, W, 0);
  // Darker toward the top and bottom of the log (x = 0.25 and 0.75 wrap the sides).
  grad.addColorStop(0, hsl(hue, 45, light - 6));
  grad.addColorStop(0.25, hsl(hue + 2, 48, light + 4));
  grad.addColorStop(0.5, hsl(hue, 45, light - 10));
  grad.addColorStop(0.75, hsl(hue + 3, 50, light + 2));
  grad.addColorStop(1, hsl(hue, 45, light - 6));
  g.fillStyle = grad; g.fillRect(0, 0, W, H);
  // Long streaks along the log.
  for (let k = 0; k < 260; k++) {
    const x0 = r() * W, amp = 1 + r() * 5, fr = 0.002 + r() * 0.006, ph = r() * 6.28;
    g.beginPath();
    for (let y = -10; y <= H + 10; y += 16) {
      const xv = x0 + Math.sin(y * fr + ph) * amp;
      if (y === -10) g.moveTo(xv, y); else g.lineTo(xv, y);
    }
    const dark = r() < 0.65;
    g.strokeStyle = dark ? `rgba(50,22,8,${0.05 + r() * 0.15})` : `rgba(255,220,170,${0.04 + r() * 0.08})`;
    g.lineWidth = 0.6 + r() * 2.6;
    g.stroke();
  }
  // Drying checks (cracks).
  for (let k = 0; k < 16; k++) {
    let x = r() * W, y = r() * H;
    const len = 80 + r() * 300;
    g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < len; s += 10) { x += (r() - 0.5) * 2.5; y += 10; g.lineTo(x, y); }
    g.strokeStyle = 'rgba(25,10,3,0.55)'; g.lineWidth = 1 + r() * 1.5; g.stroke();
  }
  // Knots.
  for (let k = 0; k < 5; k++) {
    const kx = r() * W, ky = r() * H, kr = 6 + r() * 12;
    const kg = g.createRadialGradient(kx, ky, 0, kx, ky, kr * 2);
    kg.addColorStop(0, 'rgba(40,16,4,0.9)'); kg.addColorStop(0.5, 'rgba(70,30,10,0.5)'); kg.addColorStop(1, 'rgba(70,30,10,0)');
    g.fillStyle = kg; g.beginPath(); g.ellipse(kx, ky, kr, kr * 2.5, 0, 0, 6.29); g.fill();
  }
  overlayNoise(g, W, H, { alpha: 0.2, scale: 8, seed: seed + 1, stretchX: 0.5, stretchY: 4 });
  return toTex(c);
}

// ---------------------------------------------------------------- fieldstone
export function fieldstone({ seed = 11, size = 1024 } = {}) {
  const r = rng(seed);
  const W = size, H = size;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  const b = makeCanvas(W, H), gb = b.getContext('2d');
  // Mortar.
  g.fillStyle = '#6d6458'; g.fillRect(0, 0, W, H);
  overlayNoise(g, W, H, { alpha: 0.5, scale: 32, seed: seed + 3 });
  gb.fillStyle = '#1a1a1a'; gb.fillRect(0, 0, W, H);
  const rows = 9;
  const rowH = H / rows;
  const palette = [
    [30, 10, 52], [28, 14, 46], [35, 12, 58], [24, 8, 40], [210, 5, 50], [32, 20, 38], [40, 10, 62], [20, 12, 33],
  ];
  const stones = [];
  for (let row = 0; row < rows; row++) {
    let x = r() * 60;
    const startX = x;
    while (x < startX + W) {
      const w = 110 + r() * 150;
      const cx = x + w / 2, cy = row * rowH + rowH / 2 + (r() - 0.5) * 12;
      stones.push({ cx, cy, rx: w / 2 - 7 - r() * 5, ry: rowH / 2 - 7 - r() * 6, col: palette[Math.floor(r() * palette.length)], s: r() * 1000 });
      x += w;
    }
  }
  const drawStone = (st, ox, oy) => {
    const pts = [];
    const n = 14;
    const sr = rng(Math.floor(st.s));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const k = 0.86 + sr() * 0.16;
      // Squarish stones: blend circle with superellipse.
      const ca = Math.cos(a), sa = Math.sin(a);
      const sq = 1 / Math.pow(Math.pow(Math.abs(ca), 3) + Math.pow(Math.abs(sa), 3), 1 / 3);
      const m = (0.55 + 0.45 * sq) * k;
      pts.push([st.cx + ox + ca * st.rx * m, st.cy + oy + sa * st.ry * m]);
    }
    const path = () => {
      g.beginPath();
      for (let i = 0; i < n; i++) {
        const p0 = pts[i], p1 = pts[(i + 1) % n];
        const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2;
        if (i === 0) g.moveTo(mx, my); else g.quadraticCurveTo(p0[0], p0[1], mx, my);
      }
      const p0 = pts[0], p1 = pts[1];
      g.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2);
      g.closePath();
    };
    const [h, s, l] = st.col;
    path();
    // Shadow under the stone into the mortar.
    g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 10; g.shadowOffsetY = 4;
    g.fillStyle = hsl(h, s, l); g.fill(); g.restore();
    path(); g.save(); g.clip();
    const lg = g.createLinearGradient(st.cx + ox - st.rx, st.cy + oy - st.ry, st.cx + ox + st.rx, st.cy + oy + st.ry);
    lg.addColorStop(0, hsl(h, s, l + 12, 0.9)); lg.addColorStop(0.5, hsl(h, s, l, 0)); lg.addColorStop(1, hsl(h, s + 4, l - 16, 0.9));
    g.fillStyle = lg; g.fillRect(st.cx + ox - st.rx - 5, st.cy + oy - st.ry - 5, st.rx * 2 + 10, st.ry * 2 + 10);
    // Speckles and mottling.
    for (let i = 0; i < 90; i++) {
      g.fillStyle = sr() < 0.5 ? `rgba(0,0,0,${sr() * 0.18})` : `rgba(255,245,230,${sr() * 0.12})`;
      const px = st.cx + ox + (sr() - 0.5) * st.rx * 2, py = st.cy + oy + (sr() - 0.5) * st.ry * 2;
      g.beginPath(); g.arc(px, py, 1 + sr() * 7, 0, 6.29); g.fill();
    }
    g.restore();
    // Bump: domed.
    gb.beginPath();
    for (let i = 0; i < n; i++) {
      const p0 = pts[i], p1 = pts[(i + 1) % n];
      const mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2;
      if (i === 0) gb.moveTo(mx, my); else gb.quadraticCurveTo(p0[0], p0[1], mx, my);
    }
    gb.closePath();
    const rg = gb.createRadialGradient(st.cx + ox, st.cy + oy, 0, st.cx + ox, st.cy + oy, Math.max(st.rx, st.ry));
    rg.addColorStop(0, '#e8e8e8'); rg.addColorStop(0.7, '#b0b0b0'); rg.addColorStop(1, '#505050');
    gb.fillStyle = rg; gb.fill();
  };
  for (const st of stones) {
    for (const ox of [-W, 0, W]) {
      for (const oy of [-H, 0, H]) {
        const x = st.cx + ox, y = st.cy + oy;
        if (x + st.rx < -20 || x - st.rx > W + 20 || y + st.ry < -20 || y - st.ry > H + 20) continue;
        drawStone(st, ox, oy);
      }
    }
  }
  overlayNoise(g, W, H, { alpha: 0.25, scale: 16, seed: seed + 9 });
  overlayNoise(gb, W, H, { alpha: 0.3, scale: 32, seed: seed + 4 });
  return { map: toTex(c), bump: toTex(b, { srgb: false }) };
}

// ---------------------------------------------------------------- firebox brick
export function sootyBrick({ seed = 21 } = {}) {
  const r = rng(seed);
  const W = 512, H = 512;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#1b1512'; g.fillRect(0, 0, W, H);
  const bh = 42, bw = 128;
  for (let row = 0; row * bh < H; row++) {
    const off = (row % 2) * bw / 2;
    for (let x = -bw; x < W + bw; x += bw) {
      const l = 14 + r() * 10;
      g.fillStyle = hsl(10 + r() * 12, 30 + r() * 20, l);
      g.fillRect(x + off + 3, row * bh + 3, bw - 6, bh - 6);
    }
  }
  const sg = g.createLinearGradient(0, 0, 0, H);
  sg.addColorStop(0, 'rgba(0,0,0,0.75)'); sg.addColorStop(0.6, 'rgba(0,0,0,0.35)'); sg.addColorStop(1, 'rgba(0,0,0,0.1)');
  g.fillStyle = sg; g.fillRect(0, 0, W, H);
  overlayNoise(g, W, H, { alpha: 0.45, scale: 8, seed: seed + 2 });
  return toTex(c);
}

// ---------------------------------------------------------------- bark (firewood)
export function bark({ seed = 31, hue = 25, light = 20 } = {}) {
  const r = rng(seed);
  const W = 512, H = 512;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = hsl(hue, 30, light); g.fillRect(0, 0, W, H);
  overlayNoise(g, W, H, { alpha: 0.6, scale: 8, seed, stretchX: 0.4, stretchY: 3 });
  for (let k = 0; k < 110; k++) {
    let x = r() * W, y = -20;
    const w = 2 + r() * 6;
    g.beginPath(); g.moveTo(x, y);
    while (y < H + 20) { x += (r() - 0.5) * 7; y += 10 + r() * 18; g.lineTo(x, y); }
    g.strokeStyle = `rgba(8,4,2,${0.4 + r() * 0.5})`; g.lineWidth = w; g.stroke();
    g.strokeStyle = `rgba(160,130,100,${0.05 + r() * 0.1})`; g.lineWidth = 1; g.stroke();
  }
  // Pale birch-like patches on some logs.
  for (let k = 0; k < 14; k++) {
    g.fillStyle = `rgba(170,150,120,${0.05 + r() * 0.1})`;
    g.beginPath(); g.ellipse(r() * W, r() * H, 8 + r() * 20, 20 + r() * 50, 0, 0, 6.29); g.fill();
  }
  return toTex(c);
}

// Glowing ember cracks used as an emissive map on burning logs.
export function emberCracks({ seed = 41 } = {}) {
  const r = rng(seed);
  const W = 512, H = 512;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.lineCap = 'round';
  for (let k = 0; k < 55; k++) {
    let x = r() * W, y = r() * H;
    g.beginPath(); g.moveTo(x, y);
    const n = 3 + r() * 7;
    for (let i = 0; i < n; i++) { x += (r() - 0.5) * 30; y += (r() - 0.3) * 40; g.lineTo(x, y); }
    const hot = r();
    g.strokeStyle = hot > 0.6 ? 'rgba(255,190,90,1)' : 'rgba(255,90,20,0.9)';
    g.shadowColor = 'rgba(255,80,10,1)'; g.shadowBlur = 5;
    g.lineWidth = 0.8 + r() * 2.2;
    g.stroke();
  }
  g.shadowBlur = 0;
  // Bottom half of the texture (underside of the log) glows more.
  const gr = g.createLinearGradient(0, 0, W, 0);
  gr.addColorStop(0, 'rgba(0,0,0,0.7)'); gr.addColorStop(0.5, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.7)');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  return toTex(c);
}

export function endGrain({ seed = 51, burnt = false } = {}) {
  const r = rng(seed);
  const S = 256;
  const c = makeCanvas(S), g = c.getContext('2d');
  const cx = S / 2 + (r() - 0.5) * 20, cy = S / 2 + (r() - 0.5) * 20;
  g.fillStyle = burnt ? '#1c120c' : '#3b2414'; g.fillRect(0, 0, S, S);
  const rg = g.createRadialGradient(cx, cy, 0, cx, cy, S * 0.48);
  if (burnt) { rg.addColorStop(0, '#3a2a20'); rg.addColorStop(1, '#120b07'); }
  else { rg.addColorStop(0, '#d8b27a'); rg.addColorStop(0.8, '#b88a52'); rg.addColorStop(1, '#8a5f33'); }
  g.fillStyle = rg; g.beginPath(); g.arc(S / 2, S / 2, S * 0.45, 0, 6.29); g.fill();
  for (let i = 4; i < S * 0.45; i += 3 + r() * 5) {
    g.beginPath();
    g.ellipse(cx, cy, i, i * (0.95 + r() * 0.08), r(), 0, 6.29);
    g.strokeStyle = burnt ? `rgba(0,0,0,${0.2 + r() * 0.3})` : `rgba(110,65,30,${0.25 + r() * 0.35})`;
    g.lineWidth = 0.8 + r() * 1.5; g.stroke();
  }
  for (let k = 0; k < 4; k++) {
    const a = r() * 6.28, len = S * (0.15 + r() * 0.25);
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * len, cy + Math.sin(a) * len);
    g.strokeStyle = 'rgba(30,15,5,0.7)'; g.lineWidth = 1.5; g.stroke();
  }
  // Bark ring.
  g.beginPath(); g.arc(S / 2, S / 2, S * 0.46, 0, 6.29);
  g.strokeStyle = '#24160d'; g.lineWidth = S * 0.06; g.stroke();
  return toTex(c, { wrap: false });
}

// ---------------------------------------------------------------- textiles
export function plaid({ base = '#7a1418', stripes = null, seed = 61, size = 512, twill = true } = {}) {
  const W = size;
  const c = makeCanvas(W), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, W, W);
  const st = stripes || [
    { pos: 0.0, w: 0.22, col: 'rgba(18,48,30,0.72)' },
    { pos: 0.11, w: 0.03, col: 'rgba(10,10,10,0.7)' },
    { pos: 0.35, w: 0.012, col: 'rgba(240,220,170,0.75)' },
    { pos: 0.5, w: 0.1, col: 'rgba(10,10,10,0.55)' },
    { pos: 0.7, w: 0.012, col: 'rgba(240,220,170,0.65)' },
    { pos: 0.82, w: 0.05, col: 'rgba(18,48,30,0.5)' },
  ];
  for (const s of st) {
    g.fillStyle = s.col;
    g.fillRect(s.pos * W, 0, s.w * W, W);
    g.fillRect(0, s.pos * W, W, s.w * W);
  }
  if (twill) {
    g.strokeStyle = 'rgba(0,0,0,0.13)'; g.lineWidth = 1.2;
    for (let i = -W; i < W * 2; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + W, W); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,0.05)';
    for (let i = -W + 2; i < W * 2; i += 4) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + W, W); g.stroke(); }
  }
  overlayNoise(g, W, W, { alpha: 0.12, scale: 64, seed });
  return toTex(c);
}

// Knitted stocking / skirt fabric: rows of V stitches.
export function knit({ color = [0, 65, 36], accent = null, pattern = 'plain', seed = 71 } = {}) {
  const r = rng(seed);
  const W = 256, cw = 16, ch = 14;
  const c = makeCanvas(W), g = c.getContext('2d');
  const [h, s, l] = color;
  g.fillStyle = hsl(h, s, l - 12); g.fillRect(0, 0, W, W);
  const rowsN = Math.ceil(W / ch), colsN = W / cw;
  for (let row = 0; row < rowsN; row++) {
    for (let col = 0; col < colsN; col++) {
      let useAccent = false;
      if (accent) {
        if (pattern === 'stripes') useAccent = row % 6 === 2 || row % 6 === 3;
        else if (pattern === 'nordic') {
          const rr = row % 18;
          if (rr === 1 || rr === 16) useAccent = true;
          if (rr >= 4 && rr <= 13) {
            const cc = col % 8, d = Math.abs(cc - 4) + Math.abs(rr - 8.5);
            useAccent = Math.abs(d - 3.5) < 0.8 || (cc === 4 && rr === 8);
          }
        } else if (pattern === 'dots') useAccent = (row % 4 === 1) && (col % 4 === (row % 8 === 1 ? 1 : 3));
      }
      const [hh, ss, ll] = useAccent ? accent : color;
      const x = col * cw, y = row * ch;
      const jit = (r() - 0.5) * 5;
      for (const side of [-1, 1]) {
        g.save();
        g.translate(x + cw / 2 + side * cw * 0.22, y + ch / 2);
        g.rotate(side * 0.55);
        const eg = g.createLinearGradient(0, -ch * 0.6, 0, ch * 0.6);
        eg.addColorStop(0, hsl(hh, ss, ll + 10 + jit));
        eg.addColorStop(1, hsl(hh, ss, ll - 8 + jit));
        g.fillStyle = eg;
        g.beginPath(); g.ellipse(0, 0, cw * 0.27, ch * 0.62, 0, 0, 6.29); g.fill();
        g.restore();
      }
    }
  }
  overlayNoise(g, W, W, { alpha: 0.15, scale: 32, seed });
  return toTex(c);
}

export function fluffy({ seed = 81, base = '#efe9df' } = {}) {
  const r = rng(seed);
  const W = 256;
  const c = makeCanvas(W), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, W, W);
  for (let i = 0; i < 3000; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(255,255,255,${r() * 0.5})` : `rgba(150,140,130,${r() * 0.25})`;
    g.beginPath(); g.arc(r() * W, r() * W, 1 + r() * 3, 0, 6.29); g.fill();
  }
  return toTex(c);
}

export function weave({ base = [352, 45, 24], seed = 91 } = {}) {
  const r = rng(seed);
  const W = 256;
  const c = makeCanvas(W), g = c.getContext('2d');
  const [h, s, l] = base;
  g.fillStyle = hsl(h, s, l); g.fillRect(0, 0, W, W);
  for (let y = 0; y < W; y += 4) for (let x = 0; x < W; x += 4) {
    const on = ((x + y) / 4) % 2 === 0;
    g.fillStyle = on ? hsl(h, s, l + 4 + r() * 3) : hsl(h, s, l - 4 - r() * 3);
    g.fillRect(x, y, 4, 4);
  }
  overlayNoise(g, W, W, { alpha: 0.25, scale: 16, seed });
  return toTex(c);
}

export function linen({ base = '#e9dcc3', seed = 95 } = {}) {
  const r = rng(seed);
  const W = 256;
  const c = makeCanvas(W), g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, W, W);
  for (let i = 0; i < W; i += 2) {
    g.fillStyle = `rgba(120,100,70,${r() * 0.08})`; g.fillRect(0, i, W, 1);
    g.fillStyle = `rgba(120,100,70,${r() * 0.08})`; g.fillRect(i, 0, 1, W);
  }
  return toTex(c);
}

// ---------------------------------------------------------------- wrapping paper
export function wrapping(kind, seed = 101) {
  const r = rng(seed);
  const W = 256;
  const c = makeCanvas(W), g = c.getContext('2d');
  const star = (x, y, R, col) => {
    g.fillStyle = col; g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? R * 0.45 : R;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.closePath(); g.fill();
  };
  if (kind === 'stripes') {
    g.fillStyle = '#f3ede2'; g.fillRect(0, 0, W, W);
    g.fillStyle = '#a3161c';
    for (let i = -W; i < W * 2; i += 48) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 24, 0); g.lineTo(i + 24 + W, W); g.lineTo(i + W, W); g.fill(); }
    g.fillStyle = '#1e5a36';
    for (let i = -W + 30; i < W * 2; i += 48) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 5, 0); g.lineTo(i + 5 + W, W); g.lineTo(i + W, W); g.fill(); }
  } else if (kind === 'dots') {
    g.fillStyle = '#1d4d33'; g.fillRect(0, 0, W, W);
    g.fillStyle = '#f4efe6';
    for (let y = 0; y < W; y += 32) for (let x = 0; x < W; x += 32) {
      g.beginPath(); g.arc(x + ((y / 32) % 2) * 16 + 8, y + 8, 5, 0, 6.29); g.fill();
    }
  } else if (kind === 'stars') {
    g.fillStyle = '#16233f'; g.fillRect(0, 0, W, W);
    for (let y = 0; y < W; y += 42) for (let x = 0; x < W; x += 42) {
      star(x + ((y / 42) % 2) * 21 + 12, y + 14, 8 + r() * 3, '#d9b45a');
    }
  } else if (kind === 'kraft') {
    g.fillStyle = '#a77a4c'; g.fillRect(0, 0, W, W);
    overlayNoise(g, W, W, { alpha: 0.3, scale: 32, seed });
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 2;
    for (let y = 0; y < W; y += 64) for (let x = 0; x < W; x += 64) {
      const cx = x + ((y / 64) % 2) * 32 + 20, cy = y + 22;
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI) / 3;
        g.beginPath(); g.moveTo(cx - Math.cos(a) * 9, cy - Math.sin(a) * 9); g.lineTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9); g.stroke();
      }
    }
  } else if (kind === 'redgold') {
    g.fillStyle = '#8e1016'; g.fillRect(0, 0, W, W);
    g.strokeStyle = 'rgba(230,190,100,0.8)'; g.lineWidth = 2;
    for (let i = 0; i < W; i += 32) {
      g.beginPath(); g.moveTo(0, i); g.lineTo(W, i); g.stroke();
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, W); g.stroke();
    }
    for (let y = 16; y < W; y += 32) for (let x = 16; x < W; x += 32) star(x, y, 6, 'rgba(240,205,120,0.9)');
  } else if (kind === 'plaid') {
    return plaid({ base: '#1f4a32', size: 256, stripes: [
      { pos: 0.1, w: 0.18, col: 'rgba(140,20,25,0.7)' }, { pos: 0.45, w: 0.02, col: 'rgba(240,210,140,0.8)' },
      { pos: 0.6, w: 0.08, col: 'rgba(5,10,5,0.6)' },
    ] });
  }
  overlayNoise(g, W, W, { alpha: 0.08, scale: 32, seed });
  return toTex(c);
}

// ---------------------------------------------------------------- braided oval rug
export function braidedRug({ seed = 111 } = {}) {
  const r = rng(seed);
  const S = 1024;
  const c = makeCanvas(S), g = c.getContext('2d');
  g.fillStyle = '#3a1d14'; g.fillRect(0, 0, S, S);
  const bands = [
    [355, 55, 30], [355, 55, 30], [38, 35, 72], [140, 35, 22], [355, 55, 30], [28, 40, 28], [38, 35, 72], [38, 35, 72],
    [355, 50, 26], [42, 55, 45], [140, 35, 22], [140, 35, 22], [38, 35, 72], [355, 55, 30], [28, 40, 26], [355, 55, 30],
    [42, 55, 45], [38, 35, 72], [140, 35, 22], [355, 55, 30], [355, 55, 30], [28, 35, 22], [28, 35, 22], [28, 35, 18],
  ];
  const step = 20;
  let bi = 0;
  for (let rad = 8; rad < S / 2 - 4; rad += step, bi++) {
    const band = bands[Math.min(bands.length - 1, Math.floor(bi * bands.length / ((S / 2) / step)))];
    const n = Math.max(6, Math.floor((2 * Math.PI * rad) / 11));
    const dir = bi % 2 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const x = S / 2 + Math.cos(a) * rad, y = S / 2 + Math.sin(a) * rad;
      const [h, s, l] = band;
      const v = (r() - 0.5) * 8;
      g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2 + dir * 0.7);
      const eg = g.createLinearGradient(-7, 0, 7, 0);
      eg.addColorStop(0, hsl(h, s, l - 10 + v)); eg.addColorStop(0.5, hsl(h, s, l + 8 + v)); eg.addColorStop(1, hsl(h, s, l - 12 + v));
      g.fillStyle = eg;
      g.beginPath(); g.ellipse(0, 0, 7.5, 11, 0, 0, 6.29); g.fill();
      g.restore();
    }
  }
  overlayNoise(g, S, S, { alpha: 0.15, scale: 32, seed });
  return toTex(c, { wrap: false });
}

// ---------------------------------------------------------------- fir twig (alpha)
export function firTwig({ seed = 121, frosted = false } = {}) {
  const r = rng(seed);
  const W = 256, H = 512;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  g.lineCap = 'round';
  const stem = (x0, y0, x1, y1, len, scale, depth) => {
    // Needles along a stem from (x0,y0) to (x1,y1).
    const dx = x1 - x0, dy = y1 - y0;
    const L = Math.hypot(dx, dy);
    const ux = dx / L, uy = dy / L;
    const nx = -uy, ny = ux;
    for (let s = 0; s < L; s += 2.2) {
      const t = s / L;
      const px = x0 + ux * s, py = y0 + uy * s;
      const nl = len * (1 - t * 0.55) * (0.8 + r() * 0.4) * scale;
      for (const side of [-1, 1]) {
        const ang = 0.9 + r() * 0.35; // angle from stem direction
        const ca = Math.cos(ang), sa = Math.sin(ang);
        const ex = px + (ux * ca + nx * side * sa) * nl, ey = py + (uy * ca + ny * side * sa) * nl;
        const lightN = 18 + r() * 14 + t * 6;
        g.strokeStyle = hsl(135 + r() * 20, 38 + r() * 18, lightN);
        g.lineWidth = 2.2 * scale + r();
        g.beginPath(); g.moveTo(px, py); g.lineTo(ex, ey); g.stroke();
        // Lighter tip.
        g.strokeStyle = frosted ? 'rgba(235,245,250,0.8)' : hsl(120 + r() * 20, 40, lightN + 14, 0.7);
        g.lineWidth = 1.3 * scale;
        g.beginPath(); g.moveTo(px + (ex - px) * 0.65, py + (ey - py) * 0.65); g.lineTo(ex, ey); g.stroke();
      }
      // Needles pointing up off the stem's top surface (seen face-on).
      if (r() < 0.6) {
        const nl2 = nl * 0.55;
        const side = r() < 0.5 ? -1 : 1;
        g.strokeStyle = hsl(140, 40, 22 + r() * 12);
        g.lineWidth = 2 * scale;
        g.beginPath(); g.moveTo(px, py); g.lineTo(px + ux * nl2 + nx * side * nl2 * 0.35, py + uy * nl2 + ny * side * nl2 * 0.35); g.stroke();
      }
    }
    g.strokeStyle = hsl(30, 35, 22); g.lineWidth = 3 * scale;
    g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    if (depth > 0) {
      for (const tt of [0.3, 0.55]) {
        for (const side of [-1, 1]) {
          if (r() < 0.25) continue;
          const bx = x0 + dx * tt, by = y0 + dy * tt;
          const a = 0.6 + r() * 0.3;
          const bl = L * (0.42 - tt * 0.3);
          const ex = bx + (ux * Math.cos(a) + nx * side * Math.sin(a)) * bl;
          const ey = by + (uy * Math.cos(a) + ny * side * Math.sin(a)) * bl;
          stem(bx, by, ex, ey, len * 0.8, scale * 0.85, depth - 1);
        }
      }
    }
  };
  stem(W / 2, H - 6, W / 2 + (r() - 0.5) * 16, 30, 48, 1, 1);
  return toTex(c, { wrap: false });
}

// ---------------------------------------------------------------- frost on glass
export function frost({ seed = 131 } = {}) {
  const r = rng(seed);
  const S = 512;
  const c = makeCanvas(S), g = c.getContext('2d');
  g.clearRect(0, 0, S, S);
  const img = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S;
    const dEdge = Math.min(u, 1 - u, v * 1.4, (1 - v) * 0.7);
    const dCorner = Math.min(Math.hypot(u, 1 - v), Math.hypot(1 - u, 1 - v), Math.hypot(u, v) * 1.6, Math.hypot(1 - u, v) * 1.6);
    const n = fbm(u * 9, v * 9, 4, seed);
    let a = Math.max(1 - dEdge / 0.12, 1 - dCorner / 0.42) + (n - 0.5) * 0.9;
    a = clamp(a, 0, 1);
    a = a * a;
    const i = (y * S + x) * 4;
    img.data[i] = 225; img.data[i + 1] = 238; img.data[i + 2] = 250; img.data[i + 3] = a * 150;
  }
  g.putImageData(img, 0, 0);
  // Fern-like ice crystals reaching in from the bottom corners.
  g.lineCap = 'round';
  const fern = (x, y, ang, len, depth) => {
    if (depth <= 0 || len < 4) return;
    const ex = x + Math.cos(ang) * len, ey = y + Math.sin(ang) * len;
    g.strokeStyle = `rgba(240,248,255,${0.25 + depth * 0.08})`;
    g.lineWidth = depth * 0.6;
    g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke();
    const n = 3 + Math.floor(r() * 3);
    for (let i = 1; i <= n; i++) {
      const t = i / (n + 1);
      const bx = x + (ex - x) * t, by = y + (ey - y) * t;
      fern(bx, by, ang + 0.9 + (r() - 0.5) * 0.3, len * 0.42, depth - 1);
      fern(bx, by, ang - 0.9 + (r() - 0.5) * 0.3, len * 0.42, depth - 1);
    }
    fern(ex, ey, ang + (r() - 0.5) * 0.5, len * 0.6, depth - 1);
  };
  for (let k = 0; k < 9; k++) {
    const left = k % 2 === 0;
    fern(left ? r() * 60 : S - r() * 60, S - r() * 40, left ? -0.6 - r() * 0.6 : -Math.PI + 0.6 + r() * 0.6, 50 + r() * 70, 4);
  }
  for (let k = 0; k < 4; k++) fern(r() * S, S, -Math.PI / 2 + (r() - 0.5), 30 + r() * 40, 3);
  return toTex(c, { wrap: false });
}

// ---------------------------------------------------------------- sprites
export function glow({ inner = 'rgba(255,255,255,1)', mid = 'rgba(255,255,255,0.25)', size = 128 } = {}) {
  const c = makeCanvas(size), g = c.getContext('2d');
  const rg = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  rg.addColorStop(0, inner); rg.addColorStop(0.25, mid); rg.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = rg; g.fillRect(0, 0, size, size);
  return toTex(c, { wrap: false });
}

export function moon() {
  const S = 256;
  const c = makeCanvas(S), g = c.getContext('2d');
  const r = rng(141);
  g.fillStyle = '#f4f1e6'; g.beginPath(); g.arc(S / 2, S / 2, S * 0.48, 0, 6.29); g.fill();
  g.save(); g.beginPath(); g.arc(S / 2, S / 2, S * 0.48, 0, 6.29); g.clip();
  for (let i = 0; i < 26; i++) {
    g.fillStyle = `rgba(150,150,165,${0.08 + r() * 0.18})`;
    g.beginPath(); g.arc(S * (0.2 + r() * 0.6), S * (0.2 + r() * 0.6), 6 + r() * 26, 0, 6.29); g.fill();
  }
  g.restore();
  return toTex(c, { wrap: false });
}

// ---------------------------------------------------------------- small props
export function cookie() {
  const S = 128;
  const c = makeCanvas(S), g = c.getContext('2d');
  const rg = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  rg.addColorStop(0, '#b8743a'); rg.addColorStop(0.8, '#9a5a28'); rg.addColorStop(1, '#6a3a18');
  g.fillStyle = rg; g.fillRect(0, 0, S, S);
  g.strokeStyle = 'rgba(255,250,240,0.95)'; g.lineWidth = 3; g.lineCap = 'round';
  for (let k = 0; k < 6; k++) {
    const a = (k * Math.PI) / 3;
    g.beginPath(); g.moveTo(S / 2, S / 2); g.lineTo(S / 2 + Math.cos(a) * 34, S / 2 + Math.sin(a) * 34); g.stroke();
    g.beginPath(); g.arc(S / 2 + Math.cos(a) * 22, S / 2 + Math.sin(a) * 22, 3, 0, 6.29); g.stroke();
  }
  g.beginPath(); g.arc(S / 2, S / 2, 46, 0, 6.29); g.setLineDash([4, 6]); g.stroke();
  return toTex(c, { wrap: false });
}

export function bookPage({ seed = 151 } = {}) {
  const r = rng(seed);
  const W = 512, H = 512;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#efe4cc'; g.fillRect(0, 0, W, H);
  const vg = g.createLinearGradient(0, 0, W, 0);
  vg.addColorStop(0, 'rgba(120,90,50,0.25)'); vg.addColorStop(0.12, 'rgba(120,90,50,0)');
  g.fillStyle = vg; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(60,45,35,0.55)';
  for (let y = 60; y < H - 50; y += 18) {
    let x = 60;
    while (x < W - 60) {
      const w = 8 + r() * 38;
      if (x + w > W - 60) break;
      g.fillRect(x, y, w, 5);
      x += w + 6;
    }
  }
  return toTex(c, { wrap: false });
}

export function wicker({ seed = 161 } = {}) {
  const r = rng(seed);
  const W = 256;
  const c = makeCanvas(W), g = c.getContext('2d');
  g.fillStyle = '#4a3018'; g.fillRect(0, 0, W, W);
  const bh = 12;
  for (let row = 0; row * bh < W; row++) {
    for (let x = 0; x < W; x += 32) {
      const off = (row % 2) * 16;
      const eg = g.createLinearGradient(0, row * bh, 0, row * bh + bh);
      const l = 45 + r() * 10;
      eg.addColorStop(0, hsl(34, 45, l - 12)); eg.addColorStop(0.5, hsl(36, 50, l + 6)); eg.addColorStop(1, hsl(32, 45, l - 15));
      g.fillStyle = eg;
      g.beginPath(); g.ellipse(x + off + 8, row * bh + bh / 2, 15, bh / 2 - 0.5, 0, 0, 6.29); g.fill();
    }
  }
  return toTex(c);
}

export function ash() {
  const W = 256;
  const c = makeCanvas(W), g = c.getContext('2d');
  g.fillStyle = '#2a2522'; g.fillRect(0, 0, W, W);
  overlayNoise(g, W, W, { alpha: 0.7, scale: 16, seed: 171 });
  const r = rng(172);
  for (let i = 0; i < 400; i++) {
    g.fillStyle = r() < 0.7 ? `rgba(160,150,140,${r() * 0.3})` : `rgba(0,0,0,${r() * 0.5})`;
    g.beginPath(); g.arc(r() * W, r() * W, 0.5 + r() * 2.5, 0, 6.29); g.fill();
  }
  return toTex(c);
}

export function candyStripe() {
  const W = 256, H = 64;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  g.fillStyle = '#fbf6ee'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#c4141c';
  for (let i = -H; i < W + H; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 14, 0); g.lineTo(i + 14 + H, H); g.lineTo(i + H, H); g.fill(); }
  return toTex(c);
}

export function snowNoise({ seed = 181 } = {}) {
  const W = 256;
  const c = makeCanvas(W), g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, W);
  overlayNoise(g, W, W, { alpha: 0.25, scale: 16, seed, mode: 'multiply' });
  return toTex(c);
}

// ---------------------------------------------------------------- painted snowy pine (alpha)
// A storybook spruce: dark drooping tiers, each topped with lumps of snow.
export function snowyPineSprite(seed = 1) {
  const r = rng(seed);
  const W = 256, H = 512;
  const c = makeCanvas(W, H), g = c.getContext('2d');
  g.clearRect(0, 0, W, H);
  const cx = W / 2 + (r() - 0.5) * 6;
  g.fillStyle = '#1b130d';
  g.fillRect(cx - 6, H - 70, 12, 70);
  const layers = 11 + Math.floor(r() * 4);
  const top = 14, bottom = H - 44;
  const bez = (a, b, cc, u) => (1 - u) * (1 - u) * a + 2 * u * (1 - u) * b + u * u * cc;
  for (let k = 0; k < layers; k++) {
    const t = k / (layers - 1);
    const yBase = bottom - t * (bottom - top - 50);
    const half = W * 0.46 * Math.pow(1 - t, 0.92) + 9;
    const peakY = yBase - (46 + 40 * (1 - t));
    const midY = peakY + (yBase - peakY) * 0.42;
    const l = 6 + r() * 4;
    // Underside first (darker), then the lit top.
    g.fillStyle = hsl(155, 32, l * 0.6);
    g.beginPath();
    g.moveTo(cx, peakY + 8);
    g.quadraticCurveTo(cx - half * 0.5, midY + 8, cx - half, yBase + 10);
    const n = Math.max(6, Math.floor(half / 4));
    for (let i = 0; i <= n * 2; i++) {
      const x = cx - half + (i / (n * 2)) * half * 2;
      const d = Math.abs(x - cx) / half;
      g.lineTo(x, yBase + 2 + d * 8 + (i % 2 ? -4 - r() * 8 : r() * 6));
    }
    g.quadraticCurveTo(cx + half * 0.5, midY + 8, cx, peakY + 8);
    g.fill();
    g.fillStyle = hsl(150, 30, l);
    g.beginPath();
    g.moveTo(cx, peakY);
    g.quadraticCurveTo(cx - half * 0.5, midY, cx - half, yBase + 4);
    for (let i = 0; i <= n * 2; i++) {
      const x = cx - half + (i / (n * 2)) * half * 2;
      const d = Math.abs(x - cx) / half;
      g.lineTo(x, yBase - 6 + d * 9 + (i % 2 ? -5 - r() * 7 : r() * 3));
    }
    g.quadraticCurveTo(cx + half * 0.5, midY, cx, peakY);
    g.fill();
    // Needle fuzz along the lower edge.
    g.strokeStyle = hsl(150, 28, l + 3, 0.8);
    g.lineWidth = 1.5;
    for (let i = 0; i < n * 3; i++) {
      const x = cx + (r() * 2 - 1) * half * 0.95;
      const d = Math.abs(x - cx) / half;
      const y = yBase - 4 + d * 8;
      g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + (r() - 0.5) * 6, y + 4 + r() * 5); g.stroke();
    }
    // Snow resting on top of the tier: lumps that follow the upper curve.
    const blobs = Math.floor(half / 2.2);
    for (let i = 0; i < blobs; i++) {
      const s = r() * 2 - 1;
      const u = Math.abs(s);
      if (u > 0.96) continue;
      const x = cx + s * half * 0.98;
      const y = bez(peakY, midY, yBase + 4, u);
      const rx = (5 + r() * 11) * (1 - u * 0.45);
      const ry = 2.5 + r() * 4.5;
      const slope = s * 0.45;
      const lit = s > 0 ? 1 : 0.86;
      g.fillStyle = `rgba(${Math.round(205 * lit)},${Math.round(218 * lit)},${Math.round(238 * lit)},1)`;
      g.beginPath(); g.ellipse(x, y + ry * 0.3, rx, ry, slope, 0, Math.PI * 2); g.fill();
      g.fillStyle = `rgba(${Math.round(235 * lit)},${Math.round(242 * lit)},${Math.round(252 * lit)},1)`;
      g.beginPath(); g.ellipse(x - rx * 0.15, y - ry * 0.15, rx * 0.7, ry * 0.6, slope, 0, Math.PI * 2); g.fill();
    }
  }
  // Snow cap on the tip.
  g.fillStyle = '#e8eff9';
  g.beginPath(); g.ellipse(cx, top + 36, 7, 12, 0, 0, Math.PI * 2); g.fill();
  return toTex(c, { wrap: false });
}
