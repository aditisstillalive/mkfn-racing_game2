// Race results: classification, lap chart, best-lap speed trace with braking bands, sectors and awards.
import { COLORS, panel, text, button, countChip } from './uiKit.js';
import { formatTime, formatGap } from '../core/mathUtils.js';
import { drawBackdropGrid } from './menuScreens.js';

export function drawResults(ctx, frame, hits, mouse, data) {
  const { W, H } = frame;
  const { classification, race, earned, careerLabel } = data;
  ctx.fillStyle = '#070b16';
  ctx.fillRect(0, 0, W, H);
  drawBackdropGrid(ctx, W, H);
  const me = classification.find((c) => c.isPlayer);
  text(ctx, me ? `P${me.position}` : 'RESULT', 24, 62, `54 900 italic ${me && me.position <= 3 ? COLORS.gold : '#fff'}`);
  text(ctx, race.track.name.toUpperCase(), 136, 40, '20 900 w250');
  text(ctx, careerLabel || 'QUICK RACE · CLASSIFICATION', 136, 62, '12 dim w250');
  let cx = 400;
  cx += countChip(ctx, classification.length, 'CLASSIFIED', cx, 22) + 10;
  cx += countChip(ctx, race.laps, 'LAPS', cx, 22, COLORS.gold) + 10;
  const fl = classification.find((c) => c.fastestLap);
  if (fl) countChip(ctx, formatTime(fl.bestLap), `FASTEST · ${fl.driver.code}`, cx, 22, COLORS.purple);

  const tx = 24, ty = 92, tw = 760;
  panel(ctx, tx, ty, tw, 40 + classification.length * 46, {});
  const cols = [['POS', 14], ['DRIVER', 64], ['CAR', 230], ['TIME / GAP', 360], ['BEST LAP', 490], ['+/−', 600], ['PTS', 700]];
  cols.forEach(([l, x]) => text(ctx, l, tx + x, ty + 26, '11 dim'));
  classification.forEach((c, k) => {
    const y = ty + 40 + k * 46;
    if (c.isPlayer) { ctx.fillStyle = 'rgba(25,227,255,0.15)'; ctx.fillRect(tx + 4, y, tw - 8, 42); }
    ctx.fillStyle = k === 0 ? COLORS.gold : k === 1 ? '#cfd6e6' : k === 2 ? '#d29a5c' : 'rgba(255,255,255,0.1)';
    ctx.beginPath(); ctx.roundRect(tx + 12, y + 7, 34, 28, 5); ctx.fill();
    text(ctx, String(c.position), tx + 29, y + 27, `17 900 center ${k < 3 ? '#111' : '#fff'}`);
    ctx.fillStyle = c.driver.color;
    ctx.fillRect(tx + 56, y + 8, 4, 26);
    text(ctx, c.driver.name, tx + 68, y + 21, `15 ${c.isPlayer ? COLORS.accent : COLORS.text} w150`);
    text(ctx, c.driver.code, tx + 68, y + 36, '10 dim');
    text(ctx, c.car.name, tx + 230, y + 27, '13 700 text w120');
    text(ctx, k === 0 ? formatTime(c.totalTime) : c.lapsDown ? `+${c.lapsDown} LAP${c.lapsDown > 1 ? 'S' : ''}` : formatGap(c.gap), tx + 360, y + 27, '14 mono w120');
    text(ctx, formatTime(c.bestLap), tx + 490, y + 27, `14 mono ${c.fastestLap ? COLORS.purple : COLORS.text} w100`);
    const gained = c.startPosition - c.position;
    text(ctx, gained > 0 ? `▲${gained}` : gained < 0 ? `▼${-gained}` : '—', tx + 600, y + 27, `14 900 ${gained > 0 ? COLORS.green : gained < 0 ? COLORS.red : COLORS.dim}`);
    text(ctx, `${c.points + (c.fastestLap ? 1 : 0)}`, tx + 700, y + 27, '16 900 gold');
  });

  drawLapChart(ctx, classification, race, 800, 92, W - 824, 268);
  drawSpeedTrace(ctx, race, 800, 372, W - 824, 290);

  const ay = 92 + 40 + classification.length * 46 + 12;
  const awards = [
    ['FASTEST LAP', fl ? `${fl.driver.code} ${formatTime(fl.bestLap)}` : '—', COLORS.purple],
    ['TOP SPEED', topBy(classification, 'topSpeed', (v) => `${Math.round(v * 3.6)} km/h`), COLORS.accent],
    ['MOST PLACES GAINED', topBy(classification, (c) => c.startPosition - c.position, (v) => `+${v}`), COLORS.green],
    ['YOUR DRIFT SCORE', me ? Math.round(me.drift).toLocaleString('en-US') : '—', '#4cc9f0'],
  ];
  awards.forEach(([l, v, color], k) => {
    const x = 24 + k * 192;
    panel(ctx, x, ay, 184, 64, { accent: color });
    text(ctx, l, x + 12, ay + 26, '10 dim w164');
    text(ctx, v, x + 12, ay + 50, `16 900 ${color} w164`);
  });
  drawLapsAndSectors(ctx, classification, 24, ay + 76, 760, Math.max(96, H - 82 - (ay + 76)));
  const by = H - 70;
  if (earned != null) text(ctx, `+${earned.toLocaleString('en-US')} CR EARNED`, 24, by + 32, '22 900 gold');
  if (earned == null) button(ctx, hits, 'RETRY', W - 420, by, 160, 48, 'retry', { mouse });
  button(ctx, hits, 'CONTINUE ▶', W - 248, by, 224, 48, 'continue', { mouse, active: true, size: 18 });
}

