import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const WORLD_RADIUS = 32;
export const colliders = []; // circles {x, z, r}
export function resolveColliders(o, pr) { // push o{x,z} out of every solid circle
  for (const c of colliders) {
    const dx = o.x - c.x, dz = o.z - c.z, min = c.r + pr, d2 = dx * dx + dz * dz;
    if (d2 < min * min && d2 > 1e-8) { const d = Math.sqrt(d2); o.x = c.x + dx / d * min; o.z = c.z + dz / d * min; }
  }
}

// Seeded RNG: the meadow is the same every run, so layout is designed, not accidental.
function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rand = mulberry32(1337);
const rr = (a, b) => a + rand() * (b - a);
const pick = a => a[Math.floor(rand() * a.length)];
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const ringPoint = (min, max) => { const a = rr(0, Math.PI * 2), r = min + Math.sqrt(rand()) * (max - min); return { x: Math.cos(a) * r, z: Math.sin(a) * r }; };
const stdMat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .9, ...o });

// Rolling hills, flattened around the anthill.
export function heightAt(x, z) {
  const h = Math.sin(x * .06) * 1.1 + Math.cos(z * .05) + Math.sin(x * .13 + z * .1) * .45 + Math.cos(x * .21 - z * .17) * .2;
  return h * .7 * smooth(9, 24, Math.hypot(x, z));
}

function buildTerrain() {
  let g = new THREE.PlaneGeometry(240, 240, 96, 96); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
  g = g.toNonIndexed();
  const pos = g.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color();
  const pal = [0x5aa845, 0x4b9a3c, 0x6cb94a, 0x428f37].map(v => new THREE.Color(v));
  for (let i = 0; i < pos.count; i += 3) { // one colour per triangle = faceted look
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3, cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const n = Math.sin(cx * .21) * Math.cos(cz * .19) + Math.sin(cx * .05 + cz * .07);
    c.copy(pal[Math.min(3, Math.max(0, Math.floor((n + 2) / 4 * 4)))]).offsetHSL(0, 0, (rand() - .5) * .05 + Math.sin(cx * .03) * Math.cos(cz * .04) * .06);
    for (let k = 0; k < 3; k++) { col[(i + k) * 3] = c.r; col[(i + k) * 3 + 1] = c.g; col[(i + k) * 3 + 2] = c.b; }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, stdMat(0xffffff, { vertexColors: true })); m.receiveShadow = true; return m;
}

function buildGrass(uTime) {
  const blade = (h, lean, turn) => { const b = new THREE.ConeGeometry(.09, h, 3, 1, true); b.translate(0, h / 2, 0); b.rotateZ(lean); b.rotateY(turn); return b; };
  const g = mergeGeometries([blade(1, .08, 0), blade(.75, .45, 2.1), blade(.65, .5, 4.2)]);
  const shade = []; for (let i = 0; i < g.attributes.position.count; i++) { const k = .7 + .3 * g.attributes.position.getY(i); shade.push(k, k, k); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  const m = stdMat(0xffffff, { vertexColors: true, flatShading: false, side: THREE.DoubleSide });
  m.onBeforeCompile = s => { // wind sway on the GPU
    s.uniforms.uTime = uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*.4+instanceMatrix[3].z*.3;\ntransformed.x+=sin(uTime*1.6+ph)*.14*position.y*position.y;\n#endif');
  };
  const N = 5000, mesh = new THREE.InstancedMesh(g, m, N), d = new THREE.Object3D(), c = new THREE.Color();
  const greens = [0x6fc04a, 0x5aae3f, 0x8fd35a, 0x4f9f3a], clumps = Array.from({ length: 700 }, () => ringPoint(6, 55));
  for (let i = 0; i < N; i++) { // 65% of blades grow in clumps, the rest are scattered
    let x, z;
    do {
      if (rand() < .65) { const cl = clumps[i % 700], a = rr(0, 6.28), r = rr(0, 1) * rr(0, 1.8); x = cl.x + Math.cos(a) * r; z = cl.z + Math.sin(a) * r; }
      else { const a = rr(0, 6.28), r = Math.sqrt(rand()) * 55; x = Math.cos(a) * r; z = Math.sin(a) * r; }
    } while (Math.hypot(x, z) < 7.8);
    d.position.set(x, heightAt(x, z), z); d.rotation.set(rr(-.2, .2), rr(0, 6.28), rr(-.2, .2)); d.scale.set(rr(.8, 1.4), rr(.3, .8), rr(.8, 1.4));
    d.updateMatrix(); mesh.setMatrixAt(i, d.matrix); mesh.setColorAt(i, c.set(pick(greens)));
  }
  mesh.frustumCulled = false; return mesh;
}

function buildFlowers() {
  const stemG = new THREE.CylinderGeometry(.025, .03, 1, 4); stemG.translate(0, .5, 0);
  const N = 380, stems = new THREE.InstancedMesh(stemG, stdMat(0x4a9a3a), N), heads = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.17, 0), stdMat(0xffffff), N);
  const pal = [0xff6fa5, 0xffd34d, 0xffffff, 0xb784ff, 0xff7a4d, 0x6fc3ff].map(v => new THREE.Color(v));
  const centers = Array.from({ length: 16 }, () => ringPoint(8, 34)), d = new THREE.Object3D();
  for (let i = 0; i < N; i++) { // flowers grow in colour-coherent patches
    const cn = centers[i % 16], a = rr(0, 6.28), r = Math.sqrt(rand()) * 5, x = cn.x + Math.cos(a) * r, z = cn.z + Math.sin(a) * r;
    const h = rr(.7, 1.5), y = heightAt(x, z);
    d.position.set(x, y, z); d.scale.set(1, h, 1); d.updateMatrix(); stems.setMatrixAt(i, d.matrix);
    d.position.y = y + h; d.scale.setScalar(rr(.8, 1.3)); d.updateMatrix(); heads.setMatrixAt(i, d.matrix);
    heads.setColorAt(i, pal[(i % 16) % 6]);
  }
  stems.frustumCulled = heads.frustumCulled = false;
  const g = new THREE.Group(); g.add(stems, heads); return g;
}

