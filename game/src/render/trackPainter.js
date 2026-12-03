// Paints a circuit: ground, water, barriers, verges, traps, asphalt, kerbs, start line, boards, scenery.
import { surfacePattern } from './surfaceTextures.js';
import { createRandom } from '../core/seededRandom.js';

const BARRIERS = {
  armco: ['#9aa3ad', '#e6ebf0'], tyres: ['#1b1b1d', '#e04f3a'], concrete: ['#b9bcc2', '#eceef1'],
  snowbank: ['#c9d9ea', '#ffffff'], logs: ['#5b3d24', '#8a6340'],
};
const TAU = Math.PI * 2;

function pathThrough(count, point, closed) {
  const p = new Path2D();
  for (let k = 0; k < count; k += 1) {
    const [x, y] = point(k);
    if (k) p.lineTo(x, y); else p.moveTo(x, y);
  }
  if (closed) p.closePath();
  return p;
}

function offsetPath(track, offset, from = 0, to = track.n, closed = true) {
  return pathThrough(to - from + 1, (k) => {
    const i = (from + k + track.n) % track.n;
    return [track.x[i] + track.nx[i] * offset, track.y[i] + track.ny[i] * offset];
  }, closed);
}

function kerbRuns(track) {
  const runs = [];
  let start = -1;
  for (let k = 0; k <= track.n; k += 1) {
    const on = k < track.n && track.kerb[k];
    if (on && start < 0) start = k;
    if (!on && start >= 0) { runs.push([start, k - 1]); start = -1; }
  }
  return runs;
}

export function trackPaint(track) {
  if (track.paint) return track.paint;
  const half = track.width / 2, { line, n } = track;
  track.paint = {
    centre: offsetPath(track, 0),
    line: pathThrough(n, (i) => [line.x[i], line.y[i]], true),
    edgeL: offsetPath(track, half - 0.35), edgeR: offsetPath(track, -half + 0.35),
    kerbs: kerbRuns(track).flatMap(([a, b]) => [offsetPath(track, half - 0.7, a - 3, b + 3, false), offsetPath(track, -half + 0.7, a - 3, b + 3, false)]),
    traps: trapPolygons(track, half),
  };
  return track.paint;
}

function trapPolygons(track, half) {
  const polys = [], side = track.trapSide;
  const at = (j, o) => [track.x[j] + track.nx[j] * o, track.y[j] + track.ny[j] * o];
  for (let k = 0; k < track.n; k += 1) {
    const s = side[k];
    if (!s) continue;
    let end = k;
    while (end + 1 < track.n && side[end + 1] === s) end += 1;
    const len = end - k + 1;
    polys.push(pathThrough(len * 2, (m) => {
      if (m >= len) return at(end - (m - len), (half + 1) * s);
      const j = k + m, taper = Math.max(0.25, Math.min(1, m / 12, (end - j) / 12));
      return at(j, (half + 1.2 + (track.runoff - 1.2) * taper) * s);
    }, true));
    k = end;
  }
  return polys;
}

export function paintGround(ctx, track, b) {
  ctx.fillStyle = surfacePattern(ctx, 'ground', track.theme);
  ctx.fillRect(b.x0, b.y0, b.x1 - b.x0, b.y1 - b.y0);
  const water = track.scenery.water;
  if (!water) return;
  const south = water.side === 'south';
  const y0 = south ? water.edge : b.y0, y1 = south ? b.y1 : water.edge;
  if (y1 <= y0) return;
  ctx.fillStyle = south ? '#e8d3a2' : '#4a4f5a';
  ctx.fillRect(b.x0, south ? y0 - 8 : y1 - 1, b.x1 - b.x0, south ? 12 : 9);
  ctx.fillStyle = surfacePattern(ctx, 'water', track.theme);
  ctx.fillRect(b.x0, y0, b.x1 - b.x0, y1 - y0);
}

