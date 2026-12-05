// jacrispy's legacy exports, and any body with fixed lenses that does not ask for a back, draw byte for byte as the
// previously shipped engine and package drew them: at eight yaws all the way round (front, side and back) and four
// poses each. golden/fixed-lens-shipped.json holds the sha256 of the path strings each case drew there (the body,
// both eyes, and every layer's id and path), made by drawing these same cases with the previously shipped engine
// and package. Only the hashes are kept here. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const { BODIES, FACES, deg, drawAvatar } = await import('./index.ts');
const { JACRISPY, jacrispy, jacrispyFace } = await import('./jacrispy.ts');
const SHIPPED = JSON.parse(readFileSync(new URL('../golden/fixed-lens-shipped.json', import.meta.url), 'utf8'));

// A fixed-lens body of no one's: a rounded box with two lenses of two sizes, a badge, a frame round one lens and a
// band across both. It does not set showsBack.
const box = (x, y0, y1, z, r) => { const o = []; for (const sx of [-1, 1]) for (const y of [y0, y1]) for (const sz of [-1, 1]) o.push([sx * x, y, sz * z, r]); return o; };
const TEST_BODY = {
  id: 'fixed-lens-test', pieces: [box(0.5, -0.3, 0.3, 0.2, 0.45)],
  eyes: { x: 0.3, y: 0.05, w: 0.16, h: 0.16, slideX: 0, slideY: 0, fixed: true, open: 0, sizes: [1.1, 0.9] },
  decals: [
    { id: 'badge', at: [0, -0.38], w: 0.24, h: 0.1, shape: 'rounded', paint: 'badge' },
    { id: 'ring', at: [0, 0], w: 0.2, h: 0.2, shape: 'circle', paint: 'ring', eye: 'left' },
    { id: 'band', at: [0, 0], w: 0, h: 0.05, shape: 'rounded', paint: 'ring', eye: 'both', span: true },
  ],
  paint: { badge: '#3355AA', ring: '#111111' },
};
const SUBJECTS = {
  'JACRISPY': JACRISPY,
  'jacrispy()': jacrispy(),
  'jacrispy({rims:false,camera:false})': jacrispy({ rims: false, camera: false }),
  'jacrispyFace(heart)': jacrispyFace(BODIES.heart),
  'jacrispyFace(blob)': jacrispyFace(BODIES.blob),
  'jacrispyFace(tablet)': jacrispyFace(BODIES.tablet),
  'test body': TEST_BODY,
};
const YAWS = [0, 45, 90, 135, 180, 225, 270, 315];
const POSES = [[0, 0], [12, 0], [-9, 6], [5, -7]];
const paths = (d) => JSON.stringify([d.body, d.eyes, (d.layers ?? []).map((l) => [l.id, l.d])]);
const sha = (s) => createHash('sha256').update(s).digest('hex');
const still = (yaw, pitch, roll) => ({ pose: { yaw: deg(yaw), pitch: deg(pitch), roll: deg(roll) }, eye: { x: 0, y: 0 }, lid: 1, face: FACES.neutral });

test('the shipped hashes cover every case here: 7 bodies, 8 yaws, 4 poses', () => {
  assert.equal(Object.keys(SHIPPED).length, Object.keys(SUBJECTS).length * YAWS.length * POSES.length);
  for (const h of Object.values(SHIPPED)) assert.match(h, /^[0-9a-f]{64}$/);
});

for (const [name, body] of Object.entries(SUBJECTS)) {
  test(`${name} draws byte for byte as the previously shipped engine and package did, all the way round`, () => {
    assert.ok(!body.showsBack, 'it does not ask for a back');
    const wrong = [];
    for (const yaw of YAWS) for (const [pitch, roll] of POSES) {
      const key = `${name} yaw ${yaw} pitch ${pitch} roll ${roll} size 96`;
      assert.ok(Object.hasOwn(SHIPPED, key), key);
      if (sha(paths(drawAvatar(body, '#F4F2EC', still(yaw, pitch, roll), 96))) !== SHIPPED[key]) wrong.push(`yaw ${yaw} pitch ${pitch} roll ${roll}`);
    }
    assert.deepEqual(wrong, [], `${name} differs from shipped at: ${wrong.join('; ')}`);
  });
}

test('the same body asking for a back (showsBack) differs from shipped only where it is turned away', () => {
  const backed = { ...TEST_BODY, showsBack: true };
  for (const yaw of YAWS) {
    const same = sha(paths(drawAvatar(backed, '#F4F2EC', still(yaw, 0, 0), 96))) === SHIPPED[`test body yaw ${yaw} pitch 0 roll 0 size 96`];
    if (yaw <= 45 || yaw >= 315) assert.ok(same, `facing the viewer at ${yaw}: as shipped`);
    if (yaw >= 135 && yaw <= 225) assert.ok(!same, `turned away at ${yaw}: its back, not its face`);
  }
});
