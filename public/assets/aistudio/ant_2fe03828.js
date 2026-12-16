import * as THREE from 'three';

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, flatShading: true, roughness: .55, ...o });
const ICO1 = new THREE.IcosahedronGeometry(1, 1), ICO0 = new THREE.IcosahedronGeometry(1, 0);
const segCache = new Map();

function blob(g, m, x, y, z, sx, sy, sz) {
  const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); return o;
}
// Tapered limb segment that extends along local +x from its pivot.
function seg(len, r, m) {
  const key = len + ':' + r;
  let g = segCache.get(key);
  if (!g) { g = new THREE.CylinderGeometry(r * .7, r, len, 5); g.rotateZ(-Math.PI / 2); g.translate(len / 2, 0, 0); segCache.set(key, g); }
  return new THREE.Mesh(g, m);
}

// The ant faces local +z. Body ~1.5 units long, so it is the scale reference for the whole world.
export function createAnt({ body = 0xc9501f, head = 0xa8401a, dark = 0x3a2418 } = {}) {
  const root = new THREE.Group(), model = new THREE.Group(); root.add(model);
  const bm = mat(body), hm = mat(head), lm = mat(dark, { roughness: .8 }), em = mat(0x0b0b0e, { roughness: .2, flatShading: false });

  const abdomen = blob(ICO1, bm, 0, .3, -.52, .3, .27, .42); abdomen.rotation.x = -.12;
  model.add(abdomen, blob(ICO1, bm, 0, .34, 0, .19, .19, .27), blob(ICO1, hm, 0, .32, .42, .22, .2, .22), blob(ICO0, lm, 0, .3, -.27, .09, .09, .09));

  const antennae = [];
  for (const s of [-1, 1]) {
    model.add(blob(ICO0, em, s * .15, .37, .5, .07, .09, .07));
    const mandible = blob(ICO0, lm, s * .07, .25, .62, .035, .035, .09); mandible.rotation.y = s * .4; model.add(mandible);
    const base = new THREE.Group(); base.position.set(s * .08, .42, .55);
    const up = new THREE.Group(); up.rotation.z = .9; up.add(seg(.28, .018, lm)); base.add(up);
    const elbow = new THREE.Group(); elbow.position.x = .28; elbow.rotation.z = -.9; elbow.add(seg(.26, .016, lm)); up.add(elbow);
    model.add(base); antennae.push({ base, elbow, s });
  }

  // Six legs; tripod gait (R-front, R-back, L-mid swing together).
  const legs = [];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const hip = new THREE.Group(); hip.position.set(s * .08, .3, [.1, 0, -.1][i]);
    const up = new THREE.Group(); up.add(seg(.34, .03, lm)); hip.add(up);
    const knee = new THREE.Group(); knee.position.x = .34; knee.rotation.z = -s * 1.9; knee.add(seg(.56, .024, lm)); up.add(knee);
    model.add(hip);
    legs.push({ s, hip, up, splay: [.75, .05, -.7][i], grp: (i + (s > 0 ? 0 : 1)) % 2 });
  }
  model.position.y = -.05;
  root.traverse(o => { if (o.isMesh) o.castShadow = true; });

  let phase = 0, amp = 0, t = 0, roll = 0;
  function update(dt, speed01, turn) {
    t += dt; amp += (speed01 - amp) * Math.min(1, dt * 10);
    if (speed01 > .03) phase += dt * (8 + 8 * speed01);
    for (const l of legs) {
      const ph = phase + l.grp * Math.PI;
      const a = .9 + Math.max(0, Math.cos(ph)) * .4 * amp;
      l.hip.rotation.y = -l.s * (l.splay + Math.sin(ph) * .55 * amp);
      l.up.rotation.z = l.s > 0 ? a : Math.PI - a;
    }
    for (const a of antennae) {
      const wig = Math.sin(t * (3 + 6 * amp) + a.s * 1.3) * (.12 + .1 * amp);
      a.base.rotation.y = -Math.PI / 2 + a.s * (.4 + wig);
      a.elbow.rotation.z = -.9 + Math.sin(t * 2.2 + a.s) * .08;
    }
    abdomen.scale.y = .27 * (1 + Math.sin(t * 2) * .03);
    model.position.y = -.05 + Math.abs(Math.sin(phase)) * .025 * amp;
    roll += (THREE.MathUtils.clamp(-turn * .03, -.2, .2) - roll) * Math.min(1, dt * 8);
    model.rotation.z = roll;
  }
  update(0, 0, 0);
  return { group: root, update };
}
