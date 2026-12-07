// Geometry and effect building blocks shared by every part of the scene.
import * as THREE from 'three';
import { rng } from './util.js';

// Box given by its extents in world space, with UVs projected from world
// coordinates so stone and wood stay continuous across neighbouring boxes.
export function worldBox(x0, x1, y0, y1, z0, z1, scale = 1, swap = false) {
  const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
  g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i));
    let u, v;
    if (nx > 0.5) { u = pos.getZ(i); v = pos.getY(i); }
    else if (ny > 0.5) { u = pos.getX(i); v = pos.getZ(i); }
    else { u = pos.getX(i); v = pos.getY(i); }
    if (swap) [u, v] = [v, u];
    uv.setXY(i, u * scale, v * scale);
  }
  return g;
}

// Quad from four corners (counter-clockwise seen from the front).
export function quad(p0, p1, p2, p3, uvs = [[0, 0], [1, 0], [1, 1], [0, 1]]) {
  const g = new THREE.BufferGeometry();
  const P = [p0, p1, p2, p0, p2, p3].flat();
  const U = [uvs[0], uvs[1], uvs[2], uvs[0], uvs[2], uvs[3]].flat();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.computeVertexNormals();
  return g;
}

export function flipU(geo) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  return geo;
}

export function scaleUV(geo, su, sv = su) {
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
  return geo;
}

// Matrix for a flat sprig whose base sits at `pos` and points along `dir`.
const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
export function sprigMatrix(m, pos, dir, len, width, roll = 0, faceHint = _up) {
  _Y.copy(dir).normalize();
  _X.crossVectors(_Y, faceHint);
  if (_X.lengthSq() < 1e-6) _X.set(1, 0, 0);
  _X.normalize();
  _Z.crossVectors(_X, _Y).normalize();
  if (roll) {
    const c = Math.cos(roll), s = Math.sin(roll);
    const xx = _X.clone().multiplyScalar(c).addScaledVector(_Z, s);
    const zz = _Z.clone().multiplyScalar(c).addScaledVector(_X, -s);
    _X.copy(xx); _Z.copy(zz);
  }
  m.makeBasis(_X.multiplyScalar(width), _Y.multiplyScalar(len), _Z);
  m.setPosition(pos);
  return m;
}

// Instanced fir sprigs: the building block for the tree and the garlands.
export function sprigMesh(list, material) {
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(geo, material, list.length);
  const m = new THREE.Matrix4();
  const col = new THREE.Color();
  list.forEach((s, i) => {
    sprigMatrix(m, s.pos, s.dir, s.len, s.width, s.roll || 0, s.face);
    mesh.setMatrixAt(i, m);
    col.setRGB(s.tint, s.tint * (s.green || 1), s.tint * (s.blue || 1));
    mesh.setColorAt(i, col);
  });
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  return mesh;
}

// ------------------------------------------------------------------ shaders
export const NOISE_GLSL = /* glsl */`
float hash12(vec2 p){ vec3 p3 = fract(vec3(p.xyx) * .1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.-2.*f);
  return mix(mix(hash12(i), hash12(i+vec2(1,0)), u.x), mix(hash12(i+vec2(0,1)), hash12(i+vec2(1,1)), u.x), u.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 5; i++){ v += a*vnoise(p); p = p*2.03 + vec2(1.7, 9.2); a *= .5; } return v; }
`;

const BILLBOARD_VS = /* glsl */`
varying vec2 vUv;
void main(){
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(0., 0., 0., 1.);
  vec2 sc = vec2(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz));
  mv.xy += position.xy * sc;
  gl_Position = projectionMatrix * mv;
}`;

const FIRE_FS = /* glsl */`
uniform float uTime; uniform float uSeed; uniform float uIntensity;
varying vec2 vUv;
${NOISE_GLSL}
void main(){
  vec2 uv = vUv;
  float t = uTime + uSeed * 13.1;
  float n1 = fbm(vec2(uv.x * 2.6 + uSeed * 7.0, uv.y * 1.8 - t * 1.5));
  float n2 = fbm(vec2(uv.x * 6.0 - uSeed * 3.0, uv.y * 3.6 - t * 2.8));
  float y = uv.y;
  float x = uv.x - 0.5 + (n1 - 0.5) * 0.6 * y;
  float w = 0.34 * pow(max(1.0 - y, 0.0), 0.7) * smoothstep(-0.1, 0.3, y);
  float body = 1.0 - smoothstep(0.2, 1.0, abs(x) / max(w, 0.001));
  float heat = body * ((1.0 - y) * 1.2 - (n2 - 0.35) * 1.15);
  heat = clamp(heat, 0.0, 1.0);
  vec3 col = mix(vec3(0.35, 0.02, 0.0), vec3(1.0, 0.26, 0.02), smoothstep(0.0, 0.3, heat));
  col = mix(col, vec3(1.0, 0.52, 0.1), smoothstep(0.3, 0.65, heat));
  col = mix(col, vec3(1.0, 0.8, 0.45), smoothstep(0.75, 1.0, heat));
  float a = smoothstep(0.05, 0.45, heat);
  gl_FragColor = vec4(col * a * uIntensity, 1.0);
}`;

