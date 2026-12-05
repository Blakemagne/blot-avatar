// jacrispy's credit and the licence guard: the notices and the README name where he comes from and under what
// terms, and nothing covered by the Reachy Mini design's licence is in the repository. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

test('THIRD_PARTY_NOTICES.md, the README, his docs and his entry credit Pollen Robotics and the terms', () => {
  for (const file of ['THIRD_PARTY_NOTICES.md', 'README.md', 'docs/jacrispy.md']) {
    const text = read(file);
    for (const want of ['Pollen Robotics', 'Apache-2.0', 'CC BY-NC-SA', 'not affiliated', 'https://github.com/pollen-robotics/reachy_mini', 'emotions library'])
      assert.ok(text.includes(want), `${file} says ${want}`);
  }
  const notices = read('THIRD_PARTY_NOTICES.md');
  assert.match(notices, /## Reachy Mini \(Pollen Robotics\)/);
  assert.match(notices, /No geometry, mesh, image or other file from that design is included/);
  assert.match(notices, /no recording, sound or other file from that library is included/);
  // The licence text of Apache-2.0 is not needed (no Apache-2.0 file is redistributed), and the repository stays MIT.
  assert.doesNotMatch(notices, /TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION/);
  assert.match(read('LICENSE'), /MIT License/);
  assert.equal(JSON.parse(read('package.json')).license, 'MIT');
  for (const file of ['src/jacrispy.ts', 'src/engine/bodies/jacrispy.ts']) {
    const text = read(file);
    for (const want of ['Pollen Robotics', 'CC BY-NC-SA', 'Not affiliated']) assert.ok(text.includes(want), `${file} says ${want}`);
  }
});

/** The trademark sentence, word for word. */
const TRADEMARK = 'Reachy and Reachy Mini are trademarks of Pollen Robotics.';
/** Does a notice carry the trademark sentence, word for word (whatever wraps it)? */
const marked = (text) => text.replace(/\s+/g, ' ').includes(TRADEMARK);

test('the README and THIRD_PARTY_NOTICES.md carry the trademark sentence word for word, and so do his docs and his entry', () => {
  for (const file of ['README.md', 'THIRD_PARTY_NOTICES.md', 'docs/jacrispy.md', 'src/jacrispy.ts']) assert.ok(marked(read(file).replace(/^\/\/ ?/gm, '')), `${file}: "${TRADEMARK}"`);
});

test('the trademark check fails a notice without the sentence, or with it changed', () => {
  for (const file of ['README.md', 'THIRD_PARTY_NOTICES.md']) {
    const text = read(file);
    assert.ok(marked(text));
    for (const changed of [
      text.replace(TRADEMARK, ''),
      text.replace(TRADEMARK, "Reachy and Reachy Mini are Pollen Robotics' names."),
      text.replace(TRADEMARK, 'Reachy and Reachy Mini are names of Pollen Robotics.'),
      text.replace(TRADEMARK, 'Reachy Mini is a trademark of Pollen Robotics.'),
      text.replace(TRADEMARK, 'Reachy and Reachy Mini are trademarks.'),
    ]) assert.equal(marked(changed), false, `${file} changed to: ${changed.slice(Math.max(0, text.indexOf(TRADEMARK) - 20), text.indexOf(TRADEMARK) + 60)}`);
  }
});

const { licenceGuard, namesListProblems, recordingShaped } = await import('../scripts/licence-guard.mjs');
const tracked = () => execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
/** The tracked tree with `extra` files added (path: text), read from the worktree otherwise. */
const withFiles = (extra) => [[...tracked(), ...Object.keys(extra).filter((f) => !tracked().includes(f))], (f) => (Object.hasOwn(extra, f) ? extra[f] : read(f))];
/** A move recording, in the shape the emotions library keeps its recordings: times, and each frame's head and antennas. */
const RECORDING = JSON.stringify({
  description: 'a nod', time: [0, 0.04, 0.08],
  set_target_data: [0, 1, 2].map((i) => ({ head: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0.01 * i], [0, 0, 0, 1]], antennas: [0.1 * i, -0.1 * i], body_yaw: 0, check_collision: false })),
});

test('the tracked tree passes the no-mesh guard: no design or sound file, no path of the robot\'s repository, no JSON but the allowed, no recording', () => {
  const files = tracked();
  assert.ok(files.length > 100 && files.includes('src/jacrispy.ts') && files.includes('src/jacrispy-recordings.json'), 'the tracked tree is read');
  assert.deepEqual(licenceGuard(files, read), []);
});

test('the guard rejects a recording added as assets/yes1.json, and any recording-shaped JSON, even where JSON is allowed', () => {
  const [files, reader] = withFiles({ 'assets/yes1.json': RECORDING });
  const problems = licenceGuard(files, reader);
  assert.ok(problems.includes("assets/yes1.json: holds a move recording's shape"), problems.join('; '));
  assert.ok(problems.includes('assets/yes1.json: JSON outside the allow-list'), problems.join('; '));
  assert.ok(problems.includes('assets/yes1.json: named after a recording in the library'), problems.join('; '));
  // Allowed places, under another name, and the frames without their wrapper: still a recording.
  for (const [path, text] of [['golden/dots/nod.json', RECORDING], ['tsconfig.moves.json', RECORDING], ['golden/frames.json', JSON.stringify(JSON.parse(RECORDING).set_target_data)],
    ['golden/m.json', JSON.stringify({ timestamps: [0, 1], antennas: [[0, 0], [1, 1]] })]]) {
    const [f, r] = withFiles({ [path]: text });
    assert.ok(licenceGuard(f, r).includes(`${path}: holds a move recording's shape`), path);
  }
  // A recording's own name, under any extension.
  for (const path of ['assets/yes1.bin', 'docs/sad1.txt']) {
    const [f, r] = withFiles({ [path]: 'x' });
    assert.deepEqual(licenceGuard(f, r), [`${path}: named after a recording in the library`]);
  }
  assert.equal(recordingShaped(read('package.json')), false);
  assert.equal(recordingShaped(read('src/jacrispy-recordings.json')), false);
});

