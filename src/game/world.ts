import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  OUTPOSTS,
  TAILOR_PAD_POS,
  type AnthillDecorId,
  type OutpostId,
} from './catalog';
import { getStageDef, type StageDef } from './stages';

export const WORLD_RADIUS = 58;

export interface Collider {
  x: number;
  z: number;
  r: number;
}

export interface BouncyMushroom {
  x: number;
  z: number;
  r: number;
  group: THREE.Group;
  cap: THREE.Group;
  squish: number;
}

export interface HoneydewBush {
  x: number;
  z: number;
  r: number;
  group: THREE.Group;
  orbs: THREE.Mesh[];
  ready: boolean;
  cooldown: number;
}

export const colliders: Collider[] = [];

export function resolveColliders(o: { x: number; z: number }, pr: number): void {
  for (const c of colliders) {
    const dx = o.x - c.x;
    const dz = o.z - c.z;
    const min = c.r + pr;
    const d2 = dx * dx + dz * dz;
    if (d2 < min * min && d2 > 1e-8) {
      const d = Math.sqrt(d2);
      o.x = c.x + (dx / d) * min;
      o.z = c.z + (dz / d) * min;
    }
  }
}

function mulberry32(a: number): () => number {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let rand = mulberry32(1337);
const rr = (a: number, b: number) => a + rand() * (b - a);
const pick = <T,>(a: T[]): T => a[Math.floor(rand() * a.length)];
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const ringPoint = (min: number, max: number) => {
  const a = rr(0, Math.PI * 2);
  const r = min + Math.sqrt(rand()) * (max - min);
  return { x: Math.cos(a) * r, z: Math.sin(a) * r };
};
const stdMat = (c: number, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.9, ...o });

// Rolling hills across the wide meadow, flattened around the anthill.
export function heightAt(x: number, z: number): number {
  const h =
    Math.sin(x * 0.055) * 1.2 +
    Math.cos(z * 0.045) * 1.05 +
    Math.sin(x * 0.12 + z * 0.09) * 0.48 +
    Math.cos(x * 0.19 - z * 0.16) * 0.22;
  return h * 0.75 * smooth(9, 24, Math.hypot(x, z));
}

function buildTerrain(): THREE.Mesh {
  let g: THREE.BufferGeometry = new THREE.PlaneGeometry(280, 280, 112, 112);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, heightAt(p.getX(i), p.getZ(i)));
  g = g.toNonIndexed();
  const pos = g.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const pal = [0x5aa845, 0x4b9a3c, 0x6cb94a, 0x428f37].map((v) => new THREE.Color(v));
  for (let i = 0; i < pos.count; i += 3) {
    const cx = (pos.getX(i) + pos.getX(i + 1) + pos.getX(i + 2)) / 3;
    const cz = (pos.getZ(i) + pos.getZ(i + 1) + pos.getZ(i + 2)) / 3;
    const n = Math.sin(cx * 0.21) * Math.cos(cz * 0.19) + Math.sin(cx * 0.05 + cz * 0.07);
    c.copy(pal[Math.min(3, Math.max(0, Math.floor(((n + 2) / 4) * 4)))]).offsetHSL(
      0,
      0,
      (rand() - 0.5) * 0.05 + Math.sin(cx * 0.03) * Math.cos(cz * 0.04) * 0.06,
    );
    for (let k = 0; k < 3; k++) {
      col[(i + k) * 3] = c.r;
      col[(i + k) * 3 + 1] = c.g;
      col[(i + k) * 3 + 2] = c.b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, stdMat(0xffffff, { vertexColors: true }));
  m.receiveShadow = true;
  return m;
}

function buildGrass(uTime: { value: number }): THREE.InstancedMesh {
  const blade = (h: number, lean: number, turn: number) => {
    const b = new THREE.ConeGeometry(0.09, h, 3, 1, true);
    b.translate(0, h / 2, 0);
    b.rotateZ(lean);
    b.rotateY(turn);
    return b;
  };
  const g = mergeGeometries([
    blade(1, 0.08, 0),
    blade(0.75, 0.45, 2.1),
    blade(0.65, 0.5, 4.2),
  ]);
  const shade: number[] = [];
  for (let i = 0; i < g.attributes.position.count; i++) {
    const k = 0.7 + 0.3 * g.attributes.position.getY(i);
    shade.push(k, k, k);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(shade, 3));
  const m = stdMat(0xffffff, {
    vertexColors: true,
    flatShading: false,
    side: THREE.DoubleSide,
  });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = uTime;
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph=instanceMatrix[3].x*.4+instanceMatrix[3].z*.3;\ntransformed.x+=sin(uTime*1.6+ph)*.14*position.y*position.y;\n#endif',
      );
  };
  const N = 6500;
  const mesh = new THREE.InstancedMesh(g, m, N);
  const d = new THREE.Object3D();
  const c = new THREE.Color();
  const greens = [0x6fc04a, 0x5aae3f, 0x8fd35a, 0x4f9f3a];
  const clumps = Array.from({ length: 900 }, () => ringPoint(7, 72));
  for (let i = 0; i < N; i++) {
    let x: number;
    let z: number;
    do {
      if (rand() < 0.65) {
        const cl = clumps[i % 900];
        const a = rr(0, 6.28);
        const r = rr(0, 1) * rr(0, 1.9);
        x = cl.x + Math.cos(a) * r;
        z = cl.z + Math.sin(a) * r;
      } else {
        const a = rr(0, 6.28);
        const r = Math.sqrt(rand()) * 72;
        x = Math.cos(a) * r;
        z = Math.sin(a) * r;
      }
    } while (Math.hypot(x, z) < 8.4);
    d.position.set(x, heightAt(x, z), z);
    d.rotation.set(rr(-0.2, 0.2), rr(0, 6.28), rr(-0.2, 0.2));
    d.scale.set(rr(0.8, 1.4), rr(0.3, 0.8), rr(0.8, 1.4));
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
    mesh.setColorAt(i, c.set(pick(greens)));
  }
  mesh.frustumCulled = false;
  return mesh;
}

