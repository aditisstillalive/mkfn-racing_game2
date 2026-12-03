// Career hub: cups and events with medals, cup standings, garage with upgrades, credits and season stats.
import { COLORS, panel, text, button, countChip } from './uiKit.js';
import { CUPS, UPGRADES, EVENT_COUNT } from '../data/careerCups.js';
import { CARS, carById } from '../data/cars.js';
import { RIVALS, PLAYER_DRIVER } from '../data/drivers.js';
import { getTrack } from '../track/trackCatalog.js';
import { drawCircuitOutline } from '../render/minimap.js';
import { drawCarIcon } from '../render/carSprites.js';
import { cupStandings, cupUnlocked, nextEvent, cupNeedsRetry } from '../career/careerState.js';
import { drawBackdropGrid } from './menuScreens.js';

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const MEDAL = { 1: '#ffd166', 2: '#cfd6e6', 3: '#d29a5c' };

export function currentCup(career) {
  let lastOpen = 0;
  for (let k = 0; k < CUPS.length; k += 1) {
    if (!cupUnlocked(career, k)) continue;
    lastOpen = k;
    if (nextEvent(career, k) < CUPS[k].events.length) return k;
  }
  return lastOpen;
}

export function drawCareer(ctx, frame, hits, mouse, career, ui) {
  const { W, H } = frame;
  ctx.fillStyle = '#070b16';
  ctx.fillRect(0, 0, W, H);
  drawBackdropGrid(ctx, W, H);
  text(ctx, 'CAREER', 24, 56, '40 900 italic');
  let cx = 210;
  cx += countChip(ctx, CUPS.length, 'CUPS', cx, 22) + 10;
  cx += countChip(ctx, EVENT_COUNT, 'EVENTS', cx, 22, COLORS.gold) + 10;
  cx += countChip(ctx, RIVALS.length, 'RIVALS', cx, 22, COLORS.purple) + 10;
  countChip(ctx, UPGRADES.length, 'UPGRADE PATHS', cx, 22, COLORS.green);
  panel(ctx, W - 250, 18, 226, 50, { stroke: COLORS.gold });
  text(ctx, 'CREDITS', W - 236, 38, '11 dim');
  text(ctx, `${career.credits.toLocaleString('en-US')} CR`, W - 236, 60, '20 900 gold w200');

  const active = ui.cup ?? currentCup(career);
  CUPS.forEach((cup, k) => drawCupRow(ctx, hits, career, cup, k, 24, 86 + k * 150, 800, active === k));
  drawStandings(ctx, career, active, 840, 86, W - 864);
  drawGarage(ctx, hits, mouse, career, 840, 412, W - 864);
  const by = H - 66;
  button(ctx, hits, 'BACK', 24, by, 150, 46, 'title', { mouse });
  const k = currentCup(career);
  const n = nextEvent(career, k);
  const name = CUPS[k].name.toUpperCase();
  const label = n < CUPS[k].events.length ? `RACE ${name} · ROUND ${n + 1} ▶` : cupNeedsRetry(career, k) ? `RETRY ${name} · PODIUM UNLOCKS NEXT ▶` : 'SEASON COMPLETE';
  button(ctx, hits, label, 190, by, 400, 46, 'career-race', { mouse, active: true, size: 16 });
  text(ctx, `${plural(career.races, 'race')} · ${plural(career.wins, 'win')} · ${plural(career.podiums, 'podium')} · drift ${Math.round(career.driftTotal).toLocaleString('en-US')}`, 610, by + 30, '13 700 dim w220');
}

