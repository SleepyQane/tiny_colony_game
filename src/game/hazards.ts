import * as THREE from 'three';
import { heightAt } from './world';
import type { WorkerAnt } from './colony';

const SAFE_R = 11;
const mat = (c: number, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.7, ...o });

function buildShoe() {
  const g = new THREE.Group();
  const sole = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 12), mat(0x3a3f4a));
  const top = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), mat(0x3f7fd1));
  sole.scale.set(2.2, 0.8, 3.4);
  sole.position.y = 0.4;
  top.scale.set(2, 2, 3.1);
  top.position.y = 0.9;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.4, 14, 10), mat(0x55607a));
  leg.position.set(0, 9, -1.4);
  g.add(sole, top, leg);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  g.visible = false;
  return g;
}

export interface HazardSystem {
  readonly raining: boolean;
  update: (
    dt: number,
    unlocked: boolean,
    onRainEnd: () => void,
    gazeboBuilt?: boolean,
  ) => void;
}

export function createHazards({
  scene,
  player,
  workers,
  onHit,
  banner,
}: {
  scene: THREE.Scene;
  player: THREE.Vector3;
  workers: WorkerAnt[];
  onHit: (msg: string) => void;
  banner: (title: string, sub: string) => void;
}): HazardSystem {
  const shoe = buildShoe();
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x1a0d0d,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(new THREE.CircleGeometry(1, 32), ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.visible = false;

  const N = 600;
  const drops = new Float32Array(N * 6);
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.BufferAttribute(drops, 3));
  const rain = new THREE.LineSegments(
    rg,
    new THREE.LineBasicMaterial({ color: 0xcfe4ff, transparent: true, opacity: 0.6 }),
  );
  rain.visible = false;
  rain.frustumCulled = false;

  for (let i = 0; i < N; i++) {
    const x = (Math.random() - 0.5) * 55;
    const y = Math.random() * 18;
    const z = (Math.random() - 0.5) * 55;
    drops.set([x, y, z, x, y - 0.7, z], i * 6);
  }
  scene.add(shoe, ring, rain);

  let stomp: { x: number; z: number; t: number; done: boolean } | null = null;
  let stompIn = 10;
  let rainIn = 48;
  let rainT = 0;
  let safe = 0;
  let on = false;
  const R = 2.8;

  function hit(msg: string) {
    if (safe > 0) return;
    safe = 3.5;
    onHit(msg);
  }

  function updateStomp(dt: number, gazeboBuilt: boolean) {
    if (!stomp) {
      stompIn -= dt;
      if (stompIn <= 0 && Math.hypot(player.x, player.z) > SAFE_R) {
        stomp = { x: player.x, z: player.z, t: 0, done: false };
        stompIn = (gazeboBuilt ? 34 : 28) + Math.random() * 20;
        banner('Footstep!', 'Dash out of the shadow!');
        ring.visible = true;
      }
      return;
    }
    const s = stomp;
    s.t += dt;
    const y = heightAt(s.x, s.z);
    const warn = gazeboBuilt ? 2.9 : 2.2;
    const k = Math.min(1, s.t / warn);
    ring.position.set(s.x, y + 0.25, s.z);
    ring.scale.setScalar(R * (0.4 + 0.6 * k));
    ringMat.opacity = s.t < warn ? 0.2 + 0.35 * k : 0;
    shoe.visible = s.t > warn - 0.35;
    shoe.position.set(
      s.x,
      y + (s.t < warn ? (warn - s.t) * 50 : Math.max(0, s.t - warn - 0.6) * 22),
      s.z,
    );
    if (!s.done && s.t >= warn) {
      s.done = true;
      if (Math.hypot(player.x - s.x, player.z - s.z) < R) {
        hit('Stepped on! You dropped your food.');
      }
      for (const w of workers) {
        if (!w.big && Math.hypot(w.x - s.x, w.z - s.z) < R) w.stun = 2.5;
      }
    }
    if (s.t > warn + 1.3) {
      stomp = null;
      shoe.visible = ring.visible = false;
    }
  }

  function updateRain(dt: number, onRainEnd: () => void) {
    if (rainT <= 0) {
      rainIn -= dt;
      if (rainIn <= 0) {
        rainT = 16;
        rain.visible = true;
        banner('Rain!', 'Ants move slower, but rain shakes down fresh treats');
      }
      return;
    }
    rainT -= dt;
    rain.position.set(player.x, player.y, player.z);
    for (let i = 0; i < N; i++) {
      let y = drops[i * 6 + 1] - 22 * dt;
      if (y < 0) y += 18;
      drops[i * 6 + 1] = y;
      drops[i * 6 + 4] = y - 0.7;
    }
    rg.attributes.position.needsUpdate = true;
    if (rainT <= 0) {
      rain.visible = false;
      rainIn = 75 + Math.random() * 40;
      onRainEnd();
      banner('The sun is back', 'Fresh food all around');
    }
  }

  return {
    get raining() {
      return rainT > 0;
    },
    update(dt: number, unlocked: boolean, onRainEnd: () => void, gazeboBuilt = false) {
      if (!unlocked) return;
      if (!on) {
        on = true;
        banner('The meadow is waking up', 'Use Dash to dodge footsteps!');
      }
      safe -= dt;
      updateStomp(dt, gazeboBuilt);
      updateRain(dt, onRainEnd);
    },
  };
}