function buildFlowers(): THREE.Group {
  const stemG = new THREE.CylinderGeometry(0.025, 0.03, 1, 4);
  stemG.translate(0, 0.5, 0);
  const N = 520;
  const stems = new THREE.InstancedMesh(stemG, stdMat(0x4a9a3a), N);
  const heads = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.18, 0),
    stdMat(0xffffff),
    N,
  );
  const pal = [0xff6fa5, 0xffd34d, 0xffffff, 0xb784ff, 0xff7a4d, 0x6fc3ff].map(
    (v) => new THREE.Color(v),
  );
  const centers = Array.from({ length: 24 }, () => ringPoint(10, 56));
  const d = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const cn = centers[i % 24];
    const a = rr(0, 6.28);
    const r = Math.sqrt(rand()) * 5.2;
    const x = cn.x + Math.cos(a) * r;
    const z = cn.z + Math.sin(a) * r;
    const h = rr(0.7, 1.5);
    const y = heightAt(x, z);
    d.position.set(x, y, z);
    d.scale.set(1, h, 1);
    d.updateMatrix();
    stems.setMatrixAt(i, d.matrix);
    d.position.y = y + h;
    d.scale.setScalar(rr(0.8, 1.3));
    d.updateMatrix();
    heads.setMatrixAt(i, d.matrix);
    heads.setColorAt(i, pal[(i % 24) % 6]);
  }
  stems.frustumCulled = heads.frustumCulled = false;
  const g = new THREE.Group();
  g.add(stems, heads);
  return g;
}

function buildRocks(): THREE.InstancedMesh {
  const N = 30;
  const mesh = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0),
    stdMat(0xffffff),
    N,
  );
  const d = new THREE.Object3D();
  const c = new THREE.Color();
  const centers = Array.from({ length: 10 }, () => ringPoint(14, 52));
  for (let i = 0; i < N; i++) {
    const cn = centers[i % 10];
    const a = rr(0, 6.28);
    const r = rr(0, 3.2);
    const x = cn.x + Math.cos(a) * r;
    const z = cn.z + Math.sin(a) * r;
    const s = rr(0.45, 1.35);
    d.position.set(x, heightAt(x, z) + s * 0.3, z);
    d.rotation.set(0, rr(0, 6.28), 0);
    d.scale.set(s, s * rr(0.6, 0.9), s);
    d.updateMatrix();
    mesh.setMatrixAt(i, d.matrix);
    mesh.setColorAt(i, c.set(pick([0x8d949b, 0x7a8289, 0xa3a9ac, 0x9a8f84])));
    colliders.push({ x, z, r: s * 0.95 });
  }
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

function buildTrees() {
  const group = new THREE.Group();
  const placed: Array<{ x: number; z: number }> = [];
  const list: Array<{
    x: number;
    z: number;
    s: number;
    mats: THREE.MeshStandardMaterial[];
    o: number;
  }> = [];
  const trunkG = new THREE.CylinderGeometry(0.3, 0.55, 1, 7);
  const leafG = new THREE.IcosahedronGeometry(1, 0);
  const trunkM = stdMat(0x7a5233);

  // Trees stand across the original wide meadow AND frame the perimeter!
  while (placed.length < 36) {
    const inside = placed.length < 18;
    const p = inside ? ringPoint(16, 52) : ringPoint(59, 70);
    if (placed.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 9.5)) continue;
    placed.push(p);
    const s = rr(1.35, 2.35);
    const t = new THREE.Group();
    const trunk = new THREE.Mesh(trunkG, trunkM);
    const c = pick([0x3fa34d, 0x55b947, 0x2f8f5a, 0x4ca944]);
    const mats = [0, 1, 2].map(() => stdMat(c, { transparent: true }));
    trunk.scale.y = 5;
    trunk.position.y = 2.5;
    t.add(trunk);
    (
      [
        [0, 5.6, 0, 2.4],
        [1.2, 4.6, 0.4, 1.6],
        [-1, 5.1, -0.8, 1.7],
      ] as const
    ).forEach(([x, y, z, k], i) => {
      const l = new THREE.Mesh(leafG, mats[i]);
      l.position.set(x, y, z);
      l.scale.set(k, k * 0.85, k);
      t.add(l);
    });
    t.position.set(p.x, heightAt(p.x, p.z), p.z);
    t.scale.setScalar(s);
    t.rotation.y = rr(0, 6.28);
    t.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
    });
    group.add(t);
    colliders.push({ x: p.x, z: p.z, r: 0.55 * s });
    list.push({ x: p.x, z: p.z, s, mats, o: 1 });
  }

  function fade(cam: THREE.Vector3, f: THREE.Vector3, dt: number) {
    const dx = f.x - cam.x;
    const dz = f.z - cam.z;
    const l2 = dx * dx + dz * dz || 1;
    for (const t of list) {
      const u = Math.max(0, Math.min(1, ((t.x - cam.x) * dx + (t.z - cam.z) * dz) / l2));
      const d = Math.hypot(t.x - (cam.x + dx * u), t.z - (cam.z + dz * u));
      t.o += ((d < 3.4 * t.s ? 0.2 : 1) - t.o) * Math.min(1, dt * 6);
      for (const m of t.mats) m.opacity = t.o;
    }
  }
  return { group, fade };
}

