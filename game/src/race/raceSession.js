// One race from grid to flag: field, start lights, fixed 120 Hz steps, laps, sectors, gaps, drift and results.
import { createRandom, hashString } from '../core/seededRandom.js';
import { clamp } from '../core/mathUtils.js';
import { carById, upgradedCar } from '../data/cars.js';
import { RIVALS, PLAYER_DRIVER, FIELD_SIZE } from '../data/drivers.js';
import { getTrack, getProfile } from '../track/trackCatalog.js';
import { progressAt } from '../track/trackGeometry.js';
import { createVehicle, stepVehicle } from '../physics/vehicleDynamics.js';
import { resolveBarrier, resolveCarContacts, updateSlipstream } from '../physics/contacts.js';
import { createDriverBrain, driveAI, newLapForBrain } from '../ai/driverAI.js';

export const STEP = 1 / 120;
const LIGHT_INTERVAL = 0.9;
const GAP_BUCKET = 10;
export const POINTS = [25, 18, 15, 12, 10, 8, 6, 4];

export function createRace(options) {
  const seed = options.seed ?? 1;
  const rng = createRandom(seed ^ hashString(options.circuitId));
  const track = getTrack(options.circuitId);
  const laps = options.laps ?? track.circuit.laps;
  const field = [];
  const rivals = [...(options.rivals || RIVALS)];
  for (let i = rivals.length - 1; i > 0; i -= 1) {
    const k = Math.floor(rng.next() * (i + 1));
    [rivals[i], rivals[k]] = [rivals[k], rivals[i]];
  }
  const playerSlot = options.gridSlot ?? 4;
  let rivalIndex = 0;
  for (let slot = 0; slot < (options.fieldSize ?? FIELD_SIZE); slot += 1) {
    const isPlayer = slot === playerSlot && !options.noPlayer;
    const driver = isPlayer ? PLAYER_DRIVER : rivals[rivalIndex++];
    const rivalCar = Array.isArray(options.rivalCars) ? options.rivalCars[slot % options.rivalCars.length] : options.rivalCars;
    const base = carById(isPlayer ? options.playerCar : rivalCar ?? options.playerCar);
    const spec = isPlayer ? upgradedCar(base, options.upgrades) : upgradedCar(base, options.rivalUpgrades);
    const back = 12 + slot * 7.5;
    const i0 = (track.n - Math.round(back / track.ds)) % track.n;
    const side = slot % 2 === 0 ? -3.2 : 3.2;
    const car = createVehicle(spec, track.x[i0] + track.nx[i0] * side, track.y[i0] + track.ny[i0] * side, track.heading[i0]);
    car.index = i0;
    const profile = getProfile(track, spec);
    const racer = {
      slot, driver, car, isPlayer, profile,
      brain: createDriverBrain(isPlayer ? { ...PLAYER_DRIVER, pace: 0.99, aggression: 0.7, consistency: 0.98 } : driver, profile, createRandom(seed * 31 + slot)),
      dist: 0, lapStartTime: 0, lapTimes: [], bestLap: Infinity, lastLap: NaN, sectorStart: 0,
      sectorTimes: [NaN, NaN, NaN], bestSectors: [Infinity, Infinity, Infinity], lastSectors: [NaN, NaN, NaN],
      finished: false, finishTime: NaN, position: slot + 1, startPosition: slot + 1, overtakes: 0, topSpeed: 0,
      gapLog: [], driftScore: 0, driftCombo: 0, driftIdle: 0, bestDrift: 0, positionsByLap: [slot + 1], launch: null,
    };
    car.trackS = progressAt(track, i0, car.x, car.y);
    racer.dist = car.trackS - track.length;
    field.push(racer);
  }
  const player = field.find((r) => r.isPlayer) || null;
  const race = {
    track, laps, field, player, rng, time: 0, raceTime: 0, phase: 'lights', lightsOn: 0,
    holdTime: 0.5 + rng.next() * 0.9, phaseTime: 0, events: [], sparks: [], finishOrder: [],
    autopilot: !!options.autopilot, bestLapOverall: Infinity, fastestLapBy: null,
    playerTelemetry: { current: makeTrace(track.n), best: null, lastLap: null, laps: [] },
    options,
  };
  return race;
}

function makeTrace(n) {
  return { speed: new Float32Array(n), throttle: new Float32Array(n), brake: new Float32Array(n), time: new Float32Array(n).fill(NaN) };
}

export function pushEvent(race, text, color = '#ffffff', ttl = 2.2, big = false) {
  race.events.push({ text, color, ttl, age: 0, big });
  if (race.events.length > 4) race.events.shift();
}

export function advanceRace(race, elapsed, controls) {
  // Fixed 120 Hz steps; whatever is left over carries to the next frame, so any refresh rate runs at real time.
  // The 1e-9 slack keeps a 60 Hz frame at exactly two steps despite float rounding.
  race.stepCarry = (race.stepCarry || 0) + Math.min(elapsed, 0.1);
  while (race.stepCarry > STEP - 1e-9) {
    stepRace(race, STEP, controls);
    race.stepCarry -= STEP;
  }
  for (const e of race.events) e.age += elapsed;
  race.events = race.events.filter((e) => e.age < e.ttl);
}