function drawCupRow(ctx, hits, career, cup, k, x, y, w, active) {
  const unlocked = cupUnlocked(career, k);
  const results = career.cups[k].results;
  hits.push({ x, y, w: 150, h: 140, action: `cup:${k}` });
  panel(ctx, x, y, w, 140, { fill: active ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.03)', stroke: active ? cup.color : COLORS.edge, lineWidth: active ? 2 : 1 });
  ctx.fillStyle = cup.color;
  ctx.fillRect(x, y + 12, 4, 116);
  text(ctx, cup.name.toUpperCase(), x + 16, y + 30, `16 900 ${unlocked ? cup.color : COLORS.dim} w136`);
  text(ctx, cup.cars.map((id) => carById(id).name.split(' ')[0]).join(' · '), x + 16, y + 50, '11 700 dim w136');
  text(ctx, `${results.length}/${cup.events.length} DONE`, x + 16, y + 74, '12 text');
  text(ctx, `PURSE ${cup.purse.toLocaleString('en-US')} CR`, x + 16, y + 94, '11 gold w136');
  if (!unlocked) text(ctx, 'LOCKED · PODIUM PREVIOUS CUP', x + 16, y + 122, '10 red w136');
  else {
    const place = cupStandings(career, k).findIndex((r) => r.isPlayer) + 1;
    text(ctx, results.length ? `STANDING P${place}` : 'READY', x + 16, y + 122, '12 900 green w136');
  }
  cup.events.forEach((ev, j) => {
    const ex = x + 160 + j * 158, ey = y + 10, ew = 150, eh = 120;
    const track = getTrack(ev.circuit);
    const res = results[j];
    const isNext = unlocked && j === results.length;
    panel(ctx, ex, ey, ew, eh, { fill: isNext ? 'rgba(25,227,255,0.12)' : 'rgba(0,0,0,0.25)', stroke: isNext ? COLORS.accent : COLORS.edge, radius: 8, lineWidth: isNext ? 2 : 1 });
    ctx.globalAlpha = unlocked ? 1 : 0.35;
    drawCircuitOutline(ctx, track, ex + 4, ey + 22, ew - 8, 66, { width: 2.5, pad: 8, color: res ? '#9fb0cc' : '#e8eefc' });
    ctx.globalAlpha = 1;
    text(ctx, `R${j + 1} ${track.name}`, ex + 8, ey + 16, `11 text w${Math.round(ew - 16)}`);
    text(ctx, `${ev.laps} LAPS`, ex + 8, ey + 110, '10 dim');
    if (res) {
      const color = MEDAL[res.position] || COLORS.text;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(ex + ew - 22, ey + 100, 15, 0, Math.PI * 2); ctx.fill();
      text(ctx, `P${res.position}`, ex + ew - 22, ey + 105, `12 900 center ${MEDAL[res.position] ? '#111' : '#000'}`);
    } else if (isNext) {
      text(ctx, 'NEXT ▶', ex + ew - 8, ey + 110, '11 900 right accent');
    }
  });
}

function drawStandings(ctx, career, cupIndex, x, y, w) {
  const cup = CUPS[cupIndex];
  const table = cupStandings(career, cupIndex);
  panel(ctx, x, y, w, 312, { accent: cup.color });
  text(ctx, `${cup.name.toUpperCase()} STANDINGS`, x + 14, y + 28, `14 900 w${Math.round(w - 120)}`);
  text(ctx, `AFTER ${career.cups[cupIndex].results.length} OF ${cup.events.length}`, x + w - 14, y + 28, '11 dim right');
  text(ctx, 'PTS', x + w - 14, y + 50, '10 dim right');
  text(ctx, 'WINS', x + w - 70, y + 50, '10 dim right');
  table.forEach((row, k) => {
    const ry = y + 58 + k * 31;
    if (row.isPlayer) { ctx.fillStyle = 'rgba(25,227,255,0.15)'; ctx.fillRect(x + 4, ry, w - 8, 29); }
    text(ctx, String(k + 1), x + 24, ry + 20, `14 900 center ${MEDAL[k + 1] || COLORS.text}`);
    ctx.fillStyle = row.color;
    ctx.fillRect(x + 42, ry + 6, 4, 18);
    text(ctx, row.name, x + 54, ry + 20, `14 ${row.isPlayer ? COLORS.accent : COLORS.text} w${Math.round(w - 190)}`);
    text(ctx, String(row.wins), x + w - 70, ry + 20, '14 right dim');
    text(ctx, String(row.points), x + w - 14, ry + 20, '16 900 right gold');
  });
}

function drawGarage(ctx, hits, mouse, career, x, y, w) {
  const carId = career.selectedCar;
  const car = carById(carId);
  const levels = career.upgrades[carId];
  panel(ctx, x, y, w, 270, { accent: COLORS.green });
  text(ctx, 'GARAGE', x + 14, y + 26, '14 900');
  text(ctx, `${career.owned.length}/${CARS.length} CARS OWNED`, x + w - 14, y + 26, '11 dim right');
  CARS.forEach((c, k) => {
    const cx = x + 14 + k * ((w - 28) / 6), cw = (w - 28) / 6 - 6;
    const owned = career.owned.includes(c.id);
    hits.push({ x: cx, y: y + 36, w: cw, h: 70, action: `select-car:${c.id}` });
    panel(ctx, cx, y + 36, cw, 70, { fill: c.id === carId ? 'rgba(124,255,107,0.15)' : 'rgba(0,0,0,0.25)', stroke: c.id === carId ? COLORS.green : COLORS.edge, radius: 6 });
    ctx.globalAlpha = owned ? 1 : 0.3;
    drawCarIcon(ctx, c, c.id === carId ? PLAYER_DRIVER : { color: '#8d99b3', accent: '#3a4252' }, cx + cw / 2, y + 66, 8.5 * (4.2 / Math.max(4.2, c.length)), -Math.PI / 2);
    ctx.globalAlpha = 1;
    text(ctx, owned ? c.name.split(' ')[0] : `${(c.price / 1000).toFixed(1)}k`, cx + cw / 2, y + 102, `10 center ${owned ? COLORS.text : COLORS.gold} w${Math.round(cw - 4)}`);
  });
  text(ctx, car.name.toUpperCase(), x + 14, y + 132, '15 900 w200');
  UPGRADES.forEach((u, k) => {
    const uy = y + 146 + k * 38;
    const level = levels[u.id];
    text(ctx, u.name.toUpperCase(), x + 14, uy + 20, '12 w70');
    for (let p = 0; p < 3; p += 1) {
      ctx.fillStyle = p < level ? COLORS.green : 'rgba(255,255,255,0.12)';
      ctx.beginPath(); ctx.roundRect(x + 92 + p * 26, uy + 8, 22, 14, 3); ctx.fill();
    }
    text(ctx, u.effect, x + 176, uy + 20, `10 600 dim w${Math.round(w - 300)}`);
    const cost = u.costs[level];
    button(ctx, hits, cost ? `${cost.toLocaleString('en-US')} CR` : 'MAX', x + w - 112, uy + 2, 98, 30, `upgrade:${u.id}`, { mouse, size: 12 });
  });
}
