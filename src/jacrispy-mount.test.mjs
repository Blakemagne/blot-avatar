// jacrispy, mounted: mount() and createLive() draw him in his own body, colour, glass and moves when given only his
// shape, and anything given explicitly still wins. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';

// A stand-in page: frames that run when pumped, a reduced-motion setting, an on-screen observer the test
// reports to, and just enough DOM for one host element.
let frames = [], ids = 0;
globalThis.requestAnimationFrame = (fn) => { frames.push({ id: ++ids, fn }); return ids; };
globalThis.cancelAnimationFrame = (id) => { frames = frames.filter((f) => f.id !== id); };
const setting = { matches: false, on: [], addEventListener(type, fn) { if (type === 'change') this.on.push(fn); } };
globalThis.matchMedia = () => setting;
const prefer = (reduced) => { setting.matches = reduced; for (const fn of setting.on) fn(); };
let report = null;
globalThis.IntersectionObserver = class { constructor(cb) { report = cb; } observe() {} unobserve() {} };
const see = (el, on) => report([{ target: el, isIntersecting: on }]);
const pump = (now) => { const due = frames; frames = []; for (const f of due) f.fn(now); };

class El {
  constructor(tag, ns) { this.tag = tag; this.ns = ns; this.style = {}; this.attrs = new Map(); this.children = []; this.parent = null; this.on = new Map(); this.ownerDocument = page; }
  setAttribute(k, v) { this.attrs.set(k, String(v)); }
  getAttribute(k) { return this.attrs.has(k) ? this.attrs.get(k) : null; }
  removeAttribute(k) { this.attrs.delete(k); }
  appendChild(c) { c.parent = this; this.children.push(c); return c; }
  insertBefore(c, ref) { c.remove(); c.parent = this; const i = this.children.indexOf(ref); if (i < 0) this.children.push(c); else this.children.splice(i, 0, c); return c; }
  remove() { if (this.parent) { this.parent.children = this.parent.children.filter((c) => c !== this); this.parent = null; } }
  addEventListener(type, fn) { if (!this.on.has(type)) this.on.set(type, new Set()); this.on.get(type).add(fn); }
  removeEventListener(type, fn) { this.on.get(type)?.delete(fn); }
  fire(type, e = {}) { for (const fn of [...(this.on.get(type) ?? [])]) fn(e); }
  listeners() { let n = 0; for (const s of this.on.values()) n += s.size; return n; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 72, height: 72 }; }
  get lastChild() { return this.children[this.children.length - 1] ?? null; }
}
const page = { hidden: false, on: {}, addEventListener(type, fn) { this.on[type] = fn; }, createElementNS: (ns, tag) => new El(tag, ns) };
globalThis.document = page;
page.documentElement = { addEventListener() {} };
globalThis.window = { innerWidth: 1280, innerHeight: 800, addEventListener() {} };
globalThis.getComputedStyle = (el) => ({ position: el.style.position || 'static' });


const { mount } = await import('./mount.ts');
const { createLive } = await import('./live.ts');
const { ANTENNA_POSES, JACRISPY_HEAD, JACRISPY_FULL, JACRISPY_CLIPS, JACRISPY_COLOUR, JACRISPY_EYE, JACRISPY_MOOD_NAMES, JACRISPY_MOODS, jacrispyMood, jacrispyPaint } = await import('./jacrispy.ts');
const { FACES, deg, drawAvatar } = await import('./index.ts');

/** The body path and the two eye paths. */
const paths = (host) => host.children[0].children.filter((c) => c.tag === 'path');
/** Every layer drawn (antennas, frames, the bar, the camera, the platform), by id, with its fill. */
const layers = (host) => host.children[0].children.filter((c) => c.tag === 'g').flatMap((g) => g.children).filter((p) => p.dataset?.layer).map((p) => [p.dataset.layer, p.style.fill, p.getAttribute('d')]);
// (Layer paths keep their id in dataset, as a browser's do.)
Object.defineProperty(El.prototype, 'dataset', { get() { return (this._data ??= {}); } });

