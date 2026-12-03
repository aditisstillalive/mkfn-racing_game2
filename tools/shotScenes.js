// Screenshot scenes, loaded into the running game page by captureShots.mjs (never part of game/).
// Each scene plays the real game forward on autopilot from a fixed seed, then freezes the app on one frame,
// so every shot is a real race state that the game reached on its own.
import { createRace, advanceRace, classify } from '/src/race/raceSession.js';
import { createEffects, updateEffects } from '/src/render/raceEffects.js';
import { createCamera, followCar } from '/src/render/camera.js';
import { CUPS } from '/src/data/careerCups.js';
import { newCareer, recordCareerRace, cupRivals, buyUpgrade } from '/src/career/careerState.js';

const DT = 1 / 60;
const IDLE = { steer: 0, throttle: 0, brake: 0, handbrake: false };

function raceOptions(a) {
  return {
    circuitId: a.circuit || 'saltmarsh', laps: 3, playerCar: a.car || 'mako',
    rivalCars: ['ironhide', 'mako', 'bramble', 'mako', 'ironhide', 'kestrel', 'mako', 'bramble'],
    seed: a.seed ?? 4, autopilot: true, gridSlot: a.gridSlot ?? 5,
  };
}

// How good a frame the player's car is in: on the road, cars close by, braking or fast, and (when asked)
// on a later lap at a set speed band so the lap panel shows LAST, BEST, sectors and a live delta.
function momentScore(race, a) {
  const p = race.player;
  if (!p || race.raceTime < 7 || p.finished) return -1;
  const c = p.car;
  const onRoad = c.surface === race.track.theme.surface || c.surface === 'kerb';
  if (!onRoad || Math.abs(c.driftAngle) > 0.45) return -1;
  const kmh = c.speed * 3.6;
  if (a.minLap && p.lapTimes.length < a.minLap) return -1;
  if (a.minKmh && (kmh < a.minKmh || kmh > a.maxKmh)) return -1;
  let near = 0;
  for (const r of race.field) if (r !== p && Math.hypot(r.car.x - c.x, r.car.y - c.y) < (a.radius || 30)) near += 1;
  return near * 3 + (c.brake > 0.3 ? 2 : 0) + (c.drifting ? 1.5 : 0) + (c.draft > 0.3 ? 1 : 0) + kmh / 100;
}

function simulate(race, fx, until, onStep) {
  while (race.raceTime < until && race.time < until + 30) {
    advanceRace(race, DT, IDLE);
    if (fx) updateEffects(fx, race, DT);
    if (onStep) onStep();
    if (race.player && race.player.finished && race.phase === 'flag' && race.phaseTime > 3) break;
  }
}

function freeze(app, screen) {
  app.screen = screen;
  app.frozen = true;
}

function cover(app, a) {
  const opts = raceOptions(a);
  let at = a.t;
  if (at === undefined) {
    const probe = createRace(opts);
    let best = -1, tick = 0;
    simulate(probe, null, a.until || 170, () => {
      tick += 1;
      if (tick % 6) return;
      const s = momentScore(probe, a);
      if (s > best) { best = s; at = probe.raceTime; }
    });
  }
  const race = createRace(opts);
  const fx = createEffects(race.track);
  simulate(race, fx, at);
  const cam = createCamera(race.player.car.x, race.player.car.y, a.zoom || 13);
  for (let k = 0; k < 90; k += 1) followCar(cam, race.player.car, DT);
  Object.assign(app, { race, fx, cam });
  freeze(app, 'race');
  return { t: at, kmh: Math.round(race.player.car.speed * 3.6), lap: race.player.lapTimes.length + 1 };
}

function fullRace(opts) {
  const race = createRace(opts);
  simulate(race, null, 900);
  return race;
}

function results(app, a) {
  const opts = { ...raceOptions(a), circuitId: a.circuit || 'frostvale', seed: a.seed ?? 11, gridSlot: 6 };
  const race = fullRace(opts);
  app.results = { classification: classify(race), race, earned: null, careerLabel: null };
  app.raceOptions = opts;
  freeze(app, 'results');
}

function career(app) {
  const state = newCareer();
  const plan = [[0, 'bramble'], [0, 'bramble'], [0, 'pip'], [0, 'bramble'], [1, 'mako'], [1, 'mako']];
  plan.forEach(([k, car], n) => {
    const cup = CUPS[k];
    const j = state.cups[k].results.length;
    const ev = cup.events[j];
    if (!state.owned.includes(car)) state.owned.push(car);
    state.selectedCar = car;
    const race = fullRace({
      circuitId: ev.circuit, laps: ev.laps, playerCar: car, rivalCars: cup.cars, rivals: cupRivals(k), autopilot: true,
      upgrades: state.upgrades[car], rivalUpgrades: { engine: k, tyres: k, brakes: k }, gridSlot: 3 + (n % 4),
      seed: 1000 + k * 10 + j, paceScale: 0.95 + k * 0.015,
    });
    recordCareerRace(state, k, classify(race));
    if (n === 3) { buyUpgrade(state, 'mako', 'engine'); buyUpgrade(state, 'mako', 'tyres'); }
  });
  app.career = state;
  app.careerUi = {};
  freeze(app, 'career');
}

function garage(app, a) {
  app.settings = { ...app.settings, circuitId: a.circuit || 'copperback', carId: a.car || 'vesper', laps: 3, difficulty: 'pro', gridSlot: 4, mode: 'race' };
  freeze(app, 'setup');
}

export function stage(app, name, args = {}) {
  const scenes = { cover, results, career, garage };
  return scenes[name](app, args) ?? null;
}
