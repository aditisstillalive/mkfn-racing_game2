// Two-axle vehicle model: slip-angle tyres, friction ellipse, weight transfer, downforce, gears, tyre heat.
import { clamp, approach } from '../core/mathUtils.js';
import { SURFACE_GRIP, SURFACE_DRAG, surfaceAt } from './surfaceGrip.js';
import { nearestSample, lateralOffset } from '../track/trackGeometry.js';

const G = 9.81;
const PEAK_SLIP = 0.13;
const CG_HEIGHT = 0.3;
const IDLE_RPM = 1100;

export function createVehicle(spec, x, y, heading) {
  const wheelbase = spec.length * 0.6;
  const frontShare = spec.body === 'muscle' ? 0.46 : spec.body === 'kei' ? 0.52 : 0.5;
  return {
    spec, x, y, heading, vx: 0, vy: 0, yawRate: 0,
    wheelbase, cgFront: wheelbase * (1 - frontShare), cgRear: wheelbase * frontShare,
    inertia: (spec.mass * (spec.length ** 2 + spec.width ** 2)) / 12,
    dragCoef: (spec.powerToWeight * spec.mass) / spec.topSpeed ** 3,
    steer: 0, throttle: 0, brake: 0, handbrake: false,
    speed: 0, forwardSpeed: 0, gear: 1, rpm: IDLE_RPM, shiftFlash: 0, accelLong: 0, accelLat: 0,
    slipFront: 0, slipRear: 0, driftAngle: 0, drifting: false, wheelspin: 0,
    surface: 'asphalt', index: -1, lateral: 0, scrape: 0, impact: 0,
    tyreTemp: [70, 70, 70, 70], tyreWear: 1, draft: 0,
  };
}

function tyreCurve(alpha, falloff = 0.18) {
  const a = Math.abs(alpha);
  const f = a < PEAK_SLIP ? a / PEAK_SLIP : 1 - falloff * Math.min(1, (a - PEAK_SLIP) / 0.45);
  return Math.sign(alpha) * f;
}

function updateGearbox(car) {
  const { spec } = car;
  const frac = clamp(Math.abs(car.forwardSpeed) / spec.topSpeed, 0, 1.05);
  const gears = spec.gears;
  let gear = 1;
  for (let k = 1; k < gears; k += 1) if (frac > 0.04 + 0.96 * (k / gears) ** 1.25) gear = k + 1;
  const lo = gear === 1 ? 0 : 0.04 + 0.96 * ((gear - 1) / gears) ** 1.25;
  const hi = 0.04 + 0.96 * (gear / gears) ** 1.25;
  const within = clamp((frac - lo) / (hi - lo), 0, 1.05);
  if (gear !== car.gear) car.shiftFlash = gear > car.gear ? 0.18 : 0.1;
  car.gear = car.forwardSpeed < -0.5 ? 0 : gear;
  const floor = gear === 1 ? IDLE_RPM : spec.redline * 0.55;
  const target = floor + (spec.redline - floor) * within + car.wheelspin * 1800;
  car.rpm = clamp(car.rpm + (target - car.rpm) * 0.35, IDLE_RPM, spec.redline * 1.02);
}

