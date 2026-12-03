// Boot: create the app, run a screenshot scene for ?shot=..., else start the frame loop.
import { createApp, frame } from './gameApp.js';
import { runShot } from './shots/shotDirector.js';

const canvas = document.getElementById('game');
const app = createApp(canvas);
const params = new URLSearchParams(window.location.search);
const shot = runShot(app, params);

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  frame(app, shot ? 0 : dt);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.ribbonline = app;
