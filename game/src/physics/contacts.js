// Contacts: barrier scrapes and hits, car-to-car impulses, and slipstream detection.
import { clamp } from '../core/mathUtils.js';
import { lateralOffset } from '../track/trackGeometry.js';

const RESTITUTION_WALL = 0.25;
const RESTITUTION_CAR = 0.3;

export function resolveBarrier(car, track, sparks) {
  const i = car.index;
  const lat = lateralOffset(track, i, car.x, car.y);
  const limit = track.width / 2 + track.runoff - car.spec.width * 0.6;
  car.scrape = Math.max(0, car.scrape - 0.05);
  if (Math.abs(lat) <= limit) return;
  const side = Math.sign(lat);
  const nx = track.nx[i] * side, ny = track.ny[i] * side;
  car.x -= nx * (Math.abs(lat) - limit);
  car.y -= ny * (Math.abs(lat) - limit);
  const vn = car.vx * nx + car.vy * ny;
  if (vn > 0) {
    car.vx -= (1 + RESTITUTION_WALL) * vn * nx;
    car.vy -= (1 + RESTITUTION_WALL) * vn * ny;
    const keep = clamp(1 - 0.02 - vn * 0.03, 0.55, 0.985);
    car.vx *= keep;
    car.vy *= keep;
    car.yawRate *= 0.6;
    car.yawRate += -side * clamp(vn * 0.04, 0, 0.8) * Math.sign(car.forwardSpeed || 1);
    car.impact = Math.max(car.impact, vn);
  }
  if (car.speed > 4) {
    car.scrape = Math.min(1, 0.4 + car.speed / 60);
    if (sparks) sparks.push({ x: car.x + nx * car.spec.width * 0.5, y: car.y + ny * car.spec.width * 0.5, vx: car.vx, vy: car.vy, power: car.scrape });
  }
}

function circles(car) {
  const off = car.spec.length * 0.27;
  const c = Math.cos(car.heading), s = Math.sin(car.heading);
  return [[car.x + c * off, car.y + s * off], [car.x - c * off, car.y - s * off]];
}

export function resolveCarContacts(cars, sparks) {
  for (let i = 0; i < cars.length; i += 1) {
    for (let j = i + 1; j < cars.length; j += 1) {
      const A = cars[i], B = cars[j];
      if (Math.abs(A.x - B.x) > 8 || Math.abs(A.y - B.y) > 8) continue;
      const ra = A.spec.width * 0.52, rb = B.spec.width * 0.52;
      for (const [ax, ay] of circles(A)) {
        for (const [bx, by] of circles(B)) {
          const dx = bx - ax, dy = by - ay;
          const d = Math.hypot(dx, dy);
          const overlap = ra + rb - d;
          if (overlap <= 0 || d < 1e-6) continue;
          const nx = dx / d, ny = dy / d;
          const wa = B.spec.mass / (A.spec.mass + B.spec.mass), wb = 1 - wa;
          A.x -= nx * overlap * wa; A.y -= ny * overlap * wa;
          B.x += nx * overlap * wb; B.y += ny * overlap * wb;
          const rel = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny;
          if (rel < 0) {
            const jImp = -(1 + RESTITUTION_CAR) * rel;
            A.vx -= nx * jImp * wa; A.vy -= ny * jImp * wa;
            B.vx += nx * jImp * wb; B.vy += ny * jImp * wb;
            const px = (ax + bx) / 2, py = (ay + by) / 2;
            A.yawRate += ((px - A.x) * -ny - (py - A.y) * -nx) * jImp * wa * 0.035;
            B.yawRate += ((px - B.x) * ny - (py - B.y) * nx) * jImp * wb * 0.035;
            A.impact = Math.max(A.impact, -rel);
            B.impact = Math.max(B.impact, -rel);
            if (sparks && -rel > 2) sparks.push({ x: (ax + bx) / 2, y: (ay + by) / 2, vx: (A.vx + B.vx) / 2, vy: (A.vy + B.vy) / 2, power: clamp(-rel / 10, 0.3, 1) });
          }
        }
      }
    }
  }
}

export function updateSlipstream(cars) {
  for (const car of cars) {
    let best = 0;
    if (car.speed > 25) {
      const c = Math.cos(car.heading), s = Math.sin(car.heading);
      for (const other of cars) {
        if (other === car || other.speed < 20) continue;
        const dx = other.x - car.x, dy = other.y - car.y;
        const ahead = dx * c + dy * s;
        const side = Math.abs(-dx * s + dy * c);
        if (ahead > 4 && ahead < 32 && side < 2.6) best = Math.max(best, 1 - ahead / 32);
      }
    }
    car.draft += (best - car.draft) * 0.1;
  }
}
