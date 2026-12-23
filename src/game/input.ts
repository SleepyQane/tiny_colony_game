export interface InputVector {
  x: number;
  z: number;
  len: number;
}

export interface InputSystem {
  vector: () => InputVector;
  consumePinchDelta: () => number;
  resetTouch: () => void;
  dispose: () => void;
}

const SCROLL_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
]);

// Keyboard + multi-touch floating joystick + two-finger pinch-to-zoom.
// Uses physical key codes so QWERTY (WASD) and AZERTY (ZQSD) both work natively.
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
  const onBlur = () => {
    keys.clear();
    resetTouch();
  };

  addEventListener('keydown', onKeyDown);
  addEventListener('keyup', onKeyUp);
  addEventListener('blur', onBlur);

  const zone = document.getElementById('joy');
  const base = document.getElementById('joybase');
  const knob = document.getElementById('knob');
  const R = 52;
  const DEADZONE = 0.08;
  const joy: { id: number | null; ox: number; oy: number; x: number; z: number } = {
    id: null,
    ox: 0,
    oy: 0,
    x: 0,
    z: 0,
  };

  function resetTouch() {
    joy.id = null;
    joy.x = 0;
    joy.z = 0;
    if (base) base.style.opacity = '0';
    if (knob) knob.style.transform = '';
    activeTouches.clear();
    lastPinchDist = null;
  }

  const onPointerDown = (e: PointerEvent) => {
    if (!zone || !base || e.pointerType === 'mouse' || joy.id !== null) return;
    joy.id = e.pointerId;
    joy.ox = e.clientX;
    joy.oy = e.clientY;
    try {
      zone.setPointerCapture(e.pointerId);
    } catch {
      /* ignore */
    }
    base.style.left = e.clientX + 'px';
    base.style.top = e.clientY + 'px';
    base.style.opacity = '1';
    if (knob) knob.style.transform = '';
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
    const nx = dx / R;
    const nz = dy / R;
    const mag = Math.hypot(nx, nz);
    if (mag < DEADZONE) {
      joy.x = 0;
      joy.z = 0;
    } else {
      const scaled = (mag - DEADZONE) / (1 - DEADZONE);
      joy.x = (nx / mag) * scaled;
      joy.z = (nz / mag) * scaled;
    }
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

  // Two-finger pinch-to-zoom anywhere on the viewport
  const activeTouches = new Map<number, { x: number; y: number }>();
  let lastPinchDist: number | null = null;
  let pinchDelta = 0;

  const onTouchStart = (e: TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      activeTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
    }
    if (activeTouches.size === 2) {
      const [a, b] = [...activeTouches.values()];
      lastPinchDist = Math.hypot(a.x - b.x, a.y - b.y);
    }
  };
  const onTouchMove = (e: TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      const t = e.changedTouches[i];
      if (activeTouches.has(t.identifier)) {
        activeTouches.set(t.identifier, { x: t.clientX, y: t.clientY });
      }
    }
    if (activeTouches.size === 2) {
      const [a, b] = [...activeTouches.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (lastPinchDist !== null && Math.abs(d - lastPinchDist) > 1) {
        pinchDelta += (lastPinchDist - d) * 0.004;
      }
      lastPinchDist = d;
    }
  };
  const onTouchEnd = (e: TouchEvent) => {
    for (let i = 0; i < e.changedTouches.length; i++) {
      activeTouches.delete(e.changedTouches[i].identifier);
    }
    if (activeTouches.size < 2) {
      lastPinchDist = null;
    }
  };

  addEventListener('touchstart', onTouchStart, { passive: true });
  addEventListener('touchmove', onTouchMove, { passive: true });
  addEventListener('touchend', onTouchEnd, { passive: true });
  addEventListener('touchcancel', onTouchEnd, { passive: true });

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
    consumePinchDelta() {
      const d = pinchDelta;
      pinchDelta = 0;
      return d;
    },
    resetTouch,
    dispose() {
      removeEventListener('keydown', onKeyDown);
      removeEventListener('keyup', onKeyUp);
      removeEventListener('blur', onBlur);
      removeEventListener('touchstart', onTouchStart);
      removeEventListener('touchmove', onTouchMove);
      removeEventListener('touchend', onTouchEnd);
      removeEventListener('touchcancel', onTouchEnd);
      if (zone) {
        zone.removeEventListener('pointerdown', onPointerDown);
        zone.removeEventListener('pointermove', onPointerMove);
        zone.removeEventListener('pointerup', end);
        zone.removeEventListener('pointercancel', end);
      }
    },
  };
}
