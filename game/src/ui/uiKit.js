// UI kit: 1280x800 logical frame, panels, fit-to-width text, bars, buttons with hit regions, palette.

export const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
export const MONO = 'ui-monospace, Menlo, Consolas, "Liberation Mono", monospace';
export const COLORS = {
  panel: 'rgba(9,13,24,0.80)', edge: 'rgba(255,255,255,0.10)', text: '#eef3ff', dim: '#8d99b3', white: '#ffffff', ink: '#111111',
  accent: '#19e3ff', gold: '#ffd166', green: '#7cff6b', red: '#ff4d5e', purple: '#c77dff', orange: '#ff9f43', ice: '#4cc9f0',
};

export function uiFrame(view) {
  const s = Math.min(view.w / 1280, view.h / 800);
  return { s, W: view.w / s, H: view.h / s };
}

export function beginUI(ctx, view, frame) {
  ctx.setTransform(view.dpr * frame.s, 0, 0, view.dpr * frame.s, 0, 0);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
}

export function panel(ctx, x, y, w, h, opts = {}) {
  const r = opts.radius ?? 10;
  ctx.fillStyle = opts.fill || COLORS.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = opts.stroke || COLORS.edge;
  ctx.lineWidth = opts.lineWidth || 1;
  ctx.stroke();
  if (opts.accent) {
    ctx.fillStyle = opts.accent;
    ctx.fillRect(x + r, y, Math.min(60, w - 2 * r), 3);
  }
}

const specCache = new Map();

// A text style is a short spec: numbers under 100 are the size, 100+ the weight, a COLORS name or #hex the
// colour, w<n> the width to fit, plus flags mono, italic, shadow, center, right, middle. '11 dim w120' is
// 11px weight-800 dim text shrunk to fit 120px.
function parseSpec(spec) {
  if (typeof spec !== 'string') return spec;
  if (specCache.has(spec)) return specCache.get(spec);
  const o = { size: 14, weight: 800, color: COLORS.text };
  for (const t of spec.split(' ')) {
    if (/^\d+$/.test(t)) { if (Number(t) < 100) o.size = Number(t); else o.weight = Number(t); }
    else if (t[0] === '#' || t.startsWith('rgb')) o.color = t;
    else if (COLORS[t]) o.color = COLORS[t];
    else if (/^w\d+$/.test(t)) o.maxWidth = Number(t.slice(1));
    else if (t === 'center' || t === 'right') o.align = t;
    else if (t === 'middle') o.baseline = t;
    else if (t) o[t] = true;
  }
  if (specCache.size > 400) specCache.clear();
  specCache.set(spec, o);
  return o;
}

export function text(ctx, str, x, y, spec = '') {
  const o = parseSpec(spec);
  let size = o.size || 16;
  const font = (s) => `${o.italic ? 'italic ' : ''}${o.weight || 800} ${s}px ${o.mono ? MONO : FONT}`;
  ctx.font = font(size);
  if (o.maxWidth) {
    while (size > 7 && ctx.measureText(str).width > o.maxWidth) ctx.font = font(--size);
  }
  ctx.textAlign = o.align || 'left';
  ctx.textBaseline = o.baseline || 'alphabetic';
  if (o.shadow) {
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillText(str, x + 2, y + 2);
  }
  ctx.fillStyle = o.color || COLORS.text;
  ctx.fillText(str, x, y);
  return ctx.measureText(str).width;
}

export function bar(ctx, x, y, w, h, value, color, bg = 'rgba(255,255,255,0.10)') {
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2); ctx.fill();
  const v = Math.max(0, Math.min(1, value));
  if (v > 0) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.roundRect(x, y, Math.max(h, w * v), h, h / 2); ctx.fill();
  }
}

export function dot(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
}

export function button(ctx, hits, label, x, y, w, h, action, opts = {}) {
  hits.push({ x, y, w, h, action });
  const m = opts.mouse;
  const active = opts.active || (m && m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h);
  panel(ctx, x, y, w, h, { fill: active ? 'rgba(25,227,255,0.18)' : 'rgba(255,255,255,0.05)', stroke: active ? COLORS.accent : COLORS.edge, radius: 8, lineWidth: active ? 2 : 1 });
  text(ctx, label, x + w / 2, y + h / 2 + 1, `${opts.size || 16} 700 center middle w${w - 16} ${active ? 'white' : 'text'}`);
}

export function stat(ctx, label, value, x, y, w, spec = '18') {
  text(ctx, label, x, y, `11 700 dim w${w}`);
  text(ctx, value, x, y + 20, `${spec} w${w}`);
}

export function countChip(ctx, count, label, x, y, color = COLORS.accent) {
  const value = String(count);
  ctx.font = `900 22px ${FONT}`;
  const cw = ctx.measureText(value).width;
  ctx.font = `800 13px ${FONT}`;
  const w = Math.max(110, 46 + cw + ctx.measureText(label).width);
  panel(ctx, x, y, w, 40, { fill: 'rgba(255,255,255,0.06)', stroke: color, radius: 20, lineWidth: 1.5 });
  text(ctx, value, x + 18, y + 28, `22 900 ${color}`);
  text(ctx, label, x + 28 + cw, y + 26, '13');
  return w;
}