export function paintTrack(ctx, track) {
  const theme = track.theme, paint = trackPaint(track), wide = track.width + track.runoff * 2;
  const [barrier, barrierTop] = BARRIERS[theme.barrier];
  const stroke = (style, width, path = paint.centre) => {
    ctx.strokeStyle = style;
    ctx.lineWidth = width;
    ctx.stroke(path);
  };
  ctx.lineJoin = 'round';
  ctx.lineCap = 'butt';
  stroke('rgba(0,0,0,0.35)', wide + 4.2);
  stroke(barrier, wide + 2.6);
  stroke(barrierTop, wide + 1.3);
  stroke(surfacePattern(ctx, theme.verge, theme), wide);
  ctx.fillStyle = surfacePattern(ctx, theme.runoff, theme);
  for (const trap of paint.traps) ctx.fill(trap);
  stroke('rgba(0,0,0,0.25)', track.width + 1);
  const dirt = theme.surface === 'dirt';
  stroke(surfacePattern(ctx, dirt ? 'dirt' : 'asphalt', theme), track.width);
  stroke(dirt ? 'rgba(60,40,20,0.28)' : 'rgba(0,0,0,0.16)', 2.8, paint.line);
  if (theme.line) {
    stroke(theme.line, 0.3, paint.edgeL);
    stroke(theme.line, 0.3, paint.edgeR);
  }
  for (const kerb of paint.kerbs) {
    ctx.setLineDash([]);
    stroke(theme.kerb[1], 1.4, kerb);
    ctx.setLineDash([1.8, 1.8]);
    stroke(theme.kerb[0], 1.4, kerb);
  }
  ctx.setLineDash([]);
  paintStartLine(ctx, track);
  paintBrakeBoards(ctx, track);
}

function atSample(ctx, track, i, offset = 0, turn = 0) {
  ctx.save();
  ctx.translate(track.x[i] + track.nx[i] * offset, track.y[i] + track.ny[i] * offset);
  ctx.rotate(track.heading[i] + turn);
}

