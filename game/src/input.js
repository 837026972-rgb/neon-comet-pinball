// Keyboard and pointer input. Held keys flip the flippers; holding Down or
// Space charges the plunger and releasing it launches. Pointer input mirrors
// it: left/right half of the table flips, holding the lane charges the
// plunger. One-shot presses (start, pause, mute, nudge) are queued as flags
// and taken once by the loop, so a press between frames is never lost.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_NUDGE = 8;

const LEFT_KEYS = new Set(['ArrowLeft', 'KeyZ']);
const RIGHT_KEYS = new Set(['ArrowRight', 'Slash']);
const PLUNGER_KEYS = new Set(['ArrowDown', 'Space']);
const CONFIRM_KEYS = new Set(['Enter', 'Space']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);
const MUTE_KEYS = new Set(['KeyM']);
const NUDGE_KEYS = new Set(['KeyN', 'ShiftLeft', 'ShiftRight']);

export function createInput(canvas) {
  let left = false;
  let right = false;
  let plunger = false;
  let actions = 0;
  // Which pointer is doing what, so a flip and a plunger hold can overlap.
  const pointers = new Map();

  function press(event) {
    const code = event.code;
    // Confirm is independent: Space both starts the game and charges the plunger.
    if (CONFIRM_KEYS.has(code) && !event.repeat) actions |= ACTION_CONFIRM;
    if (LEFT_KEYS.has(code)) left = true;
    else if (RIGHT_KEYS.has(code)) right = true;
    else if (PLUNGER_KEYS.has(code)) plunger = true;
    else if (PAUSE_KEYS.has(code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE_KEYS.has(code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (NUDGE_KEYS.has(code)) {
      if (!event.repeat) actions |= ACTION_NUDGE;
    } else if (!CONFIRM_KEYS.has(code)) return;
    event.preventDefault();
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat && (CONFIRM_KEYS.has(event.code) || PAUSE_KEYS.has(event.code) || MUTE_KEYS.has(event.code) || NUDGE_KEYS.has(event.code))) return;
    press(event);
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT_KEYS.has(event.code)) left = false;
    else if (RIGHT_KEYS.has(event.code)) right = false;
    else if (PLUNGER_KEYS.has(event.code)) plunger = false;
  });
  window.addEventListener('blur', () => {
    left = false;
    right = false;
    plunger = false;
    pointers.clear();
  });

  // Pointer: the lane (right strip) charges the plunger; anywhere else, the
  // half of the table under the pointer flips that side's flipper.
  function pointerRole(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 720;
    const y = ((clientY - rect.top) / rect.height) * 1280;
    if (x >= 636 && y >= 900) return 'plunger';
    return x < 360 ? 'left' : 'right';
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    const role = pointerRole(event.clientX, event.clientY);
    pointers.set(event.pointerId, role);
    if (role === 'left') left = true;
    else if (role === 'right') right = true;
    else if (role === 'plunger') plunger = true;
    actions |= ACTION_CONFIRM;
    canvas.setPointerCapture(event.pointerId);
  });
  function pointerUp(event) {
    const role = pointers.get(event.pointerId);
    pointers.delete(event.pointerId);
    if (role === 'left') left = [...pointers.values()].includes('left');
    else if (role === 'right') right = [...pointers.values()].includes('right');
    else if (role === 'plunger') plunger = [...pointers.values()].includes('plunger');
  }
  canvas.addEventListener('pointerup', pointerUp);
  canvas.addEventListener('pointercancel', pointerUp);

  return {
    leftHeld() {
      return left;
    },
    rightHeld() {
      return right;
    },
    plungerHeld() {
      return plunger;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