function buildAnthill() {
  const g = new THREE.Group();
  const dark = stdMat(0x2a170d);
  const parts: Array<[THREE.BufferGeometry, THREE.MeshStandardMaterial, number, number, number]> = [
    [new THREE.CylinderGeometry(4.6, 5.2, 0.3, 12), stdMat(0x9a6c45), 0, 0.1, 0],
    [new THREE.CylinderGeometry(1.2, 3.3, 2.2, 9), stdMat(0x8f5f3a), 0, 1.2, 0],
    [new THREE.CylinderGeometry(0.45, 1.25, 1.6, 9), stdMat(0xa87a52), 0, 2.9, 0],
  ];
  for (const [geo, m, x, y, z] of parts) {
    const o = new THREE.Mesh(geo, m);
    o.position.set(x, y, z);
    g.add(o);
  }
  const door = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), dark);
  door.scale.set(0.9, 1, 0.55);
  door.position.set(0, 0.75, 2.45);
  g.add(door);

  const peb = stdMat(0xb9a58c);
  for (let i = 0; i < 16; i++) {
    const a = rr(0, 6.28);
    const r = rr(4, 5.4);
    const o = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0), peb);
    const s = rr(0.2, 0.5);
    o.position.set(Math.cos(a) * r, s * 0.5, Math.sin(a) * r);
    o.scale.setScalar(s);
    g.add(o);
  }

  // Visible Colony Upgrade Landmarks!
  const wood = stdMat(0x6e4626, { roughness: 0.85 });
  const flagMat = stdMat(0xe0522b, { roughness: 0.5, side: THREE.DoubleSide });
  const stone = stdMat(0x9aa2a8, { roughness: 0.8 });
  const glowCap = new THREE.MeshStandardMaterial({
    color: 0xffc657,
    emissive: 0xd9831a,
    emissiveIntensity: 0.7,
    flatShading: true,
    roughness: 0.35,
  });
  const cloverM = stdMat(0x3ba847, { roughness: 0.6 });
  const royalGold = new THREE.MeshStandardMaterial({
    color: 0xffd23e,
    emissive: 0xb56d00,
    emissiveIntensity: 0.55,
    flatShading: true,
    roughness: 0.3,
  });

  // Level 2: Twig archway entrance + colony banner flag + stone steps
  const lv2 = new THREE.Group();
  for (const s of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.1, 6), wood);
    post.position.set(s * 1.15, 1.05, 2.7);
    post.rotation.z = -s * 0.12;
    lv2.add(post);
  }
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 2.6, 6), wood);
  beam.rotation.z = Math.PI / 2;
  beam.position.set(0, 2.05, 2.7);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.8, 6), wood);
  pole.position.set(0.35, 3.9, 0.15);
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.65, 3, 1), flagMat);
  flag.position.set(0.9, 4.9, 0.15);
  for (let i = 0; i < 3; i++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(1.5 - i * 0.2, 0.16, 0.5), stone);
    step.position.set(0, 0.08 + i * 0.06, 3.65 - i * 0.42);
    lv2.add(step);
  }
  lv2.add(beam, pole, flag);
  lv2.visible = false;
  g.add(lv2);

  // Level 3: Glowing mushroom lanterns + stored food pantry
  const lv3 = new THREE.Group();
  [
    [-2.5, 2.4],
    [2.5, 2.4],
    [-3.1, -1.3],
    [3.1, -1.3],
  ].forEach(([lx, lz]) => {
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.85, 6), stdMat(0xf4e4c1));
    stem.position.set(lx, 0.42, lz);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.45, 7), glowCap);
    cap.position.set(lx, 0.95, lz);
    lv3.add(stem, cap);
  });
  // Food pantry crate & tiny loaves beside the mound
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.85), wood);
  crate.position.set(-2.5, 0.35, 0.8);
  crate.rotation.y = 0.4;
  const stashA = new THREE.Mesh(new THREE.IcosahedronGeometry(0.28, 0), stdMat(0xe23b4e));
  stashA.position.set(-2.35, 0.72, 0.75);
  const stashB = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.25, 0.35), stdMat(0xf6e2a8));
  stashB.position.set(-2.68, 0.72, 0.9);
  lv3.add(crate, stashA, stashB);
  lv3.visible = false;
  g.add(lv3);

  // Level 4: Side lookout turret + clover garden ring
  const lv4 = new THREE.Group();
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.8, 2.2, 8), stdMat(0x8b5b36));
  turret.position.set(2.65, 1.1, -0.4);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.9, 8), wood);
  roof.position.set(2.65, 2.6, -0.4);
  lv4.add(turret, roof);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + 0.3;
    const cx = Math.cos(a) * 4.9;
    const cz = Math.sin(a) * 4.9;
    const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.08, 6), cloverM);
    cl.position.set(cx, 0.12, cz);
    lv4.add(cl);
  }
  lv4.visible = false;
  g.add(lv4);

  // Level 5+: Royal Amber Crown Spire + radiating pebble walkway spokes
  const lv5 = new THREE.Group();
  const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), royalGold);
  crown.position.set(0, 4.35, 0);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.12, 6, 12), royalGold);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 3.55, 0);
  lv5.add(crown, ring);
  for (let s = 0; s < 4; s++) {
    const ang = (s / 4) * Math.PI * 2 + Math.PI / 4;
    for (let k = 0; k < 4; k++) {
      const dist = 5.3 + k * 0.9;
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.08, 7), stone);
      pad.position.set(Math.cos(ang) * dist, 0.05, Math.sin(ang) * dist);
      lv5.add(pad);
    }
  }
  lv5.visible = false;
  g.add(lv5);

  // Unlockable Anthill Decorations (purchased at Quartermaster Tailor Pad)
  const decorGarlands = new THREE.Group();
  const petalPal = [0xff6fa5, 0xffd34d, 0xffffff, 0xb784ff, 0xff7a4d];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rad = 3.55;
    const fl = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.26, 0),
      stdMat(petalPal[i % petalPal.length], { roughness: 0.45 }),
    );
    fl.position.set(Math.cos(a) * rad, 0.28 + (i % 2) * 0.14, Math.sin(a) * rad);
    decorGarlands.add(fl);
  }
  for (let i = 0; i < 5; i++) {
    const t = (i - 2) * 0.45;
    const archBlossom = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.22, 0),
      stdMat(petalPal[i % petalPal.length], { roughness: 0.4 }),
    );
    archBlossom.position.set(t, 2.25 - Math.abs(t) * 0.12, 2.75);
    decorGarlands.add(archBlossom);
  }
  decorGarlands.visible = false;
  g.add(decorGarlands);

  const decorTorches = new THREE.Group();
  const flames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshStandardMaterial({
    color: 0xffd23e,
    emissive: 0xff7b1c,
    emissiveIntensity: 0.9,
    flatShading: true,
    roughness: 0.2,
  });
  [
    [-3.4, 2.9],
    [3.4, 2.9],
    [-3.7, -0.9],
    [3.7, -0.9],
  ].forEach(([tx, tz]) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 1.5, 6), wood);
    post.position.set(tx, 0.75, tz);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.14, 0.22, 6), stone);
    cup.position.set(tx, 1.52, tz);
    const flame = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), flameMat);
    flame.scale.set(0.85, 1.45, 0.85);
    flame.position.set(tx, 1.82, tz);
    flames.push(flame);
    decorTorches.add(post, cup, flame);
  });
  decorTorches.visible = false;
  g.add(decorTorches);

  const decorStatue = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.92, 1.1, 8), stone);
  plinth.position.set(3.9, 0.55, 3.2);
  const sAb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1), royalGold);
  sAb.scale.set(0.85, 0.8, 1.25);
  sAb.position.set(3.9, 1.38, 2.92);
  const sTh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 1), royalGold);
  sTh.position.set(3.9, 1.44, 3.28);
  const sHd = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), royalGold);
  sHd.position.set(3.9, 1.52, 3.6);
  decorStatue.add(plinth, sAb, sTh, sHd);
  decorStatue.visible = false;
  g.add(decorStatue);

  const decorBanners = new THREE.Group();
  const bannerFlags: THREE.Mesh[] = [];
  const bannerCols = [0xe64539, 0x3f88f2, 0x8ccf62, 0xffb732];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.15;
    const bx = Math.cos(a) * 4.35;
    const bz = Math.sin(a) * 4.35;
    const bPole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.9, 6), wood);
    bPole.position.set(bx, 1.45, bz);
    const bFlag = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.55, 2, 1),
      stdMat(bannerCols[i], { roughness: 0.5, side: THREE.DoubleSide }),
    );
    bFlag.position.set(bx + 0.45, 2.45, bz);
    bannerFlags.push(bFlag);
    decorBanners.add(bPole, bFlag);
  }
  decorBanners.visible = false;
  g.add(decorBanners);

  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
  });
  colliders.push({ x: 0, z: 0, r: 3.1 });

  return {
    hill: g,
    hillCollider: colliders[colliders.length - 1],
    setColonyVisual(lv: number) {
      lv2.visible = lv >= 2;
      lv3.visible = lv >= 3;
      lv4.visible = lv >= 4;
      lv5.visible = lv >= 5;
    },
    setDecor(decor: Record<AnthillDecorId, boolean>) {
      decorGarlands.visible = decor.garlands;
      decorTorches.visible = decor.torches;
      decorStatue.visible = decor.statue;
      decorBanners.visible = decor.banners;
    },
    animate(t: number) {
      if (lv2.visible) {
        flag.rotation.y = Math.sin(t * 4.5) * 0.25;
      }
      if (lv5.visible) {
        crown.rotation.y = t * 1.4;
        crown.position.y = 4.35 + Math.sin(t * 2.5) * 0.15;
      }
      if (decorTorches.visible) {
        flames.forEach((f, idx) => {
          f.scale.y = 1.3 + Math.sin(t * 9 + idx * 1.7) * 0.25;
          f.rotation.y = t * 2 + idx;
        });
      }
      if (decorBanners.visible) {
        bannerFlags.forEach((bf, idx) => {
          bf.rotation.y = Math.sin(t * 4.2 + idx * 1.5) * 0.3;
        });
      }
    },
  };
}

