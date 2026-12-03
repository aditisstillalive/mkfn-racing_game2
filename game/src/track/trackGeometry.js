// Track geometry: Catmull-Rom centre line resampled every 2 m, normals, curvature, corners, traps, lookups.
import { THEMES } from '../data/themes.js';
import { wrapAngle } from '../core/mathUtils.js';

export const SAMPLE_STEP = 2;
const GRID_CELL = 25;
const CORNER_CURVATURE = 1 / 140;
const KERB_CURVATURE = 1 / 220;
const START_SHIFT = 140;

function catmullRomLoop(points, perSegment = 48) {
  const out = [];
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    const p0 = points[(i - 1 + n) % n], p1 = points[i], p2 = points[(i + 1) % n], p3 = points[(i + 2) % n];
    const knot = (a, b) => Math.max(1e-3, Math.hypot(b[0] - a[0], b[1] - a[1]) ** 0.5);
    const t0 = 0, t1 = t0 + knot(p0, p1), t2 = t1 + knot(p1, p2), t3 = t2 + knot(p2, p3);
    for (let j = 0; j < perSegment; j += 1) {
      const t = t1 + ((t2 - t1) * j) / perSegment;
      const lerpP = (a, b, ta, tb) => {
        const u = (t - ta) / (tb - ta);
        return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
      };
      const a1 = lerpP(p0, p1, t0, t1), a2 = lerpP(p1, p2, t1, t2), a3 = lerpP(p2, p3, t2, t3);
      const b1 = lerpP(a1, a2, t0, t2), b2 = lerpP(a2, a3, t1, t3);
      out.push(lerpP(b1, b2, t1, t2));
    }
  }
  return out;
}

function resampleLoop(poly, step) {
  const pts = [...poly, poly[0]];
  const cum = [0];
  for (let i = 1; i < pts.length; i += 1) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = cum[cum.length - 1];
  const count = Math.round(total / step);
  const out = [];
  let seg = 0;
  for (let k = 0; k < count; k += 1) {
    const d = (k * total) / count;
    while (cum[seg + 1] < d) seg += 1;
    const u = (d - cum[seg]) / (cum[seg + 1] - cum[seg] || 1);
    out.push([pts[seg][0] + (pts[seg + 1][0] - pts[seg][0]) * u, pts[seg][1] + (pts[seg + 1][1] - pts[seg][1]) * u]);
  }
  return { out, total };
}

function findCorners(curv, n) {
  const corners = [];
  let i = 0;
  let base = 0;
  while (Math.abs(curv[base]) > CORNER_CURVATURE * 0.5 && base < n - 1) base += 1;
  while (i < n) {
    const idx = (base + i) % n;
    if (Math.abs(curv[idx]) > CORNER_CURVATURE) {
      const dir = Math.sign(curv[idx]);
      let j = i;
      let apex = idx, peak = 0;
      while (j < n && Math.abs(curv[(base + j) % n]) > CORNER_CURVATURE * 0.6 && Math.sign(curv[(base + j) % n]) === dir) {
        const k = (base + j) % n;
        if (Math.abs(curv[k]) > peak) { peak = Math.abs(curv[k]); apex = k; }
        j += 1;
      }
      const prev = corners[corners.length - 1];
      if (prev && prev.dir === dir && i - prev.endOffset < 12) {
        prev.endOffset = j; prev.exit = (base + j) % n;
        if (peak > prev.peak) { prev.peak = peak; prev.apex = apex; }
      } else {
        corners.push({ dir, entry: idx, apex, exit: (base + j) % n, peak, endOffset: j });
      }
      i = j;
    } else i += 1;
  }
  const kept = corners.filter((c) => c.peak > CORNER_CURVATURE * 1.25);
  kept.sort((a, b) => a.entry - b.entry);
  return kept.map((c, k) => ({ number: k + 1, dir: c.dir, entry: c.entry, apex: c.apex, exit: c.exit, radius: 1 / c.peak }));
}

