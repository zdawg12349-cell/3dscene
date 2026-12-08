// What you see through the window: a snowy forest at night, a distant cabin
// with lit windows, the moon behind thin cloud, and snow falling softly.
import * as THREE from 'three';
import { rng, fbm } from './util.js';
import { NOISE_GLSL, glowSprite } from './kit.js';

const MOON_DIR = new THREE.Vector3(0.42, 0.2, -0.88).normalize();

export function buildOutside(ctx) {
  const { scene, T } = ctx;
  const group = new THREE.Group();
  scene.add(group);
  const r = rng(404);
  const GROUND_Y = -0.7;

  // ------------------------------------------------------------ sky
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uMoonDir: { value: MOON_DIR } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; uniform vec3 uMoonDir; varying vec3 vDir;
      ${NOISE_GLSL}
      void main(){
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);
        vec3 horizon = vec3(0.04, 0.05, 0.085);
        vec3 zen = vec3(0.005, 0.008, 0.024);
        vec3 col = mix(horizon, zen, pow(h, 0.5));
        float md = max(dot(d, uMoonDir), 0.0);
        col += vec3(0.12, 0.15, 0.22) * pow(md, 60.0) + vec3(0.035, 0.045, 0.07) * pow(md, 8.0);
        // Thin drifting cloud.
        vec2 cuv = d.xz / max(d.y + 0.08, 0.05);
        float c = fbm(cuv * 0.6 + vec2(uTime * 0.004, 0.0));
        col = mix(col, col * 1.25 + vec3(0.02, 0.025, 0.04) * pow(md, 2.0) * 2.0, smoothstep(0.45, 0.8, c) * 0.6);
        // Stars.
        vec2 suv = vec2(atan(d.x, d.z), asin(d.y)) * 140.0;
        vec2 cell = floor(suv);
        float s = hash12(cell);
        if (s > 0.993) {
          vec2 f = fract(suv) - 0.5 - (vec2(hash12(cell + 3.1), hash12(cell + 7.7)) - 0.5) * 0.6;
          float tw = 0.6 + 0.4 * sin(uTime * (1.0 + s * 3.0) + s * 50.0);
          col += vec3(0.8, 0.85, 1.0) * smoothstep(0.12, 0.0, length(f)) * tw * smoothstep(0.02, 0.2, d.y) * (1.0 - smoothstep(0.45, 0.8, c));
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide,
    depthWrite: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), skyMat);
  sky.renderOrder = -10;
  group.add(sky);

  const moonPos = MOON_DIR.clone().multiplyScalar(300).add(new THREE.Vector3(0, 1.5, 0));
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.moon, color: new THREE.Color(1.1, 1.08, 1.02), fog: false, transparent: true, depthWrite: false }));
  moon.position.copy(moonPos);
  moon.scale.setScalar(14);
  group.add(moon);
  const moonGlow = glowSprite(T.glow, new THREE.Color(0.22, 0.28, 0.45), 46, 0.35);
  moonGlow.position.copy(moonPos);
  group.add(moonGlow);

  // ------------------------------------------------------------ ground
  const ground = new THREE.PlaneGeometry(500, 500, 200, 200);
  ground.rotateX(-Math.PI / 2);
  const gp = ground.attributes.position;
  const gcol = new Float32Array(gp.count * 3);
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i), z = gp.getZ(i);
    const n = fbm(x * 0.03, z * 0.03, 4, 5);
    const y = (n - 0.5) * 2.2 + fbm(x * 0.15, z * 0.15, 3, 9) * 0.25;
    gp.setY(i, y);
    const l = 0.75 + 0.25 * fbm(x * 0.2, z * 0.2, 3, 17);
    gcol[i * 3] = 0.12 * l; gcol[i * 3 + 1] = 0.142 * l; gcol[i * 3 + 2] = 0.2 * l;
  }
  ground.setAttribute('color', new THREE.BufferAttribute(gcol, 3));
  ground.computeVertexNormals();
  const gn = ground.attributes.normal;
  for (let i = 0; i < gp.count; i++) {
    const k = 0.75 + 0.5 * Math.max(0, gn.getX(i) * MOON_DIR.x + gn.getY(i) * MOON_DIR.y + gn.getZ(i) * MOON_DIR.z);
    gcol[i * 3] *= k; gcol[i * 3 + 1] *= k; gcol[i * 3 + 2] *= k;
  }
  const groundMesh = new THREE.Mesh(ground, new THREE.MeshBasicMaterial({ vertexColors: true }));
  groundMesh.position.y = GROUND_Y;
  group.add(groundMesh);
  const groundHeight = (x, z) => GROUND_Y + (fbm(x * 0.03, z * 0.03, 4, 5) - 0.5) * 2.2 + fbm(x * 0.15, z * 0.15, 3, 9) * 0.25;

  // ------------------------------------------------------------ distant hills
  const hills = new THREE.CylinderGeometry(190, 190, 60, 256, 8, true);
  const hp = hills.attributes.position;
  const hcol = new Float32Array(hp.count * 3);
  for (let i = 0; i < hp.count; i++) {
    const x = hp.getX(i), z = hp.getZ(i), y = hp.getY(i);
    const a = Math.atan2(z, x);
    const top = 6 + fbm(a * 4 + 10, 1, 5, 3) * 34;
    const v = (y + 30) / 60;
    hp.setY(i, -10 + v * top);
    const k = 0.55 + 0.45 * fbm(a * 40, v * 6, 3, 8);
    const snow = v < 0.85 ? 1 : 0.7;
    hcol[i * 3] = 0.045 * k * snow; hcol[i * 3 + 1] = 0.055 * k * snow; hcol[i * 3 + 2] = 0.085 * k * snow;
  }
  hills.setAttribute('color', new THREE.BufferAttribute(hcol, 3));
  const hillMesh = new THREE.Mesh(hills, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide }));
  group.add(hillMesh);

  // ------------------------------------------------------------ snowy pines
  // Painted billboards (they always face the cabin, which is where you look
  // from), in four variations.
  const pineTex = [0, 1, 2, 3].map((v) => T.pines[v]);
  const placements = pineTex.map(() => []);
  const cabinPos = new THREE.Vector3(17, 0, -38);
  const tryPlace = (x, z, h) => {
    if (z > -6.5) return;
    if (Math.hypot(x - cabinPos.x, z - cabinPos.z) < 7) return;
    placements[Math.floor(r() * placements.length)].push({ x, z, h, y: groundHeight(x, z) - 0.15 });
  };
  // A clearing opens up in front of the window, so the eye travels across the
  // snow to the forest edge and the neighbour's lit cabin; a few smaller
  // trees stand nearer to frame the view.
  const win = { x: 3.1, z: -3.6 };
  let placed = 0;
  for (let i = 0; i < 6000 && placed < 1300; i++) {
    const z = -8 - Math.pow(r(), 0.8) * 115;
    const x = -50 + r() * 140;
    const d = Math.hypot(x - win.x, z - win.z);
    if (d < 17 + r() * 8) continue;
    // Keep the line of sight to the neighbour's cabin open.
    const sx = cabinPos.x - win.x, sz = cabinPos.z - win.z, sl = sx * sx + sz * sz;
    const u = ((x - win.x) * sx + (z - win.z) * sz) / sl;
    if (u > 0 && u < 1.05 && Math.hypot(win.x + sx * u - x, win.z + sz * u - z) < 3 + u * 5) continue;
    tryPlace(x, z, 6 + r() * 6 + Math.max(0, d - 30) * 0.05);
    placed++;
  }
  [[2.4, -11.5, 5.2], [10.5, -12.5, 5.8], [-1.5, -13.5, 6.5], [7.2, -16, 4.2], [13.5, -15, 6.5], [4.8, -20.5, 5.5]]
    .forEach(([x, z, h]) => tryPlace(x, z, h));
  const pineGeo = new THREE.PlaneGeometry(1, 2);
  pineGeo.translate(0, 1, 0);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  const viewer = new THREE.Vector3(1.5, 0, 1.5);
  placements.forEach((list, v) => {
    const mat = new THREE.MeshBasicMaterial({ map: pineTex[v], alphaTest: 0.5, side: THREE.DoubleSide, color: new THREE.Color(0.34, 0.36, 0.44) });
    const mesh = new THREE.InstancedMesh(pineGeo, mat, list.length);
    list.forEach((p, i) => {
      q.setFromAxisAngle(up, Math.atan2(viewer.x - p.x, viewer.z - p.z) + (r() - 0.5) * 0.3);
      const w = (p.h / 2) * (0.85 + r() * 0.35);
      m4.compose(new THREE.Vector3(p.x, p.y, p.z), q, new THREE.Vector3(w * (r() < 0.5 ? -1 : 1), p.h / 2, 1));
      mesh.setMatrixAt(i, m4);
    });
    mesh.frustumCulled = false;
    group.add(mesh);
  });

  // ------------------------------------------------------------ neighbour's cabin
  const cabin = new THREE.Group();
  const wallCol = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.018, 0.013, 0.011) });
  const roofSnow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.1, 0.12, 0.17) });
  const body = new THREE.Mesh(new THREE.BoxGeometry(6, 3.2, 5), wallCol);
  body.position.y = 1.6;
  cabin.add(body);
  const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 4.3, 2.4, 4, 1), roofSnow);
  roof.rotation.y = Math.PI / 4; roof.scale.set(1.15, 1, 0.95);
  roof.position.y = 4.3;
  cabin.add(roof);
  const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2, 0.7), wallCol);
  chimney.position.set(1.6, 5, -0.6);
  cabin.add(chimney);
  const winMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.0, 1.6, 0.6) });
  [[-1.6, 1.6], [1.4, 1.6]].forEach(([x, y]) => {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.1), winMat);
    w.position.set(x, y, 2.51);
    cabin.add(w);
    const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 1.1), wallCol);
    bar.position.set(x, y, 2.52); cabin.add(bar);
    const bar2 = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.08), wallCol);
    bar2.position.set(x, y, 2.52); cabin.add(bar2);
  });
  const door = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.9), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.08, 0.05, 0.03) }));
  door.position.set(0, 0.95, 2.51);
  cabin.add(door);
  const porch = glowSprite(T.glow, new THREE.Color(1.0, 0.6, 0.25), 9, 0.45);
  porch.material.fog = false;
  porch.position.set(0, 1.8, 3.2);
  cabin.add(porch);
  cabin.position.set(cabinPos.x, groundHeight(cabinPos.x, cabinPos.z) - 0.1, cabinPos.z);
  cabin.rotation.y = -0.35;
  group.add(cabin);
  const warmSnow = glowSprite(T.glow, new THREE.Color(0.9, 0.5, 0.2), 16, 0.22);
  warmSnow.position.set(cabinPos.x + 1, cabin.position.y + 0.3, cabinPos.z + 4);
  group.add(warmSnow);
  // Chimney smoke.
  const smokeMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; ${NOISE_GLSL}
      void main(){ vec2 uv = vUv; float n = fbm(vec2(uv.x * 2.0, uv.y * 1.5 - uTime * 0.12));
        float x = uv.x - 0.5 - uv.y * 0.25 + (n - 0.5) * 0.4 * uv.y;
        float a = (1.0 - smoothstep(0.03, 0.12 + 0.22 * uv.y, abs(x))) * smoothstep(0.0, 0.1, uv.y) * (1.0 - smoothstep(0.4, 1.0, uv.y)) * smoothstep(0.3, 0.7, n);
        gl_FragColor = vec4(vec3(0.07, 0.08, 0.11), a * 0.6); }`,
    transparent: true, depthWrite: false,
  });
  const smoke = new THREE.Mesh(new THREE.PlaneGeometry(6, 12), smokeMat);
  smoke.position.set(cabinPos.x + 2.6, cabin.position.y + 11.5, cabinPos.z - 0.2);
  smoke.rotation.y = -0.35;
  group.add(smoke);

  // ------------------------------------------------------------ falling snow
  const makeSnow = (count, box, sizeMin, sizeMax, seed) => {
    const rr = rng(seed);
    const pos = new Float32Array(count * 3), rnd = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = box.x0 + rr() * (box.x1 - box.x0);
      pos[i * 3 + 1] = box.y0 + rr() * (box.y1 - box.y0);
      pos[i * 3 + 2] = box.z0 + rr() * (box.z1 - box.z0);
      rnd[i * 4] = rr(); rnd[i * 4 + 1] = rr(); rnd[i * 4 + 2] = sizeMin + rr() * (sizeMax - sizeMin); rnd[i * 4 + 3] = rr();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aRand', new THREE.BufferAttribute(rnd, 4));
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uTime: { value: 0 }, uScale: ctx.pointScale, uY0: { value: box.y0 }, uH: { value: box.y1 - box.y0 },
        uX0: { value: box.x0 }, uW: { value: box.x1 - box.x0 }, uWind: { value: 0.25 }, uDensity: { value: 1 },
      },
      vertexShader: `uniform float uTime; uniform float uScale; uniform float uY0; uniform float uH; uniform float uX0; uniform float uW; uniform float uWind; uniform float uDensity;
        attribute vec4 aRand; varying float vAlpha;
        void main(){
          vec3 p = position;
          float speed = 0.45 + aRand.x * 0.55;
          p.y = uY0 + mod(p.y - uY0 - uTime * speed, uH);
          p.x = uX0 + mod(p.x - uX0 + uTime * uWind * (0.6 + aRand.w * 0.8), uW);
          p.x += sin(uTime * (0.5 + aRand.w * 0.9) + aRand.y * 6.28) * 0.22;
          p.z += cos(uTime * (0.35 + aRand.w * 0.5) + aRand.y * 9.0) * 0.18;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float dist = -mv.z;
          gl_PointSize = max(1.0, aRand.z * uScale / dist);
          float edge = smoothstep(0.0, 0.6, p.y - uY0) * smoothstep(0.0, 0.8, uY0 + uH - p.y);
          vAlpha = edge * (1.0 - smoothstep(30.0, 70.0, dist)) * step(aRand.y, uDensity);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `varying float vAlpha;
        void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.05, d);
          gl_FragColor = vec4(vec3(0.62, 0.68, 0.82), a * vAlpha * 0.9); }`,
      transparent: true, depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 1;
    group.add(pts);
    return mat;
  };
  const snowMats = [
    makeSnow(9000, { x0: -8, x1: 30, y0: GROUND_Y - 0.5, y1: 9, z0: -30, z1: -3.95 }, 0.03, 0.06, 1),
    makeSnow(500, { x0: 1.4, x1: 5.5, y0: 0.2, y1: 3.4, z0: -5.2, z1: -3.88 }, 0.035, 0.07, 2),
  ];

  let windT = 0;
  const update = (t, dt) => {
    skyMat.uniforms.uTime.value = t;
    smokeMat.uniforms.uTime.value = t;
    windT += dt;
    const gust = 0.22 + 0.18 * Math.max(0, Math.sin(t * 0.05) * Math.sin(t * 0.13 + 1));
    for (const m of snowMats) { m.uniforms.uTime.value = t; m.uniforms.uWind.value = gust; }
  };
  return {
    group, update,
    setSnow(level) { for (const m of snowMats) m.uniforms.uDensity.value = level; },
  };
}
