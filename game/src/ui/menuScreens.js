// Title over a live AI race, how-to-drive, and race setup with circuit cards and car sheets.
import { COLORS, panel, text, bar, button, countChip, stat } from './uiKit.js';
import { CIRCUITS } from '../data/circuits.js';
import { CARS, carRatings } from '../data/cars.js';
import { RIVALS, PLAYER_DRIVER, FIELD_SIZE } from '../data/drivers.js';
import { getTrack, circuitFacts, getProfile } from '../track/trackCatalog.js';
import { carById } from '../data/cars.js';
import { drawCircuitOutline } from '../render/minimap.js';
import { drawCarIcon } from '../render/carSprites.js';
import { formatTime } from '../core/mathUtils.js';

export const DIFFICULTIES = [
  { id: 'rookie', name: 'Rookie', pace: 0.94 },
  { id: 'pro', name: 'Pro', pace: 0.985 },
  { id: 'legend', name: 'Legend', pace: 1.015 },
];

export function drawTitle(ctx, frame, hits, mouse, menuIndex) {
  const { W, H } = frame;
  const g = ctx.createLinearGradient(0, 0, 620, 0);
  g.addColorStop(0, 'rgba(6,9,18,0.92)');
  g.addColorStop(1, 'rgba(6,9,18,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 760, H);
  text(ctx, 'RIBBONLINE', 64, 170, '92 900 italic #ffffff shadow w620');
  ctx.fillStyle = COLORS.accent;
  ctx.fillRect(68, 188, 420, 6);
  ctx.fillStyle = COLORS.red;
  ctx.fillRect(492, 188, 60, 6);
  text(ctx, 'TOP-DOWN GRAND PRIX', 68, 230, '22 text w560');
  text(ctx, '6 circuits · 6 car classes · 11 rivals · 4-cup career', 68, 258, '16 600 dim w560');
  const items = [['CAREER', 'career'], ['QUICK RACE', 'setup'], ['TIME TRIAL', 'trial'], ['HOW TO DRIVE', 'help']];
  items.forEach(([label, action], k) => {
    button(ctx, hits, label, 64, 300 + k * 66, 320, 52, action, { mouse, active: k === menuIndex, size: 20 });
  });
  panel(ctx, 64, H - 120, 600, 72, {});
  text(ctx, 'DRIVE  ↑ / W   BRAKE  ↓ / S   STEER  ← → / A D   HANDBRAKE  SPACE', 84, H - 88, '14 700 text w560');
  text(ctx, 'LAUNCH  hold SHIFT on the grid   PAUSE  ESC   MUTE  M', 84, H - 62, '14 700 dim w560');
}

export function drawHelp(ctx, frame, hits, mouse) {
  const { W, H } = frame;
  ctx.fillStyle = 'rgba(6,9,18,0.9)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, 'HOW TO DRIVE', 64, 100, '48 900 italic');
  const tips = [
    ['Brake before the boards run out', 'Yellow 50 board = last chance. Every corner has a speed it will accept; carry more and you slide wide into the run-off.'],
    ['Launch on the revs', 'Hold SHIFT (75% throttle) while the five reds light. Full throttle spins the wheels, none bogs down.'],
    ['Use the tow', 'Sit within 30 m behind a car on a straight: drag drops by up to 35% and the SLIPSTREAM bar fills. Pull out before the braking zone.'],
    ['Slide on purpose', 'SPACE locks the rear. Flick it into tight hairpins and catch it with opposite lock. Long clean drifts score credits in the career.'],
    ['Mind the surface', 'Gravel, sand, grass and snow cut grip and drag you down. Rally cars and kei cars lose least off the road.'],
    ['Tyres talk', 'Temperatures climb with sliding. Blue is cold, green is working, red is overcooked. Wear slowly costs grip over a race.'],
  ];
  tips.forEach(([title, body], k) => {
    const y = 140 + k * 92;
    panel(ctx, 64, y, W - 128, 80, { accent: k % 2 ? COLORS.gold : COLORS.accent });
    text(ctx, title, 88, y + 32, `20 w${Math.round(W - 180)}`);
    text(ctx, body, 88, y + 60, `15 500 dim w${Math.round(W - 180)}`);
  });
  button(ctx, hits, 'BACK', 64, H - 76, 200, 48, 'title', { mouse });
}

export function drawSetup(ctx, frame, hits, mouse, settings) {
  const { W, H } = frame;
  ctx.fillStyle = '#070b16';
  ctx.fillRect(0, 0, W, H);
  drawBackdropGrid(ctx, W, H);
  text(ctx, settings.mode === 'trial' ? 'TIME TRIAL' : 'QUICK RACE', 24, 54, '38 900 italic');
  let cx = 330;
  cx += countChip(ctx, CIRCUITS.length, 'CIRCUITS', cx, 22) + 10;
  cx += countChip(ctx, CARS.length, 'CAR CLASSES', cx, 22, COLORS.gold) + 10;
  cx += countChip(ctx, FIELD_SIZE, 'CAR FIELD', cx, 22, COLORS.green) + 10;
  countChip(ctx, RIVALS.length, 'AI RIVALS', cx, 22, COLORS.purple);

  CIRCUITS.forEach((circuit, k) => {
    const col = k % 3, row = Math.floor(k / 3);
    const x = 24 + col * 252, y = 84 + row * 232, w = 242, h = 222;
    const selected = settings.circuitId === circuit.id;
    hits.push({ x, y, w, h, action: `circuit:${circuit.id}` });
    const track = getTrack(circuit.id);
    const facts = circuitFacts(circuit.id);
    panel(ctx, x, y, w, h, { fill: selected ? 'rgba(25,227,255,0.12)' : 'rgba(255,255,255,0.04)', stroke: selected ? COLORS.accent : COLORS.edge, lineWidth: selected ? 2 : 1 });
    ctx.fillStyle = track.theme.ground;
    ctx.globalAlpha = 0.35;
    ctx.beginPath(); ctx.roundRect(x + 8, y + 50, w - 16, 112, 6); ctx.fill();
    ctx.globalAlpha = 1;
    drawCircuitOutline(ctx, track, x + 8, y + 50, w - 16, 112, { sectors: selected, corners: true, width: 3.5, pad: 16, color: '#f1f4fb' });
    text(ctx, circuit.name.toUpperCase(), x + 12, y + 24, `15 900 w${Math.round(w - 24)}`);
    text(ctx, circuit.place, x + 12, y + 42, `12 600 dim w${Math.round(w - 24)}`);
    const facts1 = [[`${(facts.length / 1000).toFixed(2)} km`, 'LENGTH'], [`${facts.corners}`, 'TURNS'], [`${facts.heavyBraking}`, 'BRAKE ZONES']];
    facts1.forEach(([v, l], j) => {
      text(ctx, v, x + 12 + j * 78, y + 186, `15 900 ${j === 2 ? COLORS.red : COLORS.text} w74`);
      text(ctx, l, x + 12 + j * 78, y + 202, '9 dim w74');
    });
    text(ctx, `${facts.surface.toUpperCase()} · GT REF ${formatTime(facts.refLap)}`, x + 12, y + 216, `10 ${track.theme.surface === 'dirt' ? COLORS.orange : COLORS.gold} w${Math.round(w - 24)}`);
  });

  const carX = 790;
  CARS.forEach((car, k) => {
    const col = k % 3, row = Math.floor(k / 3);
    const x = carX + col * 158, y = 84 + row * 150, w = 150, h = 142;
    const selected = settings.carId === car.id;
    const locked = settings.lockedCars?.includes(car.id);
    hits.push({ x, y, w, h, action: `car:${car.id}` });
    panel(ctx, x, y, w, h, { fill: selected ? 'rgba(255,209,102,0.12)' : 'rgba(255,255,255,0.04)', stroke: selected ? COLORS.gold : COLORS.edge, lineWidth: selected ? 2 : 1 });
    const livery = selected ? PLAYER_DRIVER : RIVALS[k * 2 % RIVALS.length];
    drawCarIcon(ctx, car, livery, x + w / 2, y + 62, 16 * (4.2 / Math.max(4.2, car.length)) * 1.05, -Math.PI / 2);
    text(ctx, car.name, x + w / 2, y + 122, `13 900 center w${Math.round(w - 12)}`);
    text(ctx, car.body === 'open' ? 'OPEN-WHEEL' : car.body.toUpperCase(), x + w / 2, y + 136, `9 center dim w${Math.round(w - 12)}`);
    if (locked) text(ctx, 'LOCKED', x + w - 8, y + 18, '10 900 right red');
  });
  const car = carById(settings.carId);
  const r = carRatings(car);
  const sx = carX, sy = 392;
  panel(ctx, sx, sy, 466, 300, { accent: COLORS.gold });
  text(ctx, car.name.toUpperCase(), sx + 16, sy + 32, '22 900 w280');
  text(ctx, car.maker, sx + 450, sy + 32, '13 700 dim right w150');
  text(ctx, car.blurb, sx + 16, sy + 56, '13 600 dim w434');
  const bars = [['TOP SPEED', r.speed, COLORS.accent], ['ACCELERATION', r.accel, COLORS.green], ['GRIP', r.grip, COLORS.gold], ['BRAKING', r.braking, COLORS.red], ['LOOSE SURFACE', r.dirt, COLORS.orange]];
  bars.forEach(([label, v, color], j) => {
    const y = sy + 84 + j * 28;
    text(ctx, label, sx + 16, y + 10, '11 dim w110');
    bar(ctx, sx + 130, y, 170, 10, v, color);
  });
  const specs = [['POWER', `${Math.round((car.powerToWeight * car.mass) / 745.7)} hp`], ['MASS', `${car.mass} kg`], ['TOP', `${Math.round(car.topSpeed * 3.6)} km/h`], ['GEARS', String(car.gears)]];
  specs.forEach(([l, v], j) => stat(ctx, l, v, sx + 320 + (j % 2) * 74, sy + 92 + Math.floor(j / 2) * 52, 70, '15'));
  const track = getTrack(settings.circuitId);
  const lap = getProfile(track, car).lapTime;
  stat(ctx, `REF LAP · ${track.name.toUpperCase()}`, formatTime(lap), sx + 16, sy + 238, 260, '20 gold mono');
  stat(ctx, 'GRIP · DOWNFORCE', car.downforce ? `+${Math.round(car.downforce * 4900 * 100)}% grip at 252 km/h` : `none · μ ${car.grip.toFixed(2)}`, sx + 250, sy + 238, 200, '14');

  const oy = H - 92;
  panel(ctx, 24, oy, W - 48, 72, {});
  text(ctx, 'LAPS', 44, oy + 30, '12 dim');
  button(ctx, hits, '−', 44, oy + 38, 34, 26, 'laps:-1', { mouse, size: 18 });
  text(ctx, String(settings.laps), 100, oy + 58, '22 900 center');
  button(ctx, hits, '+', 122, oy + 38, 34, 26, 'laps:1', { mouse, size: 18 });
  text(ctx, 'RIVAL PACE', 196, oy + 30, '12 dim');
  DIFFICULTIES.forEach((d, j) => button(ctx, hits, d.name.toUpperCase(), 196 + j * 106, oy + 36, 98, 30, `difficulty:${d.id}`, { mouse, active: settings.difficulty === d.id, size: 13 }));
  text(ctx, 'GRID SLOT', 540, oy + 30, '12 dim');
  button(ctx, hits, '−', 540, oy + 38, 34, 26, 'grid:-1', { mouse, size: 18 });
  text(ctx, `P${settings.gridSlot + 1}`, 600, oy + 58, '22 900 center');
  button(ctx, hits, '+', 626, oy + 38, 34, 26, 'grid:1', { mouse, size: 18 });
  button(ctx, hits, 'BACK', W - 420, oy + 14, 140, 44, 'title', { mouse });
  button(ctx, hits, settings.mode === 'trial' ? 'START TRIAL ▶' : 'START RACE ▶', W - 268, oy + 14, 224, 44, 'start', { mouse, active: true, size: 18 });
}

export function drawBackdropGrid(ctx, W, H) {
  ctx.strokeStyle = 'rgba(25,227,255,0.05)';
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
}
