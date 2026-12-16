import * as THREE from 'three';
import { heightAt, colliders, resolveColliders } from './world';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ICO = new THREE.IcosahedronGeometry(1, 0);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
const M = (c: number) =>
  new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.8 });

function part(
  geo: THREE.BufferGeometry,
  color: number,
  sx: number,
  sy: number,
  sz: number,
  x = 0,
  y = 0,
  z = 0,
  rz = 0,
) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.scale(sx, sy, sz);
  g.rotateZ(rz);
  g.translate(x, y, z);
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
}

const BOX = new THREE.BoxGeometry(1, 1, 1);
const BREAD = mergeGeometries([
  part(BOX, 0xf6e2a8, 1.6, 0.9, 1.2),
  part(BOX, 0xb8702c, 1.75, 0.35, 1.35, 0, 0.55, 0),
]);
const BERRY = mergeGeometries([
  part(ICO, 0xe23b4e, 0.9, 0.9, 0.9),
  part(ICO, 0xff6b78, 0.5, 0.5, 0.5, 0.45, 0.45, 0.3),
  part(ICO, 0x4c9a35, 0.7, 0.12, 0.35, 0.2, 0.95, 0, 0.3),
]);
const SEED = mergeGeometries([
  part(ICO, 0x4a3526, 0.65, 1.25, 0.5, 0, 0, 0, 1.3),
  part(ICO, 0xefe3c2, 0.2, 1.05, 0.56, 0, 0, 0, 1.3),
]);

export const CRUMB_GEOS = [BREAD, BERRY, SEED];
export const CRUMB_MAT = M(0xffffff);
CRUMB_MAT.vertexColors = true;

const DOUGH = M(0xc98a44);
const CHIP = M(0x3d2314);
const G1 = M(0x7a4fb3);
const G2 = M(0x9568cf);
const STEM = M(0x4a7a2e);

export interface FoodDef {
  n: string;
  need: number;
  val: number;
  r: number;
  h: number;
  lv: number;
}

export const FOODS: FoodDef[] = [
  { n: 'Cookie', need: 3, val: 20, r: 1.3, h: 0.3, lv: 1 },
  { n: 'Grape', need: 2, val: 12, r: 0.95, h: 0.1, lv: 1 },
  { n: 'Donut', need: 4, val: 45, r: 1.4, h: 0.45, lv: 3 },
  { n: 'Watermelon', need: 5, val: 80, r: 1.6, h: 0.2, lv: 5 },
];

const ease = (t: number) => 1 - (1 - t) ** 3;

function cookie() {
  const g = new THREE.Group();
  const b = new THREE.Mesh(CYL, DOUGH);
  b.scale.set(1.3, 0.3, 1.3);
  g.add(b);
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(ICO, CHIP);
    const r = 0.1 + Math.random() * 0.7;
    c.scale.set(0.18, 0.1, 0.18);
    c.position.set(Math.cos(i * 1.05) * r, 0.28, Math.sin(i * 1.05) * r);
    g.add(c);
  }
  return g;
}

function grape() {
  const g = new THREE.Group();
  [
    [0, 0.5, 0],
    [0.6, 0.4, 0.3],
    [-0.5, 0.4, 0.4],
    [0.1, 0.4, -0.6],
    [-0.4, 0.45, -0.3],
  ].forEach(([x, y, z], i) => {
    const m = new THREE.Mesh(ICO, i % 2 ? G2 : G1);
    m.scale.setScalar(0.5);
    m.position.set(x, y, z);
    g.add(m);
  });
  const s = new THREE.Mesh(CYL, STEM);
  s.scale.set(0.05, 0.4, 0.05);
  s.position.y = 1.05;
  g.add(s);
  return g;
}

const ICING = M(0xf48fb1);
const RIND = M(0x2f8f45);
const PITH = M(0xdff2c8);
const FLESH = M(0xf0485a);
const GOLD = new THREE.MeshStandardMaterial({
  color: 0xffd23e,
  emissive: 0xa86f00,
  flatShading: true,
  roughness: 0.35,
});

function donut() {
  const g = new THREE.Group();
  const t = new THREE.TorusGeometry(0.95, 0.45, 7, 12);
  const d = new THREE.Mesh(t, DOUGH);
  d.rotation.x = Math.PI / 2;
  const i = new THREE.Mesh(t, ICING);
  i.rotation.x = Math.PI / 2;
  i.scale.set(1.02, 1.02, 0.7);
  i.position.y = 0.2;
  g.add(d, i);
  return g;
}