export function stepVehicle(car, input, track, dt, locked = false) {
  const { spec } = car;
  const m = spec.mass;
  car.index = nearestSample(track, car.x, car.y, car.index);
  car.lateral = lateralOffset(track, car.index, car.x, car.y);
  const surface = surfaceAt(track, car.index, car.x, car.y);
  car.surface = surface === 'wall' ? track.theme.runoff : surface;
  const surfGrip = SURFACE_GRIP[car.surface] ?? 1;
  const looseFactor = 1 - (1 - surfGrip) * (1 - spec.looseSkill);
  const cos = Math.cos(car.heading), sin = Math.sin(car.heading);
  let vF = car.vx * cos + car.vy * sin;
  const vL = -car.vx * sin + car.vy * cos;
  const speed = Math.hypot(car.vx, car.vy);

  const steerLimit = spec.steer / (1 + speed / 28);
  car.steer = approach(car.steer, input.steer * steerLimit, (input.steer === 0 ? 5 : 2.6) * spec.steer * dt);
  car.throttle = approach(car.throttle, input.throttle, 6 * dt);
  car.brake = approach(car.brake, input.brake, 8 * dt);
  car.handbrake = !!input.handbrake;

  const mu = spec.grip * looseFactor * (1 + spec.downforce * speed * speed) * (0.88 + 0.12 * car.tyreWear);
  const a = car.cgFront, b = car.cgRear, wb = car.wheelbase;
  const transfer = clamp((m * car.accelLong * CG_HEIGHT) / wb, -m * G * 0.12, m * G * 0.12);
  const nFront = (m * G * b) / wb - transfer;
  const nRear = (m * G * a) / wb + transfer;

  const power = spec.powerToWeight * m;
  let drive = 0;
  let reverse = false;
  if (!locked) {
    if (input.brake > 0.5 && vF < 1 && input.throttle < 0.1) reverse = true;
    const launchAccel = 4.5 + spec.powerToWeight / 110;
    drive = reverse ? -car.brake * m * 3.5 * (vF > -8 ? 1 : 0) : car.throttle * m * Math.min(launchAccel, power / m / Math.max(Math.abs(vF), 1));
  }
  const rearCap = mu * (nFront + nRear) * 0.78;
  car.wheelspin = locked ? car.throttle : clamp((Math.abs(drive) - rearCap) / rearCap, 0, 1);
  drive = clamp(drive, -rearCap, rearCap);
  const brakeForce = reverse ? 0 : Math.min(car.brake * m * spec.brake, mu * (nFront + nRear) * 1.2);
  const drag = car.dragCoef * vF * Math.abs(vF) * (1 - car.draft * 0.35);
  const rolling = m * (0.12 * Math.sign(vF) * Math.min(1, Math.abs(vF)) + (SURFACE_DRAG[car.surface] ?? 0) * 0.13 * vF);
  let longForce = drive - drag - rolling - Math.sign(vF) * brakeForce * Math.min(1, Math.abs(vF) * 2);

  const vRef = Math.max(Math.abs(vF), 4);
  const dirSign = vF >= 0 ? 1 : -1;
  const slipF = Math.atan2(vL + car.yawRate * a, vRef) - car.steer * dirSign;
  const slipR = Math.atan2(vL - car.yawRate * b, vRef);
  const muFront = mu * (car.brake > 0.6 ? 0.97 : 1);
  let muRear = mu * spec.rearBalance * 1.08;
  if (car.handbrake) {
    muRear *= 0.4;
    longForce -= Math.sign(vF) * Math.min(Math.abs(vF) * m, m * 4);
  }
  const rearMax = muRear * nRear;
  const driveUse = Math.min(1, Math.abs(drive) / Math.max(1, rearCap));
  const rearLatCap = rearMax * Math.sqrt(Math.max(0.2, 1 - driveUse * driveUse * (0.35 + car.wheelspin * 0.5)));
  const fyFront = -muFront * nFront * tyreCurve(slipF);
  const fyRear = -rearLatCap * tyreCurve(slipR, 0.07);

  const cosS = Math.cos(car.steer), sinS = Math.sin(car.steer);
  const forceF = longForce - fyFront * sinS;
  const forceL = fyFront * cosS + fyRear;
  const torque = a * fyFront * cosS - b * fyRear - car.yawRate * car.inertia * 0.8;

  car.vx += ((forceF * cos - forceL * sin) / m) * dt;
  car.vy += ((forceF * sin + forceL * cos) / m) * dt;
  car.yawRate += (torque / car.inertia) * dt;
  if (Math.abs(vF) < 5) {
    const kinematic = (vF * Math.tan(car.steer)) / wb;
    car.yawRate += (kinematic - car.yawRate) * clamp(1 - Math.abs(vF) / 5, 0, 1) * 0.3;
  }
  if (locked) { car.vx = 0; car.vy = 0; car.yawRate = 0; }
  car.heading += car.yawRate * dt;
  car.x += car.vx * dt;
  car.y += car.vy * dt;

  vF = car.vx * Math.cos(car.heading) + car.vy * Math.sin(car.heading);
  car.accelLong = forceF / m;
  car.accelLat = forceL / m;
  car.forwardSpeed = vF;
  car.speed = Math.hypot(car.vx, car.vy);
  car.slipFront = slipF;
  car.slipRear = slipR;
  car.driftAngle = car.speed > 3 ? Math.atan2(-car.vx * Math.sin(car.heading) + car.vy * Math.cos(car.heading), Math.abs(vF)) : 0;
  car.drifting = car.speed > 12 && Math.abs(car.driftAngle) > 0.17;
  car.shiftFlash = Math.max(0, car.shiftFlash - dt);
  updateGearbox(car);
  updateTyres(car, dt);
}

function updateTyres(car, dt) {
  const v = car.speed;
  const front = Math.abs(car.slipFront) * v * 0.9 + car.brake * v * 0.25;
  const rear = Math.abs(car.slipRear) * v + car.wheelspin * 30 + (car.handbrake ? v * 0.4 : 0);
  const side = clamp(car.accelLat / 12, -1, 1);
  const work = [front * (1 + side * 0.6), front * (1 - side * 0.6), rear * (1 + side * 0.6), rear * (1 - side * 0.6)];
  for (let w = 0; w < 4; w += 1) {
    const target = 62 + work[w] * 3.2 + v * 0.25;
    car.tyreTemp[w] += (target - car.tyreTemp[w]) * Math.min(1, dt * 0.6);
  }
  car.tyreWear = Math.max(0.55, car.tyreWear - (front + rear) * dt * 0.00009);
}
