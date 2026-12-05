// jacrispy in React: useLiveAvatar given only his shape draws his body with his layers and moves, and hands back
// the colour and glass to fill its paths with (own). Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';

let frames = [], ids = 0;
globalThis.requestAnimationFrame = (fn) => { frames.push({ id: ++ids, fn }); return ids; };
globalThis.cancelAnimationFrame = (id) => { frames = frames.filter((f) => f.id !== id); };
globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
globalThis.IntersectionObserver = class { observe() {} unobserve() {} };
globalThis.window = { innerWidth: 1280, innerHeight: 800, addEventListener() {} };
/** Every WebGL2 context asked for: none can be had here, as on a page without it. */
const asked = [];
const canvas = () => ({ style: {}, width: 0, height: 0, addEventListener() {}, removeEventListener() {}, getContext(kind) { asked.push(kind); return null; } });
globalThis.document = { hidden: false, addEventListener() {}, createElement: (tag) => { assert.equal(tag, 'canvas'); return canvas(); } };

const { useLiveAvatar } = await import('./react.ts');

/** Call `hook` as React would render it: refs kept between renders, effects run after, in order, when their deps change. */
function renderer(hook) {
  const slots = [], dispatcher = {
    useRef: (v) => (slots[at] ??= { current: v }, slots[at++]),
    useSyncExternalStore: (_, get) => (at++, get()),
    useEffect(fn, deps) {
      const k = at++, s = slots[k];
      if (s && deps && deps.every((d, j) => Object.is(d, s.deps[j]))) return;
      effects.push(() => { s?.cleanup?.(); const c = fn(); slots[k] = { deps, cleanup: typeof c === 'function' ? c : undefined }; });
    },
  };
  const internals = React.__SECRET_INTERNALS_DO_NOT_USE_OR_YOU_WILL_BE_FIRED.ReactCurrentDispatcher;
  let at = 0, effects = [];
  return {
    render(p) {
      at = 0; effects = [];
      const was = internals.current;
      internals.current = dispatcher;
      try { return hook(p); } finally { internals.current = was; }
    },
    commit() { for (const run of effects) run(); },
    unmount() { for (const s of slots) s?.cleanup?.(); },
  };
}
/** An element that keeps what is written into it (its attributes), as a page's does. */
const element = () => ({ style: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k] ?? null; }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 72, height: 72 }) });
const tick = () => new Promise((done) => setTimeout(done, 5));

const { JACRISPY_HEAD, JACRISPY_COLOUR, JACRISPY_EYE, JACRISPY_FULL } = await import('./jacrispy.ts');
const { drawAvatar } = await import('./index.ts');

/** An element that keeps what is written into it: attributes, and children for a layer group. */
const group = () => { const kids = []; return { style: {}, children: kids, ownerDocument: { createElementNS: () => { const p = { style: {}, dataset: {}, attrs: {}, setAttribute(k, v) { this.attrs[k] = v; }, remove() { kids.splice(kids.indexOf(p), 1); } }; return p; } }, appendChild(c) { kids.push(c); return c; }, get lastChild() { return kids[kids.length - 1]; } }; };

test('useLiveAvatar with only his shape: his body and antennas on the first frame, his moves, and his own colours to fill with', () => {
  for (const [shape, body] of [['jacrispy', JACRISPY_HEAD], ['jacrispy-full', JACRISPY_FULL]]) {
    const r = renderer(useLiveAvatar), a = r.render({ shape, size: 96 });
    assert.deepEqual(a.own, { colour: JACRISPY_COLOUR, eyeFill: JACRISPY_EYE });
    assert.ok(a.first.layers.some((l) => l.id === 'antenna-right'), 'his antennas on the first frame');
    a.host.current = element();
    for (const p of a.paths) p.current = element();
    a.layers[0].current = group(); a.layers[1].current = group();
    r.commit();
    assert.equal(a.live.rig.state.body, body);
    // What the hook writes into its paths: his body, his two lenses and every layer, as the engine draws them now.
    const written = () => ({ body: a.paths[0].current.attrs.d, eyes: [a.paths[1].current.attrs.d, a.paths[2].current.attrs.d],
      layers: [...a.layers[0].current.children, ...a.layers[1].current.children].map((p) => [p.dataset.layer, p.attrs.d]) });
    const drawn = () => { const d = drawAvatar(body, '#000000', a.live.rig.state, 96); return { body: d.body, eyes: d.eyes, layers: [...d.layers.filter((l) => !l.front), ...d.layers.filter((l) => l.front)].map((l) => [l.id, l.d]) }; };
    a.live.motion();
    const first = written();
    assert.ok(first.body?.length > 20 && first.eyes.every((e) => e?.length > 20), `${shape}: his body and lenses written`);
    assert.ok(first.layers.some(([id, d]) => id === 'antenna-left' && d.length > 20), `${shape}: his antennas written`);
    assert.deepEqual(first, drawn(), `${shape}: the paths written are the ones drawn`);
    assert.ok(a.live.play('cheer') && a.live.play('yes'), 'his moves, not passed by hand');
    for (let t = 0; t < 800; t += 16) a.live.rig.step(16);
    a.live.motion();
    assert.deepEqual(written(), drawn(), `${shape}: and again as he moves`);
    assert.notDeepEqual(written().layers, first.layers, `${shape}: his antennas moved in the paths written`);
    r.unmount();
  }
  // Given its own body and colours, they are the caller's.
  const r = renderer(useLiveAvatar), a = r.render({ shape: 'heart', size: 72 });
  assert.deepEqual(a.own, { colour: undefined, eyeFill: undefined }, 'a heart brings no colours of its own');
  r.unmount();
});