const CANDLE_FS = /* glsl */`
uniform float uTime; uniform float uSeed; uniform float uIntensity;
varying vec2 vUv;
${NOISE_GLSL}
void main(){
  vec2 uv = vUv;
  float t = uTime * 2.2 + uSeed * 10.0;
  float sway = (vnoise(vec2(t, uSeed * 3.0)) - 0.5) * 0.22 * uv.y * uv.y;
  float x = (uv.x - 0.5 - sway) * 2.0;
  float y = uv.y;
  float w = (0.15 + 0.85 * sin(clamp(y * 1.05, 0.0, 1.0) * 3.14159 * 0.85 + 0.2)) * (1.0 - y * 0.8) * 0.62;
  float d = abs(x) / max(w, 0.001);
  float body = (1.0 - smoothstep(0.55, 1.0, d)) * smoothstep(0.0, 0.1, y) * (1.0 - smoothstep(0.72, 0.98, y));
  float core = (1.0 - smoothstep(0.0, 0.75, d)) * smoothstep(0.12, 0.3, y) * (1.0 - smoothstep(0.42, 0.75, y));
  vec3 col = mix(vec3(1.0, 0.42, 0.06), vec3(1.0, 0.9, 0.62), core);
  col = mix(col, vec3(0.2, 0.3, 1.0), (1.0 - smoothstep(0.04, 0.2, y)) * 0.55);
  float flick = 0.88 + 0.12 * vnoise(vec2(t * 3.0, uSeed));
  gl_FragColor = vec4(col * body * uIntensity * flick, 1.0);
}`;

export function flameMaterial({ seed = 0, intensity = 2, candle = false } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSeed: { value: seed }, uIntensity: { value: intensity } },
    vertexShader: BILLBOARD_VS,
    fragmentShader: candle ? CANDLE_FS : FIRE_FS,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
}

let _billboardGeo;
export function billboardGeo() {
  if (!_billboardGeo) { _billboardGeo = new THREE.PlaneGeometry(1, 1); _billboardGeo.translate(0, 0.5, 0); }
  return _billboardGeo;
}

export function glowSprite(map, color, size, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({
    map, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }));
  s.scale.set(size, size, 1);
  return s;
}

// A candle: wax pillar, wick, flame and glow. Returns { group, update }.
export function makeCandle(T, { radius = 0.04, height = 0.22, wax = 0xf0e4cc, seed = 1, holder = true, glowSize = 0.32 } = {}) {
  const group = new THREE.Group();
  const waxMat = new THREE.MeshStandardMaterial({ color: wax, roughness: 0.55, emissive: 0xff9a40, emissiveIntensity: 0.06 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.02, height, 28), waxMat);
  body.position.y = height / 2;
  body.castShadow = true;
  group.add(body);
  // Glow in the wax around the wick (fake subsurface scattering).
  const topGlow = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.98, radius * 0.98, 0.012, 28),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 0.85, 0.35) }),
  );
  topGlow.position.y = height - 0.004;
  group.add(topGlow);
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.014, 5), new THREE.MeshBasicMaterial({ color: 0x111111 }));
  wick.position.y = height + 0.006;
  group.add(wick);
  if (holder) {
    const brass = new THREE.MeshStandardMaterial({ color: 0xb08a4a, metalness: 0.9, roughness: 0.32 });
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.5, radius * 1.6, 0.014, 28), brass);
    plate.position.y = 0.007;
    group.add(plate);
    body.position.y += 0.012; topGlow.position.y += 0.012; wick.position.y += 0.012;
  }
  const fm = flameMaterial({ seed, intensity: 3.2, candle: true });
  const flame = new THREE.Mesh(billboardGeo(), fm);
  flame.scale.set(radius * 0.62, radius * 1.65, 1);
  flame.position.y = wick.position.y - 0.006;
  flame.renderOrder = 5;
  group.add(flame);
  const gl = glowSprite(T.glow, new THREE.Color(1.0, 0.55, 0.2), glowSize, 0.55);
  gl.position.y = flame.position.y + radius * 0.7;
  group.add(gl);
  const update = (t) => {
    fm.uniforms.uTime.value = t;
    const f = 0.85 + 0.15 * Math.sin(t * 7.3 + seed) * Math.sin(t * 3.1 + seed * 2);
    gl.material.opacity = 0.42 * f + 0.1;
  };
  return { group, update, flameY: flame.position.y };
}

