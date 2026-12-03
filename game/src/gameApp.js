// Screen flow (title, setup, career, race, results), the frame loop, input routing and race-to-career wiring.
import { createRace, advanceRace, classify } from './race/raceSession.js';
import { CUPS } from './data/careerCups.js';
import { CARS, mixedField } from './data/cars.js';
import { CIRCUITS } from './data/circuits.js';
import { createEffects, updateEffects } from './render/raceEffects.js';
import { createCamera, followCar } from './render/camera.js';
import { drawRaceWorld } from './render/raceView.js';
import { drawRaceHud } from './render/raceHud.js';
import { uiFrame, beginUI } from './ui/uiKit.js';
import { drawTitle, drawSetup, drawHelp, DIFFICULTIES } from './ui/menuScreens.js';
import { drawCareer, currentCup } from './ui/careerScreen.js';
import { drawResults } from './ui/resultsScreen.js';
import { loadCareer, recordCareerRace, buyUpgrade, buyCar, nextEvent, cupRivals, cupNeedsRetry, retryCup } from './career/careerState.js';
import { installControls, takePressed, takeClicks, drivingInput, mouse } from './core/controls.js';
import { initAudio, updateAudio, beep, thump, toggleMute } from './audio/engineAudio.js';

const RESULTS_DELAY = 4.5;

export function createApp(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { w: 1280, h: 800, dpr: 1 };
  const app = {
    canvas, ctx, view, screen: 'title', menuIndex: 0, hits: [], paused: false,
    settings: { circuitId: 'saltmarsh', carId: 'mako', laps: 3, difficulty: 'pro', gridSlot: 4, mode: 'race' },
    career: loadCareer(), careerUi: {}, race: null, fx: null, cam: null, results: null, careerContext: null, attract: null,
  };
  const resize = () => {
    view.dpr = Math.min(2, window.devicePixelRatio || 1);
    view.w = canvas.clientWidth || window.innerWidth;
    view.h = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.round(view.w * view.dpr);
    canvas.height = Math.round(view.h * view.dpr);
  };
  resize();
  window.addEventListener('resize', resize);
  installControls(canvas, (cx, cy) => {
    const rect = canvas.getBoundingClientRect();
    const f = uiFrame(view);
    return { x: (cx - rect.left) / f.s, y: (cy - rect.top) / f.s };
  });
  app.resize = resize;
  return app;
}

export function startAttract(app, circuitId = 'copperback') {
  const race = createRace({ circuitId, playerCar: 'vesper', rivalCars: ['vesper', 'kestrel', 'mako', 'vesper'], noPlayer: true, seed: 7, laps: 99 });
  app.attract = { race, fx: createEffects(race.track), cam: createCamera(race.field[0].car.x, race.field[0].car.y, 6.5) };
}

export function startRace(app, overrides = {}) {
  const s = app.settings;
  const trial = s.mode === 'trial';
  const difficulty = DIFFICULTIES.find((d) => d.id === s.difficulty) || DIFFICULTIES[1];
  const opts = {
    circuitId: s.circuitId, laps: s.laps, playerCar: s.carId, rivalCars: mixedField(s.carId), seed: Math.floor(performance.now()) % 100000,
    gridSlot: trial ? 0 : s.gridSlot, fieldSize: trial ? 1 : undefined, paceScale: difficulty.pace,
    ...overrides,
  };
  app.race = createRace(opts);
  app.raceOptions = opts;
  app.fx = createEffects(app.race.track);
  const p = app.race.player.car;
  app.cam = createCamera(p.x, p.y, 10.5);
  app.screen = 'race';
  app.paused = false;
  app.lastLights = 0;
}

function startCareerEvent(app) {
  const career = app.career;
  const k = currentCup(career);
  const cup = CUPS[k];
  if (cupNeedsRetry(career, k)) retryCup(career, k);
  const j = nextEvent(career, k);
  if (j >= cup.events.length) return;
  if (!cup.cars.includes(career.selectedCar)) {
    const owned = cup.cars.find((id) => career.owned.includes(id));
    if (!owned) return;
    career.selectedCar = owned;
  }
  const ev = cup.events[j];
  app.careerContext = { cupIndex: k, eventIndex: j };
  app.settings.mode = 'race';
  startRace(app, {
    circuitId: ev.circuit, laps: ev.laps, playerCar: career.selectedCar, rivalCars: cup.cars, rivals: cupRivals(k),
    upgrades: career.upgrades[career.selectedCar], rivalUpgrades: { engine: k, tyres: k, brakes: k }, gridSlot: 7 - Math.min(6, career.races % 4 + k), seed: 1000 + k * 10 + j,
    paceScale: 0.95 + k * 0.015,
  });
}

function finishRace(app) {
  const race = app.race;
  const classification = classify(race);
  let earned = null, careerLabel = null;
  if (app.careerContext) {
    const { cupIndex, eventIndex } = app.careerContext;
    earned = recordCareerRace(app.career, cupIndex, classification);
    careerLabel = `${CUPS[cupIndex].name.toUpperCase()} · ROUND ${eventIndex + 1} OF ${CUPS[cupIndex].events.length}`;
  }
  app.results = { classification, race, earned, careerLabel };
  app.screen = 'results';
}