test('the guard reads all of a JSON file: a recording key after 50 ordinary entries, or nested deep, is still found', () => {
  // An allowed file whose first 50 samples are ordinary, and whose 51st (or 500th) carries a recording's frame.
  const ordinary = (n) => Array.from({ length: n }, (_, i) => ({ id: i, value: i / 10, label: `sample ${i}` }));
  const deep = (levels, leaf) => { let v = leaf; for (let i = 0; i < levels; i++) v = { next: v }; return v; };
  const cases = [
    ['golden/session.json', [...ordinary(50), { set_target_data: [] }]],
    ['golden/long.json', [...ordinary(499), { body_yaw: 0 }]],
    ['golden/pair.json', { samples: [...ordinary(80), { time: 1 }, ...ordinary(30), { antennas: [0, 0] }] }],
    ['golden/deep.json', deep(7, { set_target_data: [] })],
    ['golden/deeper.json', deep(40, [...ordinary(60), { body_yaw: 0 }])],
    ['tsconfig.moves.json', { compilerOptions: {}, extra: [...ordinary(55), deep(9, { set_target_data: [] })] }],
  ];
  for (const [path, value] of cases) {
    const [f, r] = withFiles({ [path]: JSON.stringify(value) });
    assert.deepEqual(licenceGuard(f, r), [`${path}: holds a move recording's shape`], path);
  }
  // As long or as deep but holding no recording key: allowed.
  for (const [path, value] of [['golden/ok-long.json', ordinary(600)], ['golden/ok-deep.json', deep(40, ordinary(60))]]) {
    const [f, r] = withFiles({ [path]: JSON.stringify(value) });
    assert.deepEqual(licenceGuard(f, r), [], path);
  }
});

test('the guard rejects any tracked JSON outside the allow-list, and allows only its entries', () => {
  for (const path of ['docs/data.json', 'src/engine/bodies/jacrispy-head.json', 'site/moods.json', 'assets/a.JSON', 'golden.json'])
    { const [f, r] = withFiles({ [path]: '{"ok":true}' }); assert.deepEqual(licenceGuard(f, r), [`${path}: JSON outside the allow-list`], path); }
  for (const path of ['tsconfig.build.json', 'site/tsconfig.json', 'golden/dots/new.json'])
    { const [f, r] = withFiles({ [path]: '{"ok":true}' }); assert.deepEqual(licenceGuard(f, r), [], path); }
});

test('the names list holds names only: an array of name strings, and short strings saying where they are from', () => {
  const list = JSON.parse(read('src/jacrispy-recordings.json'));
  assert.ok(Array.isArray(list.names) && list.names.length > 20 && list.names.every((n) => typeof n === 'string'), 'an array of strings');
  assert.deepEqual(namesListProblems(read('src/jacrispy-recordings.json')), []);
  const bad = {
    'an object in names': { ...list, names: [...list.names, { name: 'yes1', time: [0, 1] }] },
    'numbers in names': { ...list, names: [0.1, 0.2] },
    'a name with data in it': { ...list, names: [...list.names, 'yes1 0.1 0.2 0.3'] },
    'a key of data': { ...list, yes1: [[0, 0.1], [1, 0.2]] },
    'a long string': { ...list, what: 'x'.repeat(2000) },
    'names not a list': { ...list, names: 'yes1' },
  };
  for (const [what, value] of Object.entries(bad)) {
    const [f, r] = withFiles({ 'src/jacrispy-recordings.json': JSON.stringify(value) });
    assert.ok(licenceGuard(f, r).some((p) => p.startsWith('src/jacrispy-recordings.json: ')), what);
  }
});

test('the guard still rejects design and sound files by extension, and any path naming the robot\'s repository', () => {
  for (const path of ['assets/model.stl', 'robot/head.STL', 'x/robot.urdf', 'mjcf/scene.xml', 'scene.mjcf', 'head.obj', 'head.dae', 'cad/head.step', 'head.glb', 'sound/move.wav', 'a.ogg', 'b.mp3'])
    { const [f, r] = withFiles({ [path]: 'x' }); assert.deepEqual(licenceGuard(f, r), [`${path}: a design or sound file`], path); }
  for (const path of ['vendor/reachy_mini/README.md', 'docs/Reachy_Mini-notes.md'])
    { const [f, r] = withFiles({ [path]: 'x' }); assert.deepEqual(licenceGuard(f, r), [`${path}: names the robot's repository`], path); }
});

test('his model is written by hand: no coordinate table pasted from a mesh, and no recording in his moves', () => {
  for (const file of ['src/engine/bodies/jacrispy.ts', 'src/engine/bodies/jacrispy-moves.ts']) {
    const text = read(file);
    // A mesh's vertices would be long runs of numbers with many decimals; the model's numbers are few and short.
    const longNumbers = text.match(/-?\d+\.\d{6,}/g) ?? [];
    assert.deepEqual(longNumbers, [], `${file} has no long-decimal coordinates`);
    assert.doesNotMatch(text, /(\[\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*,\s*-?\d+(\.\d+)?\s*\]\s*,\s*){12,}/, `${file} has no table of points`);
    assert.doesNotMatch(text, /set_target_data|"head"\s*:|\.stl|\.urdf/i, `${file} quotes no design or recording file`);
  }
  assert.equal(read('src/jacrispy-recordings.json').length < 4000, true, 'the names list is short');
});