export function buildTrack(circuit) {
  const theme = THEMES[circuit.theme];
  const dense = catmullRomLoop(circuit.points);
  const { out: raw, total } = resampleLoop(dense, SAMPLE_STEP);
  const shift = Math.round(START_SHIFT / SAMPLE_STEP) % raw.length;
  const pts = raw.slice(shift).concat(raw.slice(0, shift));
  const n = pts.length;
  const ds = total / n;
  const x = new Float64Array(n), y = new Float64Array(n), tx = new Float64Array(n), ty = new Float64Array(n);
  const nx = new Float64Array(n), ny = new Float64Array(n), heading = new Float64Array(n), curv = new Float64Array(n);
  for (let i = 0; i < n; i += 1) { x[i] = pts[i][0]; y[i] = pts[i][1]; }
  for (let i = 0; i < n; i += 1) {
    const a = (i - 1 + n) % n, b = (i + 1) % n;
    const dx = x[b] - x[a], dy = y[b] - y[a], len = Math.hypot(dx, dy) || 1;
    tx[i] = dx / len; ty[i] = dy / len; nx[i] = -ty[i]; ny[i] = tx[i];
    heading[i] = Math.atan2(ty[i], tx[i]);
  }
  const rawCurv = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const a = (i - 3 + n) % n, b = (i + 3) % n;
    rawCurv[i] = wrapAngle(heading[b] - heading[a]) / (6 * ds);
  }
  for (let i = 0; i < n; i += 1) {
    let sum = 0;
    for (let k = -3; k <= 3; k += 1) sum += rawCurv[(i + k + n) % n];
    curv[i] = sum / 7;
  }
  const kerb = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) {
    let hot = false;
    for (let k = -8; k <= 8 && !hot; k += 4) hot = Math.abs(curv[(i + k + n) % n]) > KERB_CURVATURE;
    kerb[i] = hot ? 1 : 0;
  }
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i += 1) {
    minX = Math.min(minX, x[i]); maxX = Math.max(maxX, x[i]); minY = Math.min(minY, y[i]); maxY = Math.max(maxY, y[i]);
  }
  const grid = new Map();
  for (let i = 0; i < n; i += 1) {
    const key = `${Math.floor(x[i] / GRID_CELL)},${Math.floor(y[i] / GRID_CELL)}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(i);
  }
  const track = {
    circuit, theme, id: circuit.id, name: circuit.name, width: circuit.width, runoff: circuit.runoff,
    n, ds, length: total, x, y, tx, ty, nx, ny, heading, curv, kerb, grid,
    bounds: { minX, minY, maxX, maxY },
    sectors: [Math.floor(n / 3), Math.floor((2 * n) / 3)],
  };
  track.corners = findCorners(curv, n);
  return track;
}

export function markRunoffTraps(track) {
  const side = new Int8Array(track.n);
  for (const c of track.corners) {
    const from = c.entry - Math.round(20 / track.ds);
    let to = c.exit + Math.round(45 / track.ds);
    if (to < from) to += track.n;
    for (let k = from; k <= to; k += 1) side[(k + track.n) % track.n] = -c.dir;
  }
  track.trapSide = side;
  return side;
}

export function nearestSampleGlobal(track, px, py, reach = 2) {
  const cx = Math.floor(px / GRID_CELL), cy = Math.floor(py / GRID_CELL);
  let best = -1, bestD = Infinity;
  for (let gx = cx - reach; gx <= cx + reach; gx += 1) {
    for (let gy = cy - reach; gy <= cy + reach; gy += 1) {
      const list = track.grid.get(`${gx},${gy}`);
      if (!list) continue;
      for (const i of list) {
        const d = (track.x[i] - px) ** 2 + (track.y[i] - py) ** 2;
        if (d < bestD) { bestD = d; best = i; }
      }
    }
  }
  return best;
}

export function nearestSample(track, px, py, hint) {
  if (hint == null || hint < 0) {
    const g = nearestSampleGlobal(track, px, py, 3);
    return g < 0 ? 0 : g;
  }
  const n = track.n;
  let best = hint, bestD = (track.x[hint] - px) ** 2 + (track.y[hint] - py) ** 2;
  for (let step = 0; step < 40; step += 1) {
    const a = (best + 1) % n, b = (best - 1 + n) % n;
    const da = (track.x[a] - px) ** 2 + (track.y[a] - py) ** 2;
    const db = (track.x[b] - px) ** 2 + (track.y[b] - py) ** 2;
    if (da < bestD) { best = a; bestD = da; } else if (db < bestD) { best = b; bestD = db; } else break;
  }
  if (bestD > (track.width + track.runoff + 12) ** 2) {
    const g = nearestSampleGlobal(track, px, py, 3);
    if (g >= 0) return g;
  }
  return best;
}

export function lateralOffset(track, i, px, py) {
  return (px - track.x[i]) * track.nx[i] + (py - track.y[i]) * track.ny[i];
}

export function progressAt(track, i, px, py) {
  const along = (px - track.x[i]) * track.tx[i] + (py - track.y[i]) * track.ty[i];
  let s = i * track.ds + along;
  if (s < 0) s += track.length;
  if (s >= track.length) s -= track.length;
  return s;
}

export function distanceToCentre(track, px, py) {
  const i = nearestSampleGlobal(track, px, py, 3);
  if (i < 0) return Infinity;
  return Math.hypot(track.x[i] - px, track.y[i] - py);
}
