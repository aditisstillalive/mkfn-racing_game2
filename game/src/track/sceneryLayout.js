// Seeded scenery per theme: trees, rocks, mesas, buildings, lamps, grandstands, tyre stacks, sponsor boards.
import { createRandom, hashString } from '../core/seededRandom.js';
import { distanceToCentre } from './trackGeometry.js';

const SPONSORS = ['VOLTA FUEL', 'NIMBUS COLA', 'ORBITAL OIL', 'GRIPLINE TYRES', 'KESTREL AERO', 'HALO TIMING', 'RUSTWAY', 'BRIGHTMILE'];
const PROP_SIZE = { palm: [3, 5], bush: [1.5, 3], rock: [1.5, 4], cactus: [1.2, 2.2], mesa: [14, 30], snowpine: [3, 5.5],
  pine: [3, 5.5], oak: [4, 7], building: [10, 24], lamp: [0.6, 0.6], stand: [10, 18] };

export function layoutScenery(track) {
  const rng = createRandom(hashString(track.id) ^ 0x5eed);
  const { theme } = track;
  const b = track.bounds;
  const margin = 140;
  const area = { x0: b.minX - margin, y0: b.minY - margin, x1: b.maxX + margin, y1: b.maxY + margin };
  const clearance = track.width / 2 + track.runoff + 5;
  const props = [];
  const water = makeWater(track, area);
  const inWater = (x, y) => water && (water.side === 'south' ? y > water.edge : y < water.edge);

  const reserved = [];
  for (const offsetS of [-70, -25, 20, 65]) {
    const i = (Math.round(offsetS / track.ds) + track.n) % track.n;
    for (const side of [1, -1]) {
      const d = clearance + 9;
      const x = track.x[i] + track.nx[i] * d * side, y = track.y[i] + track.ny[i] * d * side;
      if (distanceToCentre(track, x, y) < d - 2 || inWater(x, y)) continue;
      props.push({ kind: 'stand', x, y, r: 20, rot: track.heading[i], side, tone: rng.next() });
      reserved.push([x, y, 21]);
      break;
    }
  }

  const kinds = Object.entries(theme.props);
  const total = kinds.reduce((s, [, w]) => s + w, 0);
  const count = Math.round(((area.x1 - area.x0) * (area.y1 - area.y0)) / (theme.night ? 900 : 520));
  for (let k = 0; k < count; k += 1) {
    const x = rng.range(area.x0, area.x1), y = rng.range(area.y0, area.y1);
    if (inWater(x, y)) continue;
    let roll = rng.next() * total, kind = kinds[0][0];
    for (const [name, w] of kinds) { roll -= w; if (roll <= 0) { kind = name; break; } }
    const [lo, hi] = PROP_SIZE[kind] || [2, 4];
    const r = rng.range(lo, hi);
    const reach = kind === 'mesa' ? r * 1.25 : kind === 'building' ? r * 0.9 : r;
    if (distanceToCentre(track, x, y) < clearance + reach) continue;
    if (reserved.some(([bx, by, br]) => Math.hypot(bx - x, by - y) < br + reach)) continue;
    if (kind === 'mesa' || kind === 'building') reserved.push([x, y, reach]);
    props.push({ kind, x, y, r, rot: rng.range(0, Math.PI * 2), tone: rng.next() });
  }

  const wallD = track.width / 2 + track.runoff + 1.2;
  for (let i = 0; i < track.n; i += 1) {
    const s = i * track.ds;
    if (theme.night && i % Math.round(38 / track.ds) === 0) {
      for (const side of [1, -1]) props.push({ kind: 'lamp', x: track.x[i] + track.nx[i] * (wallD + 1.5) * side, y: track.y[i] + track.ny[i] * (wallD + 1.5) * side, r: 0.6, rot: 0, tone: 0 });
    }
    if (Math.abs(track.curv[i]) < 1 / 500 && i % Math.round(110 / track.ds) === 0 && s > 60) {
      const side = rng.chance(0.5) ? 1 : -1;
      props.push({ kind: 'board', x: track.x[i] + track.nx[i] * (wallD + 0.8) * side, y: track.y[i] + track.ny[i] * (wallD + 0.8) * side,
        r: 9, rot: track.heading[i], text: SPONSORS[Math.floor(rng.next() * SPONSORS.length)], tone: rng.next() });
    }
  }
  for (const corner of track.corners) {
    const i = corner.apex, side = -corner.dir;
    for (let k = -4; k <= 4; k += 1) {
      const j = (i + k * 3 + track.n) % track.n;
      props.push({ kind: 'tyres', x: track.x[j] + track.nx[j] * (wallD + 0.9) * side, y: track.y[j] + track.ny[j] * (wallD + 0.9) * side, r: 0.9, rot: 0, tone: k });
    }
  }
  props.sort((p, q) => (p.kind === 'mesa' ? -1 : 0) - (q.kind === 'mesa' ? -1 : 0));
  return { props, water };
}

function makeWater(track, area) {
  const side = track.circuit.waterSide;
  if (!side || !track.theme.water) return null;
  const pad = track.width / 2 + track.runoff + 40;
  const edge = side === 'south' ? track.bounds.maxY + pad : track.bounds.minY - pad;
  return { side, edge, area };
}
