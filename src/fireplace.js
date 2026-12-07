// Stone chimney, the fire itself, the mantel and everything hung on it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng, noise1 } from './util.js';
import { CHIMNEY, OPENING, HEARTH, MANTEL, ROOM } from './layout.js';
import {
  worldBox, quad, scaleUV, flameMaterial, billboardGeo, glowSprite, makeCandle, bulbString, sprigMesh, sagCurve, resample, stdMat,
} from './kit.js';

export function buildFireplace(ctx) {
  const { scene, T } = ctx;
  const group = new THREE.Group();
  scene.add(group);
  const updaters = [];
  const r = rng(2024);

  // ------------------------------------------------------------ stonework
  const stoneMat = stdMat({ map: T.stone.map, bumpMap: T.stone.bump, bumpScale: 4, roughness: 0.93 });
  const zb = ROOM.zBack - 0.02, zf = CHIMNEY.zFront;
  const sc = 0.72;
  const stoneGeos = [
    worldBox(CHIMNEY.x0, OPENING.x0, 0, ROOM.height, zb, zf, sc),
    worldBox(OPENING.x1, CHIMNEY.x1, 0, ROOM.height, zb, zf, sc),
    worldBox(OPENING.x0, OPENING.x1, OPENING.y1, ROOM.height, zb, zf, sc),
  ];
  for (const g of stoneGeos) {
    const m = new THREE.Mesh(g, stoneMat);
    m.receiveShadow = true; m.castShadow = true;
    group.add(m);
  }
  // Big lintel stone over the opening.
  const lintelMat = stdMat({ map: T.stone.map, bumpMap: T.stone.bump, bumpScale: 2, roughness: 0.9, color: 0xb5aa9a });
  const lintel = new THREE.Mesh(new RoundedBoxGeometry(1.42, 0.15, 0.1, 3, 0.025), lintelMat);
  lintel.position.set(0, OPENING.y1 + 0.06, zf + 0.02);
  lintel.receiveShadow = true;
  group.add(lintel);

  // Hearth slab (raised) in large flagstones.
  const hearthMat = stdMat({ map: T.stone.map, bumpMap: T.stone.bump, bumpScale: 2.5, roughness: 0.75, color: 0x8f877c });
  const hearth = new THREE.Mesh(worldBox(HEARTH.x0, HEARTH.x1, 0, HEARTH.h, HEARTH.z0, HEARTH.z1, 0.38), hearthMat);
  hearth.receiveShadow = true; hearth.castShadow = true;
  group.add(hearth);
  const hearthLip = new THREE.Mesh(new RoundedBoxGeometry(HEARTH.x1 - HEARTH.x0 + 0.04, 0.05, HEARTH.z1 - HEARTH.z0 + 0.03, 3, 0.02), hearthMat);
  hearthLip.position.set(0, HEARTH.h - 0.02, (HEARTH.z0 + HEARTH.z1) / 2 + 0.01);
  hearthLip.receiveShadow = true;
  group.add(hearthLip);

  // ------------------------------------------------------------ firebox
  const brickMat = new THREE.MeshBasicMaterial({ map: T.brick, color: new THREE.Color(0.9, 0.4, 0.17) });
  const ox0 = OPENING.x0, ox1 = OPENING.x1, oy0 = OPENING.y0, oy1 = OPENING.y1, zback = OPENING.zBack;
  const bx0 = -0.44, bx1 = 0.44;
  const fb = [
    quad([bx0, oy0, zback], [bx1, oy0, zback], [bx1, oy1, zback], [bx0, oy1, zback], [[0, 0], [1.8, 0], [1.8, 1.7], [0, 1.7]]),
    quad([ox0, oy0, zf], [bx0, oy0, zback], [bx0, oy1, zback], [ox0, oy1, zf], [[0, 0], [1, 0], [1, 1.7], [0, 1.7]]),
    quad([bx1, oy0, zback], [ox1, oy0, zf], [ox1, oy1, zf], [bx1, oy1, zback], [[0, 0], [1, 0], [1, 1.7], [0, 1.7]]),
  ];
  for (const g of fb) { const m = new THREE.Mesh(g, brickMat); m.receiveShadow = true; group.add(m); }
  const sootMat = stdMat({ color: 0x0b0908, roughness: 1 });
  group.add(new THREE.Mesh(quad([ox0, oy1, zf], [ox1, oy1, zf], [bx1, oy1, zback], [bx0, oy1, zback]), sootMat));
  const ashMat = new THREE.MeshBasicMaterial({ map: T.ash, color: new THREE.Color(0.32, 0.17, 0.1) });
  const ashFloor = new THREE.Mesh(quad([bx0, oy0 + 0.002, zback], [ox0, oy0 + 0.002, zf], [ox1, oy0 + 0.002, zf], [bx1, oy0 + 0.002, zback]), ashMat);
  ashFloor.receiveShadow = true;
  group.add(ashFloor);

  // Iron grate and andirons.
  const iron = stdMat({ color: 0x1c1a19, roughness: 0.55, metalness: 0.7 });
  for (const x of [-0.27, -0.09, 0.09, 0.27]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.4), iron);
    bar.position.set(x, 0.29, -3.22);
    group.add(bar);
  }
  for (const z of [-3.36, -3.06]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.02, 0.02), iron);
    bar.position.set(0, 0.27, z);
    group.add(bar);
  }
  for (const x of [-0.33, 0.33]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.2, 10), iron);
    post.position.set(x, 0.32, -3.02);
    group.add(post);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 14, 10), stdMat({ color: 0x9a7440, metalness: 0.9, roughness: 0.35 }));
    knob.position.set(x, 0.44, -3.02);
    group.add(knob);
  }

  // ------------------------------------------------------------ burning logs
  // The logs sit right beside the fire light, so a lit material would turn
  // them tan. Instead they get their own unlit material: charred bark with
  // glowing cracks, shaded by vertex colour (embers glow beneath, flames lick
  // the top, the side facing the room stays dark) and pulsing with the fire.
  const charCanvas = document.createElement('canvas');
  charCanvas.width = charCanvas.height = 512;
  {
    const g = charCanvas.getContext('2d');
    g.drawImage(T.bark.image, 0, 0, 512, 512);
    g.fillStyle = 'rgba(6,4,3,0.82)'; g.fillRect(0, 0, 512, 512);
    g.globalCompositeOperation = 'lighter';
    g.drawImage(T.cracks.image, 0, 0, 512, 512);
  }
  const charTex = new THREE.CanvasTexture(charCanvas);
  charTex.colorSpace = THREE.SRGBColorSpace;
  charTex.wrapS = charTex.wrapT = THREE.RepeatWrapping;
  const glowLogs = [];
  const logDefs = [
    { p: [0, 0.345, -3.32], len: 0.78, rad: 0.078, ry: 0.05, rz: 0.03 },
    { p: [0.03, 0.34, -3.11], len: 0.72, rad: 0.07, ry: -0.09, rz: -0.02 },
    { p: [-0.04, 0.46, -3.22], len: 0.64, rad: 0.064, ry: 0.32, rz: 0.12 },
    { p: [0.17, 0.43, -3.2], len: 0.46, rad: 0.055, ry: -0.95, rz: 0.35 },
  ];
  logDefs.forEach((d, i) => {
    const em = new THREE.MeshBasicMaterial({ map: charTex, vertexColors: true });
    const capM = new THREE.MeshBasicMaterial({ map: T.endBurnt, color: new THREE.Color(0.55, 0.4, 0.32) });
    const geo = new THREE.CylinderGeometry(d.rad, d.rad * 1.05, d.len, 18, 1);
    geo.rotateZ(Math.PI / 2);
    const uv = geo.attributes.uv;
    for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j) + i * 0.29, uv.getY(j) * d.len * 1.4 + i * 0.37);
    const nrm = geo.attributes.normal, col = [];
    for (let j = 0; j < nrm.count; j++) {
      const ny = nrm.getY(j), nz = nrm.getZ(j);
      const shade = 0.28 + 0.75 * Math.max(-ny, 0) + 0.4 * Math.max(ny, 0) + 0.35 * Math.max(-nz, 0);
      col.push(shade, shade * 0.92, shade * 0.85);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const log = new THREE.Mesh(geo, [em, capM, capM]);
    log.position.set(...d.p);
    log.rotation.y = d.ry; log.rotation.z = d.rz;
    group.add(log);
    glowLogs.push({ mat: em, cap: capM, seed: i * 3.3 });
  });

  // Coals: a bed of glowing chunks under the logs.
  const coalCount = 90;
  const coalGeo = new THREE.IcosahedronGeometry(1, 0);
  const coals = new THREE.InstancedMesh(coalGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), coalCount);
  const coalBase = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < coalCount; i++) {
    const s = 0.012 + r() * 0.022;
    e.set(r() * 6, r() * 6, r() * 6); q.setFromEuler(e);
    const x = (r() - 0.5) * 0.74, z = -3.42 + r() * 0.4;
    m4.compose(new THREE.Vector3(x, OPENING.y0 + s * 0.6, z), q, new THREE.Vector3(s * 1.3, s * 0.7, s));
    coals.setMatrixAt(i, m4);
    const centre = 1 - Math.min(1, Math.abs(x) / 0.4);
    const hot = r() * (0.4 + centre * 0.8);
    const c = hot > 0.55 ? new THREE.Color(1.1, 0.2, 0.025) : hot > 0.25 ? new THREE.Color(0.5, 0.06, 0.01) : new THREE.Color(0.03, 0.02, 0.016);
    coalBase.push({ c, ph: r() * 6.28, f: 0.5 + r() * 2 });
    coals.setColorAt(i, c);
  }
  group.add(coals);

  // Flames: billboards with an animated noise shader.
  const flames = [];
  const flameDefs = [
    [-0.26, 0.3, -3.27, 0.26, 0.48], [-0.12, 0.3, -3.2, 0.3, 0.66], [0.0, 0.3, -3.24, 0.34, 0.78], [0.12, 0.3, -3.18, 0.3, 0.62],
    [0.25, 0.3, -3.27, 0.24, 0.46], [-0.05, 0.38, -3.12, 0.22, 0.42], [0.08, 0.38, -3.3, 0.26, 0.55], [-0.18, 0.34, -3.33, 0.22, 0.4],
    [0.2, 0.36, -3.1, 0.18, 0.34],
  ];
  flameDefs.forEach(([x, y, z, w, h], i) => {
    const mat = flameMaterial({ seed: i * 1.37 + 0.2, intensity: 2.6 });
    const f = new THREE.Mesh(billboardGeo(), mat);
    f.position.set(x, y, z);
    f.scale.set(w, h, 1);
    f.renderOrder = 4;
    group.add(f);
    flames.push({ f, mat, h, ph: r() * 10 });
  });
  const fireGlow = glowSprite(T.glow, new THREE.Color(1.0, 0.42, 0.1), 1.5, 0.5);
  fireGlow.position.set(0, 0.55, -3.15);
  group.add(fireGlow);

  // Embers drifting up.
  const EN = 70;
  const ePos = new Float32Array(EN * 3), eLife = new Float32Array(EN), eSize = new Float32Array(EN);
  const eVel = [], eAge = new Float32Array(EN), eMax = new Float32Array(EN);
  const spawn = (i, initial = false) => {
    ePos[i * 3] = (r() - 0.5) * 0.55; ePos[i * 3 + 1] = 0.34 + r() * 0.12; ePos[i * 3 + 2] = -3.22 + (r() - 0.5) * 0.24;
    eVel[i] = [(r() - 0.5) * 0.06, 0.22 + r() * 0.45, (r() - 0.5) * 0.05];
    eMax[i] = 0.8 + r() * 1.8;
    eAge[i] = initial ? r() * eMax[i] : 0;
    eSize[i] = 0.006 + r() * 0.012;
  };
  for (let i = 0; i < EN; i++) spawn(i, true);
  const eGeo = new THREE.BufferGeometry();
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  eGeo.setAttribute('aLife', new THREE.BufferAttribute(eLife, 1));
  eGeo.setAttribute('aSize', new THREE.BufferAttribute(eSize, 1));
  const eMat = new THREE.ShaderMaterial({
    uniforms: { uScale: ctx.pointScale },
    vertexShader: `attribute float aLife; attribute float aSize; uniform float uScale; varying float vLife;
      void main(){ vLife = aLife; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = max(1.5, aSize * uScale / -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vLife;
      void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d);
        vec3 col = mix(vec3(1.0, 0.22, 0.02), vec3(1.0, 0.8, 0.35), vLife); gl_FragColor = vec4(col * a * vLife * 4.0, 1.0); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const embers = new THREE.Points(eGeo, eMat);
  embers.frustumCulled = false;
  group.add(embers);

  // ------------------------------------------------------------ fire light
  const fireLight = new THREE.PointLight(0xff7a2e, 16, 0, 2);
  fireLight.position.set(0, 0.62, -2.7);
  fireLight.castShadow = true;
  fireLight.shadow.mapSize.set(1024, 1024);
  fireLight.shadow.bias = -0.004;
  fireLight.shadow.normalBias = 0.02;
  fireLight.shadow.camera.near = 0.08;
  fireLight.shadow.camera.far = 14;
  group.add(fireLight);
  const innerLight = new THREE.PointLight(0xff6a1c, 1.1, 1.3, 2);
  innerLight.position.set(0, 0.55, -3.1);
  group.add(innerLight);

  // ------------------------------------------------------------ mantel
  const beamMat = stdMat({ map: T.beam, roughness: 0.6, color: 0x9c7a5e, bumpMap: T.beam, bumpScale: 1.2 });
  const mantel = new THREE.Mesh(new RoundedBoxGeometry(MANTEL.x1 - MANTEL.x0, MANTEL.y1 - MANTEL.y0, MANTEL.z1 - MANTEL.z0, 3, 0.018), beamMat);
  mantel.geometry = scaleUV(mantel.geometry, 1, 1);
  mantel.position.set(0, (MANTEL.y0 + MANTEL.y1) / 2, (MANTEL.z0 + MANTEL.z1) / 2);
  mantel.castShadow = true; mantel.receiveShadow = true;
  group.add(mantel);
  for (const x of [-1.32, 1.32]) {
    const corbel = new THREE.Mesh(new RoundedBoxGeometry(0.12, 0.2, 0.24, 2, 0.015), beamMat);
    corbel.position.set(x, MANTEL.y0 - 0.1, -2.88);
    corbel.castShadow = true; corbel.receiveShadow = true;
    group.add(corbel);
  }

  // Garland draped in swags across the mantel front, with lights and bows.
  const zG = MANTEL.z1 + 0.035;
  const topY = MANTEL.y1 + 0.005;
  const anchors = [-1.52, -0.5, 0.5, 1.52];
  let swagPts = [];
  for (let i = 0; i < anchors.length - 1; i++) {
    const seg = sagCurve(new THREE.Vector3(anchors[i], topY, zG), new THREE.Vector3(anchors[i + 1], topY, zG), 0.15, 24);
    swagPts = swagPts.concat(i ? seg.slice(1) : seg);
  }
  const tails = [-1, 1].map((s) => [
    new THREE.Vector3(1.52 * s, topY, zG), new THREE.Vector3(1.56 * s, topY - 0.2, zG + 0.01), new THREE.Vector3(1.54 * s, topY - 0.44, zG + 0.02),
  ]);
  const sprigs = [];
  const faceFront = new THREE.Vector3(0, 0.45, 1).normalize();
  const addGarland = (pts, spacing, perPoint, lenMin, lenMax, face, spread = 1) => {
    const path = resample(pts, spacing);
    for (let i = 0; i < path.length; i++) {
      const p = path[i];
      const tangent = path[Math.min(path.length - 1, i + 1)].clone().sub(path[Math.max(0, i - 1)]).normalize();
      for (let k = 0; k < perPoint; k++) {
        const dir = new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5).multiplyScalar(2 * spread)
          .addScaledVector(tangent, (r() < 0.5 ? -1 : 1) * 0.8).add(new THREE.Vector3(0, 0.1, 0.35)).normalize();
        const len = lenMin + r() * (lenMax - lenMin);
        sprigs.push({
          pos: p.clone().add(new THREE.Vector3((r() - 0.5) * 0.03, (r() - 0.5) * 0.03, (r() - 0.5) * 0.03)),
          dir, len, width: len * 0.55, roll: (r() - 0.5) * 1.2, face, tint: 0.75 + r() * 0.4, green: 1, blue: 0.9 + r() * 0.2,
        });
      }
    }
    return path;
  };
  const swagPath = addGarland(swagPts, 0.012, 3, 0.09, 0.15, faceFront);
  addGarland(tails[0], 0.012, 3, 0.08, 0.13, faceFront);
  addGarland(tails[1], 0.012, 3, 0.08, 0.13, faceFront);
  // A bed of greenery along the mantel top, low so it frames the candles.
  addGarland([new THREE.Vector3(-1.42, topY, -2.86), new THREE.Vector3(0, topY + 0.01, -2.88), new THREE.Vector3(1.42, topY, -2.86)], 0.014, 3, 0.1, 0.17, new THREE.Vector3(0, 1, 0.2).normalize(), 0.6);
  const sprigMat = new THREE.MeshStandardMaterial({ map: T.twig, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85 });
  const garland = sprigMesh(sprigs, sprigMat);
  garland.castShadow = false;
  group.add(garland);

  // Berries.
  const berryMat = stdMat({ color: 0x9a0c16, roughness: 0.22, envMap: ctx.envMap, envMapIntensity: 0.6 });
  const berryGeo = new THREE.SphereGeometry(1, 10, 8);
  const berryCount = 75;
  const berries = new THREE.InstancedMesh(berryGeo, berryMat, berryCount);
  for (let i = 0; i < berryCount; i += 3) {
    const p = swagPath[Math.floor(r() * swagPath.length)];
    for (let k = 0; k < 3 && i + k < berryCount; k++) {
      const s = 0.009 + r() * 0.005;
      m4.makeScale(s, s, s);
      m4.setPosition(p.x + (r() - 0.5) * 0.035, p.y + (r() - 0.5) * 0.03, p.z + 0.03 + r() * 0.02);
      berries.setMatrixAt(i + k, m4);
    }
  }
  group.add(berries);

  // Garland lights.
  const garlandBulbPts = resample(swagPts, 0.085).map((p) => p.clone().add(new THREE.Vector3(0, -0.01, 0.045)));
  for (const t of tails) resample(t, 0.09).forEach((p) => garlandBulbPts.push(p.clone().add(new THREE.Vector3(0, 0, 0.045))));
  const garlandLights = bulbString(garlandBulbPts, { radius: 0.011, seed: 77 });
  group.add(garlandLights.mesh);
  updaters.push((t) => garlandLights.update(t));

  // Velvet bows where the swags meet.
  const velvet = stdMat({ color: 0x8a0f18, roughness: 0.55 });
  for (const x of anchors) {
    const bow = new THREE.Group();
    for (const s of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.013, 10, 24), velvet);
      loop.scale.set(1, 0.62, 0.45);
      loop.position.set(s * 0.036, 0.004, 0);
      loop.rotation.z = s * 0.25;
      bow.add(loop);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.11, 0.006), velvet);
      tail.position.set(s * 0.022, -0.06, 0);
      tail.rotation.z = s * 0.28;
      bow.add(tail);
    }
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.02, 14, 10), velvet);
    knot.scale.set(1, 0.85, 0.7);
    bow.add(knot);
    bow.position.set(x, topY - 0.005, zG + 0.06);
    bow.traverse((o) => { o.castShadow = true; });
    group.add(bow);
  }

  // ------------------------------------------------------------ stockings
  const stockingShape = new THREE.Shape();
  stockingShape.moveTo(-0.072, 0);
  stockingShape.lineTo(0.072, 0);
  stockingShape.lineTo(0.074, -0.24);
  stockingShape.bezierCurveTo(0.076, -0.272, 0.1, -0.29, 0.15, -0.298);
  stockingShape.bezierCurveTo(0.215, -0.31, 0.225, -0.4, 0.165, -0.418);
  stockingShape.lineTo(0.0, -0.42);
  stockingShape.bezierCurveTo(-0.07, -0.42, -0.086, -0.37, -0.08, -0.32);
  stockingShape.lineTo(-0.072, 0);
  const stockingGeo = new THREE.ExtrudeGeometry(stockingShape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.016, bevelSegments: 4, curveSegments: 18 });
  stockingGeo.translate(0, 0, -0.0225);
  scaleUV(stockingGeo, 6.5);
  const cuffGeo = new RoundedBoxGeometry(0.2, 0.095, 0.1, 4, 0.035);
  const cuffMat = stdMat({ map: T.fluffy, roughness: 1, color: 0xf6f0e6 });
  const stockingMats = [
    stdMat({ map: T.knitRed, roughness: 0.95 }),
    stdMat({ map: T.knitGreen, roughness: 0.95 }),
    stdMat({ map: T.knitCream, roughness: 0.95 }),
    stdMat({ map: T.knitStripe, roughness: 0.95 }),
  ];
  [-1.2, -0.86, 0.86, 1.2].forEach((x, i) => {
    const s = new THREE.Group();
    const body = new THREE.Mesh(stockingGeo, stockingMats[i]);
    body.position.y = -0.04;
    body.castShadow = true; body.receiveShadow = true;
    s.add(body);
    const cuff = new THREE.Mesh(cuffGeo, cuffMat);
    cuff.position.set(0, -0.03, 0);
    cuff.castShadow = true; cuff.receiveShadow = true;
    s.add(cuff);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 6, 16), stdMat({ color: 0x8a0f18 }));
    loop.position.set(-0.07, 0.03, 0);
    s.add(loop);
    s.position.set(x, MANTEL.y0 - 0.03, MANTEL.z1 + 0.08);
    s.rotation.z = (r() - 0.5) * 0.06;
    s.rotation.y = (r() - 0.5) * 0.2;
    group.add(s);
  });

  // ------------------------------------------------------------ mantel top
  const candleDefs = [
    { x: -1.3, h: 0.27, r: 0.042 }, { x: -1.15, h: 0.18, r: 0.036 }, { x: 1.14, h: 0.2, r: 0.038 }, { x: 1.3, h: 0.3, r: 0.044 },
  ];
  candleDefs.forEach((d, i) => {
    const c = makeCandle(T, { radius: d.r, height: d.h, seed: i * 2.1 + 1 });
    c.group.position.set(d.x, MANTEL.y1, -2.86 + (i % 2) * 0.05);
    group.add(c.group);
    updaters.push(c.update);
  });
  // Flocked bottle-brush trees.
  const flock = stdMat({ map: T.fluffy, color: 0x7d9a86, roughness: 1 });
  const flockWhite = stdMat({ map: T.fluffy, color: 0xe9ede8, roughness: 1 });
  const woodSm = stdMat({ color: 0x6b4a2e, roughness: 0.8 });
  [[-0.97, 0.26, flock], [-0.84, 0.19, flockWhite], [-0.74, 0.14, flock], [0.78, 0.16, flockWhite]].forEach(([x, h, mat]) => {
    const tree = new THREE.Mesh(new THREE.ConeGeometry(h * 0.32, h, 28, 5), mat);
    const pos = tree.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i), a = Math.atan2(pos.getZ(i), pos.getX(i));
      const k = 1 + 0.1 * Math.sin(a * 9 + y * 60);
      pos.setX(i, pos.getX(i) * k); pos.setZ(i, pos.getZ(i) * k);
    }
    tree.geometry.computeVertexNormals();
    tree.position.set(x, MANTEL.y1 + 0.03 + h / 2, -2.87);
    tree.castShadow = true;
    group.add(tree);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.03, 12), woodSm);
    base.position.set(x, MANTEL.y1 + 0.015, -2.87);
    group.add(base);
  });
  // Two tiny wrapped gifts on the right.
  [[0.93, 0.07, 0.07, T.wrapStripes], [1.0, 0.05, 0.09, T.wrapDots]].forEach(([x, s, d, map]) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(s * 1.2, s, d), stdMat({ map, roughness: 0.6 }));
    b.position.set(x, MANTEL.y1 + s / 2, -2.84);
    b.rotation.y = 0.3;
    b.castShadow = true;
    group.add(b);
  });

  const mantelLight = new THREE.PointLight(0xffb26b, 0.9, 3.5, 2);
  mantelLight.position.set(0, 1.78, -2.55);
  group.add(mantelLight);

  // ------------------------------------------------------------ animation
  let fireLevel = 1;
  const update = (t, dt) => {
    // Layered noise gives the fire a slow breath plus quick flicker.
    const slow = noise1(t * 0.35, 1), mid = noise1(t * 2.1, 2), fast = noise1(t * 9.0, 3);
    const k = 0.78 + slow * 0.22 + mid * 0.16 + fast * 0.08;
    fireLevel = k;
    fireLight.intensity = 15 * k;
    fireLight.position.x = (mid - 0.5) * 0.08;
    fireLight.position.y = 0.6 + (fast - 0.5) * 0.04;
    innerLight.intensity = 1.1 * k;
    brickMat.color.setRGB(0.9 * k, 0.4 * k, 0.17 * k);
    ashMat.color.setRGB(0.32 * k, 0.17 * k, 0.1 * k);
    fireGlow.material.opacity = 0.18 + 0.12 * k;
    for (const f of flames) {
      f.mat.uniforms.uTime.value = t;
      f.mat.uniforms.uIntensity.value = 1.15 + 0.4 * noise1(t * 1.7 + f.ph, 5);
    }
    for (const g of glowLogs) {
      const b = (0.75 + 0.6 * noise1(t * 0.9 + g.seed, 7)) * k;
      g.mat.color.setRGB(1.5 * b, 1.1 * b, 0.9 * b);
    }
    const tmp = new THREE.Color();
    for (let i = 0; i < coalCount; i++) {
      const b = coalBase[i];
      tmp.copy(b.c).multiplyScalar(0.7 + 0.35 * Math.sin(t * b.f + b.ph) * k);
      coals.setColorAt(i, tmp);
    }
    coals.instanceColor.needsUpdate = true;
    // Embers.
    for (let i = 0; i < EN; i++) {
      eAge[i] += dt;
      if (eAge[i] > eMax[i] || ePos[i * 3 + 1] > OPENING.y1 - 0.04) spawn(i);
      const v = eVel[i];
      ePos[i * 3] += (v[0] + Math.sin(t * 3 + i) * 0.05) * dt;
      ePos[i * 3 + 1] += v[1] * dt;
      ePos[i * 3 + 2] += v[2] * dt;
      eLife[i] = Math.max(0, 1 - eAge[i] / eMax[i]) * (0.6 + 0.4 * Math.sin(t * 20 + i * 7));
    }
    eGeo.attributes.position.needsUpdate = true;
    eGeo.attributes.aLife.needsUpdate = true;
    mantelLight.intensity = 0.8 + 0.12 * fast;
    for (const u of updaters) u(t, dt);
  };
  return { group, update, fireLight, get level() { return fireLevel; } };
}
