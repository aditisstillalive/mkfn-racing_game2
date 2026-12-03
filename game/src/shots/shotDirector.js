// Screenshot scenes (?shot=cover, garage, career, results): the real game played forward by autopilot.
import { createRace, advanceRace, classify } from '../race/raceSession.js';
import { createEffects, updateEffects } from '../render/raceEffects.js';
import { createCamera, followCar } from '../render/camera.js';
import { CUPS } from '../data/careerCups.js';
import { newCareer, recordCareerRace, cupRivals, buyUpgrade } from '../career/careerState.js';

const DT = 1 / 60;
const IDLE = { steer: 0, throttle: 0, brake: 0, handbrake: false };

function coverOptions(params) {
  return {
    circuitId: params.get('circuit') || 'saltmarsh', laps: 3, playerCar: params.get('car') || 'mako',
    rivalCars: ['ironhide', 'mako', 'bramble', 'mako', 'ironhide', 'kestrel', 'mako', 'bramble'],
    seed: Number(params.get('seed') || 4), autopilot: true, gridSlot: 5, paceScale: 1.0,
  };
}

function momentScore(race, focus) {
  const p = race.player;
  if (!p || race.raceTime < 7 || p.finished) return -1;
  const c = p.car;
  const onRoad = c.surface === race.track.theme.surface || c.surface === 'kerb';
  if (!onRoad || Math.abs(c.driftAngle) > 0.45) return -1;
  let near = 0;
  const radius = focus === 'line' ? 45 : 30;
  for (const r of race.field) if (r !== p && Math.hypot(r.car.x - p.car.x, r.car.y - p.car.y) < radius) near += 1;
  let score = near * 3 + (c.brake > 0.3 ? 2 : 0) + (c.drifting ? 1.5 : 0) + (c.speed > 38 ? 2 : c.speed > 28 ? 1 : 0) + (c.draft > 0.3 ? 1 : 0);
  if (focus === 'line') {
    const toLine = race.track.length - c.trackS;
    if (p.lapTimes.length < 1 || toLine > 55 || toLine < 12) return -1;
    score += c.speed > 45 ? 3 : 0;
  }
  return score;
}

function simulate(race, fx, until, onStep) {
  while (race.raceTime < until && race.time < until + 30) {
    advanceRace(race, DT, IDLE);
    if (fx) updateEffects(fx, race, DT);
    if (onStep) onStep();
    if (race.player && race.player.finished && race.phase === 'flag' && race.phaseTime > 3) break;
  }
}

function coverShot(app, params) {
  const opts = coverOptions(params);
  const probe = createRace(opts);
  let best = -1, bestT = 30;
  let tick = 0;
  simulate(probe, null, Number(params.get('until') || 170), () => {
    tick += 1;
    if (tick % 12) return;
    const s = momentScore(probe, params.get('focus'));
    if (s > best) { best = s; bestT = probe.raceTime; }
  });
  const at = Number(params.get('t') || bestT);
  const race = createRace(opts);
  const fx = createEffects(race.track);
  simulate(race, fx, at);
  showRace(app, race, fx);
}

function showRace(app, race, fx) {
  const cam = createCamera(race.player.car.x, race.player.car.y, Number(new URLSearchParams(window.location.search).get('zoom') || 13));
  for (let k = 0; k < 90; k += 1) followCar(cam, race.player.car, DT);
  app.race = race;
  app.fx = fx;
  app.cam = cam;
  app.screen = 'race';
  app.frozen = true;
}

function runFullRace(opts) {
  const race = createRace(opts);
  simulate(race, null, 900);
  return race;
}

function resultsShot(app, params) {
  const opts = { ...coverOptions(params), circuitId: params.get('circuit') || 'frostvale', seed: Number(params.get('seed') || 11), gridSlot: 6 };
  const race = runFullRace(opts);
  app.results = { classification: classify(race), race, earned: null, careerLabel: null };
  app.raceOptions = opts;
  app.screen = 'results';
  app.frozen = true;
}

function careerShot(app, params) {
  const career = newCareer();
  const plan = [[0, 'bramble'], [0, 'bramble'], [0, 'pip'], [0, 'bramble'], [1, 'mako'], [1, 'mako']];
  const rounds = Number(params.get('rounds') || plan.length);
  plan.slice(0, rounds).forEach(([k, car], n) => {
    const cup = CUPS[k];
    const j = career.cups[k].results.length;
    const ev = cup.events[j];
    if (!career.owned.includes(car)) { career.owned.push(car); }
    career.selectedCar = car;
    const race = runFullRace({
      circuitId: ev.circuit, laps: ev.laps, playerCar: car, rivalCars: cup.cars, rivals: cupRivals(k), autopilot: true,
      upgrades: career.upgrades[car], rivalUpgrades: { engine: k, tyres: k, brakes: k }, gridSlot: 3 + (n % 4), seed: 1000 + k * 10 + j, paceScale: 0.95 + k * 0.015,
    });
    recordCareerRace(career, k, classify(race));
    if (n === 3) { buyUpgrade(career, 'mako', 'engine'); buyUpgrade(career, 'mako', 'tyres'); }
  });
  app.career = career;
  app.careerUi = {};
  app.screen = 'career';
  app.frozen = true;
}

function garageShot(app, params) {
  app.settings = { ...app.settings, circuitId: params.get('circuit') || 'copperback', carId: params.get('car') || 'vesper', laps: 3, difficulty: 'pro', gridSlot: 4, mode: 'race' };
  app.screen = 'setup';
  app.frozen = true;
}

export function runShot(app, params) {
  const name = params.get('shot');
  const scenes = { cover: coverShot, results: resultsShot, career: careerShot, garage: garageShot };
  if (!scenes[name]) return false;
  scenes[name](app, params);
  return true;
}
