import * as THREE from 'three';
import { createAnt } from './ant';
import { heightAt, resolveColliders, WORLD_RADIUS } from './world';
import type { FoodSystem } from './food';
import type { FxSystem } from './fx';

const mat = (c: number, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.5, ...o });

// Pip the Ladybug Merchant: colorful spotted shell, tiny backpack, glowing antenna bobbles.
function buildLadybug(): { group: THREE.Group; legs: THREE.Mesh[]; shell: THREE.Group } {
  const g = new THREE.Group();
  const shell = new THREE.Group();
  const bodyM = mat(0xe63946, { roughness: 0.35 });
  const darkM = mat(0x211d24, { roughness: 0.6 });
  const packM = mat(0xf4c542, { emissive: 0x7c5300, emissiveIntensity: 0.35, roughness: 0.4 });
  const eyeM = mat(0xffffff, { roughness: 0.2 });

  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    bodyM,
  );
  dome.scale.set(0.95, 0.85, 1.15);
  dome.position.y = 0.25;
  shell.add(dome);

  // Black spots on wing covers
  [
    [0.42, 0.72, 0.2],
    [-0.42, 0.72, 0.2],
    [0.35, 0.62, -0.45],
    [-0.35, 0.62, -0.45],
    [0, 0.88, -0.1],
  ].forEach(([sx, sy, sz]) => {
    const sp = new THREE.Mesh(new THREE.IcosahedronGeometry(0.16, 0), darkM);
    sp.position.set(sx, sy, sz);
    sp.scale.set(1, 0.4, 1);
    shell.add(sp);
  });

  // Head & eyes facing +z
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38, 1), darkM);
  head.position.set(0, 0.42, 0.92);
  shell.add(head);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.IcosahedronGeometry(0.1, 0), eyeM);
    eye.position.set(s * 0.2, 0.52, 1.2);
    shell.add(eye);
  }

  // Tiny golden merchant pack on top
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.42, 0.5), packM);
  pack.position.set(0, 1.02, -0.2);
  pack.rotation.x = -0.15;
  shell.add(pack);

  const legs: THREE.Mesh[] = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.08), darkM);
      leg.position.set(s * 0.78, 0.18, 0.4 - i * 0.4);
      g.add(leg);
      legs.push(leg);
    }
  }

  g.add(shell);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return { group: g, legs, shell };
}

// Rival Scout Beetle: shiny cobalt-purple shell carrying a gold nugget! Bonk them for coins.
function buildThief(): { group: THREE.Group; core: THREE.Group } {
  const g = new THREE.Group();
  const core = new THREE.Group();
  const armorM = mat(0x52489c, { roughness: 0.35 });
  const hornM = mat(0x2d2654, { roughness: 0.6 });
  const lootM = mat(0xffd23e, { emissive: 0xa86f00, emissiveIntensity: 0.5, roughness: 0.3 });

  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.65, 1), armorM);
  body.scale.set(0.9, 0.65, 1.2);
  body.position.y = 0.42;
  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 0), hornM);
  head.position.set(0, 0.4, 0.75);
  const horn = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.48, 5), hornM);
  horn.rotation.x = Math.PI * 0.35;
  horn.position.set(0, 0.56, 1.05);
  const loot = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), lootM);
  loot.position.set(0, 0.92, -0.15);

  core.add(body, head, horn, loot);
  g.add(core);
  g.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });
  return { group: g, core };
}

export interface ThiefEntity {
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  spin: number;
  life: number;
  mesh: { group: THREE.Group; core: THREE.Group };
}

export interface NpcSystem {
  readonly pip: { x: number; z: number; ready: boolean };
  readonly thieves: ThiefEntity[];
  spawnThief: (x?: number, z?: number) => void;
  scurryPip: (longCooldown?: boolean) => void;
  update: (
    dt: number,
    t: number,
    dashing: boolean,
    onPipShop: () => void,
    onBonkThief: (coins: number, x: number, z: number) => void,
  ) => void;
}

