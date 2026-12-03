// Racing line (minimum-curvature relaxation) and per-car speed profiles that set the braking points.
import { SURFACE_GRIP } from '../physics/surfaceGrip.js';

const GRAVITY = 9.81;
const CAR_MARGIN = 2.3;

export function computeRacingLine(track) {
  const { n, x, y, nx, ny } = track;
  const limit = track.width / 2 - CAR_MARGIN;
  const offset = new Float64Array(n);
  const passes = [[6, 160], [3, 120], [1, 40]];
  for (const [k, iterations] of passes) {
    for (let it = 0; it < iterations; it += 1) {
      for (let i = 0; i < n; i += 1) {
        const a = (i - k + n) % n, b = (i + k) % n;
        const mx = (x[a] + nx[a] * offset[a] + x[b] + nx[b] * offset[b]) / 2;
        const my = (y[a] + ny[a] * offset[a] + y[b] + ny[b] * offset[b]) / 2;
        const target = (mx - x[i]) * nx[i] + (my - y[i]) * ny[i];
        const next = offset[i] + (target - offset[i]) * 0.55;
        offset[i] = next > limit ? limit : next < -limit ? -limit : next;
      }
    }
  }
  const lx = new Float64Array(n), ly = new Float64Array(n), lineCurv = new Float64Array(n);
  for (let i = 0; i < n; i += 1) { lx[i] = x[i] + nx[i] * offset[i]; ly[i] = y[i] + ny[i] * offset[i]; }
  for (let i = 0; i < n; i += 1) {
    const a = (i - 4 + n) % n, b = (i + 4) % n;
    const ax = lx[a], ay = ly[a], bx = lx[i], by = ly[i], cx = lx[b], cy = ly[b];
    const cross = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    const ab = Math.hypot(bx - ax, by - ay), bc = Math.hypot(cx - bx, cy - by), ca = Math.hypot(ax - cx, ay - cy);
    lineCurv[i] = (2 * cross) / (ab * bc * ca || 1);
  }
  track.line = { offset, x: lx, y: ly, curv: lineCurv };
  return track.line;
}

export function computeSpeedProfile(track, car) {
  const { n, ds } = track;
  const curv = track.line.curv;
  const surface = SURFACE_GRIP[track.theme.surface];
  const mu = car.grip * (1 - (1 - surface) * (1 - car.looseSkill)) * 0.94;
  const v = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const k = Math.abs(curv[i]);
    const denom = k - mu * GRAVITY * car.downforce;
    const vc = denom <= 0 ? car.topSpeed : Math.sqrt((mu * GRAVITY) / denom);
    v[i] = Math.min(car.topSpeed, vc);
  }
  const brake = Math.min(car.brake, mu * GRAVITY * 1.25) * 0.82;
  for (let pass = 0; pass < 2; pass += 1) {
    for (let j = n - 1; j >= 0; j -= 1) {
      const next = v[(j + 1) % n];
      const cap = Math.sqrt(next * next + 2 * brake * ds);
      if (v[j] > cap) v[j] = cap;
    }
  }
  const reach = new Float64Array(v);
  for (let pass = 0; pass < 2; pass += 1) {
    for (let j = 0; j < n; j += 1) {
      const prev = reach[(j - 1 + n) % n];
      const accel = Math.min(mu * GRAVITY, car.powerToWeight / Math.max(prev, 6)) * (1 - (prev / car.topSpeed) ** 2);
      const cap = Math.sqrt(prev * prev + 2 * Math.max(0.3, accel) * ds);
      if (reach[j] > cap) reach[j] = cap;
    }
  }
  let lapTime = 0;
  for (let j = 0; j < n; j += 1) lapTime += ds / Math.max(1, reach[j]);
  return { brakeLimited: v, achievable: reach, lapTime };
}

export function placeBrakeBoards(track, profile, topSpeed) {
  const boards = [];
  for (const corner of track.corners) {
    const vMin = profile.achievable[corner.apex];
    if (vMin > topSpeed * 0.72) continue;
    corner.heavyBraking = true;
    const outside = -corner.dir;
    for (const metres of [150, 100, 50]) {
      const i = (corner.entry - Math.round(metres / track.ds) + track.n) % track.n;
      boards.push({ index: i, metres, side: outside, corner: corner.number });
    }
  }
  track.brakeBoards = boards;
  return boards;
}