function buildMushrooms(): BouncyMushroom[] {
  const list: BouncyMushroom[] = [];
  const capMat = stdMat(0xe64539, { roughness: 0.45 });
  const spotMat = stdMat(0xfff4dc, { roughness: 0.6 });
  const stemMat = stdMat(0xf4e8ce, { roughness: 0.75 });
  const spots = [
    [22, 14],
    [-24, 16],
    [20, -26],
    [-22, -24],
    [0, 38],
    [0, -38],
  ];

  for (const [bx, bz] of spots) {
    let x = bx;
    let z = bz;
    let tries = 0;
    while (
      tries < 15 &&
      colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 2.4)
    ) {
      x += (rand() - 0.5) * 5;
      z += (rand() - 0.5) * 5;
      tries++;
    }
    const g = new THREE.Group();
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.62, 1.0, 8), stemMat);
    stem.position.y = 0.5;
    const cap = new THREE.Group();
    cap.position.y = 1.0;
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.45, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      capMat,
    );
    dome.scale.set(1, 0.75, 1);
    cap.add(dome);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), spotMat);
      sp.position.set(Math.cos(a) * 0.82, 0.55, Math.sin(a) * 0.82);
      sp.scale.set(1, 0.45, 1);
      cap.add(sp);
    }
    const topSpot = new THREE.Mesh(new THREE.IcosahedronGeometry(0.26, 0), spotMat);
    topSpot.position.set(0, 0.98, 0);
    topSpot.scale.set(1, 0.4, 1);
    cap.add(topSpot);

    g.add(stem, cap);
    g.position.set(x, heightAt(x, z), z);
    g.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
    });
    list.push({ x, z, r: 1.5, group: g, cap, squish: 0 });
  }
  return list;
}

