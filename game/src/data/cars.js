// The six car classes; every number feeds the vehicle model and the garage stat bars.

export const CARS = [
  {
    id: 'vesper', name: 'Vesper F-Open', maker: 'Vesper Works', body: 'open', length: 4.9, width: 1.9,
    mass: 640, powerToWeight: 430, topSpeed: 84, grip: 1.12, downforce: 0.00011, brake: 17, steer: 0.36,
    rearBalance: 1.0, looseSkill: 0.0, gears: 8, redline: 13000, price: 9000,
    blurb: 'Exposed wheels, two wings, no forgiveness.',
  },
  {
    id: 'kestrel', name: 'Kestrel LMP', maker: 'Kestrel Aero', body: 'proto', length: 4.8, width: 2.0,
    mass: 900, powerToWeight: 400, topSpeed: 81, grip: 1.08, downforce: 0.0001, brake: 15.5, steer: 0.34,
    rearBalance: 1.0, looseSkill: 0.05, gears: 7, redline: 9500, price: 7500,
    blurb: 'Closed prototype that glues itself down at speed.',
  },
  {
    id: 'mako', name: 'Mako GT', maker: 'Mako Motor Co', body: 'gt', length: 4.6, width: 2.0,
    mass: 1250, powerToWeight: 310, topSpeed: 73, grip: 1.04, downforce: 0.00004, brake: 12.5, steer: 0.38,
    rearBalance: 0.98, looseSkill: 0.1, gears: 6, redline: 8200, price: 4200,
    blurb: 'The balanced grand tourer. Brakes late, turns in clean.',
  },
  {
    id: 'ironhide', name: 'Ironhide V8', maker: 'Ironhide Bros', body: 'muscle', length: 5.0, width: 2.05,
    mass: 1550, powerToWeight: 330, topSpeed: 71, grip: 0.95, downforce: 0, brake: 10, steer: 0.37,
    rearBalance: 0.95, looseSkill: 0.15, gears: 5, redline: 6800, price: 3800,
    blurb: 'Long hood, huge torque, brakes like a promise.',
  },
  {
    id: 'bramble', name: 'Bramble R4', maker: 'Bramble Rallye', body: 'rally', length: 4.1, width: 1.85,
    mass: 1180, powerToWeight: 255, topSpeed: 63, grip: 1.0, downforce: 0.00002, brake: 11.5, steer: 0.42,
    rearBalance: 0.95, looseSkill: 0.55, gears: 6, redline: 7600, price: 2000,
    blurb: 'Hatchback on stilts. Throws itself sideways on dirt.',
  },
  {
    id: 'pip', name: 'Pip Kei Sport', maker: 'Pip Motors', body: 'kei', length: 3.4, width: 1.5,
    mass: 720, powerToWeight: 175, topSpeed: 52, grip: 1.0, downforce: 0, brake: 11, steer: 0.46,
    rearBalance: 0.97, looseSkill: 0.25, gears: 5, redline: 8500, price: 0,
    blurb: 'Tiny, boxy and impossible to unsettle.',
  },
];

export function carById(id) {
  return CARS.find((c) => c.id === id) || CARS[2];
}

export function carRatings(car) {
  return {
    speed: (car.topSpeed - 45) / 42,
    accel: (car.powerToWeight - 140) / 310,
    grip: (car.grip - 0.9) / 0.25 + car.downforce * 2200,
    braking: (car.brake - 8) / 10,
    dirt: 0.15 + car.looseSkill * 1.4,
  };
}

export function upgradedCar(car, upgrades = { engine: 0, tyres: 0, brakes: 0 }) {
  return {
    ...car,
    powerToWeight: car.powerToWeight * (1 + 0.045 * upgrades.engine),
    topSpeed: car.topSpeed * (1 + 0.015 * upgrades.engine),
    grip: car.grip * (1 + 0.025 * upgrades.tyres),
    brake: car.brake * (1 + 0.06 * upgrades.brakes),
  };
}

// Fastest first, by reference lap: Bramble out-laps Ironhide on five of the six circuits (all but Mossdeep).
const PACE_ORDER = ['vesper', 'kestrel', 'mako', 'bramble', 'ironhide', 'pip'];

// A quick race grid: the player's class with the classes either side of it in pace, so a field mixes
// silhouettes and handling yet stays close. Returns one car id per grid slot.
export function mixedField(carId, size = 8) {
  const i = Math.max(0, PACE_ORDER.indexOf(carId));
  const near = [PACE_ORDER[i], PACE_ORDER[Math.max(0, i - 1)], PACE_ORDER[Math.min(PACE_ORDER.length - 1, i + 1)]];
  const pool = [...new Set(near)];
  return Array.from({ length: size }, (_, k) => pool[k % pool.length]);
}
