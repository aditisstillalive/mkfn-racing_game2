// Career progress: credits, owned cars, upgrade levels, each cup's results and standings, unlocks and medals.
import { CUPS, UPGRADES } from '../data/careerCups.js';
import { CARS, carById } from '../data/cars.js';
import { RIVALS } from '../data/drivers.js';

const SAVE_KEY = 'ribbonline.career.v1';

export function newCareer() {
  return {
    credits: 2500, owned: ['pip', 'bramble'], selectedCar: 'bramble',
    upgrades: Object.fromEntries(CARS.map((c) => [c.id, { engine: 0, tyres: 0, brakes: 0 }])),
    cups: CUPS.map(() => ({ results: [] })), races: 0, wins: 0, podiums: 0, driftTotal: 0, bestFinish: null,
  };
}

export function loadCareer() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) return { ...newCareer(), ...JSON.parse(raw) };
  } catch { /* private mode or corrupt save: start fresh */ }
  return newCareer();
}

export function saveCareer(career) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(career)); } catch { /* storage unavailable */ }
}

export function cupRivals(cupIndex) {
  return CUPS[cupIndex].rivals.map((code) => RIVALS.find((r) => r.code === code));
}

export function cupStandings(career, cupIndex) {
  const table = new Map();
  const add = (code, name, color, isPlayer) => {
    if (!table.has(code)) table.set(code, { code, name, color, isPlayer, points: 0, wins: 0, podiums: 0 });
    return table.get(code);
  };
  add('YOU', 'You', '#19e3ff', true);
  for (const r of cupRivals(cupIndex)) add(r.code, r.name, r.color, false);
  for (const result of career.cups[cupIndex].results) {
    for (const row of result.rows) {
      const entry = add(row.code, row.name, row.color, row.code === 'YOU');
      entry.points += row.points;
      if (row.position === 1) entry.wins += 1;
      if (row.position <= 3) entry.podiums += 1;
    }
  }
  return [...table.values()].sort((a, b) => b.points - a.points || b.wins - a.wins);
}

export function cupUnlocked(career, cupIndex) {
  if (cupIndex === 0) return true;
  const prev = career.cups[cupIndex - 1];
  if (prev.results.length < CUPS[cupIndex - 1].events.length) return false;
  const place = cupStandings(career, cupIndex - 1).findIndex((r) => r.isPlayer) + 1;
  return place <= 3;
}

// A finished cup without a podium keeps the next one locked: racing it again clears its results (credits stay).
export function cupNeedsRetry(career, cupIndex) {
  return nextEvent(career, cupIndex) >= CUPS[cupIndex].events.length && cupIndex + 1 < CUPS.length && !cupUnlocked(career, cupIndex + 1);
}

export function retryCup(career, cupIndex) {
  career.cups[cupIndex].results = [];
  saveCareer(career);
}

export function nextEvent(career, cupIndex) {
  return career.cups[cupIndex].results.length;
}

export function recordCareerRace(career, cupIndex, classification) {
  const cup = CUPS[cupIndex];
  const rows = classification.map((c) => ({ code: c.driver.code, name: c.driver.name, color: c.driver.color, position: c.position, points: c.points + (c.fastestLap ? 1 : 0), bestLap: c.bestLap }));
  const me = classification.find((c) => c.isPlayer);
  career.cups[cupIndex].results.push({ rows, position: me.position, car: me.car.id });
  const purse = Math.round(cup.purse * Math.max(0, (9 - me.position) / 8));
  const driftBonus = Math.round(me.drift / 20);
  const earned = purse + driftBonus + (me.fastestLap ? 250 : 0);
  career.credits += earned;
  career.races += 1;
  if (me.position === 1) career.wins += 1;
  if (me.position <= 3) career.podiums += 1;
  career.driftTotal += me.drift;
  career.bestFinish = Math.min(career.bestFinish ?? 99, me.position);
  if (career.cups[cupIndex].results.length === cup.events.length) {
    for (const next of CUPS[cupIndex + 1]?.cars ?? []) if (!career.owned.includes(next) && cupUnlocked(career, cupIndex + 1)) career.owned.push(next);
  }
  saveCareer(career);
  return earned;
}

export function buyUpgrade(career, carId, upgradeId) {
  const levels = career.upgrades[carId];
  const def = UPGRADES.find((u) => u.id === upgradeId);
  const level = levels[upgradeId];
  if (level >= def.costs.length || career.credits < def.costs[level]) return false;
  career.credits -= def.costs[level];
  levels[upgradeId] += 1;
  saveCareer(career);
  return true;
}

export function buyCar(career, carId) {
  const car = carById(carId);
  if (career.owned.includes(carId) || career.credits < car.price) return false;
  career.credits -= car.price;
  career.owned.push(carId);
  saveCareer(career);
  return true;
}
