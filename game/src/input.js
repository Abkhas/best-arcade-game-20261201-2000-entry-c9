// Input: arrows/WASD to steer, Space to thrust, B to BURST, O to ORBIT LOCK,
// E to raise the AEGIS SHIELD, P to pause, R to restart, Enter to confirm.
// (E, not S: S steers down. Every key answers in the same frame it is
// pressed — the world reads this object once per step.

/** Bit flags for the one-shot actions, taken once per step. */
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_RESTART = 4;

/** The input reader: direction(), thrust, and takeActions() each step. */
export function createInput(canvas) {
  const keys = new Set();
  // One-shot keys: set on keydown, cleared the first time the world reads them,
  // so holding B spends ten shards once, not once a step.
  const once = { burst: false, lock: false, shield: false };
  let touchX = null;
  let touchY = null;
  let actions = 0;

  const KEY_ACTIONS = {
    Enter: ACTION_CONFIRM,
    ' ': ACTION_CONFIRM,
    p: ACTION_PAUSE,
    P: ACTION_PAUSE,
    r: ACTION_RESTART,
    R: ACTION_RESTART,
  };

  function onKeyDown(event) {
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) event.preventDefault();
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    if (!event.repeat) {
      if (key === 'b') once.burst = true;
      if (key === 'o') once.lock = true;
      if (key === 'e') once.shield = true;
    }
    keys.add(key);
    const flag = KEY_ACTIONS[event.key];
    if (flag !== undefined) actions |= flag;
  }

  function onKeyUp(event) {
    keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
  }

  function onTouchStart(event) {
    event.preventDefault();
    const t = event.touches[0];
    touchX = t.clientX;
    touchY = t.clientY;
  }

  function onTouchMove(event) {
    event.preventDefault();
    const t = event.touches[0];
    touchX = t.clientX;
    touchY = t.clientY;
  }

  function onTouchEnd(event) {
    event.preventDefault();
    touchX = null;
    touchY = null;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('touchstart', onTouchStart, { passive: false });
  canvas.addEventListener('touchmove', onTouchMove, { passive: false });
  canvas.addEventListener('touchend', onTouchEnd, { passive: false });

  return {
    /** Steering in [-1, 1] on each axis: keys, or the touch drag's direction. */
    direction() {
      let x = 0;
      let y = 0;
      if (keys.has('ArrowLeft') || keys.has('a')) x -= 1;
      if (keys.has('ArrowRight') || keys.has('d')) x += 1;
      if (keys.has('ArrowUp') || keys.has('w')) y -= 1;
      if (keys.has('ArrowDown') || keys.has('s')) y += 1;
      if (touchX !== null && touchY !== null) {
        const rect = canvas.getBoundingClientRect();
        const cx = rect.width / 2;
        const cy = rect.height / 2;
        x = Math.max(-1, Math.min(1, (touchX - rect.left - cx) / 120));
        y = Math.max(-1, Math.min(1, (touchY - rect.top - cy) / 120));
      }
      return { x, y };
    },
    /** True while Space (or a touch hold) is down: thrust. */
    get thrust() {
      return keys.has(' ') || touchX !== null;
    },
    /** True once when B is pressed: spend 10 shards on a BURST. */
    get burst() {
      const v = once.burst;
      once.burst = false;
      return v;
    },
    /** True once when O is pressed: spend 5 shards on an ORBIT LOCK. */
    get lock() {
      const v = once.lock;
      once.lock = false;
      return v;
    },
    /** True once when E is pressed: raise the AEGIS SHIELD for 100 score. */
    get shield() {
      const v = once.shield;
      once.shield = false;
      return v;
    },
    /** The one-shot actions pressed since the last take, then cleared. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
