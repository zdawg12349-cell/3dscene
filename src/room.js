// The log cabin room: walls, floor, ceiling, the window with its curtains and
// wreath, the rug, armchair, lamp, coffee table and the little things on it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng } from './util.js';
import { ROOM, WINDOW, HEARTH, CHIMNEY } from './layout.js';
import {
  worldBox, flipU, makeCandle, bulbString, sprigMesh, sagCurve, resample, glowSprite, stdMat, billboardMaterial, billboardGeo, STEAM_FS,
} from './kit.js';

export function buildRoom(ctx) {
  const { scene, T } = ctx;
  const group = new THREE.Group();
  scene.add(group);
  const updaters = [];
  const r = rng(99);
  const R = 0.14, STEP = 0.3;

  // ------------------------------------------------------------ log walls
  const logMat = stdMat({ map: T.logs, bumpMap: T.logs, bumpScale: 1.2, roughness: 0.78 });
  const endMat = stdMat({ map: T.endGrain, roughness: 0.9 });
  const addLog = (axis, a0, a1, y, fixed) => {
    const len = a1 - a0;
    if (len < 0.05) return;
    const rad = R * (0.94 + r() * 0.1);
    const geo = new THREE.CylinderGeometry(rad, rad * (0.97 + r() * 0.06), len, 24, 1);
    const uv = geo.attributes.uv;
    const off = r(), voff = r();
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + off, uv.getY(i) * (len / 1.6) + voff);
    if (axis === 'x') geo.rotateZ(Math.PI / 2); else geo.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(geo, [logMat, endMat, endMat]);
    if (axis === 'x') m.position.set((a0 + a1) / 2, y, fixed); else m.position.set(fixed, y, (a0 + a1) / 2);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  };
  for (let y = R + 0.01; y - R < ROOM.height; y += STEP) {
    // Back wall logs stop at the chimney (they would poke into the firebox)
    // and around the window opening.
    const cutsWindow = y + R > WINDOW.y0 - 0.02 && y - R < WINDOW.y1 + 0.02;
    addLog('x', ROOM.xMin - 0.25, CHIMNEY.x0 + 0.05, y, ROOM.zBack);
    if (cutsWindow) {
      addLog('x', CHIMNEY.x1 - 0.05, WINDOW.x0, y, ROOM.zBack);
      addLog('x', WINDOW.x1, ROOM.xMax + 0.25, y, ROOM.zBack);
    } else addLog('x', CHIMNEY.x1 - 0.05, ROOM.xMax + 0.25, y, ROOM.zBack);
    addLog('z', ROOM.zBack - 0.25, ROOM.zFront, y + STEP / 2, ROOM.xMin);
    addLog('z', ROOM.zBack - 0.25, ROOM.zFront, y + STEP / 2, ROOM.xMax);
  }
  // Chinking: the pale mortar seen in the gaps between logs.
  const chinkMat = stdMat({ map: T.linen, color: 0xa89478, roughness: 1 });
  const zc = ROOM.zBack + 0.065;
  const chinkBack = [
    worldBox(ROOM.xMin, WINDOW.x0, 0, ROOM.height, zc - 0.01, zc, 1),
    worldBox(WINDOW.x1, ROOM.xMax, 0, ROOM.height, zc - 0.01, zc, 1),
    worldBox(WINDOW.x0, WINDOW.x1, 0, WINDOW.y0, zc - 0.01, zc, 1),
    worldBox(WINDOW.x0, WINDOW.x1, WINDOW.y1, ROOM.height, zc - 0.01, zc, 1),
  ];
  for (const g of chinkBack) { const m = new THREE.Mesh(g, chinkMat); m.receiveShadow = true; group.add(m); }
  for (const x of [ROOM.xMin + 0.065, ROOM.xMax - 0.065]) {
    const m = new THREE.Mesh(worldBox(x - 0.005, x + 0.005, 0, ROOM.height, ROOM.zBack, ROOM.zFront, 1), chinkMat);
    m.receiveShadow = true; group.add(m);
  }

  // ------------------------------------------------------------ floor & ceiling
  T.floor.repeat.set(7, 7);
  const floorMat = stdMat({ map: T.floor, bumpMap: T.floor, bumpScale: 0.8, roughness: 0.5 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.xMax - ROOM.xMin, ROOM.zFront - ROOM.zBack), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, (ROOM.zBack + ROOM.zFront) / 2);
  floor.receiveShadow = true;
  group.add(floor);
  T.ceiling.repeat.set(5, 5);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.xMax - ROOM.xMin, ROOM.zFront - ROOM.zBack), stdMat({ map: T.ceiling, roughness: 0.8 }));
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, ROOM.height, (ROOM.zBack + ROOM.zFront) / 2);
  ceil.receiveShadow = true;
  group.add(ceil);
  const beamMat = stdMat({ map: T.beamW, roughness: 0.7, color: 0x8a6a50 });
  for (const z of [-1.4, 1.6, 4.6]) {
    const b = new THREE.Mesh(worldBox(ROOM.xMin, ROOM.xMax, ROOM.height - 0.26, ROOM.height, z - 0.12, z + 0.12, 0.6, true), beamMat);
    b.castShadow = true; b.receiveShadow = true;
    group.add(b);
  }
  // Baseboard shadow strip so walls meet the floor cleanly.
  const skirtMat = stdMat({ color: 0x2a1a10, roughness: 0.9 });
  const sb = new THREE.Mesh(worldBox(ROOM.xMin, ROOM.xMax, 0, 0.06, ROOM.zBack + 0.1, ROOM.zBack + 0.16), skirtMat);
  group.add(sb);

  // ------------------------------------------------------------ window
  const W = WINDOW;
  const frameMat = stdMat({ map: T.beamW, color: 0x6e4c34, roughness: 0.6 });
  const zIn = ROOM.zBack + R + 0.02, zOut = ROOM.zBack - R - 0.02;
  const frame = [
    worldBox(W.x0 - 0.02, W.x1 + 0.02, W.y1, W.y1 + 0.05, zOut, zIn, 1.2, true),
    worldBox(W.x0 - 0.02, W.x0 + 0.04, W.y0, W.y1, zOut, zIn, 1.2),
    worldBox(W.x1 - 0.04, W.x1 + 0.02, W.y0, W.y1, zOut, zIn, 1.2),
    // Casing trim on the room side.
    worldBox(W.x0 - 0.15, W.x0 + 0.0, W.y0 - 0.02, W.y1 + 0.17, zIn - 0.01, zIn + 0.04, 1.2),
    worldBox(W.x1 - 0.0, W.x1 + 0.15, W.y0 - 0.02, W.y1 + 0.17, zIn - 0.01, zIn + 0.04, 1.2),
    worldBox(W.x0 - 0.18, W.x1 + 0.18, W.y1 + 0.02, W.y1 + 0.19, zIn - 0.01, zIn + 0.05, 1.2, true),
    // Sill (stool) and apron.
    worldBox(W.x0 - 0.2, W.x1 + 0.2, W.y0 - 0.045, W.y0, zOut, zIn + 0.17, 1.2, true),
    worldBox(W.x0 - 0.14, W.x1 + 0.14, W.y0 - 0.2, W.y0 - 0.045, zIn - 0.01, zIn + 0.035, 1.2, true),
  ];
  // Sash bars: one vertical, two horizontal, plus the sash border.
  const zs0 = ROOM.zBack - 0.035, zs1 = ROOM.zBack + 0.025;
  const mx = (W.x0 + W.x1) / 2;
  const h1 = W.y0 + (W.y1 - W.y0) / 3, h2 = W.y0 + (2 * (W.y1 - W.y0)) / 3;
  frame.push(
    worldBox(mx - 0.028, mx + 0.028, W.y0, W.y1, zs0, zs1, 1.2),
    worldBox(W.x0, W.x1, h1 - 0.02, h1 + 0.02, zs0, zs1, 1.2, true),
    worldBox(W.x0, W.x1, h2 - 0.02, h2 + 0.02, zs0, zs1, 1.2, true),
    worldBox(W.x0, W.x1, W.y0, W.y0 + 0.06, zs0, zs1, 1.2, true),
    worldBox(W.x0, W.x1, W.y1 - 0.05, W.y1, zs0, zs1, 1.2, true),
    worldBox(W.x0, W.x0 + 0.07, W.y0, W.y1, zs0, zs1, 1.2),
    worldBox(W.x1 - 0.07, W.x1, W.y0, W.y1, zs0, zs1, 1.2),
  );
  for (const g of frame) {
    const m = new THREE.Mesh(g, frameMat);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  }
  // Glass: faint reflection of the warm room.
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(W.x1 - W.x0, W.y1 - W.y0), new THREE.MeshStandardMaterial({
    color: 0x9ab0c8, transparent: true, opacity: 0.07, roughness: 0.05, metalness: 0.0, envMap: ctx.envMap, envMapIntensity: 0.5, depthWrite: false,
  }));
  glass.position.set(mx, (W.y0 + W.y1) / 2, ROOM.zBack - 0.005);
  glass.renderOrder = 2;
  group.add(glass);
  // Frost in the corners of each pane.
  const frostMat = new THREE.MeshBasicMaterial({ map: T.frost, transparent: true, opacity: 0.42, depthWrite: false, color: new THREE.Color(0.72, 0.8, 0.92) });
  const paneW = (W.x1 - W.x0) / 2, paneH = (W.y1 - W.y0) / 3;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) {
    const g = new THREE.PlaneGeometry(paneW, paneH);
    if ((i + j) % 2) flipU(g);
    const f = new THREE.Mesh(g, frostMat);
    f.position.set(W.x0 + paneW * (i + 0.5), W.y0 + paneH * (j + 0.5), ROOM.zBack - 0.002);
    f.renderOrder = 3;
    group.add(f);
  }
  // Snow piled on the outside sill.
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xdfe8f5, roughness: 0.9, map: T.snow });
  const drift = new THREE.Mesh(new RoundedBoxGeometry(W.x1 - W.x0 + 0.1, 0.1, 0.26, 4, 0.045), snowMat);
  drift.position.set(mx, W.y0 + 0.005, zOut - 0.08);
  drift.scale.y = 0.9;
  group.add(drift);

  // Moonlight streaming through the window onto the floor.
  const moon = new THREE.SpotLight(0x7d9cff, 9, 14, 0.42, 0.8, 2);
  moon.position.set(3.7, 3.7, -5.4);
  moon.target.position.set(2.2, 0, -1.2);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.bias = -0.0015;
  moon.shadow.camera.near = 0.5;
  moon.shadow.camera.far = 14;
  group.add(moon, moon.target);

  // Curtains.
  const curtainMat = stdMat({ map: T.plaid, side: THREE.DoubleSide, roughness: 1 });
  T.plaid.repeat.set(1.5, 3);
  const makeCurtain = (x0, x1, phase) => {
    const w = x1 - x0, h = 2.65;
    const g = new THREE.PlaneGeometry(w, h, 60, 40);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i);
      const v = (y + h / 2) / h; // 0 bottom .. 1 top
      const folds = Math.sin((x / w) * Math.PI * 7 + phase) * 0.035 + Math.sin((x / w) * Math.PI * 17 + phase * 2) * 0.008;
      p.setZ(i, folds * (0.75 + 0.25 * v));
      // Hem flares a little.
      p.setX(i, x * (1 + 0.05 * (1 - v)));
    }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, curtainMat);
    m.position.set((x0 + x1) / 2, 2.86 - h / 2, zIn + 0.13);
    m.castShadow = true; m.receiveShadow = true;
    group.add(m);
  };
  makeCurtain(W.x0 - 0.62, W.x0 + 0.08, 0.3);
  makeCurtain(W.x1 - 0.08, W.x1 + 0.62, 1.7);
  const rodMat = stdMat({ color: 0x2a2420, metalness: 0.6, roughness: 0.45 });
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, W.x1 - W.x0 + 1.5, 12), rodMat);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(mx, 2.9, zIn + 0.13);
  group.add(rod);
  for (const s of [-1, 1]) {
    const fin = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), rodMat);
    fin.position.set(mx + s * ((W.x1 - W.x0) / 2 + 0.76), 2.9, zIn + 0.13);
    group.add(fin);
  }
  // Fairy lights swagged along the curtain rod.
  const rodPts = [];
  const xs = [W.x0 - 0.5, W.x0 + 0.45, mx + 0.1, W.x1 - 0.35, W.x1 + 0.5];
  for (let i = 0; i < xs.length - 1; i++) {
    const seg = sagCurve(new THREE.Vector3(xs[i], 2.88, zIn + 0.17), new THREE.Vector3(xs[i + 1], 2.88, zIn + 0.17), 0.13, 20);
    rodPts.push(...(i ? seg.slice(1) : seg));
  }
  const wire = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rodPts), 200, 0.0025, 4), stdMat({ color: 0x1a2a1a }));
  group.add(wire);
  const rodLights = bulbString(resample(rodPts, 0.09).map((p) => p.clone().add(new THREE.Vector3(0, -0.012, 0))), { radius: 0.012, seed: 13 });
  group.add(rodLights.mesh);
  updaters.push((t) => rodLights.update(t));

  // Wreath hung in the window.
  const wreath = new THREE.Group();
  const wreathSprigs = [];
  const WR = 0.23;
  for (let i = 0; i < 420; i++) {
    const a = r() * Math.PI * 2;
    const rr = WR + (r() - 0.5) * 0.08;
    const pos = new THREE.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, (r() - 0.5) * 0.04);
    const tang = new THREE.Vector3(-Math.sin(a), Math.cos(a), 0);
    const dir = tang.multiplyScalar(r() < 0.5 ? 1 : -1).add(new THREE.Vector3(Math.cos(a), Math.sin(a), 0).multiplyScalar((r() - 0.5) * 1.2)).add(new THREE.Vector3(0, 0, 0.3)).normalize();
    const len = 0.09 + r() * 0.06;
    wreathSprigs.push({ pos, dir, len, width: len * 0.55, roll: (r() - 0.5), face: new THREE.Vector3(0, 0, 1), tint: 0.7 + r() * 0.4 });
  }
  wreath.add(sprigMesh(wreathSprigs, new THREE.MeshStandardMaterial({ map: T.twig, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85 })));
  const wBerry = stdMat({ color: 0x9a0c16, roughness: 0.25 });
  for (let i = 0; i < 18; i++) {
    const a = r() * 6.28;
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), wBerry);
    b.position.set(Math.cos(a) * WR, Math.sin(a) * WR, 0.05);
    wreath.add(b);
  }
  const wPts = [];
  for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.28; wPts.push(new THREE.Vector3(Math.cos(a) * WR, Math.sin(a) * WR, 0.055)); }
  const wLights = bulbString(wPts, { radius: 0.009, seed: 21 });
  wreath.add(wLights.mesh);
  updaters.push((t) => wLights.update(t + 3));
  const velvet = stdMat({ color: 0x8a0f18, roughness: 0.55 });
  const bow = new THREE.Group();
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.016, 10, 24), velvet);
    loop.scale.set(1, 0.6, 0.45); loop.position.set(s * 0.048, 0, 0); loop.rotation.z = s * 0.25;
    bow.add(loop);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.16, 0.006), velvet);
    tail.position.set(s * 0.03, -0.09, 0); tail.rotation.z = s * 0.3;
    bow.add(tail);
  }
  bow.add(new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), velvet));
  bow.position.set(0, -WR - 0.01, 0.07);
  wreath.add(bow);
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.03, W.y1 - 1.75 - WR + 0.02, 0.004), velvet);
  ribbon.position.set(0, WR + (W.y1 - 1.75 - WR) / 2, -0.02);
  wreath.add(ribbon);
  wreath.position.set(mx, 1.75, zIn + 0.02);
  group.add(wreath);

  // Lantern and a jar candle on the sill.
  const lantern = makeLantern(T, 0.85, 1);
  lantern.group.position.set(W.x0 + 0.3, W.y0, zIn + 0.07);
  group.add(lantern.group);
  updaters.push(lantern.update);
  const jar = makeJarCandle(T, 3);
  jar.group.position.set(W.x1 - 0.32, W.y0, zIn + 0.08);
  group.add(jar.group);
  updaters.push(jar.update);
  const sillLight = new THREE.PointLight(0xffa860, 0.7, 2.5, 2);
  sillLight.position.set(W.x0 + 0.3, W.y0 + 0.25, zIn + 0.25);
  group.add(sillLight);

  // ------------------------------------------------------------ rug
  const rug = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.014, 96), [
    stdMat({ color: 0x5a2a1e, roughness: 1 }), stdMat({ map: T.rug, bumpMap: T.rug, bumpScale: 1.5, roughness: 1 }), stdMat({ color: 0x3a1a10 }),
  ]);
  rug.scale.set(2.05, 1, 1.3);
  rug.position.set(0.15, 0.007, -0.9);
  rug.receiveShadow = true;
  group.add(rug);

  // ------------------------------------------------------------ coffee table
  const tableWood = stdMat({ map: T.beamW, color: 0x8a6448, roughness: 0.55 });
  const table = new THREE.Group();
  const top = new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.07, 0.64, 3, 0.02), tableWood);
  top.position.y = 0.44;
  top.castShadow = true; top.receiveShadow = true;
  table.add(top);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const leg = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.41, 0.08, 2, 0.012), tableWood);
    leg.position.set(sx * 0.52, 0.205, sz * 0.24);
    leg.castShadow = true;
    table.add(leg);
  }
  const shelf = new THREE.Mesh(new RoundedBoxGeometry(1.08, 0.03, 0.52, 2, 0.01), tableWood);
  shelf.position.y = 0.12;
  shelf.receiveShadow = true;
  table.add(shelf);
  const TY = 0.475;
  // Mug of cocoa with marshmallows and steam.
  const mugProfile = [
    [0, 0], [0.038, 0], [0.042, 0.004], [0.044, 0.02], [0.045, 0.09], [0.042, 0.094], [0.038, 0.09], [0.037, 0.02], [0.0, 0.016],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const mugMat = stdMat({ color: 0x9a1520, roughness: 0.25, envMap: ctx.envMap, envMapIntensity: 0.5 });
  const mug = new THREE.Group();
  const mugBody = new THREE.Mesh(new THREE.LatheGeometry(mugProfile, 40), mugMat);
  mugBody.castShadow = true;
  mug.add(mugBody);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0075, 10, 24, Math.PI * 1.25), mugMat);
  handle.position.set(0.046, 0.05, 0); handle.rotation.z = -Math.PI * 0.62;
  mug.add(handle);
  const cocoa = new THREE.Mesh(new THREE.CircleGeometry(0.038, 32), stdMat({ color: 0x3a1c0e, roughness: 0.3 }));
  cocoa.rotation.x = -Math.PI / 2; cocoa.position.y = 0.08;
  mug.add(cocoa);
  const mallowMat = stdMat({ color: 0xfaf4ea, roughness: 0.9 });
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new RoundedBoxGeometry(0.018, 0.014, 0.018, 2, 0.004), mallowMat);
    m.position.set((r() - 0.5) * 0.04, 0.084, (r() - 0.5) * 0.04); m.rotation.y = r() * 3;
    mug.add(m);
  }
  mug.position.set(-0.12, TY, 0.1);
  mug.rotation.y = 0.8;
  table.add(mug);
  const steamMats = [];
  for (let i = 0; i < 3; i++) {
    const sm = billboardMaterial(STEAM_FS, { uTime: { value: 0 }, uSeed: { value: i * 4.7 } });
    const s = new THREE.Mesh(billboardGeo(), sm);
    s.scale.set(0.16, 0.34, 1);
    s.position.set(-0.12 + (i - 1) * 0.015, TY + 0.085, 0.1);
    s.renderOrder = 6;
    table.add(s);
    steamMats.push(sm);
  }
  updaters.push((t) => steamMats.forEach((m) => { m.uniforms.uTime.value = t; }));
  // Plate of iced cookies.
  const plateMat = stdMat({ color: 0xf4efe6, roughness: 0.3, envMap: ctx.envMap, envMapIntensity: 0.3 });
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.016, 40), plateMat);
  plate.position.set(0.24, TY + 0.008, -0.02);
  plate.receiveShadow = true;
  table.add(plate);
  const cookieMat = [stdMat({ color: 0x8a4a20, roughness: 0.9 }), stdMat({ map: T.cookie, roughness: 0.8 }), stdMat({ color: 0x8a4a20 })];
  [[0.2, -0.04, 0], [0.28, 0.01, 0], [0.24, -0.06, 1], [0.27, -0.02, 2], [0.19, 0.02, 1]].forEach(([x, z, lvl]) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.009, 28), cookieMat);
    c.position.set(x, TY + 0.02 + lvl * 0.01, z);
    c.rotation.set((r() - 0.5) * 0.15, r() * 6, (r() - 0.5) * 0.15);
    c.castShadow = true;
    table.add(c);
  });
  // An open book.
  const bookCover = new THREE.Mesh(new RoundedBoxGeometry(0.36, 0.014, 0.25, 2, 0.004), stdMat({ color: 0x1e3a2a, roughness: 0.7 }));
  const book = new THREE.Group();
  bookCover.position.y = 0.007;
  book.add(bookCover);
  const pageMat = stdMat({ map: T.page, roughness: 0.9, side: THREE.DoubleSide });
  for (const s of [-1, 1]) {
    const g = new THREE.PlaneGeometry(0.165, 0.23, 16, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) + 0.0825;
      p.setZ(i, Math.sin((x / 0.165) * Math.PI) * 0.012 + (1 - x / 0.165) * 0.01);
      p.setX(i, x * s);
    }
    if (s < 0) flipU(g);
    g.computeVertexNormals();
    const page = new THREE.Mesh(g, pageMat);
    page.rotation.x = -Math.PI / 2;
    page.position.y = 0.016;
    page.receiveShadow = true;
    book.add(page);
  }
  book.position.set(-0.34, TY, -0.04);
  book.rotation.y = 0.35;
  table.add(book);
  const tableCandle = makeJarCandle(T, 9);
  tableCandle.group.position.set(0.42, TY, 0.15);
  table.add(tableCandle.group);
  updaters.push(tableCandle.update);
  // A few pine cones.
  const coneMat = stdMat({ color: 0x5a3a20, roughness: 0.9 });
  for (let i = 0; i < 3; i++) {
    const pc = makePineCone(coneMat);
    pc.position.set(0.02 + i * 0.07, TY + 0.025, -0.18 + (i % 2) * 0.04);
    pc.rotation.set(Math.PI / 2, 0, r() * 6);
    table.add(pc);
  }
  table.position.set(0.25, 0, 0.42);
  table.rotation.y = 0.05;
  group.add(table);
  const tableLight = new THREE.PointLight(0xffa860, 0.5, 2, 2);
  tableLight.position.set(0.67, 0.75, 0.57);
  group.add(tableLight);

  // ------------------------------------------------------------ armchair
  const leather = stdMat({ map: T.leather, roughness: 0.55, color: 0xffffff });
  const chair = new THREE.Group();
  const add = (geo, mat, x, y, z, rx = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.x = rx;
    m.castShadow = true; m.receiveShadow = true;
    chair.add(m);
    return m;
  };
  add(new RoundedBoxGeometry(0.92, 0.28, 0.86, 4, 0.06), leather, 0, 0.26, 0);
  add(new RoundedBoxGeometry(0.66, 0.15, 0.7, 4, 0.06), leather, 0, 0.46, 0.06);
  add(new RoundedBoxGeometry(0.92, 0.72, 0.22, 4, 0.08), leather, 0, 0.72, -0.34, -0.12);
  add(new RoundedBoxGeometry(0.16, 0.34, 0.86, 4, 0.07), leather, -0.39, 0.55, 0);
  add(new RoundedBoxGeometry(0.16, 0.34, 0.86, 4, 0.07), leather, 0.39, 0.55, 0);
  const legMat = stdMat({ color: 0x2a1a10, roughness: 0.5 });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(0.025, 0.018, 0.12, 10), legMat, sx * 0.38, 0.06, sz * 0.34);
  // Folded plaid throw and a knitted cushion.
  const throwMat = stdMat({ map: T.plaidThrow, roughness: 1 });
  const blanket = add(new RoundedBoxGeometry(0.5, 0.07, 0.42, 4, 0.03), throwMat, 0.05, 0.57, 0.12);
  blanket.rotation.y = 0.2;
  const hang = add(new RoundedBoxGeometry(0.42, 0.5, 0.05, 4, 0.02), throwMat, 0.4, 0.42, 0.18);
  hang.rotation.z = 0.08;
  const pillowGeo = new RoundedBoxGeometry(0.42, 0.38, 0.14, 6, 0.06);
  const pp = pillowGeo.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const x = pp.getX(i) / 0.21, y = pp.getY(i) / 0.19;
    const puff = (1 - x * x) * (1 - y * y);
    pp.setZ(i, pp.getZ(i) * (0.4 + 0.9 * Math.max(0, puff)));
  }
  pillowGeo.computeVertexNormals();
  const pillow = add(pillowGeo, stdMat({ map: T.knitCream, roughness: 1 }), -0.06, 0.74, -0.18, -0.25);
  pillow.rotation.z = 0.12;
  T.knitCream.repeat.set(1, 1);
  const chairPos = new THREE.Vector3(2.5, 0, -0.3);
  chair.position.copy(chairPos);
  chair.rotation.y = Math.atan2(0 - chairPos.x, -2.6 - chairPos.z);
  group.add(chair);

  // ------------------------------------------------------------ floor lamp
  const lamp = new THREE.Group();
  const brass = stdMat({ color: 0xa07a40, metalness: 0.9, roughness: 0.35 });
  const lbase = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.03, 32), brass);
  lbase.position.y = 0.015; lbase.castShadow = true;
  lamp.add(lbase);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1.42, 10), brass);
  pole.position.y = 0.72; pole.castShadow = true;
  lamp.add(pole);
  const shadeMat = new THREE.MeshStandardMaterial({
    map: T.linen, color: 0x8a6a4a, side: THREE.DoubleSide, roughness: 1, emissive: new THREE.Color(1.0, 0.46, 0.15), emissiveMap: T.linen, emissiveIntensity: 0.62,
  });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.3, 40, 1, true), shadeMat);
  shade.position.y = 1.5;
  lamp.add(shade);
  const bulbGlow = glowSprite(T.glow, new THREE.Color(1, 0.7, 0.4), 0.9, 0.35);
  bulbGlow.position.y = 1.48;
  lamp.add(bulbGlow);
  const lampLight = new THREE.PointLight(0xffb36b, 3.2, 7, 2);
  lampLight.position.y = 1.42;
  lamp.add(lampLight);
  const lampDown = new THREE.SpotLight(0xffb36b, 4, 4, 0.9, 0.8, 2);
  lampDown.position.y = 1.4;
  lampDown.target.position.set(0, 0, 0);
  lamp.add(lampDown, lampDown.target);
  lamp.position.set(3.75, 0, -1.75);
  group.add(lamp);

  // ------------------------------------------------------------ firewood basket & hearth lantern
  const wood = new THREE.Group();
  const bMat = stdMat({ map: T.wicker, roughness: 0.9 });
  const bask = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.23, 0.3, 32, 1, true), bMat);
  bask.material.side = THREE.DoubleSide;
  bask.position.y = 0.15; bask.castShadow = true; bask.receiveShadow = true;
  wood.add(bask);
  const bBottom = new THREE.Mesh(new THREE.CircleGeometry(0.23, 32), bMat);
  bBottom.rotation.x = -Math.PI / 2; bBottom.position.y = 0.02;
  wood.add(bBottom);
  const barkMat = stdMat({ map: T.barkLight, roughness: 0.95 });
  const endM = stdMat({ map: T.endGrain, roughness: 0.9 });
  const woodLogs = [[-0.12, 0.2, 0.0], [0.0, 0.2, 0.02], [0.12, 0.2, -0.01], [-0.06, 0.3, 0.03], [0.07, 0.3, 0.0], [0.0, 0.39, 0.02]];
  woodLogs.forEach(([x, y, rz], i) => {
    const rad = 0.045 + r() * 0.02;
    const g = new THREE.CylinderGeometry(rad, rad, 0.6 + r() * 0.08, 14);
    g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, [barkMat, endM, endM]);
    m.position.set(x, y, (r() - 0.5) * 0.06);
    m.rotation.set(0, (r() - 0.5) * 0.25, rz + (r() - 0.5) * 0.2);
    m.castShadow = true;
    wood.add(m);
  });
  wood.position.set(-1.86, 0, -2.45);
  wood.rotation.y = 0.5;
  group.add(wood);

  const hl = makeLantern(T, 1.1, 5);
  hl.group.position.set(1.25, HEARTH.h, -2.62);
  hl.group.rotation.y = -0.4;
  group.add(hl.group);
  updaters.push(hl.update);

  const update = (t, dt) => {
    for (const u of updaters) u(t, dt);
    sillLight.intensity = 0.6 + 0.12 * Math.sin(t * 6.1) * Math.sin(t * 2.3);
  };
  return { group, update, lampLight, shadeMat, lampDown, bulbGlow };
}

