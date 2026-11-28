// Gobble Dash — keyboard, mouse and touch input. Held keys give a steering
// direction and hold a slide; one-shot presses (jump, start or restart,
// pause, mute) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const JUMP = new Set(['Space', 'ArrowUp', 'KeyW']);
const SLIDE = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const MUTE = new Set(['KeyM']);

export function createInput(target) {
  let left = false;
  let right = false;
  let slide = false;
  let jumpQueued = false;
  let actions = 0;

  function releaseAll() {
    left = false;
    right = false;
    slide = false;
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (JUMP.has(event.code)) {
      if (!event.repeat) jumpQueued = true;
    } else if (SLIDE.has(event.code)) slide = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (MUTE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (SLIDE.has(event.code)) slide = false;
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', releaseAll);
  // Tap or click jumps (and starts the game on a title screen); holding the
  // pointer low slides. The loop turns a pointer press into a jump edge.
  target.addEventListener('pointerdown', (event) => {
    const rect = target.getBoundingClientRect();
    const low = (event.clientY - rect.top) / rect.height > 0.7;
    if (low) slide = true;
    else jumpQueued = true;
  });
  target.addEventListener('pointerup', () => {
    slide = false;
  });
  target.addEventListener('pointercancel', () => {
    slide = false;
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    direction() {
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    /** True only on the frame the jump key was pressed. */
    jumpPressed() {
      const pressed = jumpQueued;
      jumpQueued = false;
      return pressed;
    },
    /** True while the slide key or the low part of the screen is held. */
    sliding() {
      return slide;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
