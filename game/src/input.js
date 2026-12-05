// input.js — keyboard and mouse, one job: turn presses into intent.

export function createInput() {
  return {
    up: false, down: false, left: false, right: false,
    click: null, // {x, y} in screen space, consumed by main
    keys: new Set(),
  };
}

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function bindInput(input, canvas, onKey) {
  window.addEventListener('keydown', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) { input[dir] = true; e.preventDefault(); }
    if (!e.repeat) { input.keys.add(e.code); if (onKey) onKey(e.code); }
  });
  window.addEventListener('keyup', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) input[dir] = false;
    input.keys.delete(e.code);
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.click = { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}

export function consumeClick(input) {
  const c = input.click;
  input.click = null;
  return c;
}
