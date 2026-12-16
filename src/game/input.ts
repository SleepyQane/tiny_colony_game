export interface InputVector {
  x: number;
  z: number;
  len: number;
}

export interface InputSystem {
  vector: () => InputVector;
  dispose: () => void;
}

const SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

// Keyboard + touch joystick. Uses physical key codes so QWERTY (WASD) and AZERTY (ZQSD) both work natively.
export function createInput(): InputSystem {
  const keys = new Set<string>();
  const onKeyDown = (e: KeyboardEvent) => {
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag !== 'INPUT' && tag !== 'TEXTAREA' && SCROLL_KEYS.has(e.code)) {
      e.preventDefault();
    }
    keys.add(e.code);
  };
  const onKeyUp = (e: KeyboardEvent) => keys.delete(e.code);
  const onBlur = () => keys.clear();

  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);
  addEventListener('blur', onBlur);

  const zone = document.getElementById('joy');
  const base = document.getElementById('joybase');
  const knob = document.getElementById('knob');
  const R = 55;
  const joy: { id: number | null; ox: number; oy: number; x: number; z: number } = {
    id: null,
    ox: 0,
    oy: 0,
    x: 0,
    z: 0,
  };

  const onPointerDown = (e: PointerEvent) => {
    if (!zone || !base || e.pointerType === 'mouse' || joy.id !== null) return;
    joy.id = e.pointerId;
    joy.ox = e.clientX;
    joy.oy = e.clientY;
    zone.setPointerCapture(e.pointerId);
    base.style.left = e.clientX + 'px';
    base.style.top = e.clientY + 'px';
    base.style.opacity = '1';
  };

  const onPointerMove = (e: PointerEvent) => {
    if (!knob || e.pointerId !== joy.id) return;
    let dx = e.clientX - joy.ox;
    let dy = e.clientY - joy.oy;
    const l = Math.hypot(dx, dy);
    if (l > R) {
      dx *= R / l;
      dy *= R / l;
    }
    joy.x = dx / R;
    joy.z = dy / R;
    knob.style.transform = `translate(${dx}px,${dy}px)`;
  };

  const end = (e: PointerEvent) => {
    if (!base || !knob || e.pointerId !== joy.id) return;
    joy.id = null;
    joy.x = joy.z = 0;
    base.style.opacity = '0';
    knob.style.transform = '';
  };

  if (zone) {
    zone.addEventListener('pointerdown', onPointerDown);
    zone.addEventListener('pointermove', onPointerMove);
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }

  const out: InputVector = { x: 0, z: 0, len: 0 };
  return {
    vector() {
      let x = 0;
      let z = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x--;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x++;
      if (keys.has('KeyW') || keys.has('ArrowUp')) z--;
      if (keys.has('KeyS') || keys.has('ArrowDown')) z++;
      if (x || z) {
        const l = Math.hypot(x, z);
        x /= l;
        z /= l;
      } else {
        x = joy.x;
        z = joy.z;
      }
      out.x = x;
      out.z = z;
      out.len = Math.hypot(x, z);
      return out;
    },
    dispose() {
      removeEventListener('keydown', onKeyDown);
      removeEventListener('keyup', onKeyUp);
      removeEventListener('blur', onBlur);
      if (zone) {
        zone.removeEventListener('pointerdown', onPointerDown);
        zone.removeEventListener('pointermove', onPointerMove);
        zone.removeEventListener('pointerup', end);
        zone.removeEventListener('pointercancel', end);
      }
    },
  };
}
