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

test('no design file (mesh, robot description, sound) and no path of the robot\'s repository is tracked', () => {
  const files = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
  assert.ok(files.length > 100 && files.includes('src/jacrispy.ts'), 'the tracked tree is read');
  const covered = files.filter((f) => /\.(stl|obj|dae|urdf|xml|mjcf|ply|step|stp|ogg|wav|mp3|part)$/i.test(f) || /reachy_mini/i.test(f));
  assert.deepEqual(covered, []);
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
  // The names list holds names and where they are from, nothing else.
  const names = JSON.parse(read('src/jacrispy-recordings.json'));
  assert.ok(names.names.every((n) => /^[a-z0-9_-]+$/.test(n)));
  assert.equal(read('src/jacrispy-recordings.json').length < 4000, true, 'a short list');
});
