import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// The engine entry's runtime graph: what a bundler loads for '@blot/avatar/engine' (type-only imports are erased).
const graph = async entry => Object.keys((await build({ entryPoints: [entry], bundle: true, write: false, metafile: true, platform: 'neutral', format: 'esm', logLevel: 'silent' })).metafile.inputs);

test('the engine entry loads no DOM module: no live avatar, mount, ticker, hook, coat renderer or ultracode skin', async () => {
  const inputs = await graph('src/core.ts');
  for (const dom of ['src/live.ts', 'src/mount.ts', 'src/ticker.ts', 'src/react.ts', 'src/ultra.ts', 'src/layers.ts', 'src/paint.ts', 'src/coat/renderer.ts', 'src/coat/layer.ts', 'src/dot-rendering.ts'])
    assert.ok(!inputs.includes(dom), dom);
  assert.ok(inputs.includes('src/core.ts'), 'inputs are named as above, so the checks above can fail');
});

test('the engine entry draws percy and runs a rig in node, with no DOM', async () => {
  assert.equal(typeof document, 'undefined');
  const { PERCY, PERCY_COLOUR, Rig, bodyOf, drawAvatar, stillState, svgBox, CUES } = await import('./core.ts');
  assert.equal(bodyOf('percy'), PERCY);
  const d = drawAvatar(PERCY, PERCY_COLOUR, stillState('percy', 128), 128);
  assert.ok(d.body.length > 100 && d.layers.some(l => l.id.endsWith('rim')));
  const rig = new Rig({ body: PERCY });
  rig.play(CUES[0]);
  for (let t = 0; t < 2000; t += 16) rig.step(16);
  assert.ok(!/NaN/.test(drawAvatar(PERCY, PERCY_COLOUR, rig.state, 96).body));
  assert.match(svgBox(96).viewBox, /^[-\d. ]+$/);
});

test('@blot/avatar/jacrispy loads no DOM module either, and the engine entry draws him, head and whole, in node', async () => {
  const inputs = await graph('src/jacrispy.ts');
  for (const dom of ['src/live.ts', 'src/mount.ts', 'src/ticker.ts', 'src/react.ts', 'src/ultra.ts', 'src/layers.ts', 'src/paint.ts', 'src/coat/renderer.ts', 'src/coat/layer.ts', 'src/dot-rendering.ts'])
    assert.ok(!inputs.includes(dom), dom);
  assert.ok(inputs.includes('src/engine/bodies/jacrispy.ts'));
  assert.equal(typeof document, 'undefined');
  const { JACRISPY_HEAD, JACRISPY_FULL, JACRISPY_COLOUR, Rig, bodyOf, drawAvatar, stillState, jacrispyMood } = await import('./core.ts');
  for (const [shape, body] of [['jacrispy', JACRISPY_HEAD], ['jacrispy-full', JACRISPY_FULL]]) {
    assert.equal(bodyOf(shape), body);
    const d = drawAvatar(body, JACRISPY_COLOUR, stillState(shape, 128), 128);
    assert.ok(d.body.length > 100 && d.layers.some(l => l.id === 'antenna-left') && d.layers.some(l => l.id === 'camera'));
    const rig = new Rig({ body });
    assert.ok(jacrispyMood(rig, 'happy'), 'his moods play with no clips passed');
    for (let t = 0; t < 2000; t += 16) rig.step(16);
    assert.ok(!/NaN/.test(JSON.stringify(drawAvatar(body, JACRISPY_COLOUR, rig.state, 96))));
  }
});
