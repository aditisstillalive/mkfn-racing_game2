// Builds each circuit once (geometry, line, traps, boards, scenery) and caches per-car speed profiles.
import { CIRCUITS, circuitById } from '../data/circuits.js';
import { carById } from '../data/cars.js';
import { buildTrack, markRunoffTraps } from './trackGeometry.js';
import { computeRacingLine, computeSpeedProfile, placeBrakeBoards } from './racingLine.js';
import { layoutScenery } from './sceneryLayout.js';

const tracks = new Map();
const REFERENCE_CAR = 'mako';

export function getTrack(id) {
  if (!tracks.has(id)) {
    const track = buildTrack(circuitById(id));
    computeRacingLine(track);
    markRunoffTraps(track);
    const ref = carById(REFERENCE_CAR);
    track.profiles = new Map();
    const refProfile = getProfile(track, ref);
    placeBrakeBoards(track, refProfile, ref.topSpeed);
    track.scenery = layoutScenery(track);
    tracks.set(id, track);
  }
  return tracks.get(id);
}

export function getProfile(track, spec) {
  const key = `${spec.id}:${spec.grip.toFixed(3)}:${spec.brake.toFixed(2)}:${spec.powerToWeight.toFixed(1)}`;
  if (!track.profiles.has(key)) track.profiles.set(key, computeSpeedProfile(track, spec));
  return track.profiles.get(key);
}

export function circuitFacts(id) {
  const track = getTrack(id);
  return {
    length: track.length,
    corners: track.corners.length,
    heavyBraking: track.corners.filter((c) => c.heavyBraking).length,
    surface: track.theme.surface,
    refLap: getProfile(track, carById(REFERENCE_CAR)).lapTime,
    longestStraight: longestStraight(track),
  };
}

function longestStraight(track) {
  let best = 0, run = 0;
  for (let k = 0; k < track.n * 2; k += 1) {
    if (Math.abs(track.curv[k % track.n]) < 1 / 400) run += track.ds; else run = 0;
    best = Math.max(best, Math.min(run, track.length));
  }
  return best;
}

