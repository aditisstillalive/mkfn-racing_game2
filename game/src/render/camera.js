// Chase camera: leads the car, pulls back with speed, shakes on hits and kerbs.
import { clamp, smoothing } from '../core/mathUtils.js';

export function createCamera(x = 0, y = 0, zoom = 9) {
  return { x, y, zoom, baseZoom: zoom, shake: 0, shakeX: 0, shakeY: 0, time: 0 };
}

export function followCar(cam, car, dt, opts = {}) {
  cam.time += dt;
  const lead = opts.lead ?? 0.55;
  const tx = car.x + car.vx * lead, ty = car.y + car.vy * lead;
  const k = smoothing(opts.snap ? 1000 : 5, dt);
  cam.x += (tx - cam.x) * k;
  cam.y += (ty - cam.y) * k;
  const targetZoom = cam.baseZoom * (1 - clamp(car.speed / 75, 0, 1) * 0.3);
  cam.zoom += (targetZoom - cam.zoom) * smoothing(opts.snap ? 1000 : 2, dt);
  cam.shake = Math.max(cam.shake * Math.exp(-dt * 6), car.impact * 0.03 + (car.surface === 'kerb' ? car.speed * 0.002 : 0));
  car.impact = 0;
  const s = cam.shake;
  cam.shakeX = Math.sin(cam.time * 71) * s * 6;
  cam.shakeY = Math.cos(cam.time * 53) * s * 6;
}

export function applyCamera(ctx, cam, view) {
  const z = cam.zoom * view.dpr;
  ctx.setTransform(z, 0, 0, z, (view.w / 2 + cam.shakeX) * view.dpr - cam.x * z, (view.h / 2 + cam.shakeY) * view.dpr - cam.y * z);
}

export function visibleBounds(cam, view, margin = 20) {
  const hw = view.w / 2 / cam.zoom + margin, hh = view.h / 2 / cam.zoom + margin;
  return { x0: cam.x - hw, y0: cam.y - hh, x1: cam.x + hw, y1: cam.y + hh };
}