function watermelon() {
  const g = new THREE.Group();
  const half = (r: number, h: number, m: THREE.Material, y: number) => {
    const o = new THREE.Mesh(
      new THREE.CylinderGeometry(r, r, h, 12, 1, false, 0, Math.PI),
      m,
    );
    o.position.y = y;
    g.add(o);
  };
  half(1.8, 0.5, RIND, 0.25);
  half(1.6, 0.1, PITH, 0.55);
  half(1.45, 0.12, FLESH, 0.65);
  for (let i = 0; i < 5; i++) {
    const s = new THREE.Mesh(ICO, CHIP);
    s.scale.set(0.09, 0.06, 0.15);
    s.position.set(0.4 + (i % 2) * 0.5, 0.73, -0.8 + i * 0.4);
    g.add(s);
  }
  g.children.forEach((c) => {
    c.position.x -= 0.7;
  });
  return g;
}

const BUILD = [cookie, grape, donut, watermelon];

export interface Crumb {
  m: THREE.Mesh;
  s: number;
  kind: number;
  lock: number;
  t: number;
  x: number;
  z: number;
  alive: boolean;
  claimed: unknown;
}

export interface BigFood {
  m: THREE.Group;
  def: FoodDef;
  x: number;
  z: number;
  state: 'idle' | 'moving';
  carriers: unknown[];
  t: number;
  wait: number;
}

export interface GoldSeed {
  m: THREE.Group;
  x: number;
  z: number;
  y: number;
  life: number;
}

export interface FoodSystem {
  crumbs: Crumb[];
  bigs: BigFood[];
  golds: GoldSeed[];
  spot: (a: number, b: number) => { x: number; z: number } | null;
  drop: (x: number, z: number, kinds: number[]) => void;
  spawnCluster: (x: number, z: number, count: number, radius?: number) => void;
  spawnGoldNear: (x: number, z: number, count?: number, radius?: number) => void;
  spawnBigAt: (x: number, z: number) => void;
  shower: () => void;
  setLevel: (l: number) => void;
  readonly gold: GoldSeed | null;
  removeGold: (g?: GoldSeed) => void;
  removeCrumb: (c: Crumb) => void;
  removeBig: (b: BigFood) => void;
  update: (dt: number, goldRate?: number) => void;
}

