// Grip and rolling drag of every surface a tyre can touch, and the lookup of which one a point is on.
import { lateralOffset } from '../track/trackGeometry.js';

export const SURFACE_GRIP = { asphalt: 1, kerb: 0.94, dirt: 0.8, grass: 0.62, gravel: 0.52, sand: 0.55, snow: 0.6, concrete: 0.9 };
export const SURFACE_DRAG = { asphalt: 0, kerb: 0.02, dirt: 0.05, grass: 0.35, gravel: 0.9, sand: 0.8, snow: 0.45, concrete: 0.02 };
export const KERB_WIDTH = 1.4;

export function surfaceAt(track, i, px, py) {
  const signed = lateralOffset(track, i, px, py);
  const lat = Math.abs(signed);
  const half = track.width / 2;
  if (lat <= half - KERB_WIDTH) return track.theme.surface;
  if (lat <= half) return track.kerb[i] ? 'kerb' : track.theme.surface;
  if (lat <= half + track.runoff) return track.trapSide && track.trapSide[i] === Math.sign(signed) && lat > half + 1 ? track.theme.runoff : track.theme.verge;
  return 'wall';
}