function drawLapsAndSectors(ctx, classification, x, y, w, h) {
  const me = classification.find((c) => c.isPlayer) || classification[0];
  panel(ctx, x, y, w, h, {});
  text(ctx, `${me.isPlayer ? 'YOUR' : me.driver.code} LAPS`, x + 14, y + 22, '11 dim');
  const best = Math.min(...me.lapTimes);
  me.lapTimes.slice(0, 6).forEach((t, k) => {
    const lx = x + 14 + k * 76;
    text(ctx, `L${k + 1}`, lx, y + 44, '11 dim');
    text(ctx, formatTime(t), lx, y + 64, `13 mono ${t === best ? COLORS.purple : COLORS.text} w72`);
    text(ctx, t === best ? 'BEST' : formatGap(t - best), lx, y + 82, `11 700 mono ${t === best ? COLORS.purple : COLORS.gold} w72`);
  });
  const sx = x + 480;
  text(ctx, 'SECTOR BESTS', sx, y + 22, '11 dim');
  for (let s = 0; s < 3; s += 1) {
    let holder = null;
    for (const c of classification) if (!holder || c.bestSectors[s] < holder.bestSectors[s]) holder = c;
    const lx = sx + s * 92;
    text(ctx, `S${s + 1}`, lx, y + 44, '11 dim');
    text(ctx, Number.isFinite(holder.bestSectors[s]) ? holder.bestSectors[s].toFixed(3) : '--', lx, y + 64, '13 mono purple w86');
    text(ctx, holder.driver.code, lx, y + 82, `11 ${holder.isPlayer ? COLORS.accent : COLORS.text}`);
  }
}

function topBy(list, key, fmt) {
  const get = typeof key === 'function' ? key : (c) => c[key];
  const best = [...list].sort((a, b) => get(b) - get(a))[0];
  return best ? `${best.driver.code} ${fmt(get(best))}` : '—';
}

