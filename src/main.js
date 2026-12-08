import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import * as TX from './textures.js';
import { buildRoom } from './room.js';
import { buildFireplace } from './fireplace.js';
import { buildTree } from './tree.js';
import { buildOutside } from './outside.js';
import { buildTV, christmasInfo } from './tv.js';
import { AudioEngine, MusicPlayer, renderOffline } from './audio.js';
import { SONGS } from './songs.js';

const $ = (id) => document.getElementById(id);
const nextFrame = () => new Promise((res) => requestAnimationFrame(() => res()));
const setStatus = (msg, pct) => {
  $('load-msg').textContent = msg;
  if (pct != null) $('load-bar').style.width = `${pct}%`;
};

// Camera viewpoints the visitor can cycle through.
const VIEWS = [
  { name: 'Fireside', pos: [0.1, 1.52, 3.75], look: [0.05, 1.3, -3.0], hfov: 72 },
  { name: 'Hearth', pos: [-0.05, 1.3, 0.95], look: [0, 1.4, -3.0], hfov: 62 },
  { name: 'Tree', pos: [-0.6, 1.45, 1.6], look: [-3.1, 1.45, -2.2], hfov: 68 },
  { name: 'Window', pos: [1.35, 1.48, 0.35], look: [3.1, 1.6, -3.6], hfov: 58 },
];