function buildBushes(): HoneydewBush[] {
  const list: HoneydewBush[] = [];
  const leafMat = stdMat(0x2e8f46, { roughness: 0.75 });
  const orbMat = new THREE.MeshStandardMaterial({
    color: 0xffd642,
    emissive: 0xc27c00,
    emissiveIntensity: 0.6,
    flatShading: true,
    roughness: 0.25,
  });
  const spots = [
    [32, -8],
    [-34, -6],
    [12, 30],
    [-14, -32],
    [38, 28],
    [-36, 30],
  ];

  for (const [bx, bz] of spots) {
    let x = bx;
    let z = bz;
    let tries = 0;
    while (
      tries < 15 &&
      colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 2.4)
    ) {
      x += (rand() - 0.5) * 5;
      z += (rand() - 0.5) * 5;
      tries++;
    }
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 1), leafMat);
    base.position.y = 0.7;
    base.scale.set(1.15, 0.85, 1.15);
    g.add(base);
    for (const [lx, ly, lz, sc] of [
      [-0.65, 0.65, 0.45, 0.7],
      [0.7, 0.6, -0.35, 0.72],
      [0.15, 1.15, 0.1, 0.65],
    ]) {
      const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(sc, 0), leafMat);
      puff.position.set(lx, ly, lz);
      g.add(puff);
    }
    const orbs: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 0), orbMat);
      orb.position.set(Math.cos(a) * 0.95, 1.05 + (i % 2) * 0.2, Math.sin(a) * 0.95);
      g.add(orb);
      orbs.push(orb);
    }
    g.position.set(x, heightAt(x, z), z);
    g.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
    });
    colliders.push({ x, z, r: 0.9 });
    list.push({ x, z, r: 1.85, group: g, orbs, ready: true, cooldown: 0 });
  }
  return list;
}