function handleAction(app, action) {
  beep(880, 0.05, 0.15);
  const [name, arg] = action.split(':');
  const s = app.settings;
  if (name === 'title' || name === 'setup' || name === 'help' || name === 'career') { app.screen = name; app.careerContext = null; if (name === 'setup') s.mode = 'race'; }
  else if (name === 'trial') { app.screen = 'setup'; s.mode = 'trial'; }
  else if (name === 'circuit') s.circuitId = arg;
  else if (name === 'car') s.carId = arg;
  else if (name === 'laps') s.laps = Math.max(1, Math.min(10, s.laps + Number(arg)));
  else if (name === 'grid') s.gridSlot = Math.max(0, Math.min(7, s.gridSlot + Number(arg)));
  else if (name === 'difficulty') s.difficulty = arg;
  else if (name === 'start') { app.careerContext = null; startRace(app); }
  else if (name === 'career-race') startCareerEvent(app);
  else if (name === 'cup') app.careerUi.cup = Number(arg);
  else if (name === 'select-car') {
    if (app.career.owned.includes(arg)) app.career.selectedCar = arg;
    else buyCar(app.career, arg) && (app.career.selectedCar = arg);
  } else if (name === 'upgrade') buyUpgrade(app.career, app.career.selectedCar, arg);
  else if (name === 'retry' && !app.careerContext) startRace(app, app.raceOptions); else if (name === 'continue') app.screen = app.careerContext ? 'career' : 'setup';
}

function handleKeys(app) {
  for (const code of takePressed()) {
    initAudio();
    if (code === 'KeyM') toggleMute();
    if (app.screen === 'race') {
      if (code === 'Escape' || code === 'KeyP') app.paused = !app.paused;
      if (app.paused && code === 'KeyR') startRace(app, app.raceOptions);
      if (app.paused && code === 'KeyQ') { app.screen = app.careerContext ? 'career' : 'title'; app.race = null; }
    } else if (app.screen === 'title') {
      if (code === 'ArrowDown' || code === 'KeyS') app.menuIndex = (app.menuIndex + 1) % 4;
      if (code === 'ArrowUp' || code === 'KeyW') app.menuIndex = (app.menuIndex + 3) % 4;
      if (code === 'Enter' || code === 'Space') handleAction(app, ['career', 'setup', 'trial', 'help'][app.menuIndex]);
    } else if (app.screen === 'setup') {
      const ci = CIRCUITS.findIndex((c) => c.id === app.settings.circuitId);
      const ki = CARS.findIndex((c) => c.id === app.settings.carId);
      if (code === 'ArrowRight') app.settings.circuitId = CIRCUITS[(ci + 1) % CIRCUITS.length].id;
      if (code === 'ArrowLeft') app.settings.circuitId = CIRCUITS[(ci + CIRCUITS.length - 1) % CIRCUITS.length].id;
      if (code === 'ArrowDown') app.settings.carId = CARS[(ki + 1) % CARS.length].id;
      if (code === 'ArrowUp') app.settings.carId = CARS[(ki + CARS.length - 1) % CARS.length].id;
      if (code === 'Enter') handleAction(app, 'start');
      if (code === 'Escape') app.screen = 'title';
    } else if (app.screen === 'career') {
      if (code === 'Enter') handleAction(app, 'career-race');
      if (code === 'Escape') app.screen = 'title';
    } else if (app.screen === 'results') {
      if (code === 'Enter') handleAction(app, 'continue');
    } else if (app.screen === 'help' && (code === 'Escape' || code === 'Enter')) app.screen = 'title';
  }
  for (const click of takeClicks()) {
    initAudio();
    const hit = [...app.hits].reverse().find((h) => click.x >= h.x && click.x <= h.x + h.w && click.y >= h.y && click.y <= h.y + h.h);
    if (hit) handleAction(app, hit.action);
  }
}

export function frame(app, dt) {
  handleKeys(app);
  const { ctx, view } = app;
  app.hits = [];
  if (app.screen === 'race' && app.race) {
    const race = app.race;
    if (!app.paused && !app.frozen) {
      advanceRace(race, dt, drivingInput());
      updateEffects(app.fx, race, dt);
      const car = race.player.car;
      if (car.impact > 3) thump(car.impact);
      followCar(app.cam, car, dt);
      if (race.lightsOn !== app.lastLights) { if (race.lightsOn > 0) beep(440, 0.18); app.lastLights = race.lightsOn; }
      if (race.phase === 'racing' && race.phaseTime < dt * 1.5) beep(880, 0.4);
      updateAudio(car);
      if (race.phase === 'flag' && race.phaseTime > RESULTS_DELAY) finishRace(app);
    } else updateAudio(null);
    drawRaceWorld(ctx, view, race, app.cam, app.fx);
    drawRaceHud(ctx, view, race, { paused: app.paused });
    return;
  }
  updateAudio(null);
  const f = uiFrame(view);
  if (app.screen === 'title') {
    if (!app.attract) startAttract(app);
    const a = app.attract;
    advanceRace(a.race, dt, drivingInput());
    updateEffects(a.fx, a.race, dt);
    const lead = (a.race.order || a.race.field)[0].car;
    followCar(a.cam, lead, dt);
    drawRaceWorld(ctx, view, a.race, a.cam, a.fx, { noStreaks: true });
    beginUI(ctx, view, f);
    drawTitle(ctx, f, app.hits, mouse, app.menuIndex);
    return;
  }
  beginUI(ctx, view, f);
  if (app.screen === 'setup') drawSetup(ctx, f, app.hits, mouse, app.settings);
  else if (app.screen === 'career') drawCareer(ctx, f, app.hits, mouse, app.career, app.careerUi);
  else if (app.screen === 'results') drawResults(ctx, f, app.hits, mouse, app.results);
  else if (app.screen === 'help') drawHelp(ctx, f, app.hits, mouse);
}

export { finishRace };
