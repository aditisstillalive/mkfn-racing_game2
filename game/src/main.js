// Boot: create the app on the page's canvas and run the frame loop.
import { createApp, frame } from './gameApp.js';

const app = createApp(document.getElementById('game'));
window.ribbonline = app;

let last = performance.now();
function loop(now) {
  frame(app, Math.min(0.05, (now - last) / 1000));
  last = now;
  window.__shotReady = true;
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
