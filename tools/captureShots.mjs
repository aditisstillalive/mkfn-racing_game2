// Captures the entry's screenshots: serves game/ (plus tools/shotScenes.js at /__shots/) on localhost, opens the
// game in Chromium, stages each scene through window.ribbonline and saves a 1280x800 JPEG into screenshots/.
// Fails on any console error, page error, failed or external request, or a JPEG over 256 KiB.
//   xvfb-run -a node tools/captureShots.mjs [scene ...] [scene='{"json":"args"}' --out dir]
// Playwright comes from ~/.makefun/tools (or PLAYWRIGHT_FROM); the browser from MKFN_CHROME when set.
import http from 'node:http';
import { readFile, stat, mkdir, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(join(process.env.PLAYWRIGHT_FROM || join(homedir(), '.makefun/tools'), 'package.json'));
const { chromium } = require('playwright');

export const SHOTS = [
  // Cover: Lanternport at night, lap 2, a five-car pack at 190 km/h just past the line (found by scanning every
// circuit, car and seed for the densest lap-2+ moment at 160-220 km/h; drop t to search again with minLap etc).
  { file: '1-race-cover.jpg', scene: 'cover', args: { circuit: 'lanternport', car: 'kestrel', seed: 4, gridSlot: 5, t: 74.9 } },
  { file: '2-circuits-and-cars.jpg', scene: 'garage', args: {} },
  { file: '3-career.jpg', scene: 'career', args: {} },
  { file: '4-results.jpg', scene: 'results', args: {} },
];

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };

function serve() {
  const server = http.createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.startsWith('/__shots/')
      ? join(repo, 'tools', normalize(path.slice(9)))
      : join(repo, 'game', normalize(path === '/' ? '/index.html' : path));
    try {
      const body = await readFile(file);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  return new Promise((ok) => server.listen(0, '127.0.0.1', () => ok(server)));
}

const argv = process.argv.slice(2);
const outAt = argv.indexOf('--out');
const outDir = outAt >= 0 ? argv.splice(outAt, 2)[1] : join(repo, 'screenshots');
const overrides = Object.fromEntries(argv.filter((a) => a.includes('=')).map((a) => [a.split('=')[0], JSON.parse(a.slice(a.indexOf('=') + 1))]));
const wanted = argv.map((a) => a.split('=')[0]);
const server = await serve();
const base = `http://127.0.0.1:${server.address().port}`;
async function chromePath() {
  if (process.env.MKFN_CHROME) return process.env.MKFN_CHROME;
  const cache = join(homedir(), '.cache/ms-playwright');
  const dirs = (await readdir(cache).catch(() => [])).filter((d) => d.startsWith('chromium-')).sort().reverse();
  return dirs.length ? join(cache, dirs[0], 'chrome-linux64/chrome') : undefined;
}
const browser = await chromium.launch({ executablePath: await chromePath(), headless: false });
const problems = [];
await mkdir(outDir, { recursive: true });
for (const shot of SHOTS.filter((s) => !wanted.length || wanted.includes(s.scene))) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const note = (kind, text) => problems.push(`${shot.scene} ${kind}: ${text}`);
  page.on('console', (m) => { if (m.type() === 'error') note('console.error', m.text()); });
  page.on('pageerror', (e) => note('pageerror', e.message));
  page.on('requestfailed', (r) => note('request failed', r.url()));
  page.on('response', (r) => { if (r.status() >= 400) note(`HTTP ${r.status()}`, r.url()); });
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) note('external request', r.url()); });
  await page.goto(base + '/', { waitUntil: 'load' });
  await page.waitForFunction(() => window.ribbonline);
  const info = await page.evaluate(async ({ scene, args }) => {
    const { stage } = await import('/__shots/shotScenes.js');
    return stage(window.ribbonline, scene, args);
  }, { scene: shot.scene, args: { ...shot.args, ...overrides[shot.scene] } });
  await page.waitForTimeout(800);
  const path = join(outDir, shot.file);
  await page.screenshot({ path, type: 'jpeg', quality: 90 });
  const bytes = (await stat(path)).size;
  if (bytes > 262144) note('size', `${bytes} bytes is over 256 KiB`);
  console.log(`${shot.file}: ${bytes} bytes${info ? ' ' + JSON.stringify(info) : ''}`);
  await page.close();
}
await browser.close();
server.close();
if (problems.length) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
}