function updateLights(race, dt, controls) {
  race.phaseTime += dt;
  if (race.phase === 'lights') {
    race.lightsOn = Math.min(5, Math.floor(race.phaseTime / LIGHT_INTERVAL) + 1);
    if (race.phaseTime > LIGHT_INTERVAL * 5 + race.holdTime) {
      race.phase = 'racing';
      race.phaseTime = 0;
      race.lightsOn = 0;
      pushEvent(race, 'GO!', '#7CFF6B', 1.2, true);
      for (const r of race.field) {
        const throttle = r.isPlayer && !race.autopilot ? controls.throttle : 0.75;
        r.launch = throttle > 0.55 && throttle < 0.95 ? 'perfect' : throttle >= 0.95 ? 'wheelspin' : 'slow';
        if (r.launch === 'perfect') { r.car.vx += Math.cos(r.car.heading) * 2.5; r.car.vy += Math.sin(r.car.heading) * 2.5; }
        if (r.isPlayer) pushEvent(race, r.launch === 'perfect' ? 'PERFECT LAUNCH' : r.launch === 'wheelspin' ? 'TOO MUCH WHEELSPIN' : 'SLOW GETAWAY', r.launch === 'perfect' ? '#7CFF6B' : '#ffb347');
      }
    }
  }
}

function stepRace(race, dt, controls) {
  const { track, field } = race;
  race.time += dt;
  updateLights(race, dt, controls);
  const locked = race.phase === 'lights';
  if (!locked) race.raceTime += dt;
  const leaderDist = Math.max(...field.map((r) => r.dist));
  const player = race.player;
  const cars = field.map((r) => r.car);
  updateSlipstream(cars);
  for (const r of field) {
    let input;
    if (r.finished && !r.isPlayer) {
      input = driveAI(r.brain, r.car, track, cars, dt, 0.8, race.raceTime);
    } else if (r.isPlayer && !race.autopilot) {
      input = r.finished ? { steer: controls.steer, throttle: 0, brake: 0.3, handbrake: false } : controls;
    } else {
      const anchor = player && !race.autopilot ? player.dist : leaderDist - 40;
      const behind = clamp((anchor - r.dist) / 350, -1, 1);
      const rubber = (1 + behind * 0.04) * (r.isPlayer ? 1 : race.options.paceScale ?? 1);
      input = driveAI(r.brain, r.car, track, cars, dt, rubber, race.raceTime);
      if (locked) input = { ...input, throttle: 0.75 };
    }
    stepVehicle(r.car, input, track, dt, locked);
    resolveBarrier(r.car, track, race.sparks);
  }
  resolveCarContacts(cars, race.sparks);
  for (const r of field) updateProgress(race, r, dt, controls);
  if (!locked) updatePositions(race);
  if (race.sparks.length > 400) race.sparks.splice(0, race.sparks.length - 400);
}

function updateProgress(race, r, dt, controls) {
  const { track } = race;
  const car = r.car;
  const s = progressAt(track, car.index, car.x, car.y);
  let delta = s - car.trackS;
  if (delta < -track.length / 2) delta += track.length;
  if (delta > track.length / 2) delta -= track.length;
  if (Math.abs(delta) > car.speed * dt * 4 + 6) delta = 0;
  car.trackS = s;
  if (race.phase === 'lights') return;
  const before = r.dist;
  r.dist += delta;
  r.topSpeed = Math.max(r.topSpeed, car.speed);
  if (r.dist >= 0) {
    const bucket = Math.floor(r.dist / GAP_BUCKET);
    if (r.gapLog[bucket] === undefined) r.gapLog[bucket] = race.raceTime;
  }
  if (r.isPlayer && r.dist >= 0) recordTelemetry(race, r, controls);
  if (r.isPlayer) scoreDrift(race, r, dt);
  if (r.finished) return;
  const L = track.length;
  const lapNow = Math.floor(r.dist / L), lapBefore = Math.floor(before / L);
  const sec = (x) => {
    const within = ((x % L) + L) % L;
    return within < track.sectors[0] * track.ds ? 0 : within < track.sectors[1] * track.ds ? 1 : 2;
  };
  const done = sec(before);
  if (r.dist >= 0 && sec(r.dist) === done + 1 && lapNow === lapBefore && Number.isNaN(r.sectorTimes[done])) {
    const t = race.raceTime - r.sectorStart;
    r.sectorTimes[done] = t;
    r.bestSectors[done] = Math.min(r.bestSectors[done], t);
    r.sectorStart = race.raceTime;
  }
  if (lapNow > lapBefore && lapNow > r.lapTimes.length) completeLap(race, r);
}

