// Composes one race frame: world, skids, cars, particles, scenery, gantry, night light and speed streaks.
import { applyCamera, visibleBounds } from './camera.js';
import { paintGround, paintTrack, paintScenery, paintNightLights, paintStartGantry } from './trackPainter.js';
import { drawCar } from './carSprites.js';
import { drawSkids, drawParticles, drawSpeedStreaks } from './raceEffects.js';

export function drawRaceWorld(ctx, view, race, cam, fx, opts = {}) {
  const track = race.track;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = track.theme.ground;
  ctx.fillRect(0, 0, view.w * view.dpr, view.h * view.dpr);
  applyCamera(ctx, cam, view);
  const bounds = visibleBounds(cam, view, 30);
  paintGround(ctx, track, bounds);
  paintTrack(ctx, track);
  if (fx) drawSkids(ctx, fx);
  paintScenery(ctx, track, bounds, 'low');
  const night = track.theme.night;
  for (const r of race.field) {
    const c = r.car;
    if (c.x < bounds.x0 || c.x > bounds.x1 || c.y < bounds.y0 || c.y > bounds.y1) continue;
    drawCar(ctx, c, r.driver, { night });
  }
  if (fx) drawParticles(ctx, fx, bounds);
  paintScenery(ctx, track, bounds, 'tall');
  paintStartGantry(ctx, track, race.phase === 'lights' ? race.lightsOn : 0, race.finishOrder.length > 0);
  if (night) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = 'rgba(6,10,28,0.42)';
    ctx.fillRect(0, 0, view.w * view.dpr, view.h * view.dpr);
    applyCamera(ctx, cam, view);
    paintNightLights(ctx, track, bounds, race.field.map((r) => r.car));
  }
  if (track.theme.tint) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = track.theme.tint;
    ctx.fillRect(0, 0, view.w * view.dpr, view.h * view.dpr);
  }
  const focus = race.player ? race.player.car : race.field[0].car;
  if (!opts.noStreaks) drawSpeedStreaks(ctx, view, focus.speed, cam.time);
}
