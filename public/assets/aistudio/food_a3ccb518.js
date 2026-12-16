import * as THREE from 'three';
import { heightAt, colliders, resolveColliders } from './world.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ICO = new THREE.IcosahedronGeometry(1, 0), CYL = new THREE.CylinderGeometry(1, 1, 1, 10);
const M = c => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .8 });
// Three kinds of small food, each one merged mesh with vertex colours so it reads as food, not pebbles.
function part(geo, color, sx, sy, sz, x = 0, y = 0, z = 0, rz = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone(); g.scale(sx, sy, sz); g.rotateZ(rz); g.translate(x, y, z);
  const c = new THREE.Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g;
}
const BOX = new THREE.BoxGeometry(1, 1, 1);
const BREAD = mergeGeometries([part(BOX, 0xf6e2a8, 1.6, .9, 1.2), part(BOX, 0xb8702c, 1.75, .35, 1.35, 0, .55, 0)]);
const BERRY = mergeGeometries([part(ICO, 0xe23b4e, .9, .9, .9), part(ICO, 0xff6b78, .5, .5, .5, .45, .45, .3), part(ICO, 0x4c9a35, .7, .12, .35, .2, .95, 0, .3)]);
const SEED = mergeGeometries([part(ICO, 0x4a3526, .65, 1.25, .5, 0, 0, 0, 1.3), part(ICO, 0xefe3c2, .2, 1.05, .56, 0, 0, 0, 1.3)]);
export const CRUMB_GEOS = [BREAD, BERRY, SEED];
export const CRUMB_MAT = M(0xffffff); CRUMB_MAT.vertexColors = true;
const DOUGH = M(0xc98a44), CHIP = M(0x3d2314), G1 = M(0x7a4fb3), G2 = M(0x9568cf), STEM = M(0x4a7a2e);
// need = ants required (player counts as one). h = centre height above ground.
export const FOODS = [{ n: 'Cookie', need: 3, val: 20, r: 1.3, h: .3, lv: 1 }, { n: 'Grape', need: 2, val: 12, r: .95, h: .1, lv: 1 },
  { n: 'Donut', need: 4, val: 45, r: 1.4, h: .45, lv: 3 }, { n: 'Watermelon', need: 5, val: 80, r: 1.6, h: .2, lv: 5 }];
const ease = t => 1 - (1 - t) ** 3;

function cookie() {
  const g = new THREE.Group(), b = new THREE.Mesh(CYL, DOUGH); b.scale.set(1.3, .3, 1.3); g.add(b);
  for (let i = 0; i < 6; i++) { const c = new THREE.Mesh(ICO, CHIP), r = .1 + Math.random() * .7; c.scale.set(.18, .1, .18); c.position.set(Math.cos(i * 1.05) * r, .28, Math.sin(i * 1.05) * r); g.add(c); }
  return g;
}
function grape() {
  const g = new THREE.Group();
  [[0, .5, 0], [.6, .4, .3], [-.5, .4, .4], [.1, .4, -.6], [-.4, .45, -.3]].forEach(([x, y, z], i) => { const m = new THREE.Mesh(ICO, i % 2 ? G2 : G1); m.scale.setScalar(.5); m.position.set(x, y, z); g.add(m); });
  const s = new THREE.Mesh(CYL, STEM); s.scale.set(.05, .4, .05); s.position.y = 1.05; g.add(s); return g;
}
const ICING = M(0xf48fb1), RIND = M(0x2f8f45), PITH = M(0xdff2c8), FLESH = M(0xf0485a), GOLD = new THREE.MeshStandardMaterial({ color: 0xffd23e, emissive: 0xa86f00, flatShading: true, roughness: .35 });
function donut() {
  const g = new THREE.Group(), t = new THREE.TorusGeometry(.95, .45, 7, 12);
  const d = new THREE.Mesh(t, DOUGH); d.rotation.x = Math.PI / 2; const i = new THREE.Mesh(t, ICING); i.rotation.x = Math.PI / 2; i.scale.set(1.02, 1.02, .7); i.position.y = .2; g.add(d, i); return g;
}
function watermelon() {
  const g = new THREE.Group(), half = (r, h, m, y) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12, 1, false, 0, Math.PI), m); o.position.y = y; g.add(o); };
  half(1.8, .5, RIND, .25); half(1.6, .1, PITH, .55); half(1.45, .12, FLESH, .65);
  for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(ICO, CHIP); s.scale.set(.09, .06, .15); s.position.set(.4 + (i % 2) * .5, .73, -.8 + i * .4); g.add(s); }
  g.children.forEach(c => { c.position.x -= .7; }); return g;
}
const BUILD = [cookie, grape, donut, watermelon];

