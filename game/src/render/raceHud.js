// Race HUD kept to the screen edges: position, laps, timing tower, map, sectors, tacho, tyres, start lights.
import { COLORS, panel, text, bar, dot, beginUI, uiFrame } from '../ui/uiKit.js';
import { formatTime, formatGap, clamp } from '../core/mathUtils.js';
import { drawMinimap } from './minimap.js';
import { timeGap, liveDelta } from '../race/raceSession.js';

const fin = Number.isFinite;

function box(ctx, color, x, y, w, h) {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

export function drawRaceHud(ctx, view, race, opts = {}) {
  const frame = uiFrame(view);
  beginUI(ctx, view, frame);
  const { W, H } = frame;
  const player = race.player;
  if (!player) return;
  drawPositionBlock(ctx, race, player);
  drawTimingTower(ctx, race, 16, 150);
  panel(ctx, W - 316, 16, 300, 226);
  text(ctx, race.track.name.toUpperCase(), W - 302, 40, '13 w190');
  text(ctx, `${(race.track.length / 1000).toFixed(2)} KM · ${race.track.corners.length} TURNS`, W - 30, 40, '11 700 dim right w100');
  drawMinimap(ctx, race, W - 312, 46, 292, 192);
  drawLapPanel(ctx, race, player, W - 316, 252);
  drawTacho(ctx, player.car, W - 356, H - 226);
  drawCarStatus(ctx, race, player, 16, H - 150);
  drawStartLights(ctx, race, W);
  drawMessages(ctx, race, W);
  if (opts.paused) {
    box(ctx, 'rgba(0,0,0,0.55)', 0, 0, W, H);
    text(ctx, 'PAUSED', W / 2, H / 2 - 20, '54 900 center');
    text(ctx, 'ESC resume · R restart · Q quit to menu', W / 2, H / 2 + 24, '18 700 center dim');
  }
}

function drawPositionBlock(ctx, race, player) {
  const lap = Math.min(race.laps, Math.max(1, player.lapTimes.length + 1));
  const L = race.track.length;
  const pct = clamp((((player.dist % L) + L) % L) / L, 0, 1);
  panel(ctx, 16, 16, 300, 122, { accent: COLORS.accent });
  text(ctx, 'POS', 32, 44, '13 dim');
  text(ctx, String(player.position), 30, 106, '72 900 white');
  text(ctx, `/${race.field.length}`, 30 + (player.position >= 10 ? 84 : 44), 106, '30 dim');
  text(ctx, 'LAP', 150, 44, '13 dim');
  text(ctx, `${lap}`, 148, 92, '46 900 gold');
  text(ctx, `/${race.laps}`, 148 + (lap >= 10 ? 56 : 30), 92, '24 dim');
  text(ctx, formatTime(race.raceTime), 150, 122, '17 700 mono w150');
  bar(ctx, 236, 64, 64, 8, pct, COLORS.gold);
  text(ctx, `${Math.round(pct * 100)}%`, 300, 92, '13 dim right');
}

function gapLabel(race, leader, r, k) {
  if (r.finished && k === 0) return 'WINNER';
  if (k === 0) return 'LEADER';
  if (r.finished && leader.finished) return formatGap(r.finishTime - leader.finishTime);
  const lapsDown = Math.floor((leader.dist - r.dist) / race.track.length);
  const g = timeGap(race, leader, r);
  return lapsDown >= 1 ? `+${lapsDown} LAP` : fin(g) ? formatGap(g) : '—';
}

function drawTimingTower(ctx, race, x, y) {
  const order = race.order || race.field;
  panel(ctx, x, y, 250, 34 + order.length * 30);
  text(ctx, 'LIVE TIMING', x + 14, y + 22, '12 dim');
  text(ctx, 'GAP', x + 236, y + 22, '12 dim right');
  order.forEach((r, k) => {
    const ry = y + 32 + k * 30;
    if (r.isPlayer) box(ctx, 'rgba(25,227,255,0.18)', x + 4, ry, 242, 28);
    box(ctx, k === 0 ? COLORS.gold : 'rgba(255,255,255,0.12)', x + 10, ry + 4, 24, 20);
    text(ctx, String(k + 1), x + 22, ry + 20, `14 900 center ${k === 0 ? 'ink' : 'white'}`);
    box(ctx, r.driver.color, x + 40, ry + 4, 4, 20);
    text(ctx, r.driver.code, x + 52, ry + 20, `15 ${r.isPlayer ? 'accent' : 'text'}`);
    text(ctx, r.car.spec.name.split(' ')[0].toUpperCase(), x + 100, ry + 20, '10 700 dim w58');
    text(ctx, gapLabel(race, order[0], r, k), x + 236, ry + 20, `13 700 mono right ${r.finished ? 'green' : 'text'} w78`);
  });
}

function sectorColor(t, best, overall) {
  if (!fin(t)) return COLORS.dim;
  return t <= overall + 1e-6 ? COLORS.purple : t <= best + 1e-6 ? COLORS.green : COLORS.gold;
}

function drawLapPanel(ctx, race, player, x, y) {
  const delta = liveDelta(race);
  panel(ctx, x, y, 300, 120);
  text(ctx, 'CURRENT', x + 14, y + 22, '11 dim');
  text(ctx, formatTime(race.phase === 'lights' ? 0 : race.raceTime - player.lapStartTime), x + 14, y + 46, '22 mono w140');
  text(ctx, 'DELTA', x + 170, y + 22, '11 dim');
  text(ctx, fin(delta) ? formatGap(delta) : '—', x + 170, y + 46, `22 mono ${!fin(delta) ? 'dim' : delta <= 0 ? 'green' : 'red'} w118`);
  text(ctx, `LAST ${formatTime(player.lastLap)}`, x + 14, y + 72, '12 700 mono w136');
  text(ctx, `BEST ${formatTime(player.bestLap)}`, x + 160, y + 72, '12 700 mono purple w130');
  for (let s = 0; s < 3; s += 1) {
    const sx = x + 14 + s * 94;
    const shown = fin(player.sectorTimes[s]) ? player.sectorTimes[s] : player.lastSectors[s];
    const color = sectorColor(shown, player.bestSectors[s], Math.min(...race.field.map((r) => r.bestSectors[s])));
    box(ctx, color, sx, y + 84, 84, 4);
    text(ctx, `S${s + 1} ${fin(shown) ? shown.toFixed(2) : '--.--'}`, sx, y + 108, `13 mono ${color} w84`);
  }
}

function arc(ctx, style, cx, cy, r, from, to) {
  ctx.strokeStyle = style;
  ctx.beginPath(); ctx.arc(cx, cy, r, from, to); ctx.stroke();
}

function drawTacho(ctx, car, x, y) {
  panel(ctx, x, y, 340, 210, { accent: COLORS.red });
  const ratio = clamp(car.rpm / car.spec.redline, 0, 1.02);
  for (let k = 0; k < 12; k += 1) {
    dot(ctx, x + 32 + k * 25, y + 22, 7, ratio > 0.62 + k * 0.03 ? (k < 5 ? '#39ff88' : k < 9 ? '#ff4d5e' : '#4dc3ff') : 'rgba(255,255,255,0.08)');
  }
  const cx = x + 112, cy = y + 128, r = 70, a0 = Math.PI * 0.8, span = Math.PI * 1.4;
  ctx.lineCap = 'butt';
  ctx.lineWidth = 12;
  arc(ctx, 'rgba(255,255,255,0.1)', cx, cy, r, a0, a0 + span);
  arc(ctx, 'rgba(255,77,94,0.45)', cx, cy, r, a0 + span * 0.86, a0 + span);
  const grad = ctx.createLinearGradient(cx - r, cy, cx + r, cy);
  grad.addColorStop(0, '#19e3ff'); grad.addColorStop(0.7, '#ffd166'); grad.addColorStop(1, '#ff4d5e');
  arc(ctx, grad, cx, cy, r, a0, a0 + span * ratio);
  ctx.lineCap = 'round';
  for (let k = 0; k <= 8; k += 1) {
    const a = a0 + (span * k) / 8;
    box(ctx, COLORS.dim, cx + Math.cos(a) * (r - 18) - 1, cy + Math.sin(a) * (r - 18) - 1, 2, 2);
  }
  text(ctx, car.gear === 0 ? 'R' : String(car.gear), cx, cy + 4, `54 900 center middle ${car.shiftFlash > 0 ? 'gold' : 'white'}`);
  text(ctx, `${Math.round(car.rpm).toLocaleString('en-US')} RPM`, cx, cy + 52, '12 center dim mono');
  // The arc's outer edge is at x + 188, so the speed (capped at 120 px wide) never reaches it.
  text(ctx, String(Math.round(Math.abs(car.forwardSpeed) * 3.6)), x + 324, y + 130, '60 900 right mono white w120');
  text(ctx, 'KM/H', x + 324, y + 154, '15 right dim');
  [[car.throttle, COLORS.green, 'THR'], [car.brake, COLORS.red, 'BRK']].forEach(([value, color, label], k) => {
    bar(ctx, x + 214 + k * 46, y + 168, 40, 10, value, color);
    text(ctx, label, x + 214 + k * 46, y + 194, '10 dim');
  });
}

const tempColor = (t) => (t < 70 ? '#4dc3ff' : t < 95 ? '#39ff88' : t < 110 ? '#ffd166' : '#ff4d5e');

function drawCarStatus(ctx, race, player, x, y) {
  const car = player.car;
  panel(ctx, x, y, 330, 134);
  text(ctx, 'TYRES', x + 14, y + 22, '11 dim');
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath(); ctx.roundRect(x + 62, y + 36, 26, 66, 9); ctx.fill();
  [[0, 0], [50, 0], [0, 44], [50, 44]].forEach(([dx, dy], w) => {
    const tx = x + 42 + dx, ty = y + 32 + dy;
    ctx.fillStyle = tempColor(car.tyreTemp[w]);
    ctx.beginPath(); ctx.roundRect(tx, ty, 16, 30, 5); ctx.fill();
    text(ctx, `${Math.round(car.tyreTemp[w])}°`, w % 2 ? tx + 20 : tx - 4, ty + 20, `11 mono ${w % 2 ? '' : 'right'}`);
  });
  text(ctx, `WEAR ${Math.round(car.tyreWear * 100)}%`, x + 14, y + 126, '11 dim mono');
  const col = x + 150, onRoad = car.surface === race.track.theme.surface || car.surface === 'kerb';
  const rows = [
    ['SURFACE', car.surface.toUpperCase(), `12 900 ${onRoad ? 'green' : 'orange'} w96`],
    ['SLIPSTREAM'],
    ['DRIFT', Math.round(player.driftScore + player.driftCombo).toLocaleString('en-US'), `15 900 mono ${player.driftCombo > 0 ? 'ice' : 'text'} w90`],
    ['SLIP ANGLE', `${Math.round(Math.abs(car.driftAngle) * 57.3)}°`, `15 900 mono ${car.drifting ? 'ice' : 'text'}`],
    ['G', `${(Math.hypot(car.accelLat, car.accelLong) / 9.81).toFixed(2)} g`, '13 mono'],
  ];
  rows.forEach(([label, value, spec], k) => {
    text(ctx, label, col, y + 22 + k * 26, '11 dim');
    if (value) text(ctx, value, col + 80, y + 23 + k * 26, spec);
  });
  bar(ctx, col + 80, y + 40, 90, 9, car.draft * 1.5, '#8be9ff');
}

function drawStartLights(ctx, race, W) {
  const go = race.phase === 'racing';
  if (race.phase !== 'lights' && !(go && race.phaseTime < 1)) return;
  const x = W / 2 - 170;
  panel(ctx, x, 22, 340, 96, { fill: 'rgba(8,8,12,0.9)' });
  for (let k = 0; k < 5; k += 1) {
    const on = !go && k < race.lightsOn;
    if (on || go) dot(ctx, x + 50 + k * 60, 62, 28, go ? 'rgba(57,255,136,0.25)' : 'rgba(255,43,43,0.25)');
    dot(ctx, x + 50 + k * 60, 62, 20, go ? '#39ff88' : on ? '#ff2b2b' : '#2a1212');
  }
  text(ctx, go ? 'LIGHTS OUT' : 'HOLD SHIFT FOR LAUNCH REVS · FULL THROTTLE SPINS', W / 2, 106, '12 center dim w320');
}

function drawMessages(ctx, race, W) {
  const lightsUp = race.phase === 'lights' || (race.phase === 'racing' && race.phaseTime < 1);
  race.events.slice(-2).forEach((e, k) => {
    const t = e.age / e.ttl;
    ctx.globalAlpha = t < 0.08 ? t / 0.08 : t > 0.8 ? (1 - t) * 5 : 1;
    const y = (lightsUp ? 130 : 18) + k * 52;
    panel(ctx, W / 2 - 170, y, 340, 46, { fill: 'rgba(9,13,24,0.86)', stroke: e.color, lineWidth: 1.5 });
    text(ctx, e.text, W / 2, y + 33, `${e.big ? 30 : 24} 900 center ${e.color} italic w316`);
    ctx.globalAlpha = 1;
  });
}
