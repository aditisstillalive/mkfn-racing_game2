// Circuit map: real outline, sectors, numbered corners, start line and car dots (menus reuse it).
import { COLORS, text } from '../ui/uiKit.js';

const SECTOR_COLORS = ['#19e3ff', '#ffd166', '#c77dff'];

export function mapTransform(track, x, y, w, h, pad = 14) {
  const b = track.bounds;
  const tw = b.maxX - b.minX, th = b.maxY - b.minY;
  const scale = Math.min((w - pad * 2) / tw, (h - pad * 2) / th);
  const ox = x + (w - tw * scale) / 2 - b.minX * scale;
  const oy = y + (h - th * scale) / 2 - b.minY * scale;
  return { scale, map: (px, py) => [ox + px * scale, oy + py * scale] };
}

export function drawCircuitOutline(ctx, track, x, y, w, h, opts = {}) {
  const t = mapTransform(track, x, y, w, h, opts.pad ?? 14);
  const trace = (from, to) => {
    ctx.beginPath();
    for (let k = from; k <= to; k += 2) {
      const i = k % track.n;
      const [px, py] = t.map(track.x[i], track.y[i]);
      if (k === from) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
  };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  trace(0, track.n);
  ctx.strokeStyle = 'rgba(0,0,0,0.55)';
  ctx.lineWidth = (opts.width || 5) + 4;
  ctx.stroke();
  if (opts.sectors) {
    const bounds = [0, track.sectors[0], track.sectors[1], track.n];
    for (let s = 0; s < 3; s += 1) {
      trace(bounds[s], bounds[s + 1]);
      ctx.strokeStyle = SECTOR_COLORS[s];
      ctx.lineWidth = opts.width || 5;
      ctx.stroke();
    }
  } else {
    trace(0, track.n);
    ctx.strokeStyle = opts.color || '#e8eefc';
    ctx.lineWidth = opts.width || 5;
    ctx.stroke();
  }
  const [sx, sy] = t.map(track.x[0], track.y[0]);
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(track.heading[0]);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(-1.5, -(opts.width || 5) - 3, 3, (opts.width || 5) * 2 + 6);
  ctx.restore();
  if (opts.corners) placeCornerLabels(ctx, track, t, x, y, w, h);
  return t;
}

function placeCornerLabels(ctx, track, t, x, y, w, h) {
  const r = 7.5;
  const placed = [];
  const trackPts = [];
  for (let i = 0; i < track.n; i += 6) trackPts.push(t.map(track.x[i], track.y[i]));
  const clear = (cx, cy) => cx > x + r && cx < x + w - r && cy > y + r && cy < y + h - r
    && placed.every(([px, py]) => Math.hypot(px - cx, py - cy) > r * 2 + 1)
    && trackPts.every(([px, py]) => Math.hypot(px - cx, py - cy) > r + 2);
  for (const c of track.corners) {
    const i = c.apex;
    let spot = null;
    for (const px of [14, 20, 27, -14, -20]) {
      const off = (-c.dir * px) / t.scale;
      const [cx, cy] = t.map(track.x[i] + track.nx[i] * off, track.y[i] + track.ny[i] * off);
      if (clear(cx, cy)) { spot = [cx, cy]; break; }
    }
    if (!spot) continue;
    placed.push(spot);
    const [cx, cy] = spot;
    ctx.fillStyle = c.heavyBraking ? 'rgba(255,77,94,0.92)' : 'rgba(30,40,60,0.92)';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    text(ctx, String(c.number), cx, cy + 0.5, '9 center middle #fff');
  }
}

export function drawMinimap(ctx, race, x, y, w, h) {
  const track = race.track;
  const t = drawCircuitOutline(ctx, track, x, y, w, h, { sectors: true, corners: true, width: 4, pad: 22 });
  for (const r of race.field) {
    if (r.isPlayer) continue;
    const [px, py] = t.map(r.car.x, r.car.y);
    ctx.fillStyle = r.driver.color;
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(px, py, 4.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  if (race.player) {
    const [px, py] = t.map(race.player.car.x, race.player.car.y);
    ctx.strokeStyle = COLORS.accent;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(px, py, 8.5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(px, py, 4.8, 0, Math.PI * 2); ctx.fill();
  }
}