test('mount with only his shape: his body, white shell, smoked glass, black parts and his moves', () => {
  for (const shape of ['jacrispy', 'jacrispy-full']) {
    const host = new El('div');
    const m = mount(host, { shape, size: 96 });
    const [body, l, r] = paths(host);
    assert.equal(body.getAttribute('d'), m.live.first.body);
    assert.equal(body.style.fill, JACRISPY_COLOUR, `${shape}: his shell`);
    assert.deepEqual([l.style.fill, r.style.fill], [JACRISPY_EYE, JACRISPY_EYE], `${shape}: his glass`);
    const drawn = layers(host);
    for (const id of ['antenna-left', 'antenna-right', 'rim-left', 'rim-right', 'bridge', 'camera']) {
      const layer = drawn.find(([k]) => k === id);
      assert.ok(layer && /^M/.test(layer[2]), `${shape}: ${id} drawn`);
      assert.equal(layer[1], id === 'camera' ? '#2E3238' : '#111111', `${shape}: ${id} in his paint`);
    }
    if (shape === 'jacrispy-full') assert.ok(drawn.some(([k]) => k === 'neck'), 'the platform');
    for (const mood of JACRISPY_MOOD_NAMES) assert.equal(m.play(JACRISPY_MOODS[mood].cue), true, `${shape}: ${mood}'s move is known`);
    assert.equal(m.live.rig.state.body.id, shape);
    m.destroy();
  }
});

test('given explicitly, a colour, eye colour, paint and clips win over his own', () => {
  const host = new El('div');
  const shell = jacrispyPaint('#FFD25A', '#141418');
  const wave = { lane: 'cue', ms: 300, apply(o, p) { o.antL += p.u * (1 - p.u); } };
  const m = mount(host, { shape: 'jacrispy', size: 96, color: shell.colour, eyeFill: 'red', paint: shell.paint, clips: { wave, cheer: wave } });
  const [body, l] = paths(host);
  assert.equal(body.style.fill, '#FFD25A');
  assert.equal(l.style.fill, 'red');
  assert.equal(layers(host).find(([k]) => k === 'antenna-left')[1], shell.paint.antenna, 'steel antennas for a dark page');
  assert.ok(m.play('wave'), 'a clip of the caller\'s');
  assert.ok(m.play('yes'), 'and his own still');
  m.destroy();
  // With no colour given, the eyes are still his glass, on any shell.
  const h2 = new El('div');
  const m2 = mount(h2, { shape: 'jacrispy', size: 48, color: '#9FD3FF' });
  assert.deepEqual(paths(h2).map((p) => p.style.fill), ['#9FD3FF', JACRISPY_EYE, JACRISPY_EYE]);
  m2.destroy();
});

test('changed to him from another shape, he morphs in and knows his moves; changed back, the body is the other', () => {
  const host = new El('div');
  const m = mount(host, { shape: 'heart', size: 72 });
  assert.equal(m.play('cheer'), false, 'a heart has no cheer');
  m.update({ shape: 'jacrispy' });
  assert.ok(m.live.rig.state.morph, 'a morph');
  assert.equal(m.live.rig.state.body, JACRISPY_HEAD);
  assert.equal(m.play('cheer'), true, 'his moves are known now');
  assert.equal(paths(host)[0].style.fill, JACRISPY_COLOUR, 'and he is in his colour');
  m.update({ shape: 'jacrispy-full' });
  assert.equal(m.live.rig.state.body, JACRISPY_FULL);
  m.destroy();
});