export function createFood(scene) {
  const crumbs = [], bigs = []; let ct = 0, bt = 6, level = 1, goldT = 20;
  let gold = null; // one golden seed at a time, on a timer
  function spot(a, b) { // random free ground position, clear of trees and rocks
    for (let t = 0; t < 30; t++) {
      const ang = Math.random() * 6.283, r = a + Math.random() * (b - a), x = Math.cos(ang) * r, z = Math.sin(ang) * r;
      if (!colliders.some(c => Math.hypot(c.x - x, c.z - z) < c.r + 1.2)) return { x, z };
    }
    return null;
  }
  function addCrumb(x, z, instant, lock = 0, kind = Math.floor(Math.random() * 3)) {
    const s = .3 + Math.random() * .1, m = new THREE.Mesh(CRUMB_GEOS[kind], CRUMB_MAT);
    m.position.set(x, heightAt(x, z) + s * .8, z); m.scale.setScalar(instant ? s : .001); m.castShadow = true; scene.add(m);
    crumbs.push({ m, s, kind, lock, t: instant ? 1 : 0, x, z, alive: true, claimed: null });
  }
  function spawnCrumb(instant) { const p = spot(8, 29); if (p) addCrumb(p.x, p.z, instant); }
  function spawnBig(instant) {
    const open = FOODS.filter(d => d.lv <= level), def = open[Math.floor(Math.random() * open.length)], i = FOODS.indexOf(def), p = spot(12, 27); if (!p) return;
    const m = BUILD[i](); m.position.set(p.x, heightAt(p.x, p.z) + def.h, p.z); m.rotation.y = Math.random() * 6.28;
    m.traverse(o => { if (o.isMesh) o.castShadow = true; }); m.scale.setScalar(instant ? 1 : .01); scene.add(m);
    bigs.push({ m, def, x: p.x, z: p.z, state: 'idle', carriers: [], t: instant ? 1 : 0 });
  }
  for (let i = 0; i < 30; i++) spawnCrumb(true);
  for (let i = 0; i < 2; i++) spawnBig(true);
  return {
    crumbs, bigs,
    drop(x, z, kinds) { kinds.forEach((k, i) => { const a = i / kinds.length * 6.283, r = 2.2 + (i % 3) * .5; const p = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }; resolveColliders(p, .4); addCrumb(p.x, p.z, false, 1.2, k); }); }, // never inside a rock or tree
    shower() { for (let i = 0; i < 24; i++) spawnCrumb(); if (bigs.length < 4) spawnBig(); },
    setLevel(l) { level = l; },
    get gold() { return gold; },
    removeGold() { if (gold) { scene.remove(gold.m); gold = null; } },
    removeCrumb(c) { c.alive = false; scene.remove(c.m); const i = crumbs.indexOf(c); if (i >= 0) crumbs.splice(i, 1); },
    removeBig(b) { scene.remove(b.m); const i = bigs.indexOf(b); if (i >= 0) bigs.splice(i, 1); },
    update(dt, goldRate = 1) {
      if (gold) {
        gold.life -= dt; gold.m.rotation.y += dt * 3; gold.m.position.y = gold.y + Math.sin(gold.life * 4) * .25;
        if (gold.life <= 0) this.removeGold();
      } else if ((goldT -= dt * goldRate) <= 0) {
        const p = spot(12, 28);
        if (p) {
          const m = new THREE.Group(), seed = new THREE.Mesh(ICO, GOLD), beam = new THREE.Mesh(CYL, new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: .28, depthWrite: false }));
          seed.scale.set(.55, .75, .55); beam.scale.set(.3, 7, .3); beam.position.y = 3.6; m.add(seed, beam);
          const y = heightAt(p.x, p.z) + .9; m.position.set(p.x, y, p.z); scene.add(m); gold = { m, x: p.x, z: p.z, y, life: 25 };
        }
        goldT = 35 + Math.random() * 20;
      }
      for (const c of crumbs) { if (c.lock > 0) c.lock -= dt; if (c.t < 1) { c.t = Math.min(1, c.t + dt * 3); c.m.scale.setScalar(c.s * ease(c.t)); } c.m.rotation.y += dt; }
      for (const b of bigs) if (b.t < 1) { b.t = Math.min(1, b.t + dt * 2); b.m.scale.setScalar(ease(b.t)); }
      ct -= dt; if (ct <= 0 && crumbs.length < 45) { spawnCrumb(); ct = .25; }
      bt -= dt; if (bt <= 0 && bigs.length < 3) { spawnBig(); bt = 6; }
    }
  };
}