export function createNpcs({
  scene,
  player,
  food,
  fx,
}: {
  scene: THREE.Scene;
  player: THREE.Vector3;
  food: FoodSystem;
  fx: FxSystem;
}): NpcSystem {
  // 1. Anthill Quartermaster Scout Ant (stands near Tailor & Decor pad waving a leaf banner)
  const scout = createAnt({ body: 0xd96b27, head: 0xaa4414, dark: 0x3a2418 });
  const flagGroup = new THREE.Group();
  const stick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.95, 5),
    mat(0x6e4626),
  );
  stick.position.y = 0.45;
  const leafFlag = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 0.5, 4),
    mat(0x8ccf62, { side: THREE.DoubleSide }),
  );
  leafFlag.rotation.z = -Math.PI / 2;
  leafFlag.position.set(0.25, 0.82, 0);
  flagGroup.add(stick, leafFlag);
  flagGroup.position.set(0.22, 0.35, 0.25);
  scout.group.add(flagGroup);
  scout.group.position.set(-4.6, heightAt(-4.6, 4.3), 4.3);
  scout.group.rotation.y = 0.65;
  scene.add(scout.group);

  // 2. Pip the Wandering Ladybug Merchant
  const pipModel = buildLadybug();
  const pipBeacon = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.45, 24),
    new THREE.MeshBasicMaterial({
      color: 0xffd23e,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  pipBeacon.rotation.x = -Math.PI / 2;
  pipBeacon.position.y = 0.12;
  pipModel.group.add(pipBeacon);
  scene.add(pipModel.group);

  const pip = {
    x: 16,
    z: 14,
    tx: -18,
    tz: 20,
    yaw: 0,
    cooldown: 0,
    leftSinceShop: true,
  };

  function pickPipTarget() {
    const spot = food.spot(14, 46);
    if (spot) {
      pip.tx = spot.x;
      pip.tz = spot.z;
    }
  }

  // 3. Rival Scout Beetles (fun targets to bonk/dash into for coin jackpots!)
  const thieves: ThiefEntity[] = [];
  let thiefTimer = 22;

  function spawnThief(sx?: number, sz?: number) {
    if (thieves.length >= 4) return;
    const p =
      sx !== undefined && sz !== undefined
        ? { x: sx, z: sz }
        : food.spot(18, 48) || { x: 24, z: -20 };
    const mesh = buildThief();
    mesh.group.position.set(p.x, heightAt(p.x, p.z), p.z);
    scene.add(mesh.group);
    thieves.push({
      x: p.x,
      z: p.z,
      vx: 0,
      vz: 0,
      yaw: Math.random() * 6.28,
      spin: 0,
      life: 24,
      mesh,
    });
  }

  return {
    get pip() {
      return { x: pip.x, z: pip.z, ready: pip.cooldown <= 0 };
    },
    thieves,
    spawnThief,
    scurryPip(longCooldown = false) {
      pip.cooldown = longCooldown ? 14 : 3.5;
      pip.leftSinceShop = false;
      if (longCooldown) {
        fx.burst(pip.x, heightAt(pip.x, pip.z) + 1.0, pip.z, 18);
        pickPipTarget();
      }
    },
    update(dt, t, dashing, onPipShop, onBonkThief) {
      // Animate Quartermaster Scout Ant
      scout.update(dt, 0.08, Math.sin(t * 2) * 0.2);
      flagGroup.rotation.z = Math.sin(t * 5) * 0.18;

      // Update Pip the Ladybug
      if (pip.cooldown > 0) pip.cooldown -= dt;
      pipBeacon.visible = pip.cooldown <= 0;
      if (pipBeacon.visible) {
        const s = 1 + Math.sin(t * 4) * 0.12;
        pipBeacon.scale.setScalar(s);
      }

      const pdx = pip.tx - pip.x;
      const pdz = pip.tz - pip.z;
      const pd = Math.hypot(pdx, pdz);
      if (pd < 2) {
        pickPipTarget();
      } else {
        const sp = pip.cooldown > 4 ? 6.2 : 2.9;
        pip.x += (pdx / pd) * sp * dt;
        pip.z += (pdz / pd) * sp * dt;
        resolveColliders(pip, 0.9);
        const targetYaw = Math.atan2(pdx, pdz);
        const diff = Math.atan2(Math.sin(targetYaw - pip.yaw), Math.cos(targetYaw - pip.yaw));
        pip.yaw += diff * Math.min(1, dt * 6);
      }
      pipModel.group.position.set(pip.x, heightAt(pip.x, pip.z), pip.z);
      pipModel.group.rotation.y = pip.yaw;
      pipModel.shell.position.y = Math.abs(Math.sin(t * 7)) * 0.06;
      pipModel.legs.forEach((leg, i) => {
        leg.rotation.y = Math.sin(t * 14 + i * 1.1) * 0.35;
      });

      // Player walks up to Pip -> Open Pip's Merchant Shop (with clean walk-away guard)
      const distPip = Math.hypot(player.x - pip.x, player.z - pip.z);
      if (distPip > 3.4) pip.leftSinceShop = true;
      if (pip.cooldown <= 0 && pip.leftSinceShop && distPip < 2.25) {
        pip.leftSinceShop = false;
        onPipShop();
      }

      // Periodic Rival Scout Beetles
      thiefTimer -= dt;
      if (thiefTimer <= 0) {
        thiefTimer = 26 + Math.random() * 16;
        spawnThief();
      }

      for (let i = thieves.length - 1; i >= 0; i--) {
        const th = thieves[i];
        th.life -= dt;

        if (th.spin > 0) {
          th.spin -= dt;
          th.mesh.core.rotation.y += dt * 18;
          th.mesh.core.position.y = Math.max(0, Math.sin((th.spin / 0.65) * Math.PI) * 1.8);
          th.x += th.vx * dt;
          th.z += th.vz * dt;
          th.mesh.group.position.set(th.x, heightAt(th.x, th.z), th.z);
          if (th.spin <= 0) {
            scene.remove(th.mesh.group);
            thieves.splice(i, 1);
          }
          continue;
        }

        // Scuttle around and mildly evade player unless player dashes/bumps them
        const toPlayerX = th.x - player.x;
        const toPlayerZ = th.z - player.z;
        const distP = Math.hypot(toPlayerX, toPlayerZ);

        if (distP < (dashing ? 2.1 : 1.55)) {
          // Bonked! Burst coins & crumbs!
          th.spin = 0.65;
          const nx = distP > 0.01 ? toPlayerX / distP : 1;
          const nz = distP > 0.01 ? toPlayerZ / distP : 0;
          th.vx = nx * 12;
          th.vz = nz * 12;
          const reward = dashing ? 12 : 8;
          fx.burst(th.x, heightAt(th.x, th.z) + 0.9, th.z, 24);
          food.spawnCluster(th.x, th.z, 3, 2.4);
          onBonkThief(reward, th.x, th.z);
          continue;
        }

        const evade = distP < 9 ? 1 : 0;
        const dirX = evade
          ? toPlayerX / Math.max(0.1, distP)
          : Math.sin(t * 0.9 + i * 2.1);
        const dirZ = evade
          ? toPlayerZ / Math.max(0.1, distP)
          : Math.cos(t * 0.8 + i * 1.7);
        const sp = evade ? 5.2 : 3.6;
        th.x += dirX * sp * dt;
        th.z += dirZ * sp * dt;
        resolveColliders(th, 0.7);
        const rad = Math.hypot(th.x, th.z);
        if (rad > WORLD_RADIUS - 2) {
          th.x *= (WORLD_RADIUS - 2) / rad;
          th.z *= (WORLD_RADIUS - 2) / rad;
        }
        const ty = Math.atan2(dirX, dirZ);
        th.yaw += Math.atan2(Math.sin(ty - th.yaw), Math.cos(ty - th.yaw)) * Math.min(1, dt * 8);
        th.mesh.group.position.set(th.x, heightAt(th.x, th.z), th.z);
        th.mesh.group.rotation.y = th.yaw;
        th.mesh.core.position.y = Math.abs(Math.sin(t * 14 + i)) * 0.08;

        if (th.life <= 0) {
          scene.remove(th.mesh.group);
          thieves.splice(i, 1);
        }
      }
    },
  };
}