const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime; uniform vec2 uRes; varying vec2 vUv;
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 p = vUv - 0.5;
      p.x *= uRes.x / uRes.y * 0.75;
      float vig = smoothstep(0.95, 0.2, length(p));
      c.rgb *= mix(0.42, 1.0, vig);
      // Warm the shadows a touch.
      float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
      c.rgb += vec3(0.012, 0.004, -0.004) * (1.0 - smoothstep(0.0, 0.3, lum));
      float n = fract(sin(dot(vUv * uRes + fract(uTime) * 917.0, vec2(12.9898, 78.233))) * 43758.5453);
      c.rgb += (n - 0.5) * 0.02 * (0.25 + sqrt(max(lum, 0.0)));
      gl_FragColor = vec4(max(c.rgb, 0.0), c.a);
    }`,
};

function makeEnvMap(renderer) {
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide, color: new THREE.Color(0.05, 0.03, 0.02) })));
  const add = (color, pos, size) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(size, 16, 8), new THREE.MeshBasicMaterial({ color }));
    m.position.set(...pos);
    s.add(m);
  };
  add(new THREE.Color(7, 2.8, 0.7), [0, -2, -8], 2.2); // fire
  add(new THREE.Color(0.3, 0.42, 0.75), [6, 1, -7], 2.4); // window
  add(new THREE.Color(5, 3, 1.4), [8, 3, 2], 1.0); // lamp
  add(new THREE.Color(1.2, 0.3, 0.35), [0, 2, -9], 1.6); // TV
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2, y = Math.sin(i * 7.1) * 4;
    add(new THREE.Color(4, 2.2, 0.9), [Math.cos(a) * 9, y, Math.sin(a) * 9], 0.18);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(s, 0.03).texture;
  pmrem.dispose();
  return tex;
}

async function loadFonts() {
  if (!document.fonts) return;
  const want = ['84px "Great Vibes"', '600 96px "Josefin Sans"', '300 22px "Josefin Sans"', '400 25px "Josefin Sans"'];
  await Promise.race([
    Promise.all(want.map((f) => document.fonts.load(f).catch(() => null))),
    new Promise((res) => setTimeout(res, 2500)),
  ]);
}

async function init() {
  const canvas = $('scene');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: false });
  // Start a little under the screen's full density (MSAA keeps edges smooth)
  // and only ever step down from there if the machine is struggling.
  const MAX_RATIO = Math.min(window.devicePixelRatio || 1, 1.5);
  let pixelRatio = MAX_RATIO;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // Nothing that casts a shadow ever moves, so the shadow maps are drawn once
  // (a few times at start-up) instead of re-rendering the room 7 extra times
  // every frame for the fire's cube shadow and the moon.
  renderer.shadowMap.autoUpdate = false;
  TX.setAnisotropy(Math.min(8, renderer.capabilities.getMaxAnisotropy()));

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.fog = new THREE.Fog(new THREE.Color(0.05, 0.06, 0.095), 10, 120);
  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.05, 900);

  setStatus('Painting wood, stone and wool…', 8);
  await nextFrame();
  const T = {};
  T.floor = TX.floorPlanks({ seed: 3, hue: 24, light: 29 });
  T.ceiling = TX.floorPlanks({ seed: 8, hue: 30, light: 38, rows: 6 });
  T.logs = TX.logWood({ seed: 7, hue: 29, light: 44 });
  T.beamW = TX.logWood({ seed: 17, hue: 25, light: 34 });
  T.beam = T.beamW.clone();
  T.beam.rotation = Math.PI / 2; T.beam.center.set(0.5, 0.5); T.beam.repeat.set(1, 1.6); T.beam.needsUpdate = true;
  setStatus('Laying the fieldstone…', 22);
  await nextFrame();
  T.stone = TX.fieldstone({ seed: 11 });
  T.brick = TX.sootyBrick();
  T.bark = TX.bark({ seed: 31, hue: 22, light: 17 });
  T.barkLight = TX.bark({ seed: 33, hue: 28, light: 28 });
  T.cracks = TX.emberCracks();
  T.endGrain = TX.endGrain({ seed: 51 });
  T.endBurnt = TX.endGrain({ seed: 52, burnt: true });
  T.ash = TX.ash();
  setStatus('Knitting the stockings…', 38);
  await nextFrame();
  T.plaid = TX.plaid({ seed: 61 });
  T.plaidThrow = TX.plaid({ base: '#1d4a30', seed: 62, stripes: [
    { pos: 0.05, w: 0.2, col: 'rgba(130,16,22,0.75)' }, { pos: 0.4, w: 0.015, col: 'rgba(240,215,150,0.8)' },
    { pos: 0.55, w: 0.12, col: 'rgba(5,10,5,0.6)' }, { pos: 0.8, w: 0.02, col: 'rgba(130,16,22,0.7)' },
  ] });
  T.plaidThrow.repeat.set(1.5, 1.5);
  T.knitRed = TX.knit({ color: [356, 62, 36], accent: [40, 30, 92], pattern: 'dots', seed: 71 });
  T.knitGreen = TX.knit({ color: [148, 45, 22], accent: [40, 30, 92], pattern: 'nordic', seed: 72 });
  T.knitCream = TX.knit({ color: [38, 30, 86], accent: [356, 62, 38], pattern: 'nordic', seed: 73 });
  T.knitStripe = TX.knit({ color: [356, 62, 36], accent: [40, 30, 92], pattern: 'stripes', seed: 74 });
  T.knitSkirt = TX.knit({ color: [38, 28, 88], accent: [356, 60, 38], pattern: 'nordic', seed: 75 });
  T.fluffy = TX.fluffy();
  T.leather = TX.weave({ base: [20, 42, 20], seed: 91 });
  T.linen = TX.linen();
  T.rug = TX.braidedRug();
  setStatus('Wrapping presents…', 52);
  await nextFrame();
  T.wrapStripes = TX.wrapping('stripes', 101);
  T.wrapDots = TX.wrapping('dots', 102);
  T.wrapStars = TX.wrapping('stars', 103);
  T.wrapKraft = TX.wrapping('kraft', 104);
  T.wrapRedGold = TX.wrapping('redgold', 105);
  T.wrapPlaid = TX.wrapping('plaid', 106);
  T.twig = TX.firTwig({ seed: 121 });
  T.frost = TX.frost();
  T.glow = TX.glow();
  T.moon = TX.moon();
  T.cookie = TX.cookie();
  T.page = TX.bookPage();
  T.wicker = TX.wicker();
  T.candy = TX.candyStripe();
  T.snow = TX.snowNoise();
  T.pines = [0, 1, 2, 3].map((i) => TX.snowyPineSprite(300 + i * 17));

  const envMap = makeEnvMap(renderer);
  const pointScale = { value: 600 };
  const ctx = { scene, T, envMap, pointScale, renderer };

  setStatus('Building the cabin…', 64);
  await nextFrame();
  const room = buildRoom(ctx);
  const fire = buildFireplace(ctx);
  setStatus('Decorating the tree…', 76);
  await nextFrame();
  const tree = buildTree(ctx);
  setStatus('Letting it snow…', 86);
  await nextFrame();
  const outside = buildOutside(ctx);
  await loadFonts();
  const tv = buildTV(ctx);
  tv.redraw();

  // Very low ambient light so nothing is ever pitch black.
  scene.add(new THREE.HemisphereLight(0x2a3550, 0x1a0d06, 0.35));

  // ------------------------------------------------------------ post-processing
  const size = new THREE.Vector2();
  renderer.getDrawingBufferSize(size);
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.5, 0.6, 0.95);
  composer.addPass(bloom);
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  composer.addPass(new OutputPass());

  // ------------------------------------------------------------ camera
  let viewIndex = 0;
  const cam = { pos: new THREE.Vector3(...VIEWS[0].pos), look: new THREE.Vector3(...VIEWS[0].look), hfov: VIEWS[0].hfov };
  let tween = null;
  const pointer = new THREE.Vector2(), pointerSmooth = new THREE.Vector2();
  const vfovFor = (hfov, aspect) => {
    const v = (2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(hfov) / 2) / aspect) * 180) / Math.PI;
    // Tall phone screens would otherwise show mostly ceiling and floor: crop
    // the sides instead and keep the fireplace a good size.
    const max = THREE.MathUtils.lerp(60, 78, THREE.MathUtils.clamp((aspect - 0.6) / 0.7, 0, 1));
    return THREE.MathUtils.clamp(v, 30, max);
  };
  const setView = (i, instant = false) => {
    viewIndex = (i + VIEWS.length) % VIEWS.length;
    const v = VIEWS[viewIndex];
    if (instant) { cam.pos.set(...v.pos); cam.look.set(...v.look); cam.hfov = v.hfov; tween = null; }
    else tween = { t: 0, from: { pos: cam.pos.clone(), look: cam.look.clone(), hfov: cam.hfov }, to: v };
    $('view-name').textContent = v.name;
  };

  const resize = () => {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h, false);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(w, h);
    camera.aspect = w / h;
    grade.uniforms.uRes.value.set(w * pixelRatio, h * pixelRatio);
  };
  window.addEventListener('resize', resize);
  resize();

  // ------------------------------------------------------------ audio
  let engine = null, player = null;
  const ui = setupUI({
    onStart: async () => {
      if (!engine) {
        engine = new AudioEngine();
        player = new MusicPlayer(engine, SONGS);
        player.onchange = (song, playing) => ui.setTrack(song, playing);
        setInterval(() => player.tick(), 60);
        document.addEventListener('visibilitychange', () => player.tick());
      }
      try { await engine.ctx.resume(); } catch (e) { /* user can press play */ }
      engine.startAmbience();
      engine.music.gain.value = ui.volume;
      player.play(0);
    },
    onPlayPause: () => {
      if (!player) return;
      engine.ctx.resume();
      if (player.playing) player.pause(); else player.resume();
    },
    onNext: () => player && player.next(),
    onPrev: () => player && player.prev(),
    onVolume: (v) => { if (engine) engine.music.gain.setTargetAtTime(v, engine.ctx.currentTime, 0.05); },
    onFire: (on) => { if (engine) engine.fireBus.gain.setTargetAtTime(on ? 0.85 : 0, engine.ctx.currentTime, 0.2); },
    onLights: () => tree.toggleColors(),
    onView: () => setView(viewIndex + 1),
    onSnow: (lvl) => outside.setSnow(lvl),
  });
  canvas.addEventListener('pointermove', (e) => {
    pointer.set((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
  });
  setView(0, true);

  // Test hook: render a song offline to a WAV (used by the automated check).
  window.__renderSong = async (i, seconds) => {
    const { buffer, duration } = await renderOffline(i, seconds);
    const ch = [buffer.getChannelData(0), buffer.getChannelData(1)];
    let peak = 0, sum = 0;
    for (const d of ch) for (let k = 0; k < d.length; k++) { const a = Math.abs(d[k]); if (a > peak) peak = a; sum += d[k] * d[k]; }
    const rms = Math.sqrt(sum / (ch[0].length * 2));
    return { peak, rms, duration, wav: encodeWav(buffer) };
  };
  window.__christmasInfo = christmasInfo;
  window.__setView = (i) => setView(i, true);
  window.__look = (p, l, h) => { cam.pos.set(...p); cam.look.set(...l); cam.hfov = h; tween = null; };

  // ------------------------------------------------------------ loop
  const clock = new THREE.Clock();
  let t = 0;
  let frameTimes = [], lastAdjust = 0, shadowFrames = 3;
  // Quality steps, gentlest first. Halving MSAA is almost invisible, so it
  // goes before any drop in resolution; a steady 30 fps is the last resort
  // (it feels smoother than an uneven 40).
  const steps = [
    { ratio: MAX_RATIO, samples: 4 }, { ratio: MAX_RATIO, samples: 2 },
    { ratio: Math.min(MAX_RATIO, 1.25), samples: 2 }, { ratio: Math.min(MAX_RATIO, 1), samples: 2 },
    { ratio: Math.min(MAX_RATIO, 0.85), samples: 2 }, { ratio: Math.min(MAX_RATIO, 0.85), samples: 2, cap: true },
  ].filter((q, i, a) => i === 0 || q.ratio !== a[i - 1].ratio || q.samples !== a[i - 1].samples || q.cap !== a[i - 1].cap);
  let step = 0, pendingStep = -1, capFps = false, lastRender = 0;
  const applyStep = (q) => {
    if (q.samples !== rt.samples) {
      for (const target of [composer.renderTarget1, composer.renderTarget2]) { target.samples = q.samples; target.dispose(); }
    }
    pixelRatio = q.ratio;
    capFps = !!q.cap;
    resize();
  };
  const baseLook = new THREE.Vector3(), basePos = new THREE.Vector3();
  const updateCamera = (dt) => {
    if (tween) {
      tween.t = Math.min(1, tween.t + dt / 3.2);
      const k = tween.t < 0.5 ? 4 * tween.t ** 3 : 1 - (-2 * tween.t + 2) ** 3 / 2;
      cam.pos.lerpVectors(tween.from.pos, new THREE.Vector3(...tween.to.pos), k);
      cam.look.lerpVectors(tween.from.look, new THREE.Vector3(...tween.to.look), k);
      cam.hfov = THREE.MathUtils.lerp(tween.from.hfov, tween.to.hfov, k);
      if (tween.t >= 1) tween = null;
    }
    pointerSmooth.lerp(pointer, Math.min(1, dt * 1.5));
    basePos.copy(cam.pos).add(new THREE.Vector3(
      Math.sin(t * 0.09) * 0.05 + pointerSmooth.x * 0.1, Math.sin(t * 0.13) * 0.025 - pointerSmooth.y * 0.05, Math.sin(t * 0.07) * 0.04,
    ));
    baseLook.copy(cam.look).add(new THREE.Vector3(Math.sin(t * 0.06) * 0.05, Math.sin(t * 0.08) * 0.025, 0));
    camera.position.copy(basePos);
    camera.lookAt(baseLook);
    const vf = vfovFor(cam.hfov, camera.aspect);
    if (Math.abs(camera.fov - vf) > 1e-3) { camera.fov = vf; camera.updateProjectionMatrix(); }
    pointScale.value = (window.innerHeight * pixelRatio) / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  };

  const frame = (now = 0) => {
    requestAnimationFrame(frame);
    if (capFps && now - lastRender < 1000 / 30 - 4) return;
    lastRender = now;
    const raw = clock.getDelta(), dt = Math.min(0.1, raw);
    t += dt;
    // A quality change resizes the canvas, which clears it: do it right
    // before drawing so a black frame never reaches the screen.
    if (pendingStep >= 0) { applyStep(steps[pendingStep]); pendingStep = -1; }
    if (shadowFrames > 0) { renderer.shadowMap.needsUpdate = true; shadowFrames--; }
    updateCamera(dt);
    fire.update(t, dt);
    room.update(t, dt);
    tree.update(t, dt);
    outside.update(t, dt);
    tv.update(t, dt);
    grade.uniforms.uTime.value = t;
    composer.render(dt);
    // Keep it smooth on slower machines. Quality only steps down (never back
    // up), so it settles instead of flipping back and forth.
    if (!document.hidden && raw < 0.5) frameTimes.push(raw); // skip gaps from tab switches
    if (frameTimes.length > 60) frameTimes.shift();
    if (t - lastAdjust > 2.5 && frameTimes.length >= 60 && step < steps.length - 1) {
      const sorted = [...frameTimes].sort((a, b) => a - b);
      if (sorted[sorted.length >> 1] > 1 / 45) {
        pendingStep = ++step;
        lastAdjust = t; frameTimes = [];
      }
    }
  };
  setStatus('Lighting the fire…', 100);
  frame();
  window.__sceneReady = true;
  document.body.classList.add('ready');
}

function encodeWav(buffer) {
  const ch = buffer.numberOfChannels, len = buffer.length, sr = buffer.sampleRate;
  const data = new DataView(new ArrayBuffer(44 + len * ch * 2));
  const w = (o, s) => { for (let i = 0; i < s.length; i++) data.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); data.setUint32(4, 36 + len * ch * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
  data.setUint32(16, 16, true); data.setUint16(20, 1, true); data.setUint16(22, ch, true); data.setUint32(24, sr, true);
  data.setUint32(28, sr * ch * 2, true); data.setUint16(32, ch * 2, true); data.setUint16(34, 16, true); w(36, 'data');
  data.setUint32(40, len * ch * 2, true);
  const chans = Array.from({ length: ch }, (_, i) => buffer.getChannelData(i));
  let o = 44;
  for (let i = 0; i < len; i++) for (let c = 0; c < ch; c++) { const s = Math.max(-1, Math.min(1, chans[c][i])); data.setInt16(o, s * 32767, true); o += 2; }
  const bytes = new Uint8Array(data.buffer);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function setupUI(h) {
  const body = document.body;
  const ui = { volume: 0.8 };
  let idle = null;
  const wake = () => {
    body.classList.remove('idle');
    clearTimeout(idle);
    idle = setTimeout(() => { if (body.classList.contains('started') && !body.matches(':has(#bar:hover)')) body.classList.add('idle'); }, 3500);
  };
  ['pointermove', 'pointerdown', 'keydown', 'touchstart'].forEach((ev) => window.addEventListener(ev, wake, { passive: true }));

  $('start').addEventListener('click', async () => {
    body.classList.add('started');
    wake();
    await h.onStart();
  });
  $('play').addEventListener('click', () => h.onPlayPause());
  $('next').addEventListener('click', () => h.onNext());
  $('prev').addEventListener('click', () => h.onPrev());
  $('vol').addEventListener('input', (e) => { ui.volume = Number(e.target.value); h.onVolume(ui.volume); });
  let fireOn = true;
  $('fire').addEventListener('click', (e) => { fireOn = !fireOn; e.currentTarget.setAttribute('aria-pressed', String(fireOn)); h.onFire(fireOn); });
  $('lights').addEventListener('click', (e) => { const multi = h.onLights(); e.currentTarget.setAttribute('aria-pressed', String(multi)); $('lights-label').textContent = multi ? 'Colour lights' : 'Warm lights'; });
  const snowLevels = [1, 0.45, 0.12], snowNames = ['Heavy snow', 'Light snow', 'Flurries'];
  let snowI = 0;
  $('snow').addEventListener('click', () => { snowI = (snowI + 1) % snowLevels.length; h.onSnow(snowLevels[snowI]); $('snow-label').textContent = snowNames[snowI]; });
  $('view').addEventListener('click', () => h.onView());
  $('full').addEventListener('click', async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch (e) { /* not allowed here */ }
  });
  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (!body.classList.contains('started')) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); $('start').click(); } return; }
    if (e.key === ' ') { e.preventDefault(); h.onPlayPause(); }
    else if (e.key === 'n' || e.key === 'ArrowRight') h.onNext();
    else if (e.key === 'p' || e.key === 'ArrowLeft') h.onPrev();
    else if (e.key === 'v') h.onView();
    else if (e.key === 'l') $('lights').click();
    else if (e.key === 'f') $('full').click();
  });
  ui.setTrack = (song, playing) => {
    $('track-title').textContent = song.title;
    $('track-credit').textContent = song.credit;
    $('play').setAttribute('aria-label', playing ? 'Pause music' : 'Play music');
    body.classList.toggle('playing', playing);
  };
  return ui;
}

init().catch((err) => {
  console.error(err);
  setStatus('Something went wrong while building the scene. Try reloading the page.', 100);
});
