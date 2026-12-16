import * as THREE from 'three';
// One pooled Points object: bursts reuse a fixed ring of 160 particles (no per-effect allocation).
export function createFx(scene) {
  const N = 160, pos = new Float32Array(N * 3).fill(-999), vel = new Float32Array(N * 3), life = new Float32Array(N); let next = 0;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: .38, color: 0xffe9a0, depthWrite: false })); pts.frustumCulled = false; scene.add(pts);
  return {
    burst(x, y, z, n = 10) {
      for (let k = 0; k < n; k++) {
        const i = next; next = (next + 1) % N; const a = Math.random() * 6.283, s = 1.5 + Math.random() * 2;
        pos.set([x, y, z], i * 3); vel.set([Math.cos(a) * s, 3 + Math.random() * 2, Math.sin(a) * s], i * 3); life[i] = .6 + Math.random() * .3;
      }
    },
    update(dt) {
      for (let i = 0; i < N; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt; vel[i * 3 + 1] -= 9 * dt;
        pos[i * 3] += vel[i * 3] * dt; pos[i * 3 + 1] += vel[i * 3 + 1] * dt; pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        if (life[i] <= 0) pos[i * 3 + 1] = -999;
      }
      g.attributes.position.needsUpdate = true;
    }
  };
}