function drawLapChart(ctx, classification, race, x, y, w, h) {
  panel(ctx, x, y, w, h, {});
  text(ctx, 'LAP CHART · POSITION BY LAP', x + 14, y + 24, `12 dim w${Math.round(w - 28)}`);
  const px = x + 40, py = y + 40, pw = w - 60, ph = h - 64;
  const n = classification.length;
  const laps = race.laps;
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1;
  for (let p = 0; p < n; p += 1) {
    const yy = py + (p / (n - 1)) * ph;
    ctx.beginPath(); ctx.moveTo(px, yy); ctx.lineTo(px + pw, yy); ctx.stroke();
    text(ctx, `P${p + 1}`, px - 8, yy + 4, '10 dim right');
  }
  for (let l = 0; l <= laps; l += 1) text(ctx, l === 0 ? 'GRID' : `L${l}`, px + (l / laps) * pw, py + ph + 18, '10 dim center');
  for (const c of [...classification].reverse()) {
    const series = c.positionsByLap.slice(0, laps + 1);
    ctx.strokeStyle = c.driver.color;
    ctx.lineWidth = c.isPlayer ? 4 : 2;
    ctx.beginPath();
    series.forEach((pos, l) => {
      const xx = px + (l / laps) * pw, yy = py + ((pos - 1) / (n - 1)) * ph;
      if (l === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    });
    ctx.stroke();
    const last = series[series.length - 1];
    ctx.fillStyle = c.driver.color;
    ctx.beginPath(); ctx.arc(px + ((series.length - 1) / laps) * pw, py + ((last - 1) / (n - 1)) * ph, c.isPlayer ? 5 : 3.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawSpeedTrace(ctx, race, x, y, w, h) {
  panel(ctx, x, y, w, h, {});
  const tel = race.playerTelemetry;
  const trace = tel.best || tel.lastLap;
  const best = tel.laps.length ? Math.min(...tel.laps.map((l) => l.time)) : NaN;
  text(ctx, `YOUR BEST LAP · SPEED TRACE ${Number.isFinite(best) ? formatTime(best) : ''}`, x + 14, y + 24, `12 dim w${Math.round(w - 28)}`);
  if (!trace) return;
  const track = race.track;
  const px = x + 44, py = y + 38, pw = w - 60, ph = h - 96;
  const vmax = Math.max(40, ...trace.speed) * 1.05;
  for (const kmh of [100, 200, 300]) {
    const v = kmh / 3.6;
    if (v > vmax) continue;
    const yy = py + ph - (v / vmax) * ph;
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.beginPath(); ctx.moveTo(px, yy); ctx.lineTo(px + pw, yy); ctx.stroke();
    text(ctx, String(kmh), px - 6, yy + 4, '10 dim right');
  }
  const bandY = py + ph + 10;
  for (let i = 0; i < track.n; i += 2) {
    const xx = px + (i / track.n) * pw;
    if (trace.brake[i] > 0.2) { ctx.fillStyle = `rgba(255,77,94,${0.3 + trace.brake[i] * 0.7})`; ctx.fillRect(xx, bandY, Math.max(1, pw / track.n * 2), 10); }
    if (trace.throttle[i] > 0.2) { ctx.fillStyle = `rgba(124,255,107,${trace.throttle[i] * 0.8})`; ctx.fillRect(xx, bandY + 14, Math.max(1, pw / track.n * 2), 10); }
  }
  text(ctx, 'BRK', px - 6, bandY + 9, '9 red right');
  text(ctx, 'THR', px - 6, bandY + 23, '9 green right');
  let lastLabel = -Infinity, row = 0;
  for (const c of track.corners) {
    const xx = px + (c.apex / track.n) * pw;
    ctx.strokeStyle = c.heavyBraking ? 'rgba(255,77,94,0.35)' : 'rgba(255,255,255,0.12)';
    ctx.beginPath(); ctx.moveTo(xx, py); ctx.lineTo(xx, py + ph); ctx.stroke();
    row = xx - lastLabel < 20 ? 1 - row : 0;
    lastLabel = xx;
    text(ctx, `T${c.number}`, xx, py + ph + 40 + row * 11, '9 dim center');
  }
  const grad = ctx.createLinearGradient(0, py, 0, py + ph);
  grad.addColorStop(0, '#ff4d5e'); grad.addColorStop(0.5, '#ffd166'); grad.addColorStop(1, '#19e3ff');
  ctx.strokeStyle = grad;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  let started = false;
  for (let i = 0; i < track.n; i += 1) {
    const v = trace.speed[i];
    if (!v) continue;
    const xx = px + (i / track.n) * pw, yy = py + ph - (v / vmax) * ph;
    if (!started) { ctx.moveTo(xx, yy); started = true; } else ctx.lineTo(xx, yy);
  }
  ctx.stroke();
}