export function createFood(scene: THREE.Scene): FoodSystem {
  const crumbs: Crumb[] = [];
  const bigs: BigFood[] = [];
  const golds: GoldSeed[] = [];
  let ct = 0;
  let bt = 6;
  let level = 1;
  let goldT = 18;

  function spot(a: number, b: number) {
    for (let t = 0; t < 35; t++) {
      const ang = Math.random() * 6.283;
      const r = a + Math.random() * (b - a);
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      if (!colliders.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1.3)) {
        return { x, z };
      }
    }
    return null;
  }

  function addCrumb(
    x: number,
    z: number,
    instant: boolean,
    lock = 0,
    kind = Math.floor(Math.random() * 3),
  ) {
    const s = 0.3 + Math.random() * 0.1;
    const m = new THREE.Mesh(CRUMB_GEOS[kind], CRUMB_MAT);
    m.position.set(x, heightAt(x, z) + s * 0.8, z);
    m.scale.setScalar(instant ? s : 0.001);
    m.castShadow = true;
    scene.add(m);
    crumbs.push({
      m,
      s,
      kind,
      lock,
      t: instant ? 1 : 0,
      x,
      z,
      alive: true,
      claimed: null,
    });
  }

  function spawnCrumb(instant = false) {
    const p = spot(9, 53);
    if (p) addCrumb(p.x, p.z, instant);
  }

  function spawnBigAt(x: number, z: number, instant = false) {
    const open = FOODS.filter((d) => d.lv <= level);
    const def = open[Math.floor(Math.random() * open.length)];
    const i = FOODS.indexOf(def);
    const p = { x, z };
    resolveColliders(p, def.r + 0.4);
    const m = BUILD[i]();
    m.position.set(p.x, heightAt(p.x, p.z) + def.h, p.z);
    m.rotation.y = Math.random() * 6.28;
    m.traverse((o) => {
      if (o instanceof THREE.Mesh) o.castShadow = true;
    });
    m.scale.setScalar(instant ? 1 : 0.01);
    scene.add(m);
    bigs.push({
      m,
      def,
      x: p.x,
      z: p.z,
      state: 'idle',
      carriers: [],
      t: instant ? 1 : 0,
      wait: 0,
    });
  }

  function spawnBig(instant = false) {
    const p = spot(14, 48);
    if (p) spawnBigAt(p.x, p.z, instant);
  }

  function spawnGoldAt(x: number, z: number) {
    const m = new THREE.Group();
    const seed = new THREE.Mesh(ICO, GOLD);
    const beam = new THREE.Mesh(
      CYL,
      new THREE.MeshBasicMaterial({
        color: 0xffe27a,
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    );
    seed.scale.set(0.55, 0.75, 0.55);
    beam.scale.set(0.3, 8, 0.3);
    beam.position.y = 4.1;
    m.add(seed, beam);
    const y = heightAt(x, z) + 0.9;
    m.position.set(x, y, z);
    scene.add(m);
    golds.push({ m, x, z, y, life: 30 });
  }

  for (let i = 0; i < 45; i++) spawnCrumb(true);
  for (let i = 0; i < 3; i++) spawnBig(true);

  return {
    crumbs,
    bigs,
    golds,
    spot,
    drop(x: number, z: number, kinds: number[]) {
      kinds.forEach((k, i) => {
        const a = (i / kinds.length) * 6.283;
        const r = 2.2 + (i % 3) * 0.5;
        const p = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r };
        resolveColliders(p, 0.4);
        addCrumb(p.x, p.z, false, 1.2, k);
      });
    },
    spawnCluster(x: number, z: number, count: number, radius = 3.2) {
      for (let i = 0; i < count; i++) {
        const a = (i / count) * 6.283 + Math.random() * 0.4;
        const r = 1.2 + Math.random() * radius;
        const p = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r };
        resolveColliders(p, 0.4);
        addCrumb(p.x, p.z, false, 0.15);
      }
    },
    spawnGoldNear(x: number, z: number, count = 1, radius = 4.2) {
      for (let i = 0; i < count; i++) {
        const a = (i / Math.max(1, count)) * 6.283 + Math.random() * 0.5;
        const r = 1.8 + Math.random() * radius;
        const p = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r };
        resolveColliders(p, 0.9);
        spawnGoldAt(p.x, p.z);
      }
    },
    spawnBigAt(x: number, z: number) {
      spawnBigAt(x, z, false);
    },
    shower() {
      for (let i = 0; i < 30; i++) spawnCrumb();
      if (bigs.length < 5) spawnBig();
    },
    setLevel(l: number) {
      level = l;
    },
    get gold() {
      return golds[0] ?? null;
    },
    removeGold(g?: GoldSeed) {
      const target = g ?? golds[0];
      if (!target) return;
      scene.remove(target.m);
      const idx = golds.indexOf(target);
      if (idx >= 0) golds.splice(idx, 1);
    },
    removeCrumb(c: Crumb) {
      c.alive = false;
      scene.remove(c.m);
      const i = crumbs.indexOf(c);
      if (i >= 0) crumbs.splice(i, 1);
    },
    removeBig(b: BigFood) {
      scene.remove(b.m);
      const i = bigs.indexOf(b);
      if (i >= 0) bigs.splice(i, 1);
    },
    update(dt: number, goldRate = 1) {
      for (let i = golds.length - 1; i >= 0; i--) {
        const gs = golds[i];
        gs.life -= dt;
        gs.m.rotation.y += dt * 3;
        gs.m.position.y = gs.y + Math.sin(gs.life * 4) * 0.25;
        if (gs.life <= 0) this.removeGold(gs);
      }
      if (golds.length === 0 && (goldT -= dt * goldRate) <= 0) {
        const p = spot(15, 50);
        if (p) spawnGoldAt(p.x, p.z);
        goldT = 32 + Math.random() * 18;
      }
      for (const c of crumbs) {
        if (c.lock > 0) c.lock -= dt;
        if (c.t < 1) {
          c.t = Math.min(1, c.t + dt * 3);
          c.m.scale.setScalar(c.s * ease(c.t));
        }
        c.m.rotation.y += dt;
      }
      for (const b of bigs) {
        if (b.t < 1) {
          b.t = Math.min(1, b.t + dt * 2);
          b.m.scale.setScalar(ease(b.t));
        }
      }
      ct -= dt;
      if (ct <= 0 && crumbs.length < 65) {
        spawnCrumb();
        ct = 0.22;
      }
      bt -= dt;
      if (bt <= 0 && bigs.length < 4) {
        spawnBig();
        bt = 5.5;
      }
    },
  };
}
