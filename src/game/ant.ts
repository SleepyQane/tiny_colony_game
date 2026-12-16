import * as THREE from 'three';

const mat = (c: number, o: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: 0.55, ...o });

const ICO1 = new THREE.IcosahedronGeometry(1, 1);
const ICO0 = new THREE.IcosahedronGeometry(1, 0);
const segCache = new Map<string, THREE.CylinderGeometry>();

function blob(
  g: THREE.BufferGeometry,
  m: THREE.Material,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
) {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.scale.set(sx, sy, sz);
  return o;
}

function seg(len: number, r: number, m: THREE.Material) {
  const key = len + ':' + r;
  let g = segCache.get(key);
  if (!g) {
    g = new THREE.CylinderGeometry(r * 0.7, r, len, 5);
    g.rotateZ(-Math.PI / 2);
    g.translate(len / 2, 0, 0);
    segCache.set(key, g);
  }
  return new THREE.Mesh(g, m);
}

import { ANT_SKINS, type AntSkinId } from './catalog';

export interface AntInstance {
  group: THREE.Group;
  setGear: (capLv: number, spdLv: number) => void;
  setSkin: (skinId: AntSkinId) => void;
  update: (
    dt: number,
    speed01: number,
    turn: number,
    yOffset?: number,
    dashing?: boolean,
  ) => void;
}