test('createLive draws him in node with his body and clips, and every frame it hands out has his layers', () => {
  const live = createLive({ shape: 'jacrispy', size: 96 });
  assert.ok(live.first.layers.some((l) => l.id === 'antenna-left'));
  assert.ok(live.play('slump'));
  for (let t = 0; t < 1200; t += 16) live.rig.step(16);
  assert.ok(live.rig.state.antennas, 'his antennas are in its state');
  const own = createLive({ shape: 'jacrispy', size: 96, clips: JACRISPY_CLIPS, body: JACRISPY_HEAD });
  assert.ok(own.play('cheer'), 'passed by hand, as before, it still works');
});

test('under reduced motion he is still drawn whole, his still pose held, and no move plays', () => {
  prefer(true);
  const host = new El('div');
  const m = mount(host, { shape: 'jacrispy', size: 96 });
  const before = paths(host).map((p) => p.getAttribute('d'));
  assert.ok(layers(host).some(([k]) => k === 'antenna-left'), 'antennas drawn');
  m.play('cheer');
  pump(16); pump(600);
  assert.deepEqual(paths(host).map((p) => p.getAttribute('d')), before, 'nothing moved');
  m.destroy();
  prefer(false);
});

// ---- Reduced motion keeps the pose he holds: what each antenna path should be, drawn by the engine from his still
// picture (facing front) with the antennas at the angles held.
const antennaPaths = (host) => layers(host).filter(([k]) => k.startsWith('antenna')).map(([k, , d]) => [k, d]);
const heldPaths = (body, l, r, size = 96) => drawAvatar(body, 'gray', { pose: { yaw: 0, pitch: 0, roll: 0 }, eye: { x: 0, y: 0 }, lid: 1, face: FACES.neutral, antennas: [deg(l), deg(r)] }, size)
  .layers.filter((x) => x.id.startsWith('antenna')).map((x) => [x.id, x.d]);

test('under reduced motion each antenna pose picked is drawn held, at once, and no clip moves it', () => {
  prefer(true);
  try {
    for (const [name, [l, r]] of Object.entries(ANTENNA_POSES)) {
      const host = new El('div');
      const m = mount(host, { shape: 'jacrispy', size: 96 });
      see(host, true);
      m.live.rig.setAntennas(deg(l), deg(r), 400);
      m.live.motion();
      assert.deepEqual(antennaPaths(host), heldPaths(JACRISPY_HEAD, l, r), `${name}: held at ${l}, ${r}`);
      if (l || r) assert.notDeepEqual(antennaPaths(host), heldPaths(JACRISPY_HEAD, 0, 0), `${name}: not at rest`);
      m.play('cheer'); pump(16); pump(600); m.live.motion();
      assert.deepEqual(antennaPaths(host), heldPaths(JACRISPY_HEAD, l, r), `${name}: no clip swings them`);
      m.destroy();
    }
  } finally { prefer(false); }
});

test('under reduced motion his sad mood shows its held antennas (115, 128), not his calm ones', () => {
  prefer(true);
  try {
    const host = new El('div');
    const m = mount(host, { shape: 'jacrispy', size: 96 });
    see(host, true);
    const [l, r] = JACRISPY_MOODS.sad.antennas;
    assert.deepEqual([l, r], [115, 128]);
    jacrispyMood(m.live.rig, 'sad');
    m.live.motion();
    pump(16); pump(3000);
    assert.deepEqual(antennaPaths(host), heldPaths(JACRISPY_HEAD, l, r), 'sad, held');
    m.destroy();
  } finally { prefer(false); }
});

test('under reduced motion, asleep, his head and his whole body hang their antennas down (110 degrees), as moving', () => {
  prefer(true);
  try {
    for (const [shape, body] of [['jacrispy', JACRISPY_HEAD], ['jacrispy-full', JACRISPY_FULL]]) {
      const host = new El('div');
      const m = mount(host, { shape, size: 96, activity: 'sleeping' });
      see(host, true);
      m.live.motion();
      assert.deepEqual(antennaPaths(host), heldPaths(body, 110, 110), `${shape}: asleep, drooped`);
      assert.notDeepEqual(antennaPaths(host), heldPaths(body, 0, 0), `${shape}: not upright`);
      m.destroy();
    }
  } finally { prefer(false); }
});

