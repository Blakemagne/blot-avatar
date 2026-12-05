// Contact sheets of jacrispy, every state S01..S34 (and S29, reduced motion) one cell each, labelled by its id, drawn
// by mount() itself in headless Chromium on a clock of the page's own: his head and whole body turned, his 21 moods
// (held and at their peak), the antenna poses, every activity, sizes, light and dark pages, finishes, recolours,
// headwear (refused), his face on every body and Percy, and changes of shape part way. With --docs it also writes
// the pictures in docs/characters (jacrispy.png, jacrispy-back.png, jacrispy-full.png, jacrispy-turn.webp,
// jacrispy-moods.webp; the animations are put together from the frames with ImageMagick).
//   node scripts/jacrispy-sheet.mjs <out-dir> [sheets] [--docs]   (sheets: a comma list; unset, all of them)
// Needs playwright-core, which is not a dependency of this package: install it, or point PLAYWRIGHT_CORE at a copy
// (its folder). It uses CHROMIUM (a browser's path) if set, else Playwright's own Chromium. The page is
// scripts/jacrispy-sheet-page.ts.

import { spawnSync } from 'node:child_process';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as esbuild from 'esbuild';
import { launchOptions } from './review-browser.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const args = process.argv.slice(2), docs = args.includes('--docs'), rest = args.filter((a) => a !== '--docs');
if (!rest[0]) { console.error('usage: node scripts/jacrispy-sheet.mjs <out-dir> [sheets] [--docs]'); process.exit(2); }
const out = path.resolve(rest[0]);
const ALL = ['head-full', 'moods', 'poses-activities', 'look-paint', 'faces', 'morphs', 'reduced'];
const asked = rest[1]?.split(',') ?? ALL, unknown = asked.filter((n) => !ALL.includes(n));
if (unknown.length) { console.error(`unknown sheet(s): ${unknown.join(', ')}. Choose from: ${ALL.join(', ')}`); process.exit(2); }
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');

const HTML = `<!doctype html><meta charset="utf-8"><title>jacrispy sheet</title>
<style>
body { margin: 0; font: 12px/1.3 system-ui, sans-serif; }
body.light { background: #F4F2EE; color: #555; }
body.dark { background: #141414; color: #999; }
#sheet { display: inline-block; padding: 12px 16px; }
.row { display: flex; align-items: flex-end; margin: 0 0 6px; }
.title { width: 230px; flex: none; align-self: center; }
.cell { display: flex; flex-direction: column; align-items: center; padding: 0 2px 4px; }
.label { font-size: 11px; white-space: nowrap; }
.note { display: flex; align-items: center; text-align: center; font-size: 10px; color: #B3261E; border: 1px dashed #B3261E; box-sizing: border-box; padding: 4px; }
</style>
<div id="sheet"></div>
<script src="jacrispy-sheet.js"></script>
`;

await mkdir(out, { recursive: true });
await esbuild.build({ entryPoints: [path.join(root, 'scripts', 'jacrispy-sheet-page.ts')], outfile: path.join(out, 'jacrispy-sheet.js'), bundle: true, format: 'iife', target: 'es2022', logLevel: 'warning' });
const page = path.join(out, 'jacrispy-sheet.html');
await writeFile(page, HTML);

const browser = await chromium.launch({ ...launchOptions, executablePath: process.env.CHROMIUM ?? launchOptions.executablePath, headless: true });
const problems = [], summary = { out, sheets: [], problems };
const open = async (width = 2600, height = 1400) => {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const p = await context.newPage();
  p.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') problems.push(`${m.type()}: ${m.text()}`); });
  p.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  await p.goto(pathToFileURL(page).href);
  return { p, context };
};
try {
  for (const name of asked) {
    for (const dark of name === 'look-paint' ? [false] : [false, true]) {
      const { p, context } = await open();
      const drawn = await p.evaluate(([n, d]) => window.sheet(n, d), [name, dark]);
      const file = path.join(out, `jacrispy-${name}-${dark ? 'dark' : 'light'}.png`);
      await p.locator('#sheet').screenshot({ path: file });
      await writeFile(file.replace(/\.png$/, '.json'), JSON.stringify(drawn.cells, null, 1));
      summary.sheets.push({ file, cells: drawn.cells.length, refused: drawn.cells.filter((c) => c.refused).length, coats: drawn.cells.filter((c) => c.coat).length });
      await context.close();
    }
  }
  if (docs) {
    const dir = path.join(root, 'docs', 'characters'), frames = path.join(out, 'frames');
    await rm(frames, { recursive: true, force: true });
    await mkdir(frames, { recursive: true });
    const { p, context } = await open(900, 900);
    const shot = async (file, ...a) => { await p.evaluate((x) => window.portrait(...x), a); await p.locator('#sheet').screenshot({ path: file, omitBackground: true }); };
    await shot(path.join(dir, 'jacrispy.png'), 'jacrispy', -18, 320);
    await shot(path.join(dir, 'jacrispy-back.png'), 'jacrispy', 180, 320);
    await shot(path.join(dir, 'jacrispy-full.png'), 'jacrispy-full', -18, 320);
    const turn = [], moods = [];
    for (let i = 0; i < 24; i++) { const f = path.join(frames, `turn-${String(i).padStart(2, '0')}.png`); await shot(f, 'jacrispy', -180 + i * 15, 200); turn.push(f); }
    for (const [i, mood] of ['happy', 'curious', 'surprised', 'sad', 'yes', 'no', 'shy', 'success', 'afraid', 'welcoming', 'proud', 'confused'].entries()) {
      for (const k of [0.25, 0.5, 0.75]) { const f = path.join(frames, `mood-${String(i).padStart(2, '0')}-${k}.png`); await shot(f, 'jacrispy', 0, 200, mood, k * 2400); moods.push(f); }
    }
    await context.close();
    const anim = (files, to, delay) => spawnSync('magick', ['-delay', String(delay), '-loop', '0', '-dispose', 'background', ...files, '-quality', '80', to], { stdio: 'inherit' }).status;
    summary.docs = { turn: anim(turn, path.join(dir, 'jacrispy-turn.webp'), 18), moods: anim(moods, path.join(dir, 'jacrispy-moods.webp'), 40) };
  }
} finally {
  await browser.close();
}
await writeFile(path.join(out, 'summary.json'), JSON.stringify(summary, null, 2));
console.log(JSON.stringify(summary, null, 2));
