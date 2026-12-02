// Keyboard and pointer input. Held keys give nothing here — the game is click-first —
// but one-shot presses (start, end day, pause, mute, tool picks) are queued as bit flags
// and taken once by the loop, so a press between two frames is never lost and never
// counted twice. Pointer clicks are queued as named targets with the plot they hit, so
// the loop can act on them in order.

import { CROPS, FIELD } from './config.js';
import { buyButtonRect, canButtonRect, endDayRect, inside, plotIndexAt, seedCardRect, wellRect } from './geometry.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_HELP = 8;
export const ACTION_END_DAY = 16;
export const ACTION_CYCLE_TOOL = 32;

const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const SEED_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'];

export function createInput(canvas) {
  let actions = 0;
  let clicks = [];
  let mouse = { x: -100, y: -100, inside: false };
  let seedPick = -1;
  let canPick = false;

  function logical(event) {
    const rect = canvas.getBoundingClientRect();
    // Same transform as the renderer (render.js resize): the 1280x720 field is
    // scaled by the smaller ratio and centred, leaving letterbox bars on the
    // other axis. The old code stretched the field to the whole canvas, so in
    // any non-16:9 window the click zones drifted off the drawn buttons.
    const scale = Math.min(rect.width / FIELD.width, rect.height / FIELD.height);
    const ox = (rect.width - FIELD.width * scale) / 2;
    const oy = (rect.height - FIELD.height * scale) / 2;
    return {
      x: (event.clientX - rect.left - ox) / scale,
      y: (event.clientY - rect.top - oy) / scale,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'KeyM') {
      if (!event.repeat) actions |= ACTION_MUTE;
    } else if (event.code === 'KeyH') {
      if (!event.repeat) actions |= ACTION_HELP;
    } else if (event.code === 'KeyW' || event.code === 'Digit6') {
      if (!event.repeat) canPick = true;
    } else if (event.code === 'KeyQ') {
      if (!event.repeat) actions |= ACTION_CYCLE_TOOL;
    } else if (event.code === 'Enter' || event.code === 'NumpadEnter') {
      if (!event.repeat) actions |= ACTION_END_DAY;
    } else if (SEED_KEYS.includes(event.code)) {
      if (!event.repeat) seedPick = SEED_KEYS.indexOf(event.code);
    } else {
      return;
    }
    event.preventDefault();
  });

  canvas.addEventListener('pointermove', (event) => {
    const point = logical(event);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.inside = true;
  });
  canvas.addEventListener('pointerleave', () => {
    mouse.inside = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = logical(event);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.inside = true;
    if (inside(endDayRect(), point.x, point.y)) {
      clicks.push({ type: 'endday' });
      return;
    }
    if (inside(wellRect(), point.x, point.y)) {
      if (inside(canButtonRect(), point.x, point.y)) clicks.push({ type: 'can' });
      else clicks.push({ type: 'well' });
      return;
    }
    for (let index = 0; index < CROPS.length; index += 1) {
      if (inside(buyButtonRect(index), point.x, point.y)) {
        clicks.push({ type: 'buy', index });
        return;
      }
      if (inside(seedCardRect(index), point.x, point.y)) {
        clicks.push({ type: 'seed', index });
        return;
      }
    }
    const plot = plotIndexAt(point.x, point.y);
    if (plot >= 0) {
      clicks.push({ type: 'plot', index: plot });
      return;
    }
    clicks.push({ type: 'confirm' });
  });

  return {
    mouse,
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** Queued pointer clicks since the last call, in order. */
    takeClicks() {
      const taken = clicks;
      clicks = [];
      return taken;
    },
    /** A seed hotkey (0..4) pressed since the last call, or -1. */
    takeSeedPick() {
      const taken = seedPick;
      seedPick = -1;
      return taken;
    },
    /** Whether the can hotkey was pressed since the last call. */
    takeCanPick() {
      const taken = canPick;
      canPick = false;
      return taken;
    },
  };
}
