import * as THREE from 'three';
import { createAnt, type AntInstance } from './ant';
import { heightAt, resolveColliders } from './world';
import { CRUMB_GEOS, CRUMB_MAT, type BigFood, type Crumb, type FoodSystem } from './food';
import { S } from './state';

const PI2 = Math.PI * 2;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export interface WorkerAnt {
  a: AntInstance;
  bag: THREE.Mesh;
  x: number;
  z: number;
  vx: number;
  vz: number;
  yaw: number;
  role: 'follow' | 'forage';
  state: 'idle' | 'go' | 'home';
  carry: number;
  target: Crumb | null;
  big: BigFood | null;
  slot: number;
  idx: number;
  stun: number;
  kinds: number[];
}

export interface ColonySystem {
  workers: WorkerAnt[];
  add: () => WorkerAnt;
  rally: (x: number, z: number) => void;
  update: (dt: number) => void;
}

export function createColony({
  scene,
  hill,
  food,
  player,
  trail,
  onDeliver,
  toast,
  mod = { speed: 1 },
}: {
  scene: THREE.Scene;
  hill: THREE.Group;
  food: FoodSystem;
  player: THREE.Vector3;
  trail: Array<{ x: number; z: number }>;
  onDeliver: (n: number, x: number, z: number, name?: string, kinds?: number[]) => void;
  toast: (msg: string) => void;
  mod?: { speed: number };
}): ColonySystem {
  const workers: WorkerAnt[] = [];
  const hillR = () => 5 * hill.scale.x;
  let hintT = 0;
  let clock = 0;
  let rallyT = 0;
  const rallyPos = { x: 0, z: 0 };

  function add(): WorkerAnt {
    const i = workers.length;
    const a = createAnt({ body: 0x4a3226, head: 0x3a2418, dark: 0x241610 });
    const ang = Math.random() * PI2;
    const bag = new THREE.Mesh(CRUMB_GEOS[0], CRUMB_MAT);
    bag.scale.setScalar(0.22);
    bag.position.set(0, 0.62, -0.2);
    bag.visible = false;
    a.group.add(bag);

    const w: WorkerAnt = {
      a,
      bag,
      x: Math.cos(ang) * 6,
      z: Math.sin(ang) * 6,
      vx: 0,
      vz: 0,
      yaw: 0,
      role: i % 2 ? 'forage' : 'follow',
      state: 'idle',
      carry: 0,
      target: null,
      big: null,
      slot: 0,
      idx: i,
      stun: 0,
      kinds: [],
    };
    scene.add(a.group);
    workers.push(w);
    return w;
  }

  function release(w: WorkerAnt) {
    if (w.target) {
      w.target.claimed = null;
      w.target = null;
    }
    w.state = 'idle';
  }

  function drive(
    w: WorkerAnt,
    tx: number,
    tz: number,
    speed: number,
    dt: number,
    stop = 0.15,
  ) {
    const dx = tx - w.x;
    const dz = tz - w.z;
    const d = Math.hypot(dx, dz);
    const s = d > stop ? speed * mod.speed * Math.min(1, d / 1.5) : 0;
    const k = 1 - Math.exp(-8 * dt);
    w.vx += ((d > 0 ? dx / d : 0) * s - w.vx) * k;
    w.vz += ((d > 0 ? dz / d : 0) * s - w.vz) * k;
  }

  function integrate(w: WorkerAnt, dt: number) {
    if (!w.big) {
      const dx = w.x - player.x;
      const dz = w.z - player.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.3 && d > 1e-3) {
        w.x = player.x + (dx / d) * 1.3;
        w.z = player.z + (dz / d) * 1.3;
      }
    }
    for (const o of workers) {
      if (o === w) continue;
      const dx = w.x - o.x;
      const dz = w.z - o.z;
      const d2 = dx * dx + dz * dz;
      if (d2 < 1.44 && d2 > 1e-6) {
        const d = Math.sqrt(d2);
        const p = (1.2 - d) * 0.5;
        w.x += (dx / d) * p;
        w.z += (dz / d) * p;
      }
    }
    w.x += w.vx * dt;
    w.z += w.vz * dt;
    resolveColliders(w, 0.3);
    const sp = Math.hypot(w.vx, w.vz);
    let turn = 0;
    if (sp > 0.3) {
      const inc = wrap(Math.atan2(w.vx, w.vz) - w.yaw) * Math.min(1, dt * 10);
      w.yaw += inc;
      turn = inc / dt;
    }
    const g = w.a.group;
    g.position.set(w.x, heightAt(w.x, w.z), w.z);
    g.rotation.y = w.yaw;
    w.a.update(dt, Math.min(1, sp / 6), turn);
    w.bag.visible = w.carry > 0;
  }

  function claim(w: WorkerAnt): Crumb | null {
    let best: Crumb | null = null;
    let bd = 1e9;
    const refX = rallyT > 0 ? rallyPos.x : w.x;
    const refZ = rallyT > 0 ? rallyPos.z : w.z;
    for (const c of food.crumbs) {
      if (c.lock > 0 || (c.claimed && c.claimed !== w)) continue;
      const d = Math.hypot(c.x - refX, c.z - refZ);
      if (d < bd) {
        bd = d;
        best = c;
      }
    }
    if (best) {
      best.claimed = w;
      w.target = best;
      w.state = 'go';
    }
    return best;
  }

  function freeWorkers(n: number, b: BigFood): WorkerAnt[] {
    const near = (a: WorkerAnt, c: WorkerAnt) =>
      Math.hypot(a.x - b.x, a.z - b.z) - Math.hypot(c.x - b.x, c.z - b.z);
    const pool = workers
      .filter((w) => !w.big && w.role === 'follow')
      .sort(near)
      .concat(
        workers
          .filter((w) => !w.big && w.role === 'forage' && w.carry === 0)
          .sort(near),
      );
    return pool.slice(0, n);
  }

  function updateBig(dt: number) {
    const spotRange = S.outposts.gazebo ? 2.8 : 1.6;
    for (let i = food.bigs.length - 1; i >= 0; i--) {
      const b = food.bigs[i];
      if (b.state === 'idle') {
        if (Math.hypot(player.x - b.x, player.z - b.z) < b.def.r + spotRange) {
          const need = b.def.need - 1;
          const free = freeWorkers(need, b);
          if (free.length >= need) {
            b.state = 'moving';
            b.wait = 0;
            b.carriers = free;
            free.forEach((w, j) => {
              release(w);
              w.big = b;
              w.slot = j;
            });
            toast('Teamwork! ' + b.def.n + ' is heading home.');
          } else if (clock > hintT) {
            toast(b.def.n + ' needs ' + b.def.need + ' ants. Recruit more helpers!');
            hintT = clock + 4;
          }
        }
      } else {
        b.wait += dt;
        const carriers = b.carriers as WorkerAnt[];
        const ready =
          b.wait > 8 ||
          carriers.every((w) => Math.hypot(w.x - b.x, w.z - b.z) < b.def.r + 1.6);
        const d = Math.hypot(b.x, b.z);
        const bridgeHaul = S.outposts.bridge && b.x < 4 && b.z < 4 ? 1.2 : 1;
        const st = ready ? Math.min(d, 2.2 * bridgeHaul * dt) : 0;
        const ux = d > 0 ? -b.x / d : 0;
        const uz = d > 0 ? -b.z / d : 0;
        b.x += ux * st;
        b.z += uz * st;
        const px = b.x;
        const pz = b.z;
        if (b.wait < 30) resolveColliders(b, b.def.r * 0.8);
        if (b.x !== px || b.z !== pz) {
          b.x -= uz * st;
          b.z += ux * st;
        }
        b.m.position.set(b.x, heightAt(b.x, b.z) + b.def.h, b.z);
        b.m.rotation.y += dt * 0.3;
        if (d < hillR() + 0.8) {
          onDeliver(b.def.val, b.x, b.z, b.def.n);
          carriers.forEach((w) => {
            w.big = null;
            w.state = 'idle';
          });
          food.removeBig(b);
        }
      }
    }
  }

  function update(dt: number) {
    clock += dt;
    if (rallyT > 0) rallyT -= dt;
    updateBig(dt);
    for (const w of workers) {
      const rallyBoost = rallyT > 0 ? 1.45 : 1;
      const nwAura = S.outposts.bridge && w.x < 2 && w.z < 2 ? 1.2 : 1;
      const sp = (w.role === 'forage' ? S.wSpeed : S.speed * 0.95) * rallyBoost * nwAura;
      if (w.stun > 0) {
        w.stun -= dt;
        w.vx = w.vz = 0;
        integrate(w, dt);
        continue;
      }
      if (w.big) {
        const a =
          ((w.slot + 0.5) * PI2) / (w.big.def.need - 1) + w.big.m.rotation.y;
        const rad = w.big.def.r + 0.5;
        drive(w, w.big.x + Math.cos(a) * rad, w.big.z + Math.sin(a) * rad, 6.8, dt, 0.2);
      } else if (w.role === 'follow') {
        const p = trail[Math.min(trail.length - 1, (w.idx + 1) * 7)] || player;
        drive(
          w,
          p.x,
          p.z,
          sp * (Math.hypot(player.x - w.x, player.z - w.z) > 6 ? 1.6 : 1),
          dt,
          0.5,
        );
      } else {
        if (w.state === 'idle') {
          if (w.carry < S.wCap && claim(w)) {
            /* claimed */
          } else if (w.carry > 0) {
            w.state = 'home';
          } else {
            const a = w.idx * 1.3;
            const r = hillR() + 2;
            drive(w, Math.cos(a) * r, Math.sin(a) * r, sp, dt, 0.3);
          }
        }
        if (w.state === 'go') {
          const c = w.target;
          if (!c || !c.alive || c.claimed !== w) {
            w.target = null;
            w.state = w.carry > 0 ? 'home' : 'idle';
          } else {
            drive(w, c.x, c.z, sp, dt);
            if (Math.hypot(c.x - w.x, c.z - w.z) < 0.7) {
              food.removeCrumb(c);
              w.kinds.push(c.kind);
              w.carry++;
              w.target = null;
              w.state = w.carry < S.wCap && claim(w) ? 'go' : 'home';
            }
          }
        }
        if (w.state === 'home') {
          drive(w, 0, 0, sp, dt, hillR());
          if (Math.hypot(w.x, w.z) < hillR() + 0.3) {
            onDeliver(w.carry, w.x, w.z, undefined, w.kinds.splice(0));
            w.carry = 0;
            w.state = 'idle';
          }
        }
      }
      integrate(w, dt);
    }
  }

  return {
    workers,
    add,
    rally(x: number, z: number) {
      rallyPos.x = x;
      rallyPos.z = z;
      rallyT = 6;
      for (const w of workers) {
        if (!w.big && w.role === 'forage' && w.carry === 0) {
          release(w);
          claim(w);
        }
      }
    },
    update,
  };
}