function buildRocks() {
  const N = 18, mesh = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), stdMat(0xffffff), N), d = new THREE.Object3D(), c = new THREE.Color();
  const centers = Array.from({ length: 6 }, () => ringPoint(14, 29));
  for (let i = 0; i < N; i++) {
    const cn = centers[i % 6], a = rr(0, 6.28), r = rr(0, 3), x = cn.x + Math.cos(a) * r, z = cn.z + Math.sin(a) * r, s = rr(.4, 1.3);
    d.position.set(x, heightAt(x, z) + s * .3, z); d.rotation.set(0, rr(0, 6.28), 0); d.scale.set(s, s * rr(.6, .9), s); d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix); mesh.setColorAt(i, c.set(pick([0x8d949b, 0x7a8289, 0xa3a9ac, 0x9a8f84])));
    colliders.push({ x, z, r: s * .95 });
  }
  mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; return mesh;
}

function buildTrees() {
  const group = new THREE.Group(), placed = [], list = [];
  const trunkG = new THREE.CylinderGeometry(.3, .55, 1, 7), leafG = new THREE.IcosahedronGeometry(1, 0), trunkM = stdMat(0x7a5233);
  while (placed.length < 26) {
    const p = ringPoint(36, 48); // trees frame the meadow from outside the play area
    if (placed.some(q => Math.hypot(q.x - p.x, q.z - p.z) < 9)) continue;
    placed.push(p);
    const s = rr(1.4, 2.4), t = new THREE.Group(), trunk = new THREE.Mesh(trunkG, trunkM), c = pick([0x3fa34d, 0x55b947, 0x2f8f5a]);
    const mats = [0, 1, 2].map(() => stdMat(c, { transparent: true })); // own materials so each canopy can fade
    trunk.scale.y = 5; trunk.position.y = 2.5; t.add(trunk);
    [[0, 5.6, 0, 2.4], [1.2, 4.6, .4, 1.6], [-1, 5.1, -.8, 1.7]].forEach(([x, y, z, k], i) => {
      const l = new THREE.Mesh(leafG, mats[i]); l.position.set(x, y, z); l.scale.set(k, k * .85, k); t.add(l);
    });
    t.position.set(p.x, heightAt(p.x, p.z), p.z); t.scale.setScalar(s); t.rotation.y = rr(0, 6.28);
    t.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    group.add(t); colliders.push({ x: p.x, z: p.z, r: .55 * s }); list.push({ x: p.x, z: p.z, s, mats, o: 1 });
  }
  // Fade canopies that sit between the camera and the player so the ant is never hidden.
  function fade(cam, f, dt) {
    const dx = f.x - cam.x, dz = f.z - cam.z, l2 = dx * dx + dz * dz || 1;
    for (const t of list) {
      const u = Math.max(0, Math.min(1, ((t.x - cam.x) * dx + (t.z - cam.z) * dz) / l2));
      const d = Math.hypot(t.x - (cam.x + dx * u), t.z - (cam.z + dz * u));
      t.o += ((d < 3.4 * t.s ? .2 : 1) - t.o) * Math.min(1, dt * 6);
      for (const m of t.mats) m.opacity = t.o;
    }
  }
  return { group, fade };
}

