import * as THREE from 'three';
import { heightAt, type BouncyMushroom, type HoneydewBush } from './world';
import type { FoodSystem } from './food';
import type { FxSystem } from './fx';
import type { NpcSystem } from './npcs';

const mat = (c: number, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.6, ...o });

function buildPicnicDrop(): THREE.Group {
  const g = new THREE.Group();
  const basket = new THREE.Mesh(new THREE.BoxGeometry(1.8, 1.1, 1.4), mat(0xc98a44));
  basket.position.y = 0.55;
  const lid = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.25, 1.55), mat(0xe64539));
  lid.position.y = 1.2;
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.28, 1.58), mat(0xffffff));
  stripe.position.y = 1.21;
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.35, 0.35, 12, 10),
    new THREE.MeshBasicMaterial({
      color: 0xff8f5c,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    }),
  );
  beam.position.y = 6.2;
  g.add(basket, lid, stripe, beam);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh && o !== beam) o.castShadow = true;
  });
  return g;
}

export interface PicnicDrop {
  x: number;
  z: number;
  y: number;
  life: number;
  group: THREE.Group;
}

export interface EventsSystem {
  readonly picnic: PicnicDrop | null;
  update: (
    dt: number,
    t: number,
    player: THREE.Vector3,
    callbacks: {
      onBounce: (vx: number, vz: number) => void;
      onNectar: (coins: number) => void;
      onPicnic: (coins: number) => void;
      onEventBanner: (title: string, sub: string) => void;
    },
  ) => void;
}

export function createEvents({
  scene,
  mushrooms,
  bushes,
  food,
  fx,
  npcs,
}: {
  scene: THREE.Scene;
  mushrooms: BouncyMushroom[];
  bushes: HoneydewBush[];
  food: FoodSystem;
  fx: FxSystem;
  npcs: NpcSystem;
}): EventsSystem {
  let picnic: PicnicDrop | null = null;
  let eventTimer = 14;
  let lastEvent = -1;

  function triggerDynamicEvent(onEventBanner: (title: string, sub: string) => void) {
    // Rotate through 4 distinct meadow events without repeating the same one back-to-back
    let pick = Math.floor(Math.random() * 4);
    if (pick === lastEvent) pick = (pick + 1) % 4;
    lastEvent = pick;

    if (pick === 0) {
      // Picnic Basket Drop!
      const spot = food.spot(16, 48);
      if (spot && !picnic) {
        const group = buildPicnicDrop();
        const y = heightAt(spot.x, spot.z);
        group.position.set(spot.x, y, spot.z);
        scene.add(group);
        picnic = { x: spot.x, z: spot.z, y, life: 36, group };
        onEventBanner('Picnic Drop!', 'Reach the checkered basket for a feast!');
      } else {
        food.shower();
        onEventBanner('Windfall Gust!', 'Fresh treats scattered across the meadow!');
      }
    } else if (pick === 1) {
      // Honeydew Surge!
      for (const b of bushes) {
        b.ready = true;
        b.cooldown = 0;
        for (const orb of b.orbs) orb.visible = true;
      }
      onEventBanner('Honeydew Bloom!', 'All nectar bushes are glowing with golden drops!');
    } else if (pick === 2) {
      // Rival Beetle Raid!
      npcs.spawnThief();
      npcs.spawnThief();
      onEventBanner('Beetle Patrol!', 'Bonk the purple loot beetles for coin jackpots!');
    } else {
      // Windfall Gust!
      food.shower();
      onEventBanner('Meadow Windfall!', 'A warm breeze shook down fresh snacks everywhere!');
    }
  }

  return {
    get picnic() {
      return picnic;
    },
    update(dt, t, player, { onBounce, onNectar, onPicnic, onEventBanner }) {
      // 1. Bouncy Mushroom trampolines
      for (const m of mushrooms) {
        if (m.squish > 0) {
          m.squish = Math.max(0, m.squish - dt * 4);
          const s = 1 + Math.sin(m.squish * Math.PI) * 0.35;
          m.cap.scale.set(s, 1 / s, s);
        } else {
          m.cap.scale.set(1, 1, 1);
        }

        if (m.squish <= 0.1 && Math.hypot(player.x - m.x, player.z - m.z) < m.r) {
          m.squish = 1;
          fx.burst(m.x, heightAt(m.x, m.z) + 1.1, m.z, 16);
          // Launch toward the center or along current outward direction
          const ang = Math.atan2(-m.z, -m.x) + (Math.random() - 0.5) * 0.6;
          onBounce(Math.cos(ang) * 14, Math.sin(ang) * 14);
        }
      }

      // 2. Interactive Honeydew Nectar Bushes
      for (const b of bushes) {
        if (!b.ready) {
          b.cooldown -= dt;
          if (b.cooldown <= 0) {
            b.ready = true;
            for (const orb of b.orbs) orb.visible = true;
          }
        } else {
          b.orbs.forEach((orb, idx) => {
            orb.scale.setScalar(0.9 + Math.sin(t * 4 + idx) * 0.18);
          });
          if (Math.hypot(player.x - b.x, player.z - b.z) < b.r + 0.7) {
            b.ready = false;
            b.cooldown = 36;
            for (const orb of b.orbs) orb.visible = false;
            fx.burst(b.x, heightAt(b.x, b.z) + 1.2, b.z, 20);
            food.spawnCluster(b.x, b.z, 5, 3.0);
            onNectar(4);
          }
        }
      }

      // 3. Active Picnic Drop
      if (picnic) {
        picnic.life -= dt;
        picnic.group.rotation.y += dt * 0.6;
        if (Math.hypot(player.x - picnic.x, player.z - picnic.z) < 2.2) {
          fx.burst(picnic.x, picnic.y + 1.2, picnic.z, 32);
          food.spawnCluster(picnic.x, picnic.z, 8, 4.0);
          food.spawnBigAt(picnic.x + 1.6, picnic.z - 1.2);
          scene.remove(picnic.group);
          picnic = null;
          onPicnic(14);
        } else if (picnic.life <= 0) {
          scene.remove(picnic.group);
          picnic = null;
        }
      }

      // 4. Dynamic Meadow Event Director
      eventTimer -= dt;
      if (eventTimer <= 0) {
        eventTimer = 28 + Math.random() * 12;
        triggerDynamicEvent(onEventBanner);
      }
    },
  };
}