// A small black iron lantern with a candle inside.
function makeLantern(T, scale = 1, seed = 1) {
  const g = new THREE.Group();
  const iron = stdMat({ color: 0x1d1b1a, metalness: 0.6, roughness: 0.5 });
  const w = 0.13, h = 0.2;
  const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.02, w + 0.02), iron);
  base.position.y = 0.01; g.add(base);
  const capB = new THREE.Mesh(new THREE.BoxGeometry(w + 0.02, 0.016, w + 0.02), iron);
  capB.position.y = h + 0.02; g.add(capB);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.01, h, 0.01), iron);
    post.position.set(sx * w / 2, h / 2 + 0.02, sz * w / 2); g.add(post);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(w * 0.78, 0.07, 4), iron);
  roof.rotation.y = Math.PI / 4; roof.position.y = h + 0.064; g.add(roof);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 6, 16), iron);
  ring.position.y = h + 0.115; g.add(ring);
  const glassM = new THREE.MeshStandardMaterial({ color: 0xfff0d8, transparent: true, opacity: 0.12, roughness: 0.1, depthWrite: false });
  const gl = new THREE.Mesh(new THREE.BoxGeometry(w - 0.004, h - 0.004, w - 0.004), glassM);
  gl.position.y = h / 2 + 0.02; g.add(gl);
  const c = makeCandle(T, { radius: 0.022, height: 0.08, holder: false, seed, glowSize: 0.36 });
  c.group.position.y = 0.02;
  g.add(c.group);
  g.scale.setScalar(scale);
  g.traverse((o) => { if (o.isMesh && o !== gl) o.castShadow = true; });
  return { group: g, update: c.update };
}

function makeJarCandle(T, seed = 1) {
  const g = new THREE.Group();
  const glassM = new THREE.MeshStandardMaterial({ color: 0xd8a070, transparent: true, opacity: 0.28, roughness: 0.1, depthWrite: false });
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.04, 0.095, 32, 1, true), glassM);
  jar.position.y = 0.0475;
  g.add(jar);
  const c = makeCandle(T, { radius: 0.037, height: 0.05, holder: false, seed, glowSize: 0.3, wax: 0xe8d6bc });
  g.add(c.group);
  return { group: g, update: c.update };
}

function makePineCone(mat) {
  const g = new THREE.Group();
  const scale = new THREE.SphereGeometry(1, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2);
  for (let i = 0; i < 36; i++) {
    const t = i / 36;
    const a = i * 2.4;
    const rr = 0.018 * Math.sin(Math.PI * (0.15 + t * 0.85));
    const s = new THREE.Mesh(scale, mat);
    s.scale.set(0.009, 0.004, 0.008);
    s.position.set(Math.cos(a) * rr, -0.03 + t * 0.06, Math.sin(a) * rr);
    s.rotation.set(0.6, -a, 0);
    g.add(s);
  }
  return g;
}
