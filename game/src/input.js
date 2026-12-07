// Keyboard + mouse input. The game is played with keyboard and mouse: move with
// WASD or arrows, Space to shoot (or tackle when defending), X or click to pass,
// Shift to sprint, Tab to switch the controlled player. Actions are edge-triggered:
// takeActions returns each press once.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_TACTICS = 4;

export function createInput(canvas) {
  const keys = new Set();
  let mouseX = 0;
  let mouseY = 0;
  let mousePass = false;
  let actions = 0;

  function key(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = key(e);
    if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'tab'].includes(k)) e.preventDefault();
    if (e.repeat) return;
    keys.add(k);
    if (k === ' ' || k === 'enter') actions |= ACTION_CONFIRM;
    if (k === 'p' || k === 'escape') actions |= ACTION_PAUSE;
    if (k === 't') actions |= ACTION_TACTICS;
  });
  window.addEventListener('keyup', (e) => keys.delete(key(e)));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouseX = ((e.clientX - r.left) / r.width) * 768;
    mouseY = ((e.clientY - r.top) / r.height) * 480;
  });
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) mousePass = true;
  });

  /** The movement vector (-1..1 each axis) and whether sprint is held. */
  function direction() {
    let dx = 0;
    let dy = 0;
    if (keys.has('a') || keys.has('arrowleft')) dx -= 1;
    if (keys.has('d') || keys.has('arrowright')) dx += 1;
    if (keys.has('w') || keys.has('arrowup')) dy -= 1;
    if (keys.has('s') || keys.has('arrowdown')) dy += 1;
    const len = Math.hypot(dx, dy);
    if (len > 1) {
      dx /= len;
      dy /= len;
    }
    return { dx, dy, sprint: keys.has('shift') };
  }

  /** The one-frame actions for the controlled player. */
  function takePlayerActions() {
    const out = {
      pass: keys.has('x') || mousePass,
      shoot: keys.has(' '),
      tackle: keys.has(' '),
      switch: keys.has('tab'),
    };
    // consume the edge-triggered ones so a held key does not repeat them
    keys.delete('x');
    keys.delete(' ');
    keys.delete('tab');
    mousePass = false;
    return out;
  }

  function takeActions() {
    const a = actions;
    actions = 0;
    return a;
  }

  return { direction, takePlayerActions, takeActions, mouse: () => ({ x: mouseX, y: mouseY }) };
}