// Small instanced light bulbs that twinkle. Returns { mesh, update }.
export function bulbString(points, { radius = 0.014, palette = null, warm = true, seed = 5, speed = 1 } = {}) {
  const r = rng(seed);
  const geo = new THREE.SphereGeometry(1, 10, 8);
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false });
  const mesh = new THREE.InstancedMesh(geo, mat, points.length);
  const m = new THREE.Matrix4();
  const base = [];
  const phase = [];
  const warmCol = new THREE.Color(4.2, 2.3, 0.85);
  points.forEach((p, i) => {
    const s = radius * (0.85 + r() * 0.3);
    m.makeScale(s, s * 1.25, s);
    m.setPosition(p);
    mesh.setMatrixAt(i, m);
    const c = palette ? palette[Math.floor(r() * palette.length)].clone() : warmCol.clone();
    base.push(c);
    phase.push([r() * 6.28, 0.3 + r() * 1.2]);
    mesh.setColorAt(i, c);
  });
  mesh.instanceMatrix.needsUpdate = true;
  const tmp = new THREE.Color();
  let colors = base;
  const api = {
    mesh,
    setPalette(pal) {
      const rr = rng(seed + 9);
      colors = base.map((c) => (pal ? pal[Math.floor(rr() * pal.length)].clone() : warmCol.clone()));
    },
    update(t) {
      for (let i = 0; i < colors.length; i++) {
        const [ph, f] = phase[i];
        const k = 0.72 + 0.28 * Math.sin(t * f * speed + ph);
        tmp.copy(colors[i]).multiplyScalar(k);
        mesh.setColorAt(i, tmp);
      }
      mesh.instanceColor.needsUpdate = true;
    },
  };
  return api;
}

export const MULTI_PALETTE = [
  new THREE.Color(4.5, 0.35, 0.25), // red
  new THREE.Color(0.4, 3.2, 0.7), // green
  new THREE.Color(0.6, 1.2, 4.6), // blue
  new THREE.Color(4.6, 2.4, 0.3), // amber
  new THREE.Color(4.0, 0.6, 2.8), // pink
];

// Catenary-like sag between two points, sampled into n points.
export function sagCurve(a, b, sag, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const p = new THREE.Vector3().lerpVectors(a, b, t);
    p.y -= sag * 4 * t * (1 - t);
    pts.push(p);
  }
  return pts;
}

export function resample(points, spacing) {
  const curve = new THREE.CatmullRomCurve3(points);
  const L = curve.getLength();
  const n = Math.max(2, Math.round(L / spacing));
  return curve.getSpacedPoints(n);
}

export function stdMat(params) {
  return new THREE.MeshStandardMaterial({ fog: false, ...params });
}

// Generic camera-facing shader material (for steam and similar wisps).
export function billboardMaterial(fragmentShader, uniforms = {}, opts = {}) {
  return new THREE.ShaderMaterial({
    uniforms,
    vertexShader: BILLBOARD_VS,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    ...opts,
  });
}

export const STEAM_FS = /* glsl */`
uniform float uTime; uniform float uSeed;
varying vec2 vUv;
${NOISE_GLSL}
void main(){
  vec2 uv = vUv;
  float t = uTime * 0.3 + uSeed;
  float n = fbm(vec2(uv.x * 3.0 + uSeed, uv.y * 2.2 - t * 1.6));
  float x = uv.x - 0.5 + (n - 0.5) * 0.55 * uv.y + sin(uv.y * 7.0 - t * 4.0) * 0.07 * uv.y;
  float w = 0.08 + 0.3 * uv.y;
  float a = (1.0 - smoothstep(0.0, w, abs(x))) * smoothstep(0.0, 0.12, uv.y) * (1.0 - smoothstep(0.45, 1.0, uv.y));
  a *= smoothstep(0.3, 0.75, n + 0.15);
  gl_FragColor = vec4(vec3(1.0, 0.96, 0.9) * 0.8, a * 0.09);
}`;
