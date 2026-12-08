// The TV over the mantel shows a live countdown to Christmas morning.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TV } from './layout.js';
import { makeCanvas } from './textures.js';
import { rng } from './util.js';

const SCRIPT = '"Great Vibes", "Snell Roundhand", "Apple Chancery", cursive';
const SANS = '"Josefin Sans", "Avenir Next", "Futura", "Trebuchet MS", sans-serif';

export function christmasInfo(now = new Date()) {
  const y = now.getFullYear();
  const xmas = new Date(y, 11, 25);
  const after = new Date(y, 11, 26);
  if (now >= xmas && now < after) return { isChristmas: true, target: xmas };
  const target = now >= after ? new Date(y + 1, 11, 25) : xmas;
  const ms = target - now;
  const s = Math.floor(ms / 1000);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return {
    isChristmas: false,
    target,
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
    sleeps: Math.round((target - today) / 86400000),
  };
}

export function buildTV(ctx) {
  const { scene } = ctx;
  const W = 1024, H = 576;
  const canvas = makeCanvas(W, H);
  const g = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;

  const group = new THREE.Group();
  const bezel = new THREE.Mesh(
    new RoundedBoxGeometry(TV.w + 0.04, TV.h + 0.04, 0.045, 3, 0.012),
    new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.28, metalness: 0.4, envMap: ctx.envMap, envMapIntensity: 0.4 }),
  );
  bezel.castShadow = true;
  group.add(bezel);
  const screenMat = new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.15, 1.15, 1.15) });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(TV.w, TV.h), screenMat);
  screen.position.z = 0.0232;
  group.add(screen);
  // Faint glass sheen.
  const sheen = new THREE.Mesh(new THREE.PlaneGeometry(TV.w, TV.h), new THREE.MeshStandardMaterial({
    color: 0xffffff, transparent: true, opacity: 0.05, roughness: 0.15, metalness: 0.9, envMap: ctx.envMap, depthWrite: false,
  }));
  sheen.position.z = 0.0236;
  group.add(sheen);
  group.position.set(TV.x, TV.y, TV.z);
  scene.add(group);
  const screenLight = new THREE.PointLight(0xff6a6a, 0.55, 3, 2);
  screenLight.position.set(TV.x, TV.y - 0.2, TV.z + 0.5);
  scene.add(screenLight);

  const r = rng(5);
  const flakes = Array.from({ length: 70 }, () => ({ x: r(), y: r(), s: 1 + r() * 2.6, v: 8 + r() * 18, ph: r() * 6.28 }));
  const bulbs = Array.from({ length: 17 }, (_, i) => ({ i, col: ['#ff4a3d', '#ffc94d', '#5fe08a', '#fff2d6', '#6aa8ff'][i % 5], ph: r() * 6.28 }));

  const roundRect = (x, y, w, h, rad) => {
    g.beginPath();
    g.moveTo(x + rad, y); g.arcTo(x + w, y, x + w, y + h, rad); g.arcTo(x + w, y + h, x, y + h, rad);
    g.arcTo(x, y + h, x, y, rad); g.arcTo(x, y, x + w, y, rad); g.closePath();
  };

  const draw = (t) => {
    const info = christmasInfo();
    // Background: deep cranberry with a soft centre.
    const bg = g.createRadialGradient(W / 2, H * 0.42, 40, W / 2, H * 0.5, W * 0.72);
    bg.addColorStop(0, '#6a1522'); bg.addColorStop(0.55, '#3a0b13'); bg.addColorStop(1, '#14050a');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // Snowfall.
    for (const f of flakes) {
      const y = ((f.y * H + t * f.v) % (H + 20)) - 10;
      const x = f.x * W + Math.sin(t * 0.6 + f.ph) * 14;
      g.fillStyle = `rgba(255,250,245,${0.25 + f.s * 0.12})`;
      g.beginPath(); g.arc(x, y, f.s, 0, 6.29); g.fill();
    }
    // Snow drifts along the bottom.
    g.fillStyle = 'rgba(245,240,235,0.92)';
    g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) g.lineTo(x, H - 26 - Math.sin(x * 0.012) * 10 - Math.sin(x * 0.031 + 1) * 6);
    g.lineTo(W, H); g.closePath(); g.fill();
    // String of lights across the top.
    g.strokeStyle = '#173222'; g.lineWidth = 3;
    g.beginPath();
    for (let x = 0; x <= W; x += 8) { const y = 24 + 26 * Math.pow(Math.sin((x / W) * Math.PI * 2), 2); if (x === 0) g.moveTo(x, y); else g.lineTo(x, y); }
    g.stroke();
    for (const b of bulbs) {
      const x = 30 + b.i * ((W - 60) / (bulbs.length - 1));
      const y = 24 + 26 * Math.pow(Math.sin((x / W) * Math.PI * 2), 2) + 12;
      const on = 0.55 + 0.45 * Math.sin(t * 1.6 + b.ph);
      g.save();
      g.shadowColor = b.col; g.shadowBlur = 22 * on;
      g.globalAlpha = 0.5 + 0.5 * on;
      g.fillStyle = b.col;
      g.beginPath(); g.ellipse(x, y, 7, 11, 0, 0, 6.29); g.fill();
      g.restore();
      g.fillStyle = '#2a3a2a'; g.fillRect(x - 4, y - 15, 8, 6);
    }
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    if (info.isChristmas) {
      g.save();
      g.shadowColor = 'rgba(255,200,120,0.6)'; g.shadowBlur = 24;
      g.fillStyle = '#f7e3b5';
      g.font = `150px ${SCRIPT}`;
      g.fillText('Merry Christmas', W / 2, H * 0.52);
      g.restore();
      g.fillStyle = 'rgba(255,240,220,0.88)';
      g.font = `300 32px ${SANS}`;
      g.fillText('Wishing you a slow, cozy, peaceful day', W / 2, H * 0.68);
    } else {
      g.save();
      g.shadowColor = 'rgba(255,200,120,0.55)'; g.shadowBlur = 20;
      g.fillStyle = '#f7e3b5';
      g.font = `84px ${SCRIPT}`;
      g.fillText('Christmas Countdown', W / 2, 168);
      g.restore();
      const items = [[info.days, info.days === 1 ? 'day' : 'days'], [info.hours, 'hours'], [info.minutes, 'minutes'], [info.seconds, 'seconds']];
      const tw = 178, th = 172, gap = 30;
      const x0 = (W - (tw * 4 + gap * 3)) / 2;
      items.forEach(([v, label], i) => {
        const x = x0 + i * (tw + gap), y = 206;
        roundRect(x, y, tw, th, 22);
        const tg = g.createLinearGradient(0, y, 0, y + th);
        tg.addColorStop(0, 'rgba(255,255,255,0.13)'); tg.addColorStop(1, 'rgba(255,255,255,0.04)');
        g.fillStyle = tg; g.fill();
        g.strokeStyle = 'rgba(247,227,181,0.45)'; g.lineWidth = 2; g.stroke();
        g.fillStyle = '#fff7ea';
        g.font = `600 96px ${SANS}`;
        g.fillText(String(v).padStart(i === 0 ? 1 : 2, '0'), x + tw / 2, y + 112);
        g.fillStyle = 'rgba(247,227,181,0.85)';
        g.font = `400 25px ${SANS}`;
        g.fillText(label, x + tw / 2, y + 150);
      });
      g.fillStyle = 'rgba(255,240,222,0.92)';
      g.font = `54px ${SCRIPT}`;
      const sleeps = info.sleeps === 1 ? 'Just one more sleep until Christmas' : `${info.sleeps} sleeps until Christmas`;
      g.fillText(sleeps, W / 2, 448);
      g.fillStyle = 'rgba(247,227,181,0.7)';
      g.font = `300 22px ${SANS}`;
      g.fillText(info.target.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }), W / 2, 486);
    }
    // Screen vignette.
    const vg = g.createRadialGradient(W / 2, H / 2, H * 0.4, W / 2, H / 2, W * 0.62);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    tex.needsUpdate = true;
  };

  let acc = 1;
  draw(0);
  const update = (t, dt) => {
    acc += dt;
    if (acc > 1 / 12) { acc = 0; draw(t); }
    screenLight.intensity = 0.5 + 0.05 * Math.sin(t * 1.3);
  };
  return { group, update, redraw: () => draw(performance.now() / 1000) };
}
