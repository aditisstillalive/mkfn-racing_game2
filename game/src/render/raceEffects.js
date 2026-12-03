// Race effects: tyre smoke, dust, sparks, slipstream trails, baked skid marks and speed streaks.
import { createRandom } from '../core/seededRandom.js';

const SKID_PX_PER_M = 3;
const MAX_PARTICLES = 900;
const DUST = { dirt: '#a07a52', gravel: '#cbb68c', sand: '#e2b57f', grass: '#6f8f4a', snow: '#ffffff' };

export function createEffects(track) {
  const pad = 40;
  const b = track.bounds;
  const layer = document.createElement('canvas');
  layer.width = Math.ceil((b.maxX - b.minX + pad * 2) * SKID_PX_PER_M);
  layer.height = Math.ceil((b.maxY - b.minY + pad * 2) * SKID_PX_PER_M);
  return { particles: [], skid: layer, skidCtx: layer.getContext('2d'), origin: { x: b.minX - pad, y: b.minY - pad }, rng: createRandom(99), wheels: new Map() };
}

function rearWheels(car) {
  const c = Math.cos(car.heading), s = Math.sin(car.heading);
  const back = -car.spec.length * 0.32, side = car.spec.width * 0.4;
  return [
    [car.x + c * back - s * side, car.y + s * back + c * side],
    [car.x + c * back + s * side, car.y + s * back - c * side],
  ];
}

function spawn(fx, p) {
  if (fx.particles.length >= MAX_PARTICLES) fx.particles.shift();
  fx.particles.push(p);
}

export function updateEffects(fx, race, dt) {
  const rng = fx.rng;
  const g = fx.skidCtx;
  for (const r of race.field) {
    const car = r.car;
    const wheels = rearWheels(car);
    const prev = fx.wheels.get(car);
    const offRoad = car.surface !== 'asphalt' && car.surface !== 'kerb' && car.surface !== 'concrete';
    const sliding = car.drifting || car.wheelspin > 0.25 || (car.handbrake && car.speed > 6) || (car.brake > 0.85 && car.speed > 18);
    if (prev && (sliding || (offRoad && car.speed > 4))) {
      g.strokeStyle = offRoad ? 'rgba(70,50,30,0.22)' : `rgba(15,15,15,${car.drifting ? 0.38 : 0.26})`;
      g.lineWidth = 0.32 * SKID_PX_PER_M;
      g.lineCap = 'round';
      for (let w = 0; w < 2; w += 1) {
        g.beginPath();
        g.moveTo((prev[w][0] - fx.origin.x) * SKID_PX_PER_M, (prev[w][1] - fx.origin.y) * SKID_PX_PER_M);
        g.lineTo((wheels[w][0] - fx.origin.x) * SKID_PX_PER_M, (wheels[w][1] - fx.origin.y) * SKID_PX_PER_M);
        g.stroke();
      }
    }
    fx.wheels.set(car, wheels);
    const smokeRate = (car.drifting ? 1 : 0) + (car.speed > 1 ? car.wheelspin : 0) + (offRoad ? car.speed / 30 : 0) + (car.handbrake && car.speed > 3 ? 0.6 : 0);
    if (smokeRate > 0.2 && rng.next() < smokeRate * dt * 40) {
      const [wx, wy] = wheels[rng.next() < 0.5 ? 0 : 1];
      const dust = offRoad ? DUST[car.surface] || DUST.dirt : (race.track.theme.surface === 'dirt' ? DUST.dirt : null);
      spawn(fx, {
        kind: 'smoke', x: wx, y: wy, vx: car.vx * 0.25 + (rng.next() - 0.5) * 3, vy: car.vy * 0.25 + (rng.next() - 0.5) * 3,
        life: 0, max: 0.7 + rng.next() * 0.7, size: 0.9, grow: 2.6, color: dust || '#e9e9ee', alpha: dust ? 0.4 : 0.28,
      });
    }
    if (car.draft > 0.35 && rng.next() < dt * 25) {
      spawn(fx, { kind: 'air', x: car.x, y: car.y, vx: car.vx * 0.9, vy: car.vy * 0.9, life: 0, max: 0.35, size: 0, grow: 0, color: '#ffffff', alpha: 0.5, heading: car.heading, len: 6 });
    }
  }
  for (const s of race.sparks) {
    for (let k = 0; k < 5; k += 1) {
      const a = rng.next() * Math.PI * 2, v = 4 + rng.next() * 10 * s.power;
      spawn(fx, { kind: 'spark', x: s.x, y: s.y, vx: s.vx * 0.6 + Math.cos(a) * v, vy: s.vy * 0.6 + Math.sin(a) * v, life: 0, max: 0.25 + rng.next() * 0.35, size: 0, grow: 0, color: '#ffd166', alpha: 1 });
    }
  }
  race.sparks.length = 0;
  for (const p of fx.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const drag = p.kind === 'spark' ? 2 : 1.6;
    p.vx *= Math.exp(-drag * dt);
    p.vy *= Math.exp(-drag * dt);
    p.size += p.grow * dt;
  }
  fx.particles = fx.particles.filter((p) => p.life < p.max);
}

export function drawSkids(ctx, fx) {
  ctx.drawImage(fx.skid, fx.origin.x, fx.origin.y, fx.skid.width / SKID_PX_PER_M, fx.skid.height / SKID_PX_PER_M);
}

export function drawParticles(ctx, fx, bounds) {
  for (const p of fx.particles) {
    if (p.x < bounds.x0 || p.x > bounds.x1 || p.y < bounds.y0 || p.y > bounds.y1) continue;
    const t = 1 - p.life / p.max;
    if (p.kind === 'spark') {
      ctx.strokeStyle = `rgba(255,${180 + Math.floor(70 * t)},80,${t})`;
      ctx.lineWidth = 0.18;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03);
      ctx.stroke();
    } else if (p.kind === 'air') {
      ctx.strokeStyle = `rgba(255,255,255,${0.45 * t})`;
      ctx.lineWidth = 0.12;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - Math.cos(p.heading) * p.len, p.y - Math.sin(p.heading) * p.len);
      ctx.stroke();
    } else {
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.size);
      g.addColorStop(0, p.color);
      g.addColorStop(1, `${p.color}00`);
      ctx.globalAlpha = p.alpha * t * Math.min(1, p.life / 0.12);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }
}

export function drawSpeedStreaks(ctx, view, speed, time) {
  const k = Math.max(0, (speed - 32) / 45);
  if (k <= 0) return;
  const cx = view.w / 2, cy = view.h / 2;
  const rng = createRandom(Math.floor(time * 30));
  ctx.save();
  ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i += 1) {
    const a = rng.next() * Math.PI * 2;
    const r0 = Math.max(view.w, view.h) * (0.42 + rng.next() * 0.25);
    const len = 40 + rng.next() * 140 * k;
    ctx.strokeStyle = `rgba(255,255,255,${0.05 + 0.16 * k * rng.next()})`;
    ctx.lineWidth = 1 + rng.next() * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0 * 0.7);
    ctx.lineTo(cx + Math.cos(a) * (r0 + len), cy + Math.sin(a) * (r0 + len) * 0.7);
    ctx.stroke();
  }
  const vignette = ctx.createRadialGradient(cx, cy, Math.min(cx, cy) * 0.7, cx, cy, Math.max(cx, cy) * 1.15);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, `rgba(0,0,0,${0.35 * Math.min(1, k)})`);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.restore();
}
