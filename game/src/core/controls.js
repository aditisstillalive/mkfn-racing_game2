// Keyboard and mouse input: arrows/WASD drive, Space handbrake, mouse and Enter for menus.

const held = new Set();
const pressed = [];
export const mouse = { x: -1, y: -1, clicks: [] };

export function installControls(canvas, toUi) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!held.has(e.code)) pressed.push(e.code);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousemove', (e) => {
    const p = toUi(e.clientX, e.clientY);
    mouse.x = p.x; mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toUi(e.clientX, e.clientY);
    mouse.clicks.push(p);
  });
}

export function isHeld(...codes) {
  return codes.some((c) => held.has(c));
}

export function takePressed() {
  return pressed.splice(0, pressed.length);
}

export function takeClicks() {
  return mouse.clicks.splice(0, mouse.clicks.length);
}

export function drivingInput() {
  const left = isHeld('ArrowLeft', 'KeyA'), right = isHeld('ArrowRight', 'KeyD');
  return {
    steer: (right ? 1 : 0) - (left ? 1 : 0),
    throttle: isHeld('ArrowUp', 'KeyW') ? 1 : isHeld('ShiftLeft', 'ShiftRight') ? 0.75 : 0,
    brake: isHeld('ArrowDown', 'KeyS') ? 1 : 0,
    handbrake: isHeld('Space'),
  };
}