// The ant faces local +z. Body ~1.5 units long.
export function createAnt({ body = 0xc9501f, head = 0xa8401a, dark = 0x3a2418 } = {}): AntInstance {
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);

  const bm = mat(body);
  const hm = mat(head);
  const lm = mat(dark, { roughness: 0.8 });
  const em = mat(0x0b0b0e, { roughness: 0.2, flatShading: false });
  const crestMat = mat(0xffd23e, {
    emissive: 0x6b4700,
    emissiveIntensity: 0.35,
    roughness: 0.35,
  });

  const abdomen = blob(ICO1, bm, 0, 0.3, -0.52, 0.3, 0.27, 0.42);
  abdomen.rotation.x = -0.12;
  model.add(
    abdomen,
    blob(ICO1, bm, 0, 0.34, 0, 0.19, 0.19, 0.27),
    blob(ICO1, hm, 0, 0.32, 0.42, 0.22, 0.2, 0.22),
    blob(ICO0, lm, 0, 0.3, -0.27, 0.09, 0.09, 0.09),
  );

  // Signature skin crest on top of head/thorax (visible on unlocked skins)
  const crestGroup = new THREE.Group();
  const crestSpike = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), crestMat);
  crestSpike.scale.set(0.8, 1.35, 1.1);
  crestSpike.position.set(0, 0.56, 0.36);
  const tailBadge = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), crestMat);
  tailBadge.scale.set(1.1, 0.5, 1.2);
  tailBadge.position.set(0, 0.54, -0.52);
  crestGroup.add(crestSpike, tailBadge);
  crestGroup.visible = false;
  model.add(crestGroup);

  // Visible gear upgrades on player ant
  const packGroup = new THREE.Group();
  const leafPackM = mat(0x63b549, { roughness: 0.65 });
  const strapM = mat(0x6b4523, { roughness: 0.8 });
  for (const s of [-1, 1]) {
    const bag = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 0.32), leafPackM);
    bag.position.set(s * 0.26, 0.38, -0.45);
    bag.rotation.z = -s * 0.22;
    packGroup.add(bag);
  }
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 0.14), strapM);
  strap.position.set(0, 0.49, -0.45);
  packGroup.add(strap);
  packGroup.visible = false;
  model.add(packGroup);

  const speedGroup = new THREE.Group();
  const goldTrim = mat(0xffd23e, { emissive: 0x996300, emissiveIntensity: 0.4, roughness: 0.3 });
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.36, 4), goldTrim);
    wing.rotation.x = -Math.PI * 0.45;
    wing.rotation.z = s * 0.28;
    wing.position.set(s * 0.16, 0.5, -0.12);
    speedGroup.add(wing);
  }
  speedGroup.visible = false;
  model.add(speedGroup);

  const antennae: Array<{ base: THREE.Group; elbow: THREE.Group; s: number }> = [];
  for (const s of [-1, 1]) {
    model.add(blob(ICO0, em, s * 0.15, 0.37, 0.5, 0.07, 0.09, 0.07));
    const mandible = blob(ICO0, lm, s * 0.07, 0.25, 0.62, 0.035, 0.035, 0.09);
    mandible.rotation.y = s * 0.4;
    model.add(mandible);

    const base = new THREE.Group();
    base.position.set(s * 0.08, 0.42, 0.55);
    const up = new THREE.Group();
    up.rotation.z = 0.9;
    up.add(seg(0.28, 0.018, lm));
    base.add(up);
    const elbow = new THREE.Group();
    elbow.position.x = 0.28;
    elbow.rotation.z = -0.9;
    elbow.add(seg(0.26, 0.016, lm));
    up.add(elbow);
    model.add(base);
    antennae.push({ base, elbow, s });
  }

  const legs: Array<{
    s: number;
    hip: THREE.Group;
    up: THREE.Group;
    splay: number;
    grp: number;
  }> = [];
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const hip = new THREE.Group();
      hip.position.set(s * 0.08, 0.3, [0.1, 0, -0.1][i]);
      const up = new THREE.Group();
      up.add(seg(0.34, 0.03, lm));
      hip.add(up);
      const knee = new THREE.Group();
      knee.position.x = 0.34;
      knee.rotation.z = -s * 1.9;
      knee.add(seg(0.56, 0.024, lm));
      up.add(knee);
      model.add(hip);
      legs.push({
        s,
        hip,
        up,
        splay: [0.75, 0.05, -0.7][i],
        grp: (i + (s > 0 ? 0 : 1)) % 2,
      });
    }
  }
  model.position.y = -0.05;
  root.traverse((o) => {
    if (o instanceof THREE.Mesh) o.castShadow = true;
  });

  let phase = 0;
  let amp = 0;
  let t = 0;
  let roll = 0;

  function setGear(capLv: number, spdLv: number) {
    packGroup.visible = capLv > 0;
    if (capLv > 0) {
      const sc = 0.85 + Math.min(0.6, capLv * 0.07);
      packGroup.scale.set(sc, sc, sc);
    }
    speedGroup.visible = spdLv > 0;
    if (spdLv > 0) {
      const sc = 0.8 + Math.min(0.6, spdLv * 0.08);
      speedGroup.scale.set(sc, sc, sc);
    }
  }

  function setSkin(skinId: AntSkinId) {
    const def = ANT_SKINS.find((s) => s.id === skinId) ?? ANT_SKINS[0];
    bm.color.setHex(def.body);
    bm.roughness = def.roughness;
    hm.color.setHex(def.head);
    hm.roughness = def.roughness;
    lm.color.setHex(def.dark);
    crestMat.color.setHex(def.crest);
    crestMat.emissive.setHex(def.crest).multiplyScalar(0.35);
    crestGroup.visible = def.id !== 'classic';
  }

  function update(
    dt: number,
    speed01: number,
    turn: number,
    yOffset = 0,
    dashing = false,
  ) {
    t += dt;
    amp += (speed01 - amp) * Math.min(1, dt * 10);
    if (speed01 > 0.03) phase += dt * (8 + 8 * speed01);
    for (const l of legs) {
      const ph = phase + l.grp * Math.PI;
      const a = 0.9 + Math.max(0, Math.cos(ph)) * 0.4 * amp;
      l.hip.rotation.y = -l.s * (l.splay + Math.sin(ph) * 0.55 * amp);
      l.up.rotation.z = l.s > 0 ? a : Math.PI - a;
    }
    for (const a of antennae) {
      const wig = Math.sin(t * (3 + 6 * amp) + a.s * 1.3) * (0.12 + 0.1 * amp);
      a.base.rotation.y = -Math.PI / 2 + a.s * (0.4 + wig);
      a.elbow.rotation.z = -0.9 + Math.sin(t * 2.2 + a.s) * 0.08;
    }
    abdomen.scale.y = 0.27 * (1 + Math.sin(t * 2) * 0.03);
    model.position.y = -0.05 + yOffset + Math.abs(Math.sin(phase)) * 0.025 * amp;
    model.scale.set(dashing ? 0.9 : 1, dashing ? 0.92 : 1, dashing ? 1.18 : 1);
    roll += (THREE.MathUtils.clamp(-turn * 0.03, -0.2, 0.2) - roll) * Math.min(1, dt * 8);
    model.rotation.z = roll;
  }

  update(0, 0, 0);
  return { group: root, setGear, setSkin, update };
}
