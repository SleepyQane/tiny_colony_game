// Keyboard + touch joystick. Returns one reused vector object (no per-frame allocation).
export function createInput() {
  const keys = new Set();
  addEventListener('keydown', e => keys.add(e.code));
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  const zone = document.getElementById('joy');
  const base = document.getElementById('joybase');
  const knob = document.getElementById('knob');
  const R = 55;
  const joy = { id: null, ox: 0, oy: 0, x: 0, z: 0 };

  zone.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || joy.id !== null) return;
    joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY;
    zone.setPointerCapture(e.pointerId);
    base.style.left = e.clientX + 'px'; base.style.top = e.clientY + 'px'; base.style.opacity = 1;
  });
  zone.addEventListener('pointermove', e => {
    if (e.pointerId !== joy.id) return;
    let dx = e.clientX - joy.ox, dy = e.clientY - joy.oy;
    const l = Math.hypot(dx, dy);
    if (l > R) { dx *= R / l; dy *= R / l; }
    joy.x = dx / R; joy.z = dy / R;
    knob.style.transform = `translate(${dx}px,${dy}px)`;
  });
  const end = e => {
    if (e.pointerId !== joy.id) return;
    joy.id = null; joy.x = joy.z = 0; base.style.opacity = 0; knob.style.transform = '';
  };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);

  const out = { x: 0, z: 0, len: 0 };
  return {
    vector() {
      let x = 0, z = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x--;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x++;
      if (keys.has('KeyW') || keys.has('ArrowUp')) z--;
      if (keys.has('KeyS') || keys.has('ArrowDown')) z++;
      if (x || z) { const l = Math.hypot(x, z); x /= l; z /= l; }
      else { x = joy.x; z = joy.z; }
      out.x = x; out.z = z; out.len = Math.hypot(x, z);
      return out;
    }
  };
}