function buildAnthill() {
  const g = new THREE.Group(), dark = stdMat(0x2a170d);
  const parts = [
    [new THREE.CylinderGeometry(4.6, 5.2, .3, 12), stdMat(0x9a6c45), 0, .1, 0],
    [new THREE.CylinderGeometry(1.2, 3.3, 2.2, 9), stdMat(0x8f5f3a), 0, 1.2, 0],
    [new THREE.CylinderGeometry(.45, 1.25, 1.6, 9), stdMat(0xa87a52), 0, 2.9, 0]];
  for (const [geo, m, x, y, z] of parts) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); }
  const door = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), dark); door.scale.set(.9, 1, .55); door.position.set(0, .75, 2.45); g.add(door);
  const peb = stdMat(0xb9a58c);
  for (let i = 0; i < 16; i++) {
    const a = rr(0, 6.28), r = rr(4, 5.4), o = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), peb), s = rr(.2, .5);
    o.position.set(Math.cos(a) * r, s * .5, Math.sin(a) * r); o.scale.setScalar(s); g.add(o);
  }
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  colliders.push({ x: 0, z: 0, r: 3.1 }); return g;
}

function buildSky() {
  const g = new THREE.SphereGeometry(300, 16, 12), top = new THREE.Color(0x5aa9f0), hor = new THREE.Color(0xcfeeff), c = new THREE.Color(), cols = [];
  for (let i = 0; i < g.attributes.position.count; i++) { c.copy(hor).lerp(top, THREE.MathUtils.clamp(g.attributes.position.getY(i) / 300 * 1.6, 0, 1)); cols.push(c.r, c.g, c.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
}

export function createWorld(scene) {
  scene.background = new THREE.Color(0xcfeeff); scene.fog = new THREE.Fog(0xcfeeff, 45, 150);
  const uTime = { value: 0 }, sky = buildSky(), trees = buildTrees(), hill = buildAnthill(), hillCollider = colliders[colliders.length - 1];
  for (const [r, seg, col, y] of [[7.6, 18, 0x8f6a45, .02], [5.6, 16, 0x7d5a3a, .03]]) { // round dirt yard (replaces blocky terrain tint)
    const d = new THREE.Mesh(new THREE.CircleGeometry(r, seg), stdMat(col, { polygonOffset: true, polygonOffsetFactor: -1 }));
    d.rotation.x = -Math.PI / 2; d.position.y = y; d.receiveShadow = true; scene.add(d);
  }
  scene.add(sky, buildTerrain(), buildGrass(uTime), buildFlowers(), buildRocks(), trees.group, hill);

  const sun = new THREE.DirectionalLight(0xfff0cf, 2.3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = sc.bottom = -30; sc.right = sc.top = 30; sc.near = 1; sc.far = 120;
  sun.shadow.bias = -.0006; sun.shadow.normalBias = .04;
  scene.add(sun, sun.target, new THREE.HemisphereLight(0xdff3ff, 0x8fbf6a, 1.6));

  const hemi = scene.children.find(o => o.isHemisphereLight), clear = new THREE.Color(0xcfeeff), grey = new THREE.Color(0x7f93a8);
  let wet = 0;
  return {
    hill, hillCollider,
    weather(raining, dt) { // blend sky, fog and light toward an overcast look
      wet += ((raining ? 1 : 0) - wet) * Math.min(1, dt * 1.5);
      scene.background.copy(clear).lerp(grey, wet); scene.fog.color.copy(scene.background); sky.visible = wet < .5;
      sun.intensity = 2.3 - 1.4 * wet; hemi.intensity = 1.6 - .4 * wet;
    },
    update(t, focus, camPos, dt) {
      uTime.value = t; sky.position.copy(focus); trees.fade(camPos, focus, dt);
      sun.target.position.copy(focus); sun.position.set(focus.x + 25, focus.y + 45, focus.z + 18);
    }
  };
}
