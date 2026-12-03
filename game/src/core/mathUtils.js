// Small numeric helpers shared by physics, AI and rendering.

export const TAU = Math.PI * 2;

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function wrapAngle(a) {
  a = (a + Math.PI) % TAU;
  if (a < 0) a += TAU;
  return a - Math.PI;
}

export function approach(v, target, step) {
  return v < target ? Math.min(v + step, target) : Math.max(v - step, target);
}

export function smoothing(rate, dt) {
  return 1 - Math.exp(-rate * dt);
}

export function formatTime(t, short = false) {
  if (!Number.isFinite(t) || t < 0) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  const ss = s.toFixed(3).padStart(6, '0');
  return short && m === 0 ? ss : `${m}:${ss}`;
}

export function formatGap(t) {
  if (!Number.isFinite(t)) return '';
  return (t >= 0 ? '+' : '-') + Math.abs(t).toFixed(3);
}
