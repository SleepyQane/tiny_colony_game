// Hazards: giant footstep (telegraphed), rain (slows, then brings food).
// Nothing kills: a hit makes you drop what you carry, so it can be picked up again.
import * as THREE from 'three';
import { heightAt } from './world.js';

const SAFE_R = 10; // no hazards this close to the anthill
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .7, ...o });

function buildShoe() {
  const g = new THREE.Group(), sole = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12), mat(0x3a3f4a)), top = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), mat(0x3f7fd1));
  sole.scale.set(2.2, .8, 3.4); sole.position.y = .4; top.scale.set(2, 2, 3.1); top.position.y = .9;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 14, 10), mat(0x55607a)); leg.position.set(0, 9, -1.4);
  g.add(sole, top, leg); g.traverse(o => { if (o.isMesh) o.castShadow = true; }); g.visible = false; return g;
}

export function createHazards({ scene, player, workers, onHit, banner }) {
  const shoe = buildShoe();
  const ring = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0x1a0d0d, transparent: true, opacity: 0, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.visible = false;
  const N = 500, drops = new Float32Array(N * 6), rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(drops, 3));
  const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xcfe4ff, transparent: true, opacity: .6 })); rain.visible = false; rain.frustumCulled = false;
  for (let i = 0; i < N; i++) { const x = (Math.random() - .5) * 40, y = Math.random() * 18, z = (Math.random() - .5) * 40; drops.set([x, y, z, x, y - .7, z], i * 6); }
  scene.add(shoe, ring, rain);

  let stomp = null, stompIn = 6, rainIn = 45, rainT = 0, safe = 0, on = false;
  const R = 2.8;

  function hit(msg) { if (safe > 0) return; safe = 3.5; onHit(msg); }
  function updateStomp(dt) {
    if (!stomp) {
      stompIn -= dt;
      if (stompIn <= 0 && Math.hypot(player.x, player.z) > SAFE_R) {
        stomp = { x: player.x, z: player.z, t: 0, done: false }; stompIn = 30 + Math.random() * 20;
        banner('Footstep!', 'Get out of the shadow'); ring.visible = true;
      }
      return;
    }
    const s = stomp; s.t += dt;
    const y = heightAt(s.x, s.z), warn = 2.2, k = Math.min(1, s.t / warn);
    ring.position.set(s.x, y + .25, s.z); ring.scale.setScalar(R * (.4 + .6 * k)); ring.material.opacity = s.t < warn ? .2 + .35 * k : 0;
    shoe.visible = s.t > warn - .35; shoe.position.set(s.x, y + (s.t < warn ? (warn - s.t) * 50 : Math.max(0, s.t - warn - .6) * 22), s.z);
    if (!s.done && s.t >= warn) {
      s.done = true;
      if (Math.hypot(player.x - s.x, player.z - s.z) < R) hit('Stepped on! You dropped your food.');
      for (const w of workers) if (!w.big && Math.hypot(w.x - s.x, w.z - s.z) < R) w.stun = 2.5;
    }
    if (s.t > warn + 1.3) { stomp = null; shoe.visible = ring.visible = false; }
  }
  function updateRain(dt, onRainEnd) {
    if (rainT <= 0) {
      rainIn -= dt;
      if (rainIn <= 0) { rainT = 18; rain.visible = true; banner('Rain!', 'Ants move slower, but rain shakes down new food'); }
      return;
    }
    rainT -= dt; rain.position.set(player.x, player.y, player.z);
    for (let i = 0; i < N; i++) {
      let y = drops[i * 6 + 1] - 22 * dt; if (y < 0) y += 18;
      drops[i * 6 + 1] = y; drops[i * 6 + 4] = y - .7;
    }
    rg.attributes.position.needsUpdate = true;
    if (rainT <= 0) { rain.visible = false; rainIn = 70 + Math.random() * 40; onRainEnd(); banner('The sun is back', 'Fresh food all around'); }
  }
  return {
    get raining() { return rainT > 0; },
    update(dt, unlocked, onRainEnd) {
      if (!unlocked) return;
      if (!on) { on = true; banner('The meadow is waking up', 'Watch for giant footsteps and rain'); }
      safe -= dt; updateStomp(dt); updateRain(dt, onRainEnd);
    }
  };
}