function label(ctx, str, x, y, px, maxWidth) {
  ctx.font = `bold ${px}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y, maxWidth);
}

function paintStartLine(ctx, track) {
  const half = Math.floor(track.width / 2);
  atSample(ctx, track, 0);
  for (let row = 0; row < 3; row += 1) {
    for (let col = -half; col < half; col += 1) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#111' : '#f5f5f5';
      ctx.fillRect(-row, col, 1, 1);
    }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 0.25;
  ctx.beginPath();
  for (let slot = 0; slot < 8; slot += 1) {
    const x = -9 - slot * 7.5, side = slot % 2 === 0 ? -3.2 : 3.2;
    ctx.moveTo(x - 1.4, side - 1.4); ctx.lineTo(x, side - 1.4); ctx.lineTo(x, side + 1.4); ctx.lineTo(x - 1.4, side + 1.4);
  }
  ctx.stroke();
  ctx.restore();
}

function paintBrakeBoards(ctx, track) {
  for (const board of track.brakeBoards) {
    atSample(ctx, track, board.index, (track.width / 2 + 2.2) * board.side);
    ctx.rotate(-track.heading[board.index]);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-1.3, -0.7, 3.2, 2.2);
    ctx.fillStyle = board.metres === 50 ? '#ffd23f' : '#ffffff';
    ctx.fillRect(-1.6, -1.1, 3.2, 2.2);
    ctx.fillStyle = '#111';
    label(ctx, String(board.metres), 0, 0.1, 1.5);
    ctx.restore();
  }
}

export function paintScenery(ctx, track, b, layer) {
  for (const p of track.scenery.props) {
    if (p.x + p.r * 2 < b.x0 || p.x - p.r * 2 > b.x1 || p.y + p.r * 2 < b.y0 || p.y - p.r * 2 > b.y1) continue;
    const low = p.kind === 'board' || p.kind === 'tyres' || p.kind === 'stand';
    if ((layer === 'low') === low) PROPS[p.kind]?.(ctx, p, track.theme.night);
  }
}

function shadow(ctx, x, y, r, k = 1) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(x + r * 0.45 * k, y + r * 0.6 * k, r, r * 0.85, 0, 0, TAU);
  ctx.fill();
}

function blob(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
}

function oval(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
}

function polygon(ctx, pts, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (const [x, y] of pts) ctx.lineTo(x, y);
  ctx.closePath(); ctx.fill();
}

function local(ctx, p) {
  ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rot);
}

const ring = (count, radius) => Array.from({ length: count }, (_, k) => {
  const a = (k / count) * TAU, r = radius(k);
  return [Math.cos(a) * r, Math.sin(a) * r];
});

const PROPS = {
  palm(ctx, p) {
    shadow(ctx, p.x, p.y, p.r * 0.8, 1.6);
    local(ctx, p);
    for (let k = 0; k < 7; k += 1) {
      ctx.rotate(TAU / 7);
      oval(ctx, p.r * 0.55, 0, p.r * 0.55, p.r * 0.16, p.tone > 0.5 ? '#2f8f3a' : '#3c9e45');
    }
    blob(ctx, 0, 0, p.r * 0.18, '#7a5a2e');
    ctx.restore();
  },
  bush(ctx, p) {
    shadow(ctx, p.x, p.y, p.r * 0.9, 0.6);
    blob(ctx, p.x - p.r * 0.3, p.y, p.r * 0.7, '#3f7d32');
    blob(ctx, p.x + p.r * 0.3, p.y - p.r * 0.2, p.r * 0.65, '#4f9140');
    blob(ctx, p.x, p.y + p.r * 0.3, p.r * 0.55, '#5aa04a');
  },
  rock(ctx, p) {
    shadow(ctx, p.x, p.y, p.r * 0.8, 0.5);
    local(ctx, p);
    polygon(ctx, ring(7, (k) => p.r * (0.7 + ((k * 37) % 10) / 30)), p.tone > 0.5 ? '#8d8a85' : '#a19c94');
    oval(ctx, -p.r * 0.2, -p.r * 0.25, p.r * 0.4, p.r * 0.25, 'rgba(255,255,255,0.18)');
    ctx.restore();
  },
  cactus(ctx, p) {
    shadow(ctx, p.x, p.y, p.r * 0.6, 1.4);
    local(ctx, p);
    ctx.fillStyle = '#4f8a3c';
    ctx.fillRect(-p.r, -0.3, p.r * 2, 0.6);
    blob(ctx, 0, 0, 0.55, '#5f9e48');
    ctx.restore();
  },
  mesa(ctx, p) {
    const rng = createRandom(Math.floor(p.tone * 1e6));
    const pts = ring(11, () => 1).map(([x, y]) => [x * p.r * (0.7 + rng.next() * 0.45), y * p.r * (0.7 + rng.next() * 0.45)]);
    const layer = (scale, d, color) => polygon(ctx, pts.map(([x, y]) => [p.x + x * scale + d[0] * p.r, p.y + y * scale + d[1] * p.r]), color);
    layer(1.02, [0.25, 0.3], 'rgba(60,20,5,0.35)');
    layer(1, [0, 0], '#9c4f2c');
    layer(0.82, [-0.05, -0.06], '#b8653a');
    layer(0.6, [-0.09, -0.1], '#cf7c4b');
  },
  pine(ctx, p, night, snow = false) {
    shadow(ctx, p.x, p.y, p.r * 0.85, 1.5);
    local(ctx, p);
    (snow ? ['#1f4a3a', '#2c5e49', '#e9f1f7'] : ['#1d4a24', '#28602f', '#357a3b']).forEach((color, k) => {
      const r = p.r * (1 - k * 0.3);
      polygon(ctx, ring(16, (j) => (j % 2 ? r * 0.62 : r)), color);
    });
    ctx.restore();
  },
  snowpine(ctx, p, night) { PROPS.pine(ctx, p, night, true); },
  oak(ctx, p) {
    shadow(ctx, p.x, p.y, p.r, 1.3);
    blob(ctx, p.x, p.y, p.r, '#2e5e27');
    blob(ctx, p.x - p.r * 0.3, p.y - p.r * 0.25, p.r * 0.55, '#3d7533');
    blob(ctx, p.x + p.r * 0.35, p.y - p.r * 0.1, p.r * 0.45, '#468239');
  },
  building(ctx, p, night) {
    const w = p.r * 1.4, h = p.r, x0 = p.x - w / 2, y0 = p.y - h / 2, tone = Math.floor(p.tone * 3);
    const rect = (color, x, y, rw, rh) => { ctx.fillStyle = color; ctx.fillRect(x, y, rw, rh); };
    rect('rgba(0,0,0,0.45)', x0 + 3, y0 + 4, w, h);
    rect(night ? ['#2b3040', '#353a4c', '#262a36'][tone] : ['#c7c2b8', '#a9b4c0', '#d8cfc0'][tone], x0, y0, w, h);
    rect('rgba(255,255,255,0.08)', x0 + 1, y0 + 1, w - 2, h * 0.3);
    for (let k = 0; k < Math.floor(w / 3); k += 1) {
      if (night && (k * 7 + Math.floor(p.tone * 10)) % 3 === 0) continue;
      rect(night ? '#ffd27a' : '#6d7682', x0 + 1.5 + k * 3, y0 + 0.6, 1.4, 0.7);
      rect(night ? '#ffd27a' : '#6d7682', x0 + 1.5 + k * 3, y0 + h - 1.3, 1.4, 0.7);
    }
    rect(night ? '#3e4558' : '#8b929c', p.x - 2, p.y - 1.5, 4, 3);
  },
  lamp(ctx, p) {
    blob(ctx, p.x + 0.4, p.y + 0.5, 0.7, 'rgba(0,0,0,0.4)');
    blob(ctx, p.x, p.y, 0.6, '#d9dde3');
  },
  stand(ctx, p) {
    const len = 38, depth = 13, row = depth / 6, toward = -p.side;
    local(ctx, p);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-len / 2 + 1.5, -depth / 2 + 2, len, depth);
    for (let k = 0; k < 6; k += 1) {
      ctx.fillStyle = k % 2 ? '#5b6270' : '#6c7482';
      ctx.fillRect(-len / 2, toward > 0 ? depth / 2 - (k + 1) * row : -depth / 2 + k * row, len, row);
    }
    const rng = createRandom(Math.floor(p.tone * 1e6) + 3);
    const crowd = ['#e63946', '#f1faee', '#ffb703', '#219ebc', '#8ecae6', '#fb8500', '#2a9d8f'];
    for (let k = 0; k < 260; k += 1) {
      ctx.fillStyle = crowd[Math.floor(rng.next() * crowd.length)];
      ctx.fillRect(-len / 2 + rng.next() * len, -depth / 2 + rng.next() * depth, 0.55, 0.55);
    }
    ctx.fillStyle = 'rgba(230,235,240,0.9)';
    ctx.fillRect(-len / 2, toward > 0 ? -depth / 2 - 1 : depth / 2, len, 1.2);
    ctx.restore();
  },
  tyres(ctx, p) {
    blob(ctx, p.x, p.y, 0.9, '#151515');
    blob(ctx, p.x, p.y, 0.4, p.tone % 2 ? '#e04f3a' : '#f2f2f2');
  },
  board(ctx, p) {
    local(ctx, p);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(-p.r / 2 + 0.3, -0.2, p.r, 1.5);
    ctx.fillStyle = ['#0b3d91', '#c1121f', '#1b998b', '#f77f00'][Math.floor(p.tone * 4)];
    ctx.fillRect(-p.r / 2, -0.7, p.r, 1.4);
    ctx.fillStyle = '#ffffff';
    label(ctx, p.text, 0, 0.05, 0.95, p.r - 0.6);
    ctx.restore();
  },
};

function glow(ctx, x, y, r, rgb, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb},${alpha})`);
  g.addColorStop(1, `rgba(${rgb},0)`);
  return g;
}