function completeLap(race, r) {
  const t = race.raceTime - r.lapStartTime;
  const sectorT = race.raceTime - r.sectorStart;
  r.sectorTimes[2] = sectorT;
  r.bestSectors[2] = Math.min(r.bestSectors[2], sectorT);
  r.lastSectors = [...r.sectorTimes];
  r.sectorTimes = [NaN, NaN, NaN];
  r.sectorStart = race.raceTime;
  r.lapTimes.push(t);
  r.lastLap = t;
  r.lapStartTime = race.raceTime;
  newLapForBrain(r.brain);
  r.positionsByLap.push(r.position);
  if (t < r.bestLap) r.bestLap = t;
  if (t < race.bestLapOverall) {
    race.bestLapOverall = t;
    race.fastestLapBy = r;
    if (r.isPlayer && r.lapTimes.length > 1) pushEvent(race, 'FASTEST LAP', '#c77dff');
  }
  if (r.isPlayer) {
    const tel = race.playerTelemetry;
    tel.lastLap = tel.current;
    tel.laps.push({ time: t, trace: tel.current });
    if (!tel.best || t <= Math.min(...tel.laps.map((l) => l.time))) tel.best = tel.current;
    tel.current = makeTrace(race.track.n);
  }
  const completed = r.lapTimes.length;
  if (completed >= race.laps) {
    r.finished = true;
    r.finishTime = race.raceTime;
    race.finishOrder.push(r);
    if (r.isPlayer) {
      race.phase = 'flag';
      race.phaseTime = 0;
      pushEvent(race, `FINISHED P${race.finishOrder.length}`, '#ffffff', 4, true);
    }
  } else if (r.isPlayer && completed === race.laps - 1) pushEvent(race, 'FINAL LAP', '#ffd166', 2.5, true);
}

function recordTelemetry(race, r, controls) {
  const tel = race.playerTelemetry.current;
  // Time each trace from its first sample past the line, so lap 1's standing start behind it doesn't count.
  if (tel.zero === undefined) tel.zero = race.raceTime - r.lapStartTime;
  const i = r.car.index;
  tel.speed[i] = r.car.speed;
  tel.throttle[i] = r.car.throttle;
  tel.brake[i] = r.car.brake;
  if (Number.isNaN(tel.time[i])) tel.time[i] = race.raceTime - r.lapStartTime - tel.zero;
}

function scoreDrift(race, r, dt) {
  const car = r.car;
  if (car.drifting && Math.abs(car.lateral) < race.track.width / 2 + 1) {
    r.driftCombo += Math.abs(car.driftAngle) * car.speed * dt * 12;
    r.driftIdle = 0;
  } else if (r.driftCombo > 0) {
    r.driftIdle += dt;
    if (car.scrape > 0.3) { r.driftCombo = 0; r.driftIdle = 0; pushEvent(race, 'DRIFT LOST', '#ff6b6b', 1.2); }
    if (r.driftIdle > 0.6) {
      const banked = Math.round(r.driftCombo);
      if (banked > 40) pushEvent(race, `DRIFT +${banked}`, '#4cc9f0', 1.6);
      r.driftScore += banked;
      r.bestDrift = Math.max(r.bestDrift, banked);
      r.driftCombo = 0;
      r.driftIdle = 0;
    }
  }
}

function updatePositions(race) {
  const order = [...race.field].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.dist - a.dist;
  });
  order.forEach((r, k) => {
    const pos = k + 1;
    if (pos < r.position && race.phase === 'racing') {
      r.overtakes += 1;
      if (r.isPlayer) pushEvent(race, `P${pos}  ▲`, '#7CFF6B', 1.4);
    }
    r.position = pos;
  });
  race.order = order;
}

export function timeGap(race, a, b) {
  if (b.dist < 0) return NaN;
  const bucket = Math.floor(b.dist / GAP_BUCKET);
  const ta = a.gapLog[bucket];
  const tb = b.gapLog[bucket];
  if (ta === undefined || tb === undefined) return NaN;
  return tb - ta;
}

export function liveDelta(race) {
  const tel = race.playerTelemetry;
  if (!tel.best || !race.player) return NaN;
  const i = race.player.car.index;
  const now = tel.current.time[i], best = tel.best.time[i];
  return Number.isNaN(now) || Number.isNaN(best) ? NaN : now - best;
}

export function classify(race) {
  const order = race.order || race.field;
  const L = race.track.length;
  const projected = (r) => (r.finished ? r.finishTime : race.raceTime + Math.max(0, race.laps * L - r.dist) / (L / r.profile.lapTime));
  const leaderTime = projected(order[0]);
  return order.map((r, k) => {
    const totalTime = projected(r);
    return {
      position: k + 1, driver: r.driver, car: r.car.spec, isPlayer: r.isPlayer, totalTime, gap: totalTime - leaderTime,
      lapsDown: r.finished || !order[0].finished ? 0 : Math.floor((race.laps * L - r.dist) / L),
      bestLap: r.bestLap, lapTimes: r.lapTimes, points: POINTS[k] ?? 0, startPosition: r.startPosition, overtakes: r.overtakes,
      positionsByLap: r.finished ? r.positionsByLap : [...r.positionsByLap, k + 1], topSpeed: r.topSpeed, drift: r.driftScore, bestSectors: r.bestSectors,
      fastestLap: race.fastestLapBy === r,
    };
  });
}