function buildSky(): {
  mesh: THREE.Mesh;
  applyColors: (topC: THREE.Color, midC: THREE.Color, lowC: THREE.Color) => void;
} {
  const g = new THREE.SphereGeometry(340, 16, 12);
  const pos = g.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const attr = new THREE.BufferAttribute(cols, 3);
  g.setAttribute('color', attr);

  function applyColors(topC: THREE.Color, midC: THREE.Color, lowC: THREE.Color) {
    for (let i = 0; i < pos.count; i++) {
      const h = THREE.MathUtils.clamp((pos.getY(i) / 340) * 1.65, 0, 1);
      if (h < 0.4) c.copy(lowC).lerp(midC, h / 0.4);
      else c.copy(midC).lerp(topC, (h - 0.4) / 0.6);
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    attr.needsUpdate = true;
  }

  applyColors(
    new THREE.Color(0x62b4f2),
    new THREE.Color(0xb7e4ff),
    new THREE.Color(0xecf8ff),
  );

  const mesh = new THREE.Mesh(
    g,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  return { mesh, applyColors };
}

function buildAmbientMotes() {
  const N = 120;
  const pos = new Float32Array(N * 3);
  const seed = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    const a = rr(0, Math.PI * 2);
    const r = 4 + Math.sqrt(rand()) * 42;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = rr(0.9, 6.2);
    pos[i * 3 + 2] = Math.sin(a) * r;
    seed[i * 3] = rr(0, Math.PI * 2);
    seed[i * 3 + 1] = rr(0.5, 1.4);
    seed[i * 3 + 2] = pos[i * 3 + 1];
  }
  const g = new THREE.BufferGeometry();
  const attr = new THREE.BufferAttribute(pos, 3);
  g.setAttribute('position', attr);
  const mat = new THREE.PointsMaterial({
    size: 0.42,
    color: 0xfff5b8,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;

  return {
    pts,
    mat,
    update(t: number, focus: THREE.Vector3) {
      pts.position.set(focus.x * 0.25, 0, focus.z * 0.25);
      for (let i = 0; i < N; i++) {
        const ph = seed[i * 3];
        const sp = seed[i * 3 + 1];
        const baseY = seed[i * 3 + 2];
        pos[i * 3 + 1] = baseY + Math.sin(t * sp + ph) * 0.65;
      }
      attr.needsUpdate = true;
    },
  };
}

interface OutpostVisual {
  id: OutpostId;
  x: number;
  z: number;
  padGroup: THREE.Group;
  padRing: THREE.Mesh;
  ghost: THREE.Mesh;
  builtGroup: THREE.Group;
  animate: (t: number) => void;
}

function buildOutposts(scene: THREE.Scene): {
  spots: Record<OutpostId, { x: number; z: number }>;
  setOutposts: (state: Record<OutpostId, boolean>) => void;
  animate: (t: number) => void;
} {
  const stoneM = stdMat(0x9da5ab, { roughness: 0.78 });
  const woodM = stdMat(0x7c4e28, { roughness: 0.85 });
  const leafM = stdMat(0x47a44b, { roughness: 0.7 });
  const amberM = new THREE.MeshStandardMaterial({
    color: 0xffd23e,
    emissive: 0xc97b00,
    emissiveIntensity: 0.55,
    flatShading: true,
    roughness: 0.25,
  });

  const list: OutpostVisual[] = [];
  const spots = {} as Record<OutpostId, { x: number; z: number }>;

  for (const def of OUTPOSTS) {
    let x = def.x;
    let z = def.z;
    let tries = 0;
    while (
      tries < 20 &&
      colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 3.4)
    ) {
      x += (rand() - 0.5) * 6;
      z += (rand() - 0.5) * 6;
      tries++;
    }
    const y = heightAt(x, z);
    spots[def.id] = { x, z };

    // Unbuilt Glowing Pad + Ghost Marker
    const padGroup = new THREE.Group();
    padGroup.position.set(x, y, z);

    const baseDisk = new THREE.Mesh(
      new THREE.CylinderGeometry(2.15, 2.35, 0.16, 16),
      stdMat(0x8e877a, { roughness: 0.9 }),
    );
    baseDisk.position.y = 0.08;
    baseDisk.receiveShadow = true;

    const padRing = new THREE.Mesh(
      new THREE.RingGeometry(1.75, 2.25, 28),
      new THREE.MeshBasicMaterial({
        color: def.color,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    padRing.rotation.x = -Math.PI / 2;
    padRing.position.y = 0.2;

    const ghost = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.62, 0),
      new THREE.MeshBasicMaterial({
        color: def.color,
        wireframe: true,
        transparent: true,
        opacity: 0.8,
      }),
    );
    ghost.position.y = 1.4;
    padGroup.add(baseDisk, padRing, ghost);
    scene.add(padGroup);

    // Built Animated Structure
    const builtGroup = new THREE.Group();
    builtGroup.position.set(x, y, z);
    let animate = (_t: number) => {};

    if (def.id === 'fountain') {
      const basin = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 2.15, 0.55, 12), stoneM);
      basin.position.y = 0.28;
      const pool = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.55, 0.12, 12), amberM);
      pool.position.y = 0.52;
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 1.35, 8), stoneM);
      pillar.position.y = 0.9;
      const topBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.35, 0.35, 8), stoneM);
      topBowl.position.y = 1.55;
      const drop = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), amberM);
      drop.position.y = 2.25;
      builtGroup.add(basin, pool, pillar, topBowl, drop);
      animate = (t) => {
        drop.rotation.y = t * 2.2;
        drop.position.y = 2.25 + Math.sin(t * 3.5) * 0.22;
      };
    } else if (def.id === 'bridge') {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.24, 2.4), woodM);
      deck.position.y = 0.22;
      builtGroup.add(deck);
      for (const sx of [-1.7, 1.7]) {
        for (const sz of [-1.1, 1.1]) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.25, 6), woodM);
          post.position.set(sx, 0.72, sz);
          const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.18, 0), amberM);
          orb.position.set(sx, 1.42, sz);
          builtGroup.add(post, orb);
        }
      }
      for (const sz of [-1.1, 1.1]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.12, 0.12), woodM);
        rail.position.set(0, 1.05, sz);
        builtGroup.add(rail);
      }
    } else if (def.id === 'shrine') {
      const step1 = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.35, 2.8), stoneM);
      step1.position.y = 0.18;
      const step2 = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 1.8), stoneM);
      step2.position.y = 0.62;
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.65, 0), amberM);
      crystal.scale.set(0.85, 1.45, 0.85);
      crystal.position.y = 1.95;
      const orbit = new THREE.Group();
      orbit.position.y = 1.9;
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        const shard = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), amberM);
        shard.position.set(Math.cos(a) * 1.15, 0, Math.sin(a) * 1.15);
        orbit.add(shard);
      }
      builtGroup.add(step1, step2, crystal, orbit);
      animate = (t) => {
        crystal.rotation.y = t * 1.4;
        crystal.position.y = 1.95 + Math.sin(t * 2.4) * 0.18;
        orbit.rotation.y = -t * 1.8;
      };
    } else {
      for (const sx of [-1.25, 1.25]) {
        for (const sz of [-1.25, 1.25]) {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 2.4, 6), woodM);
          leg.position.set(sx, 1.2, sz);
          builtGroup.add(leg);
        }
      }
      const floor = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.18, 3.0), woodM);
      floor.position.y = 0.16;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.55, 1.35, 4), leafM);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 2.95;
      const vane = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.2), amberM);
      vane.position.y = 3.75;
      builtGroup.add(floor, roof, vane);
      animate = (t) => {
        vane.rotation.y = t * 2.5;
      };
    }

    builtGroup.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = o.receiveShadow = true;
    });
    builtGroup.visible = false;
    scene.add(builtGroup);

    list.push({ id: def.id, x, z, padGroup, padRing, ghost, builtGroup, animate });
  }

  return {
    spots,
    setOutposts(state: Record<OutpostId, boolean>) {
      for (const o of list) {
        const built = Boolean(state[o.id]);
        o.padGroup.visible = !built;
        o.builtGroup.visible = built;
      }
    },
    animate(t: number) {
      for (const o of list) {
        if (o.padGroup.visible) {
          o.ghost.rotation.y = t * 1.5;
          o.ghost.position.y = 1.35 + Math.sin(t * 2.6) * 0.18;
          o.padRing.scale.setScalar(1 + Math.sin(t * 3.5) * 0.08);
        } else {
          o.animate(t);
        }
      }
    },
  };
}

