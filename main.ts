// Ribbonline: Top-Down Grand Prix, an entry to make.fun's best racing game bounty.
//
// The game is game/: plain static files a desktop browser opens offline (game/index.html and its ES modules,
// no library, no build step, no network request). It is an original top-down racing game: six circuits built
// from spline centre lines (coast, canyon, alpine, night harbour, forest dirt stage, speedbowl), six car classes
// with distinct silhouettes and a two-axle slip-angle vehicle model, eight-car fields of AI rivals that follow a
// computed racing line and brake from real speed profiles, start lights with launch control, lap and sector
// timing with live gaps and delta, drifting, slipstream, tyre temperature and wear, a four-cup career with
// standings, credits and upgrades, and data-rich results (lap chart, speed trace with braking zones).
//
// This program hands the entry in: it copies game/ and screenshots/ to /output (MAKEFUN_OUTPUT_DIR outside the
// grader) and writes /output/dossier.json with the kit's buildDossier, then checks that the judge's text is whole.
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** The gate's caps (RULES.txt, "The gate"): text cap, screenshots, and game/ size limits. */
const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoDir, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  const shots = join(repoDir, 'screenshots');
  if (existsSync(shots)) cpSync(shots, join(outDir, 'screenshots'), { recursive: true });
}

/** Counts files and bytes under a directory, for the summary and for explaining a refusal. */
function treeSize(dir: string): { files: number; bytes: number } {
  let files = 0, bytes = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    files += 1;
    if (entry.isDirectory()) {
      const inner = treeSize(path);
      files += inner.files;
      bytes += inner.bytes;
    } else bytes += statSync(path).size;
  }
  return { files, bytes };
}

/** What the screenshots look like against the gate's rules, one line each. */
function describeScreenshots(): string[] {
  const dir = join(outDir, 'screenshots');
  if (!existsSync(dir)) return ['screenshots/ is missing'];
  return readdirSync(dir).filter((n) => !n.startsWith('.')).sort().map((name) => {
    const bytes = statSync(join(dir, name)).size;
    const over = bytes > (GATE_CAPS.screenshots?.max_bytes ?? Infinity) ? '  OVER 256 KiB' : '';
    return `  ${name}: ${bytes.toLocaleString('en-US')} bytes${over}`;
  });
}

/** Confirms the judge's text holds every source file whole (no cut line, no partial file). */
function checkDossierText(bytes: Uint8Array): string[] {
  const dossier = JSON.parse(Buffer.from(bytes).toString('utf8')) as { text?: string; images?: unknown[] };
  const text = dossier.text ?? '';
  const problems: string[] = [];
  if (text.includes('[Cut at')) problems.push('the dossier text is cut: trim sources until every file fits');
  if (/lines not shown\.\]/.test(text)) problems.push('a source file is only partly shown');
  const textBytes = Buffer.byteLength(text);
  console.log(`dossier: ${bytes.length.toLocaleString('en-US')} bytes, text ${textBytes.toLocaleString('en-US')} of ${GATE_CAPS.text_max_bytes.toLocaleString('en-US')} bytes, ${dossier.images?.length ?? 0} screenshots`);
  return problems;
}

copyEntry();
try {
  const bytes = buildDossier(outDir, GATE_CAPS);
  writeFileSync(join(outDir, 'dossier.json'), bytes);
  const game = treeSize(join(outDir, 'game'));
  console.log(`game/: ${game.files} entries, ${game.bytes.toLocaleString('en-US')} bytes`);
  for (const line of describeScreenshots()) console.log(line);
  const problems = checkDossierText(bytes);
  for (const p of problems) console.error(`warning: ${p}`);
  const index = readFileSync(join(outDir, 'game', 'index.html'), 'utf8');
  if (/https?:\/\//.test(index.replace(/<!--[\s\S]*?-->/g, ''))) console.error('warning: game/index.html names a network URL');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`dossier refused: ${err.message}`);
  for (const line of describeScreenshots()) console.error(line);
  process.exitCode = 1;
}
