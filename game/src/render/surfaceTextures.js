// Procedural tiling textures per theme: ground, asphalt, gravel, sand, snow, dirt, grass, water.
import { createRandom } from '../core/seededRandom.js';

const TILE = 256;
const METRES_PER_TEXEL = 0.12;
const cache = new Map();

function tileCanvas(draw, seed) {
  const c = document.createElement('canvas');
  c.width = TILE; c.height = TILE;
  const g = c.getContext('2d');
  draw(g, createRandom(seed));
  return c;
}

function speckle(g, rng, base, spots, count, rMin, rMax, alpha) {
  g.fillStyle = base;
  g.fillRect(0, 0, TILE, TILE);
  for (let i = 0; i < count; i += 1) {
    g.globalAlpha = alpha * (0.4 + rng.next() * 0.6);
    g.fillStyle = spots[Math.floor(rng.next() * spots.length)];
    const x = rng.next() * TILE, y = rng.next() * TILE, r = rMin + rng.next() * (rMax - rMin);
    for (const [ox, oy] of [[0, 0], [TILE, 0], [-TILE, 0], [0, TILE], [0, -TILE]]) {
      g.beginPath(); g.arc(x + ox, y + oy, r, 0, Math.PI * 2); g.fill();
    }
  }
  g.globalAlpha = 1;
}

const MAKERS = {
  ground: (theme) => (g, rng) => speckle(g, rng, theme.ground, theme.groundSpots, 900, 2, 9, 0.55),
  asphalt: (theme) => (g, rng) => speckle(g, rng, theme.asphalt, ['#000000', '#ffffff', '#55585e'], 2600, 0.5, 1.6, 0.12),
  dirt: () => (g, rng) => speckle(g, rng, '#8a6a48', ['#6e5236', '#a3825c', '#5c442d', '#b8966a'], 1800, 0.8, 3, 0.5),
  gravel: () => (g, rng) => speckle(g, rng, '#c9b48a', ['#a8946c', '#e3d3ae', '#8c7a58'], 3000, 0.8, 2.2, 0.7),
  sand: () => (g, rng) => speckle(g, rng, '#e0b47c', ['#d2a46c', '#ecc694', '#c89660'], 1400, 1, 4, 0.5),
  snow: () => (g, rng) => speckle(g, rng, '#f4f8fc', ['#dfe8f2', '#ffffff', '#cdd9e6'], 900, 1.5, 6, 0.6),
  grass: () => (g, rng) => speckle(g, rng, '#5f9446', ['#4d7433', '#6ea152', '#3f6329'], 1600, 1, 4, 0.5),
  concrete: () => (g, rng) => speckle(g, rng, '#3b3e46', ['#2f3238', '#474b54'], 1200, 1, 3, 0.5),
  water: (theme) => (g, rng) => {
    g.fillStyle = theme.water;
    g.fillRect(0, 0, TILE, TILE);
    g.strokeStyle = 'rgba(255,255,255,0.12)';
    g.lineWidth = 2;
    for (let i = 0; i < 26; i += 1) {
      const x = rng.next() * TILE, y = rng.next() * TILE, w = 14 + rng.next() * 30;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + w / 2, y - 4, x + w, y); g.stroke();
    }
  },
};

export function surfacePattern(ctx, kind, theme, seed = 7) {
  const key = ["ground", "asphalt", "water"].includes(kind) ? `${kind}:${theme.ground}:${theme.asphalt}:${theme.water}` : kind;
  if (!cache.has(key)) {
    const make = MAKERS[kind] || MAKERS.ground;
    const pattern = ctx.createPattern(tileCanvas(make(theme), seed + kind.length * 101), 'repeat');
    pattern.setTransform(new DOMMatrix().scale(METRES_PER_TEXEL));
    cache.set(key, pattern);
  }
  return cache.get(key);
}