test('under reduced motion, "turn away" shows his back at once, head and whole body, and "face front" his face again', () => {
  prefer(true);
  try {
    for (const [shape, body] of [['jacrispy', JACRISPY_HEAD], ['jacrispy-full', JACRISPY_FULL]]) {
      const host = new El('div');
      const m = mount(host, { shape, size: 96 });
      see(host, true);
      const lensed = () => paths(host).slice(1).map((p) => /M/.test(p.getAttribute('d') ?? ''));
      const rims = () => layers(host).filter(([k]) => k.startsWith('rim')).length;
      assert.deepEqual(lensed(), [true, true], `${shape}: his lenses, facing front`);
      // As the studio's "turn away" does it (holdTurn): rest turned to his back, then motion().
      m.live.rig.rest({ yaw: Math.PI, pitch: 0, roll: 0 });
      m.live.motion();
      const back = drawAvatar(body, JACRISPY_COLOUR, { pose: { yaw: Math.PI, pitch: 0, roll: 0 }, eye: { x: 0, y: 0 }, lid: 1, face: FACES.neutral }, 96);
      assert.equal(paths(host)[0].getAttribute('d'), back.body, `${shape}: his outline turned away`);
      assert.deepEqual(lensed(), [false, false], `${shape}: turned away, no lens`);
      assert.equal(rims(), 0, `${shape}: and no frame round one`);
      assert.equal(antennaPaths(host).length, 2, `${shape}: his antennas still drawn`);
      // A size change on the stage keeps the turn (the studio holds it again after an update).
      m.update({ size: 120 });
      m.live.rig.rest({ yaw: Math.PI, pitch: 0, roll: 0 });
      m.live.motion();
      assert.deepEqual(lensed(), [false, false], `${shape}: still his back at a new size`);
      m.live.rig.rest(null);
      m.live.motion();
      assert.deepEqual(lensed(), [true, true], `${shape}: "face front", his lenses again`);
      m.destroy();
    }
  } finally { prefer(false); }
});

test('under reduced motion, a pose held stays held when the stage size changes, and when his head becomes his whole body', () => {
  prefer(true);
  try {
    const [l, r] = ANTENNA_POSES.droop;
    const host = new El('div');
    const m = mount(host, { shape: 'jacrispy', size: 96 });
    see(host, true);
    m.live.rig.setAntennas(deg(l), deg(r), 400);
    m.live.motion();
    assert.deepEqual(antennaPaths(host), heldPaths(JACRISPY_HEAD, l, r, 96), 'droop, held');
    const rig = m.live.rig;
    for (const size of [140, 180, 64]) {
      m.update({ size });
      assert.equal(m.live.rig, rig, `the same rig at ${size}`);
      assert.deepEqual(antennaPaths(host), heldPaths(JACRISPY_HEAD, l, r, size), `droop, still held at ${size} px`);
    }
    m.update({ shape: 'jacrispy-full' });
    assert.deepEqual(antennaPaths(host), heldPaths(JACRISPY_FULL, l, r, 64), 'droop, held on his whole body');
    m.update({ size: 120 });
    assert.deepEqual(antennaPaths(host), heldPaths(JACRISPY_FULL, l, r, 120), 'and at a new size there');
    m.destroy();
  } finally { prefer(false); }
});

// ---- Moving (not reduced), his antennas show beside his head when they droop: asleep with a droop held, asleep in
// a drooped mood, and in those moods awake. What shows of an antenna is the area of its path the body's path does
// not cover (both as mount wrote them), sampled on a half-pixel grid.

