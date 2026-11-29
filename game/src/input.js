// Keyboard and mouse input. Held keys give a steering direction; one-shot presses
// (swing, eat, craft, pause) are queued as flags and taken once by the loop, so a
// press between two frames is never lost and never counted twice.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_EAT = 4;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const EAT = new Set(['KeyQ']);
const SWING = new Set(['KeyE', 'KeyJ']);
const CRAFT_KEYS = { Digit1: 'torch', Digit2: 'campfire', Digit3: 'spear', Digit4: 'roast' };

export function createInput(canvas) {
  const keys = { left: false, right: false, up: false, down: false };
  let actions = 0;
  let swing = false;
  // A tap (a click, or a quick Space) is down and up again inside one frame, so the
  // held flag alone would miss it: queue one swing per press and let the loop take it.
  let swingQueued = false;
  let craft = null;
  const mouse = { x: 0, y: 0, inside: false };

  function queueSwing() {
    swing = true;
    swingQueued = true;
  }

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) keys.left = true;
    else if (RIGHT.has(event.code)) keys.right = true;
    else if (UP.has(event.code)) keys.up = true;
    else if (DOWN.has(event.code)) keys.down = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
      queueSwing();
    } else if (SWING.has(event.code)) {
      if (!event.repeat) queueSwing();
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (EAT.has(event.code)) {
      if (!event.repeat) actions |= ACTION_EAT;
    } else if (CRAFT_KEYS[event.code]) {
      if (!event.repeat) craft = CRAFT_KEYS[event.code];
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) keys.left = false;
    else if (RIGHT.has(event.code)) keys.right = false;
    else if (UP.has(event.code)) keys.up = false;
    else if (DOWN.has(event.code)) keys.down = false;
    else if (CONFIRM.has(event.code) || SWING.has(event.code)) swing = false;
  });
  window.addEventListener('blur', () => {
    keys.left = keys.right = keys.up = keys.down = false;
    swing = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.inside = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
    mouse.inside = true;
    queueSwing();
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointerup', () => {
    swing = false;
  });

  return {
    mouse,
    /** Steering direction, -1..1 on each axis. */
    direction() {
      return {
        x: (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
        y: (keys.down ? 1 : 0) - (keys.up ? 1 : 0),
      };
    },
    /** Is the swing button held right now (Space, E, or mouse)? */
    swinging() {
      return swing;
    },
    /** One queued swing from a tap, taken once; a held button keeps swinging anyway. */
    takeSwing() {
      const taken = swingQueued;
      swingQueued = false;
      return taken;
    },
    /** The craft key pressed since the last call, or null. */
    takeCraft() {
      const taken = craft;
      craft = null;
      return taken;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