function buildTailorPad(scene: THREE.Scene): { animate: (t: number) => void } {
  const g = new THREE.Group();
  const y = heightAt(TAILOR_PAD_POS.x, TAILOR_PAD_POS.z);
  g.position.set(TAILOR_PAD_POS.x, y, TAILOR_PAD_POS.z);

  const disk = new THREE.Mesh(
    new THREE.CylinderGeometry(1.65, 1.85, 0.14, 16),
    stdMat(0x9a7554, { roughness: 0.85 }),
  );
  disk.position.y = 0.07;
  disk.receiveShadow = true;

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(1.38, 1.72, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffd23e,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.18;

  // Cute Tailor Easel / Canopy Prop on edge of pad
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.08, 1.55, 6),
    stdMat(0x6e4626),
  );
  pole.position.set(-0.95, 0.78, -0.85);
  const canopy = new THREE.Mesh(
    new THREE.ConeGeometry(0.75, 0.45, 6),
    stdMat(0xe0522b, { roughness: 0.55 }),
  );
  canopy.position.set(-0.95, 1.62, -0.85);

  g.add(disk, ring, pole, canopy);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh && o !== ring) o.castShadow = true;
  });
  scene.add(g);

  return {
    animate(t: number) {
      ring.scale.setScalar(1 + Math.sin(t * 3.4) * 0.07);
    },
  };
}

export interface WorldSystem {
  hill: THREE.Group;
  hillCollider: Collider;
  mushrooms: BouncyMushroom[];
  bushes: HoneydewBush[];
  outpostSpots: Record<OutpostId, { x: number; z: number }>;
  setColonyVisual: (lv: number) => void;
  setDecor: (decor: Record<AnthillDecorId, boolean>) => void;
  setOutposts: (state: Record<OutpostId, boolean>) => void;
  setStage: (stageId: number, instant?: boolean) => void;
  setShadows: (enabled: boolean) => void;
  weather: (raining: boolean, dt: number) => void;
  update: (t: number, focus: THREE.Vector3, camPos: THREE.Vector3, dt: number) => void;
}