export function paintNightLights(ctx, track, b, cars) {
  if (!track.theme.night) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of track.scenery.props) {
    if (p.kind !== 'lamp' || p.x < b.x0 || p.x > b.x1 || p.y < b.y0 || p.y > b.y1) continue;
    ctx.fillStyle = glow(ctx, p.x, p.y, 22, '255,190,110', 0.32);
    ctx.fillRect(p.x - 22, p.y - 22, 44, 44);
  }
  for (const car of cars) {
    const c = Math.cos(car.heading), s = Math.sin(car.heading);
    const fx = car.x + c * car.spec.length * 0.5, fy = car.y + s * car.spec.length * 0.5;
    polygon(ctx, [[fx, fy], [fx + c * 22 - s * 6, fy + s * 22 + c * 6], [fx + c * 22 + s * 6, fy + s * 22 - c * 6]],
      glow(ctx, fx + c * 10, fy + s * 10, 16, '255,250,220', 0.16));
  }
  ctx.restore();
}

export function paintStartGantry(ctx, track, lightsOn, flag) {
  const half = track.width / 2 + track.runoff * 0.6;
  atSample(ctx, track, 0);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(0.8, -half + 1.4, 1.6, half * 2);
  ctx.fillStyle = '#2b2f36';
  ctx.fillRect(-0.4, -half, 1.6, half * 2);
  ctx.fillStyle = '#d0d4da';
  ctx.fillRect(-0.4, -half, 1.6, 0.3);
  for (let k = 0; k < 5; k += 1) {
    const on = k < lightsOn;
    if (on) blob(ctx, 0.4, -4 + k * 2, 1.6, 'rgba(255,40,40,0.25)');
    blob(ctx, 0.4, -4 + k * 2, 0.6, on ? '#ff2d2d' : '#3c1414');
  }
  if (flag) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#f5f5f5';
    label(ctx, 'FINISH', 0, -1.1, 1.1);
  }
  ctx.restore();
}
