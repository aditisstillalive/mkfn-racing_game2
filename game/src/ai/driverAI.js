// AI racing driver: pure-pursuit steering on the racing line, braking from the speed profile, overtaking lanes.
import { clamp, wrapAngle } from '../core/mathUtils.js';

export function createDriverBrain(driver, profile, rng) {
  return { driver, profile, rng, lane: 0, laneTarget: 0, lapWobble: 1, reaction: 0.08 + rng.next() * 0.25 * (1.1 - driver.consistency * 0.9) };
}

export function newLapForBrain(brain) {
  const spread = (1 - brain.driver.consistency) * 0.06;
  brain.lapWobble = 1 - spread * brain.rng.next();
}

function carAheadOnTrack(self, others, track) {
  let best = null, bestGap = 30;
  for (const other of others) {
    if (other === self) continue;
    let gap = other.trackS - self.trackS;
    if (gap < -track.length / 2) gap += track.length;
    if (gap > track.length / 2) gap -= track.length;
    if (gap > 0 && gap < bestGap) { bestGap = gap; best = other; }
  }
  return best ? { car: best, gap: bestGap } : null;
}

export function driveAI(brain, car, track, others, dt, rubber = 1, raceTime = 0) {
  const { n, ds, line } = track;
  const speed = car.speed;
  const facing = wrapAngle(track.heading[car.index] - car.heading);
  brain.stuck = raceTime > 2 && (speed < 1.5 || Math.abs(facing) > 2.2) ? (brain.stuck || 0) + dt : 0;
  if (brain.stuck > 1.2) brain.reverseFor = 1.3;
  if (brain.reverseFor > 0) {
    brain.reverseFor -= dt;
    brain.stuck = 0;
    return { steer: facing > 0 ? 1 : -1, throttle: 0, brake: 1, handbrake: false };
  }
  const pace = brain.driver.pace * brain.lapWobble * rubber;
  const limit = track.width / 2 - car.spec.width * 0.7;

  const ahead = carAheadOnTrack(car, others, track);
  let speedCap = Infinity;
  if (ahead && ahead.gap < 22) {
    const theirLane = ahead.car.lateral - line.offset[car.index];
    const closing = speed - ahead.car.speed;
    if (closing > -1.5 * (1 - brain.driver.aggression)) {
      brain.laneTarget = theirLane > 0 ? -3.6 : 3.6;
    }
    const sideGap = Math.abs(car.lateral - ahead.car.lateral);
    if (sideGap < 2.2 && ahead.gap < 9) speedCap = ahead.car.speed - 0.5 + brain.driver.aggression;
  } else {
    brain.laneTarget *= 1 - dt * 0.6;
  }
  brain.lane += (brain.laneTarget - brain.lane) * Math.min(1, dt * 1.5);

  const look = Math.round((7 + speed * 0.42) / ds);
  const j = (car.index + look) % n;
  const off = clamp(line.offset[j] + brain.lane, -limit, limit);
  const tx = track.x[j] + track.nx[j] * off, ty = track.y[j] + track.ny[j] * off;
  const err = wrapAngle(Math.atan2(ty - car.y, tx - car.x) - car.heading);
  const dist = Math.max(4, Math.hypot(tx - car.x, ty - car.y));
  const delta = Math.atan((2 * car.wheelbase * Math.sin(err)) / dist);
  const steerLimit = car.spec.steer / (1 + speed / 28);
  let steer = clamp(delta / steerLimit, -1, 1);
  steer = clamp(steer + (car.driftAngle * 0.3) / Math.max(0.1, steerLimit), -1, 1);

  const k = (car.index + Math.round((2 + speed * 0.12) / ds)) % n;
  let target = brain.profile.brakeLimited[k] * pace;
  target = Math.min(target, speedCap);
  if (Math.abs(car.lateral) > track.width / 2) target *= 0.85;
  let throttle = 0, brake = 0;
  if (speed < target) throttle = clamp((target - speed) * 0.5 + 0.35, 0, 1);
  else if (speed > target + 0.6) brake = clamp((speed - target) * 0.35, 0, 1);
  const slide = Math.abs(car.driftAngle);
  if (slide > 0.2) throttle *= clamp(1 - (slide - 0.2) * 3, 0.15, 1);
  if (raceTime < brain.reaction) throttle = 0;
  return { steer, throttle, brake, handbrake: false };
}