export function createWorld(scene: THREE.Scene): WorldSystem {
  colliders.length = 0;
  rand = mulberry32(1337);

  let targetStage: StageDef = getStageDef(1);
  const curBg = new THREE.Color(targetStage.palette.bg);
  const curSkyTop = new THREE.Color(targetStage.palette.skyTop);
  const curSkyMid = new THREE.Color(targetStage.palette.skyMid);
  const curSkyLow = new THREE.Color(targetStage.palette.skyLow);
  const curSun = new THREE.Color(targetStage.palette.sunColor);
  const curHemiSky = new THREE.Color(targetStage.palette.hemiSky);
  const curHemiGround = new THREE.Color(targetStage.palette.hemiGround);
  const curMote = new THREE.Color(targetStage.palette.moteColor);

  const tgtBg = curBg.clone();
  const tgtSkyTop = curSkyTop.clone();
  const tgtSkyMid = curSkyMid.clone();
  const tgtSkyLow = curSkyLow.clone();
  const tgtSun = curSun.clone();
  const tgtHemiSky = curHemiSky.clone();
  const tgtHemiGround = curHemiGround.clone();
  const tgtMote = curMote.clone();

  scene.background = curBg.clone();
  scene.fog = new THREE.Fog(curBg.getHex(), 58, 175);

  const uTime = { value: 0 };
  const sky = buildSky();
  const motes = buildAmbientMotes();
  const trees = buildTrees();
  const anthill = buildAnthill();
  const mushrooms = buildMushrooms();
  const bushes = buildBushes();

  for (const [r, seg, col, y] of [
    [8.0, 20, 0x8f6a45, 0.02],
    [5.8, 18, 0x7d5a3a, 0.03],
  ] as const) {
    const d = new THREE.Mesh(
      new THREE.CircleGeometry(r, seg),
      stdMat(col, { polygonOffset: true, polygonOffsetFactor: -1 }),
    );
    d.rotation.x = -Math.PI / 2;
    d.position.y = y;
    d.receiveShadow = true;
    scene.add(d);
  }

  scene.add(
    sky.mesh,
    motes.pts,
    buildTerrain(),
    buildGrass(uTime),
    buildFlowers(),
    buildRocks(),
    trees.group,
    anthill.hill,
  );
  for (const m of mushrooms) scene.add(m.group);
  for (const b of bushes) scene.add(b.group);

  const outposts = buildOutposts(scene);
  const tailorPad = buildTailorPad(scene);

  const sun = new THREE.DirectionalLight(targetStage.palette.sunColor, targetStage.palette.sunIntensity);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = sc.bottom = -36;
  sc.right = sc.top = 36;
  sc.near = 1;
  sc.far = 130;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;

  const hemi = new THREE.HemisphereLight(
    targetStage.palette.hemiSky,
    targetStage.palette.hemiGround,
    targetStage.palette.hemiIntensity,
  );
  scene.add(sun, sun.target, hemi);

  const grey = new THREE.Color(0x6e8299);
  const mixBg = new THREE.Color();
  let wet = 0;
  let skyBlend = 0;

  function applyPaletteNow() {
    sky.applyColors(curSkyTop, curSkyMid, curSkyLow);
    sun.color.copy(curSun);
    hemi.color.copy(curHemiSky);
    hemi.groundColor.copy(curHemiGround);
    motes.mat.color.copy(curMote);
  }

  function setStage(stageId: number, instant = false) {
    targetStage = getStageDef(stageId);
    const p = targetStage.palette;
    tgtBg.setHex(p.bg);
    tgtSkyTop.setHex(p.skyTop);
    tgtSkyMid.setHex(p.skyMid);
    tgtSkyLow.setHex(p.skyLow);
    tgtSun.setHex(p.sunColor);
    tgtHemiSky.setHex(p.hemiSky);
    tgtHemiGround.setHex(p.hemiGround);
    tgtMote.setHex(p.moteColor);

    if (instant) {
      curBg.copy(tgtBg);
      curSkyTop.copy(tgtSkyTop);
      curSkyMid.copy(tgtSkyMid);
      curSkyLow.copy(tgtSkyLow);
      curSun.copy(tgtSun);
      curHemiSky.copy(tgtHemiSky);
      curHemiGround.copy(tgtHemiGround);
      curMote.copy(tgtMote);
      motes.mat.opacity = p.moteOpacity;
      applyPaletteNow();
      skyBlend = 0;
    } else {
      skyBlend = 2.4;
    }
  }

  return {
    hill: anthill.hill,
    hillCollider: anthill.hillCollider,
    mushrooms,
    bushes,
    outpostSpots: outposts.spots,
    setColonyVisual: anthill.setColonyVisual,
    setDecor: anthill.setDecor,
    setOutposts: outposts.setOutposts,
    setStage,
    setShadows(enabled: boolean) {
      sun.castShadow = enabled;
    },
    weather(raining: boolean, dt: number) {
      wet += ((raining ? 1 : 0) - wet) * Math.min(1, dt * 1.5);
      mixBg.copy(curBg).lerp(grey, wet * 0.78);
      (scene.background as THREE.Color).copy(mixBg);
      if (scene.fog) scene.fog.color.copy(mixBg);
      sky.mesh.visible = wet < 0.75;
      const p = targetStage.palette;
      sun.intensity = THREE.MathUtils.lerp(
        sun.intensity,
        p.sunIntensity * (1 - 0.55 * wet),
        Math.min(1, dt * 2.5),
      );
      hemi.intensity = THREE.MathUtils.lerp(
        hemi.intensity,
        p.hemiIntensity * (1 - 0.25 * wet),
        Math.min(1, dt * 2.5),
      );
    },
    update(t: number, focus: THREE.Vector3, camPos: THREE.Vector3, dt: number) {
      uTime.value = t;
      if (skyBlend > 0) {
        skyBlend = Math.max(0, skyBlend - dt);
        const k = 1 - Math.exp(-2.6 * dt);
        curBg.lerp(tgtBg, k);
        curSkyTop.lerp(tgtSkyTop, k);
        curSkyMid.lerp(tgtSkyMid, k);
        curSkyLow.lerp(tgtSkyLow, k);
        curSun.lerp(tgtSun, k);
        curHemiSky.lerp(tgtHemiSky, k);
        curHemiGround.lerp(tgtHemiGround, k);
        curMote.lerp(tgtMote, k);
        motes.mat.opacity = THREE.MathUtils.lerp(
          motes.mat.opacity,
          targetStage.palette.moteOpacity,
          k,
        );
        applyPaletteNow();
      }
      sky.mesh.position.copy(focus);
      motes.update(t, focus);
      trees.fade(camPos, focus, dt);
      anthill.animate(t);
      outposts.animate(t);
      tailorPad.animate(t);
      sun.target.position.copy(focus);
      sun.position.set(focus.x + 25, focus.y + 45, focus.z + 18);
    },
  };
}