const rings = (d) => d.split('M').filter(Boolean).map((s) => s.replace(/Z/g, '').split('L').map((p) => p.trim().split(/\s+/).map(Number)));
const within = (rs, x, y) => { let c = false; for (const p of rs) for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
/** Square pixels of the antenna path `a` that the body path `b` leaves showing. */
function showing(a, b, step = 0.5) {
  const A = rings(a), B = rings(b), xs = A.flat().map((p) => p[0]), ys = A.flat().map((p) => p[1]);
  let n = 0;
  for (let x = Math.min(...xs); x <= Math.max(...xs); x += step) for (let y = Math.min(...ys); y <= Math.max(...ys); y += step) if (within(A, x, y) && !within(B, x, y)) n++;
  return n * step * step;
}

test('moving, asleep with a droop held or in a drooped mood (sad, sleepy, lost), his antennas still show beside his head', () => {
  const D = 180 / Math.PI;
  // What shows of one antenna standing at rest, facing front: the yardstick.
  const rest = new El('div');
  const r0 = mount(rest, { shape: 'jacrispy', size: 96 });
  const yard = showing(antennaPaths(rest)[0][1], paths(rest)[0].getAttribute('d'));
  r0.destroy();
  assert.ok(yard > 10, `an antenna at rest shows ${yard} px²`);
  const cases = [
    ...['droop', 'out'].map((pose) => [`asleep, ${pose} held`, 'sleeping', (rig) => { const [l, r] = ANTENNA_POSES[pose]; rig.setAntennas(deg(l), deg(r), 400); }]),
    ...['sad', 'sleepy', 'lost'].flatMap((mood) => [[`asleep, ${mood}`, 'sleeping', (rig) => jacrispyMood(rig, mood)], [`awake, ${mood}`, 'idle', (rig) => jacrispyMood(rig, mood)]]),
  ];
  for (const [name, activity, pick] of cases) {
    // As the studio does it: the activity on the mount, then the pose or mood told to his rig, then motion().
    const host = new El('div');
    const m = mount(host, { shape: 'jacrispy', size: 96, activity });
    see(host, true);
    let t = 0;
    for (; t < 2500; t += 16) pump(t);
    pick(m.live.rig);
    m.live.motion();
    let frames = 0;
    for (const end = t + 6600; t < end; t += 16) {
      pump(t);
      if (++frames % 12) continue;
      const drawn = antennaPaths(host), body = paths(host)[0].getAttribute('d'), s = m.live.rig.state;
      const at = `${name}, ${frames * 16} ms in (antennas ${s.antennas.map((a) => (a * D).toFixed(0))}, yaw ${(s.pose.yaw * D).toFixed(0)})`;
      assert.equal(drawn.length, 2, `${at}: both antenna paths drawn`);
      const seen = drawn.map(([, d]) => (d && /^M/.test(d) ? showing(d, body) : 0));
      // Turned, the far one may hang behind his head, as it would; the near one shows. Facing front, both show.
      assert.ok(Math.max(...seen) > yard / 2, `${at}: one shows at least half an antenna (${seen.map((x) => x.toFixed(1))} px² of ${yard.toFixed(1)})`);
      if (Math.abs(s.pose.yaw * D) < 10) for (const x of seen) assert.ok(x > yard / 4, `${at}: facing front, each shows (${seen.map((v) => v.toFixed(1))} px²)`);
    }
    // And where they come to rest: no further down than beside his head.
    for (const a of m.live.rig.state.antennas) assert.ok(a * D < 140, `${name}: held at ${(a * D).toFixed(0)} degrees, beside his head`);
    m.destroy();
  }
});

// ---- A PNG of the stage: drawn in the box mount drew the svg in, so the svgs and the coat share one scale

test('a PNG of the stage draws in the box mount gave the svg, room and all: his head\'s lenses and antennas stay on the coat\'s shell', async () => {
  const { exportFrame } = await import('../site/studio.ts');
  const { coatBox } = await import('./still.ts');
  for (const [shape, room] of [['jacrispy', 1.5], ['jacrispy-full', 1], ['heart', 1]]) for (const size of [180, 150.5]) for (const scale of [1, 2, 3]) {
    const host = new El('div');
    const m = mount(host, { shape, size, material: 'glossy' });
    const svgs = host.children.filter((c) => c.tag === 'svg');
    const { box, room: around, side } = exportFrame(size, m.live.rig.state.body, scale);
    for (const svg of svgs) {
      // The box is the svg's own: as wide, at the same corner.
      assert.ok(Math.abs(box.width - Number(svg.getAttribute('width'))) < 1e-9, `${shape} ${size}: as wide as the svg mounted (${box.width} for ${svg.getAttribute('width')}; room ${room})`);
      assert.ok(Math.abs(box.left - parseFloat(svg.style.left)) < 1e-9 && Math.abs(box.top - parseFloat(svg.style.top)) < 1e-9, `${shape} ${size}: at its corner`);
      assert.equal(box.viewBox, svg.getAttribute('viewBox'));
    }
    // The export draws each svg over the whole canvas (its view box doubled about its middle), and the coat at
    // `scale` px a px from (left - box.left + room): both the same px a px, and both about the canvas's middle.
    const svgScale = side / (2 * box.width);
    assert.ok(Math.abs(svgScale - scale) < 1 / box.width, `${shape} ${size} x${scale}: the svgs at ${svgScale.toFixed(3)} px a px, the coat at ${scale}`);
    const coat = coatBox(size, scale, 0.9), coatMiddle = (coat.left + coat.width / 2 - box.left + around) * scale;
    assert.ok(Math.abs(coatMiddle - side / 2) <= 1.5, `${shape} ${size} x${scale}: the coat's middle at ${coatMiddle.toFixed(1)}, the svgs' at ${side / 2}`);
    m.destroy();
  }
});

// ---- His colours through a change of shape alone, and on every frame createLive hands out

const fills = (host) => paths(host).map((p) => p.style.fill);

test('a change of shape alone repaints: a glossy heart to him and back, and his head to his whole body and back', () => {
  const host = new El('div');
  const m = mount(host, { shape: 'heart', size: 72, material: 'glossy' });
  const heart = fills(host);
  assert.notEqual(heart[0], JACRISPY_COLOUR);
  m.update({ shape: 'jacrispy' });
  assert.deepEqual(fills(host), [JACRISPY_COLOUR, JACRISPY_EYE, JACRISPY_EYE], 'his white and glass, the finish glossy both times');
  m.update({ shape: 'heart' });
  assert.deepEqual(fills(host), heart, 'the heart\'s colours again');
  m.update({ shape: 'jacrispy' });
  m.update({ shape: 'jacrispy-full' });
  assert.deepEqual(fills(host), [JACRISPY_COLOUR, JACRISPY_EYE, JACRISPY_EYE], 'his whole body');
  m.update({ shape: 'jacrispy' });
  assert.deepEqual(fills(host), [JACRISPY_COLOUR, JACRISPY_EYE, JACRISPY_EYE], 'his head again');
  m.destroy();
  // A colour given stays through his head and whole body.
  const h2 = new El('div');
  const m2 = mount(h2, { shape: 'jacrispy', size: 72, color: '#9FD3FF', material: 'glossy' });
  m2.update({ shape: 'jacrispy-full' });
  assert.deepEqual(fills(h2), ['#9FD3FF', JACRISPY_EYE, JACRISPY_EYE]);
  m2.update({ shape: 'heart' });
  assert.equal(fills(h2)[0], '#9FD3FF', 'the colour given, on the heart');
  m2.destroy();
});

test('createLive\'s first frame and every attached one carry his own colour and glass; a plain body\'s are as before', () => {
  for (const [shape, fill, eyeFill] of [['jacrispy', JACRISPY_COLOUR, JACRISPY_EYE], ['jacrispy-full', JACRISPY_COLOUR, JACRISPY_EYE], ['heart', 'gray', '#FFFFFF'], ['blob', 'gray', '#FFFFFF']]) {
    const live = createLive({ shape, size: 96 });
    assert.deepEqual([live.first.fill, live.first.eyeFill], [fill, eyeFill], `${shape}: the first frame`);
    const host = new El('div'), got = [];
    const stop = live.attach(host, (d) => got.push(d));
    see(host, true);
    live.motion();
    for (let t = 16; t < 400; t += 16) pump(t);
    assert.ok(got.length > 2, `${shape}: frames drawn`);
    for (const d of got) assert.deepEqual([d.fill, d.eyeFill], [fill, eyeFill], `${shape}: an attached frame`);
    stop();
  }
});

// ---- The box mount draws him in: room for every pose of his antennas, his paths as drawn

test('mount draws his head in a box with room for his antennas, and every pose he holds stays inside the svg it draws', async () => {
  const { OVERDRAW, VIEW_BOX, svgBox } = await import('./index.ts');
  const { JACRISPY } = await import('./jacrispy.ts');
  const numbers = (d) => (d.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const poses = [
    // (Each settled for longer than its move takes: lost's droop takes 6 s, sad's 2.2 s.)
    ...Object.entries(ANTENNA_POSES).map(([name, [l, r]]) => [name, {}, (rig) => rig.setAntennas(deg(l), deg(r)), 2000]),
    ['sad', {}, (rig) => jacrispyMood(rig, 'sad'), 3000], ['lost', {}, (rig) => jacrispyMood(rig, 'lost'), 6600], ['asleep', { activity: 'sleeping' }, () => {}, 3000],
  ];
  for (const [shape, room] of [['jacrispy', 1.5], ['jacrispy-full', 1]]) {
    for (const [name, o, hold, ms] of poses) for (const yaw of name === 'asleep' ? [0] : [0, 60, 150]) {
      const host = new El('div');
      const m = mount(host, { shape, size: 96, idle: false, ...o });
      see(host, true);
      const svg = host.children[0];
      assert.equal(svg.getAttribute('viewBox'), svgBox(96, room).viewBox, `${shape}: its view box`);
      assert.ok(Math.abs(Number(svg.getAttribute('width')) - 96 * OVERDRAW * room) < 1e-6, `${shape}: as wide as its room`);
      const [vx, vy, vw, vh] = svg.getAttribute('viewBox').split(' ').map(Number);
      hold(m.live.rig);
      if (yaw) m.live.rig.rest({ yaw: deg(yaw), pitch: 0, roll: 0 });
      for (let t = 16; t < ms; t += 16) pump(t);
      const drawn = antennaPaths(host);
      assert.equal(drawn.length, 2, `${shape} ${name}: both antennas`);
      for (const [id, d] of drawn) {
        const n = numbers(d), xs = n.filter((_, i) => i % 2 === 0), ys = n.filter((_, i) => i % 2 === 1);
        assert.ok(Math.min(...xs) > vx && Math.max(...xs) < vx + vw && Math.min(...ys) > vy && Math.max(...ys) < vy + vh,
          `${shape} ${name} at ${yaw}: ${id} inside the view box ${vx} ${vy} ${vw} ${vh}: x ${Math.min(...xs).toFixed(1)}..${Math.max(...xs).toFixed(1)}, y ${Math.min(...ys).toFixed(1)}..${Math.max(...ys).toFixed(1)}`);
      }
      m.destroy();
    }
  }
  // The legacy head, a body of no room, and the heart are drawn in the box they always were.
  for (const o of [{ shape: 'jacrispy', body: JACRISPY }, { shape: 'heart' }, { shape: 'blob' }]) {
    const host = new El('div');
    const m = mount(host, { size: 96, ...o });
    assert.equal(host.children[0].getAttribute('viewBox'), VIEW_BOX, o.body ? 'the legacy head' : o.shape);
    assert.ok(Math.abs(Number(host.children[0].getAttribute('width')) - 96 * OVERDRAW) < 1e-6);
    m.destroy();
  }
});
