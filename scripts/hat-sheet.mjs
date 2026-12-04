// Hats on Percy beside the same hats on a dot model, from the front, three-quarters, both sides, the back and
// above, photographed off mount()'s own page in headless Chromium and laid out with ImageMagick (`magick`).
// Usage: node scripts/hat-sheet.mjs [dir] [sheets] [extras] [turns] [px]  (comma lists of the names below; px: the avatar's size)
// Needs playwright-core: install it, or set PLAYWRIGHT_CORE; CHROMIUM picks the browser.
import { launchOptions } from './review-browser.mjs';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'esbuild';

const dir = process.argv[2] ?? 'hat-sheets';
const pick = (i, all, key = x => x) => {
  const asked = process.argv[i]?.split(',');
  if (!asked) return all;
  const known = all.map(key), unknown = asked.filter(n => !known.includes(n));
  if (unknown.length) {
    console.error(`unknown name(s): ${unknown.join(', ')}. Choose from: ${known.join(', ')}`);
    process.exit(2);
  }
  return all.filter(x => asked.includes(key(x)));
};
const extras = pick(4, ['None', 'Beret', 'Beanie', 'Hat', 'Crown', 'Fedora', 'Headphones']);
const q = Math.PI / 2;
const turns = pick(5, [['front', 0, .05], ['3-4 left', -.6, .05], ['left side', -q, .05], ['back', Math.PI, .05], ['right side', q, .05], ['3-4 right', .6, .05], ['above', .25, .45]], t => t[0]);
const sheets = pick(3, [
  { name: 'percy-light', wearer: 'percy', colour: '#DBD8EB', material: 'glossy', background: '#ffffff' },
  { name: 'percy-dark', wearer: 'percy', colour: '#DBD8EB', material: 'glossy', background: '#141418' },
  { name: 'percy-fur', wearer: 'percy', colour: '#DBD8EB', material: 'short-hair', background: '#ffffff' },
  { name: 'dot-light', wearer: 'dot-circle', colour: '#08B8AE', material: 'glossy', background: '#ffffff', extraColour: '#DF9E68' },
], s => s.name);

const size = Number(process.argv[6] ?? 150), pad = Math.round(size * .27);
const bundle = await build({ entryPoints: ['scripts/hat-sheet-page.ts'], bundle: true, format: 'iife', globalName: 'sheetPage', write: false });
await mkdir(dir, { recursive: true });
const cells = await mkdtemp(join(tmpdir(), 'hat-sheet-'));
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE ?? 'playwright-core');
const browser = await chromium.launch(launchOptions);
try {
  const page = await browser.newPage({ viewport: { width: size + 2 * pad, height: size + 2 * pad } });
  page.on('pageerror', e => console.error('page error:', e.message));
  await page.setContent(`<style>body{margin:0}main{position:absolute;left:${pad}px;top:${pad}px}</style><main></main>`);
  await page.addScriptTag({ content: bundle.outputFiles[0].text });
  for (const s of sheets) {
    const files = [];
    for (const extra of extras) for (const [turn, yaw, pitch] of turns) {
      await page.evaluate(spec => sheetPage.hold(spec), { ...s, extra, yaw, pitch, size, turn });
      const file = join(cells, `${s.name}-${extra}-${turn}.png`.replace(/ /g, '_'));
      await page.screenshot({ path: file });
      files.push({ file, label: `${extra.toLowerCase()} · ${turn}` });
    }
    const out = `${dir}/${s.name}.png`;
    const fg = s.background === '#ffffff' ? '#333' : '#ccc';
    execFileSync('magick', ['montage', '-background', s.background, '-fill', fg, '-pointsize', '13',
      ...files.flatMap(f => ['-label', f.label, f.file]), '-tile', `${turns.length}x`, '-geometry', '+2+2', out]);
    console.log(out);
  }
} finally {
  await browser.close();
  await rm(cells, { recursive: true, force: true });
}
