import { createAnt } from './ant.js';
import { heightAt, resolveColliders } from './world.js';
import { CRUMB_GEOS, CRUMB_MAT } from './food.js';
import { S } from './state.js';
import * as THREE from 'three';

const PI2 = Math.PI * 2, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// Workers have two roles: 'follow' (trail the player, always available to help carry big food)
// and 'forage' (autonomous: claim a crumb, fetch it, deliver it, repeat).
export function createColony({ scene, hill, food, player, trail, onDeliver, toast, mod = { speed: 1 } }) {
  const workers = [], hillR = () => 5 * hill.scale.x; let hintT = 0, clock = 0;

  function add() {
    const i = workers.length, a = createAnt({ body: 0x4a3226, head: 0x3a2418, dark: 0x241610 }), ang = Math.random() * PI2;
    const bag = new THREE.Mesh(CRUMB_GEOS[0], CRUMB_MAT); bag.scale.setScalar(.22); bag.position.set(0, .62, -.2); bag.visible = false; a.group.add(bag);
    const w = { a, bag, x: Math.cos(ang) * 6, z: Math.sin(ang) * 6, vx: 0, vz: 0, yaw: 0, role: i % 2 ? 'forage' : 'follow', state: 'idle', carry: 0, target: null, big: null, slot: 0, idx: i, stun: 0, kinds: [] };
    scene.add(a.group); workers.push(w); return w;
  }
  function release(w) { if (w.target) { w.target.claimed = null; w.target = null; } w.state = 'idle'; }
  function drive(w, tx, tz, speed, dt, stop = .15) {
    const dx = tx - w.x, dz = tz - w.z, d = Math.hypot(dx, dz), s = d > stop ? speed * mod.speed * Math.min(1, d / 1.5) : 0, k = 1 - Math.exp(-8 * dt);
    w.vx += ((d > 0 ? dx / d : 0) * s - w.vx) * k; w.vz += ((d > 0 ? dz / d : 0) * s - w.vz) * k;
  }
  function integrate(w, dt) {
    if (!w.big) { // keep clear of the player's ant
      const dx = w.x - player.x, dz = w.z - player.z, d = Math.hypot(dx, dz);
      if (d < 1.3 && d > 1e-3) { w.x = player.x + dx / d * 1.3; w.z = player.z + dz / d * 1.3; }
    }
    for (const o of workers) { // separation so ants never stack on top of each other
      if (o === w) continue;
      const dx = w.x - o.x, dz = w.z - o.z, d2 = dx * dx + dz * dz;
      if (d2 < 1.44 && d2 > 1e-6) { const d = Math.sqrt(d2), p = (1.2 - d) * .5; w.x += dx / d * p; w.z += dz / d * p; }
    }
    w.x += w.vx * dt; w.z += w.vz * dt; resolveColliders(w, .3);
    const sp = Math.hypot(w.vx, w.vz); let turn = 0;
    if (sp > .3) { const inc = wrap(Math.atan2(w.vx, w.vz) - w.yaw) * Math.min(1, dt * 10); w.yaw += inc; turn = inc / dt; }
    const g = w.a.group; g.position.set(w.x, heightAt(w.x, w.z), w.z); g.rotation.y = w.yaw;
    w.a.update(dt, Math.min(1, sp / 6), turn); w.bag.visible = w.carry > 0;
  }
  function claim(w) {
    let best = null, bd = 1e9;
    for (const c of food.crumbs) { if (c.lock > 0 || (c.claimed && c.claimed !== w)) continue; const d = Math.hypot(c.x - w.x, c.z - w.z); if (d < bd) { bd = d; best = c; } }
    if (best) { best.claimed = w; w.target = best; w.state = 'go'; } return best;
  }
  function freeWorkers(n, b) { // followers first, then idle-handed foragers; nearest first
    const near = (a, c) => Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z);
    const pool = workers.filter(w => !w.big && w.role === 'follow').sort(near).concat(workers.filter(w => !w.big && w.role === 'forage' && w.carry === 0).sort(near));
    return pool.slice(0, n);
  }

  function updateBig(dt) {
    for (let i = food.bigs.length - 1; i >= 0; i--) {
      const b = food.bigs[i];
      if (b.state === 'idle') {
        if (Math.hypot(player.x - b.x, player.z - b.z) < b.def.r + 1.6) {
          const need = b.def.need - 1, free = freeWorkers(need, b);
          if (free.length >= need) { b.state = 'moving'; b.wait = 0; b.carriers = free; free.forEach((w, j) => { release(w); w.big = b; w.slot = j; }); toast('Teamwork! ' + b.def.n + ' is heading home.'); }
          else if (clock > hintT) { toast(b.def.n + ' needs ' + b.def.need + ' ants. Recruit more helpers!'); hintT = clock + 4; }
        }
      } else {
        b.wait += dt; // the food only moves once its carriers have arrived (8 s fallback if one is stuck)
        const ready = b.wait > 8 || b.carriers.every(w => Math.hypot(w.x - b.x, w.z - b.z) < b.def.r + 1.6);
        const d = Math.hypot(b.x, b.z), st = ready ? Math.min(d, 1.9 * dt) : 0, ux = -b.x / d, uz = -b.z / d;
        b.x += ux * st; b.z += uz * st;
        const px = b.x, pz = b.z; if (b.wait < 30) resolveColliders(b, b.def.r * .8); // go around trees and rocks (squeeze through if wedged)
        if (b.x !== px || b.z !== pz) { b.x -= uz * st; b.z += ux * st; }
        b.m.position.set(b.x, heightAt(b.x, b.z) + b.def.h, b.z); b.m.rotation.y += dt * .3;
        if (d < hillR() + .8) { onDeliver(b.def.val, b.x, b.z, b.def.n); b.carriers.forEach(w => { w.big = null; w.state = 'idle'; }); food.removeBig(b); }
      }
    }
  }
  function update(dt) {
    clock += dt; updateBig(dt);
    for (const w of workers) {
      const sp = w.role === 'forage' ? S.wSpeed : S.speed * .95;
      if (w.stun > 0) { w.stun -= dt; w.vx = w.vz = 0; integrate(w, dt); continue; }
      if (w.big) {
        const a = (w.slot + .5) * PI2 / (w.big.def.need - 1) + w.big.m.rotation.y, rad = w.big.def.r + .5;
        drive(w, w.big.x + Math.cos(a) * rad, w.big.z + Math.sin(a) * rad, 6, dt, .2);
      } else if (w.role === 'follow') {
        const p = trail[Math.min(trail.length - 1, (w.idx + 1) * 7)] || player;
        drive(w, p.x, p.z, sp * (Math.hypot(player.x - w.x, player.z - w.z) > 6 ? 1.6 : 1), dt, .5);
      } else {
        if (w.state === 'idle') {
          if (w.carry < S.wCap && claim(w)) { /* claimed */ } else if (w.carry > 0) w.state = 'home';
          else { const a = w.idx * 1.3, r = hillR() + 2; drive(w, Math.cos(a) * r, Math.sin(a) * r, sp, dt, .3); }
        }
        if (w.state === 'go') {
          const c = w.target;
          if (!c || !c.alive || c.claimed !== w) { w.target = null; w.state = w.carry > 0 ? 'home' : 'idle'; }
          else {
            drive(w, c.x, c.z, sp, dt);
            if (Math.hypot(c.x - w.x, c.z - w.z) < .7) { food.removeCrumb(c); w.kinds.push(c.kind); w.carry++; w.target = null; w.state = (w.carry < S.wCap && claim(w)) ? 'go' : 'home'; }
          }
        }
        if (w.state === 'home') {
          drive(w, 0, 0, sp, dt, hillR());
          if (Math.hypot(w.x, w.z) < hillR() + .3) { onDeliver(w.carry, w.x, w.z, undefined, w.kinds.splice(0)); w.carry = 0; w.state = 'idle'; }
        }
      }
      integrate(w, dt);
    }
  }
  return { workers, add, update };
}
