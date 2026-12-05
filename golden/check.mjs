// The golden check: run frames.mjs on this package's engine, hash what it writes, and compare with
// frames.sha256. Non-zero exit on a mismatch. (First frozen on the engine before it was moved into this package;
// frozen again on 18 November 2026, on purpose: faces gained their manners, the blink became deeper and quicker to
// shut, an idle avatar wanders, and the runs for the new moves, sleep, the mark, a visit and personality were added.
// The state hash was frozen again on 19 November 2026, when every move was rewritten in plain words (moves.ts): the
// drawn paths did not change, and every channel of every move was compared with the hand-written arithmetic before
// it over 2.19 million frames, the worst difference 4.4e-16, the last bit of a double.)
//   npm run golden                     (about 75 s; it writes some 210 MB to the temp folder and deletes it)
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createReadStream, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const want = Object.fromEntries(readFileSync(join(here, 'frames.sha256'), 'utf8').trim().split(/\r?\n/).map((l) => l.trim().split(/\s+/).reverse()));
const dir = mkdtempSync(join(tmpdir(), 'avatar-golden-'));
const paths = join(dir, 'paths.json'), state = join(dir, 'state.txt'), jacrispy = join(dir, 'jacrispy.json');

const hash = (file) => new Promise((resolve, reject) => {
  const h = createHash('sha256');
  createReadStream(file).on('data', (c) => h.update(c)).on('error', reject).on('end', () => resolve(h.digest('hex')));
});

let failed = false;
try {
  const r = spawnSync(process.execPath, ['--import', 'tsx', join(here, 'frames.mjs'), join(here, '..', 'src', 'engine', 'index.ts'), paths, state, jacrispy], { stdio: 'inherit' });
  if (r.status !== 0) throw new Error(`frames.mjs exited ${r.status ?? r.signal}`);
  // (jacrispy's frames, added 4 December 2026, are hashed on a line of their own: the two above did not change.)
  for (const [name, file] of [['paths', paths], ['state', state], ['jacrispy', jacrispy]]) {
    const got = await hash(file);
    const ok = got === want[name];
    if (!ok) failed = true;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${name} ${got}${ok ? '' : ` (want ${want[name]})`}`);
  }
} catch (e) {
  failed = true;
  console.error(`FAIL ${e.message}`);
} finally {
  rmSync(dir, { recursive: true, force: true });
}
process.exit(failed ? 1 : 0);
