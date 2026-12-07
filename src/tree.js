// The Christmas tree: thousands of hand-painted fir sprigs arranged in whorls,
// fairy lights, glass baubles, candy canes, a bead garland, a star and presents.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { rng } from './util.js';
import { TREE } from './layout.js';
import { sprigMesh, bulbString, glowSprite, stdMat, MULTI_PALETTE } from './kit.js';

export function buildTree(ctx) {
  const { scene, T } = ctx;
  const r = rng(7);
  const group = new THREE.Group();
  group.position.set(TREE.x, 0, TREE.z);
  scene.add(group);
  const H = TREE.h, R = TREE.r, y0 = TREE.y0;
  const radiusAt = (t) => R * Math.pow(1 - t, 0.92) + 0.03;

  // Trunk and a woven basket stand.
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, H * 0.9, 10), stdMat({ map: T.bark, color: 0x7a6050 }));
  trunk.position.y = y0 + H * 0.45 - 0.2;
  group.add(trunk);
  const basketMat = stdMat({ map: T.wicker, roughness: 0.9 });
  const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.3, 36, 1, false), basketMat);
  basket.material.map.repeat.set(5, 1.5);
  basket.position.y = 0.15;
  basket.castShadow = true; basket.receiveShadow = true;
  group.add(basket);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.022, 10, 40), basketMat);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.3;
  group.add(rim);

  // Dark inner cone so gaps between sprigs read as depth, not as the wall.
  const inner = new THREE.Mesh(new THREE.ConeGeometry(R * 0.72, H * 0.95, 24, 8), stdMat({ color: 0x0a1a10, roughness: 1 }));
  inner.position.y = y0 + H * 0.47;
  inner.castShadow = true;
  group.add(inner);

  // Branch whorls.
  const sprigs = [];
  const tips = []; // branch tips for lights and ornaments
  const tiers = 22;
  for (let k = 0; k < tiers; k++) {
    const t = k / tiers;
    const ty = y0 + t * H * 0.94;
    const len = radiusAt(t);
    const arms = Math.round(7 + 9 * (1 - t));
    const aoff = r() * 6.28;
    for (let a = 0; a < arms; a++) {
      const ang = aoff + (a / arms) * Math.PI * 2 + (r() - 0.5) * 0.4;
      const armLen = len * (0.85 + r() * 0.25);
      const steps = 2 + Math.round(5 * (1 - t));
      const droop = 0.1 + 0.14 * (1 - t);
      for (let j = 0; j < steps; j++) {
        const s = ((j + 0.6) / steps) * armLen;
        const yy = ty - droop * Math.pow(s / Math.max(armLen, 0.01), 1.4) * armLen + (r() - 0.5) * 0.04;
        const pos = new THREE.Vector3(Math.cos(ang) * s, yy, Math.sin(ang) * s);
        const outer = s / armLen;
        const sprigLen = (0.16 + 0.22 * (1 - t)) * (0.75 + r() * 0.5) * (0.7 + 0.5 * outer);
        for (const side of [0, -1, 1]) {
          const a2 = ang + side * (0.6 + r() * 0.3) + (r() - 0.5) * 0.3;
          const dir = new THREE.Vector3(Math.cos(a2), -0.12 - 0.22 * outer + (r() - 0.5) * 0.2, Math.sin(a2));
          const l = sprigLen * (side === 0 ? 1 : 0.7);
          sprigs.push({
            pos: pos.clone(), dir, len: l, width: l * 0.52, roll: (r() - 0.5) * 0.9,
            tint: 0.55 + 0.45 * outer + (r() - 0.5) * 0.15, green: 1, blue: 0.9 + r() * 0.2,
          });
        }
        if (j === steps - 1) {
          const tip = pos.clone().add(new THREE.Vector3(Math.cos(ang), -0.08, Math.sin(ang)).multiplyScalar(sprigLen * 0.75));
          tips.push({ p: tip, t, ang });
        }
      }
    }
  }
  // Leader at the top.
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.28;
    sprigs.push({
      pos: new THREE.Vector3(0, y0 + H * 0.9 + i * 0.015, 0), dir: new THREE.Vector3(Math.cos(a) * 0.35, 1, Math.sin(a) * 0.35),
      len: 0.16, width: 0.08, roll: r(), tint: 0.95,
    });
  }
  // Inner filler sprigs for density.
  for (let i = 0; i < 1100; i++) {
    const t = 1 - Math.sqrt(r());
    const a = r() * 6.28;
    const rad = radiusAt(t) * (0.35 + r() * 0.5);
    const pos = new THREE.Vector3(Math.cos(a) * rad, y0 + t * H * 0.92, Math.sin(a) * rad);
    const dir = new THREE.Vector3(Math.cos(a), -0.2 - r() * 0.3, Math.sin(a));
    const l = 0.18 + 0.15 * (1 - t);
    sprigs.push({ pos, dir, len: l, width: l * 0.52, roll: (r() - 0.5), tint: 0.4 + r() * 0.2 });
  }
  const sprigMat = new THREE.MeshStandardMaterial({ map: T.twig, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.82 });
  const needles = sprigMesh(sprigs, sprigMat);
  needles.receiveShadow = false;
  group.add(needles);

  // ------------------------------------------------------------ fairy lights
  const lightPts = [];
  for (let i = 0; i < 260; i++) {
    const t = Math.pow(r(), 1.25) * 0.93;
    const a = r() * 6.28;
    const rad = radiusAt(t) * (0.78 + r() * 0.22);
    lightPts.push(new THREE.Vector3(Math.cos(a) * rad, y0 + t * H - 0.05 * (1 - t), Math.sin(a) * rad));
  }
  const lights = bulbString(lightPts, { radius: 0.014, seed: 31, speed: 0.8 });
  group.add(lights.mesh);
  const treeLightA = new THREE.PointLight(0xffb469, 2.4, 5, 2);
  treeLightA.position.set(0.7, 1.4, 0.7);
  group.add(treeLightA);
  const treeLightB = new THREE.PointLight(0xffa04a, 0.5, 3, 2);
  treeLightB.position.set(1.2, 0.9, 1.0);
  group.add(treeLightB);

  // ------------------------------------------------------------ baubles
  const ornColors = [
    [0x8e0e16, 0.35, 0.25], [0xa8121c, 0.4, 0.2], [0xc9a05a, 0.95, 0.22], [0xe0c48a, 0.9, 0.3],
    [0x5c0b12, 0.3, 0.3], [0xd8d6d0, 0.95, 0.18], [0x123d27, 0.4, 0.25],
  ];
  const ornGeo = new THREE.SphereGeometry(1, 28, 18);
  const capGeo = new THREE.CylinderGeometry(0.22, 0.26, 0.32, 10);
  const capMat = stdMat({ color: 0xc9a05a, metalness: 1, roughness: 0.3, envMap: ctx.envMap });
  const ornByMat = ornColors.map(() => []);
  const caps = [];
  const shuffled = tips.slice().sort(() => r() - 0.5);
  const usedTips = shuffled.slice(0, 74);
  usedTips.forEach((tip, i) => {
    const ci = Math.floor(r() * ornColors.length);
    const s = 0.04 + r() * 0.028 + (1 - tip.t) * 0.012;
    const p = tip.p.clone();
    p.y -= s + 0.02;
    ornByMat[ci].push({ p, s });
    caps.push({ p: p.clone().add(new THREE.Vector3(0, s * 0.98, 0)), s });
  });
  const m4 = new THREE.Matrix4();
  ornColors.forEach(([col, metal, rough], ci) => {
    const list = ornByMat[ci];
    if (!list.length) return;
    const mat = stdMat({ color: col, metalness: metal, roughness: rough, envMap: ctx.envMap, envMapIntensity: 1.4 });
    const mesh = new THREE.InstancedMesh(ornGeo, mat, list.length);
    list.forEach((o, i) => { m4.makeScale(o.s, o.s, o.s); m4.setPosition(o.p); mesh.setMatrixAt(i, m4); });
    mesh.castShadow = true;
    group.add(mesh);
  });
  const capMesh = new THREE.InstancedMesh(capGeo, capMat, caps.length);
  caps.forEach((c, i) => { m4.makeScale(c.s, c.s, c.s); m4.setPosition(c.p); capMesh.setMatrixAt(i, m4); });
  group.add(capMesh);

  // Candy canes hooked on branch tips.
  const caneMat = stdMat({ map: T.candy, roughness: 0.3, envMap: ctx.envMap, envMapIntensity: 0.4 });
  const caneCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.12, 0), new THREE.Vector3(0, 0.0, 0), new THREE.Vector3(0.005, 0.02, 0),
    new THREE.Vector3(0.02, 0.034, 0), new THREE.Vector3(0.036, 0.022, 0), new THREE.Vector3(0.04, 0.005, 0),
  ]);
  const caneGeo = new THREE.TubeGeometry(caneCurve, 40, 0.0065, 8, false);
  shuffled.slice(80, 92).forEach((tip) => {
    const cane = new THREE.Mesh(caneGeo, caneMat);
    cane.position.copy(tip.p).add(new THREE.Vector3(0, -0.04, 0));
    cane.rotation.y = -tip.ang + Math.PI / 2 + (r() - 0.5);
    group.add(cane);
  });

  // Gold bead garland draped in a spiral.
  const beadPts = [];
  const turns = 4.2;
  const N = 1400;
  for (let i = 0; i < N; i++) {
    const u = i / N;
    const t = 0.06 + u * 0.82;
    const a = u * turns * Math.PI * 2;
    const sag = 0.05 * Math.pow(Math.sin(a * 2.5), 2);
    const rad = radiusAt(t) * 0.92 + 0.02;
    beadPts.push(new THREE.Vector3(Math.cos(a) * rad, y0 + t * H - sag, Math.sin(a) * rad));
  }
  const beadMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), stdMat({ color: 0xd6b26a, metalness: 1, roughness: 0.25, envMap: ctx.envMap }), beadPts.length);
  beadPts.forEach((p, i) => { m4.makeScale(0.0085, 0.0085, 0.0085); m4.setPosition(p); beadMesh.setMatrixAt(i, m4); });
  group.add(beadMesh);

  // Star topper.
  const starShape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? 0.065 : 0.16;
    if (i === 0) starShape.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else starShape.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  starShape.closePath();
  const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.012, bevelSegments: 3 });
  starGeo.center();
  const starMat = stdMat({ color: 0xf0c060, metalness: 0.8, roughness: 0.25, emissive: 0xffb540, emissiveIntensity: 2.2, envMap: ctx.envMap });
  const star = new THREE.Mesh(starGeo, starMat);
  star.position.set(0, y0 + H + 0.12, 0);
  star.rotation.y = 0.5;
  group.add(star);
  const starGlow = glowSprite(T.glow, new THREE.Color(1, 0.75, 0.35), 0.9, 0.5);
  starGlow.position.copy(star.position);
  group.add(starGlow);

  // ------------------------------------------------------------ tree skirt and presents
  const skirtGeo = new THREE.CircleGeometry(1.05, 64);
  const sp = skirtGeo.attributes.position;
  for (let i = 0; i < sp.count; i++) {
    const x = sp.getX(i), y = sp.getY(i);
    const d = Math.hypot(x, y), a = Math.atan2(y, x);
    sp.setZ(i, 0.015 + 0.02 * Math.sin(a * 14) * (d / 1.05));
  }
  skirtGeo.computeVertexNormals();
  const skirt = new THREE.Mesh(skirtGeo, stdMat({ map: T.knitSkirt, roughness: 1 }));
  T.knitSkirt.repeat.set(6, 6);
  skirt.rotation.x = -Math.PI / 2;
  skirt.position.y = 0.005;
  skirt.receiveShadow = true;
  group.add(skirt);

  const ribbonMats = {
    gold: stdMat({ color: 0xd9b25e, metalness: 0.7, roughness: 0.35, envMap: ctx.envMap }),
    red: stdMat({ color: 0x9e1018, roughness: 0.45 }),
    white: stdMat({ color: 0xf2eee6, roughness: 0.6 }),
    green: stdMat({ color: 0x1d5a36, roughness: 0.5 }),
  };
  const presents = [
    { x: 0.72, z: 0.55, w: 0.42, h: 0.3, d: 0.36, ry: 0.25, map: T.wrapRedGold, rib: 'gold' },
    { x: 1.02, z: 0.2, w: 0.3, h: 0.22, d: 0.3, ry: -0.35, map: T.wrapDots, rib: 'red' },
    { x: 0.35, z: 0.92, w: 0.34, h: 0.18, d: 0.26, ry: 0.6, map: T.wrapKraft, rib: 'red' },
    { x: 0.96, z: 0.7, w: 0.22, h: 0.4, d: 0.22, ry: 0.1, map: T.wrapStars, rib: 'gold' },
    { x: 0.68, z: 0.56, w: 0.22, h: 0.16, d: 0.2, ry: 0.9, map: T.wrapStripes, rib: 'green', y: 0.3 },
    { x: -0.2, z: 0.95, w: 0.28, h: 0.24, d: 0.28, ry: -0.2, map: T.wrapPlaid, rib: 'white' },
    { x: 1.25, z: 0.55, w: 0.2, h: 0.14, d: 0.18, ry: 0.4, map: T.wrapKraft, rib: 'green' },
  ];
  for (const p of presents) {
    const g = new THREE.Group();
    const boxMat = stdMat({ map: p.map, roughness: 0.55 });
    const box = new THREE.Mesh(new RoundedBoxGeometry(p.w, p.h, p.d, 2, 0.006), boxMat);
    box.position.y = p.h / 2;
    box.castShadow = true; box.receiveShadow = true;
    g.add(box);
    const rm = ribbonMats[p.rib];
    const rw = Math.min(p.w, p.d) * 0.14;
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.006, p.h + 0.006, rw), rm);
    b1.position.y = p.h / 2;
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(rw, p.h + 0.006, p.d + 0.006), rm);
    b2.position.y = p.h / 2;
    g.add(b1, b2);
    for (const s of [-1, 1]) {
      const loop = new THREE.Mesh(new THREE.TorusGeometry(rw * 1.6, rw * 0.35, 8, 20), rm);
      loop.scale.set(1, 0.75, 0.5);
      loop.position.set(s * rw * 1.3, p.h + rw * 0.9, 0);
      loop.rotation.set(0, 0, s * 0.5);
      loop.castShadow = true;
      g.add(loop);
    }
    g.position.set(p.x, p.y || 0, p.z);
    g.rotation.y = p.ry;
    group.add(g);
  }

  let multi = false;
  const update = (t) => {
    lights.update(t);
    const k = 0.92 + 0.08 * Math.sin(t * 0.7);
    treeLightA.intensity = 2.4 * k;
    starGlow.material.opacity = 0.42 + 0.08 * Math.sin(t * 1.3);
  };
  return {
    group, update,
    toggleColors() {
      multi = !multi;
      lights.setPalette(multi ? MULTI_PALETTE : null);
      treeLightA.color.set(multi ? 0xffc0a0 : 0xffb469);
      return multi;
    },
  };
}
