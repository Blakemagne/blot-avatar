// jacrispy: his head, his whole body, his face (two sizes of framed lens, the bar and its camera, two antennas behind
// the head) on every other body, his moods and what he does, his paint, his finish and his hats. Every test reads
// what is drawn or returned. Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const E = await import('./index.ts');
const {
  ACTIVITIES, BODIES, CUES, FACES, Rig, advance, antennaPieces, avatarParts, bodyFor, bodyOf, bounds, checkClips, deg, drawAvatar, layerShapes,
  materialFor, start, stillState, DOT_EXTRAS,
} = E;
const J = await import('./jacrispy.ts');
const { JACRISPY, JACRISPY_HEAD, JACRISPY_CLIPS, JACRISPY_FULL, JACRISPY_MOODS, JACRISPY_MOOD_NAMES, jacrispy, jacrispyFace, jacrispyFull, jacrispyMood, jacrispyPaint } = J;
const { bodyShapes } = await import('./engine/draw.ts');
const { paintedMaterial } = await import('./live.ts');
const REGISTRY = await import('./engine/dot-renderer-registry.ts');

const still = (yaw = 0, pitch = 0, roll = 0) => ({ pose: { yaw: deg(yaw), pitch: deg(pitch), roll: deg(roll) }, eye: { x: 0, y: 0 }, lid: 1, face: FACES.neutral });
const settle = (rig, ms = 2500) => { for (let t = 0; t < ms; t += 16) rig.step(16); };
const width = (path) => { const n = path.match(/-?[\d.]+/g).map(Number); const xs = n.filter((_, i) => i % 2 === 0); return Math.max(...xs) - Math.min(...xs); };
const picture = (d) => JSON.stringify([d.body, d.eyes, (d.layers ?? []).map((l) => [l.id, l.d])]);
/** The view box reaches 1.53 body units from the middle each way (55.2 drawing units, 18 a body unit). */
const VIEW_HALF = 55.2 / 2 / 18;

// ---- Ported from his own package: the head, the face, the antennas and the eight moods ----

test('jacrispy has layers, and the standard shapes still have none', () => {
  assert.ok(drawAvatar(JACRISPY, 'orange', still(20), 96).layers?.length > 0, 'jacrispy has layers');
  for (const [id, body] of Object.entries(BODIES)) assert.equal(drawAvatar(body, 'orange', still(20), 96).layers, undefined, `${id} has no layers`);
});

test('jacrispy draws two antennas behind his head, a frame round each lens, the bar and its camera, in painting order', () => {
  const d = drawAvatar(JACRISPY, '#F4F2EC', still(), 120);
  const ids = d.layers.map((l) => l.id);
  for (const id of ['antenna-left', 'antenna-right', 'bridge', 'rim-left', 'rim-right', 'camera']) assert.ok(ids.includes(id), `has ${id}`);
  const firstFront = d.layers.findIndex((l) => l.front);
  assert.ok(d.layers.slice(firstFront).every((l) => l.front), 'the layers behind come first');
  assert.ok(ids.indexOf('bridge') < ids.indexOf('camera'), 'the camera sits in the bar');
  const shapes = layerShapes(JACRISPY, still(), 200), box = (id) => bounds(shapes.find((l) => l.id === id).polys);
  const [, by0, , by1] = box('bridge'), [, cy0, , cy1] = box('camera');
  assert.ok(cy0 > by0 && cy1 < by1, `camera ${cy0} to ${cy1} inside the bar ${by0} to ${by1}`);
  const fill = (id) => d.layers.find((l) => l.id === id).fill;
  assert.notEqual(fill('rim-left'), JACRISPY.paint.glass);
  assert.notEqual(fill('camera'), fill('bridge'));
  for (const l of d.layers) assert.match(l.d, /^M/, `${l.id} is a path`);
  assert.equal(d.layers.find((l) => l.id === 'antenna-left').fill, JACRISPY.paint.antenna);
});

test('the lenses are two sizes: the viewer\'s left one is the bigger, as on the robot (41 and 32 mm)', () => {
  for (const body of [JACRISPY, JACRISPY_FULL]) {
    const d = drawAvatar(body, '#F4F2EC', still(), 200);
    const ratio = width(d.eyes[0]) / width(d.eyes[1]);
    assert.ok(ratio > 1.2 && ratio < 1.5, `${body.id}: ${ratio}`);
  }
});

test('the bar reaches from inside one lens to inside the other, at their height, and no further', () => {
  const [bridge] = layerShapes(JACRISPY, still(), 200).filter((l) => l.id === 'bridge');
  const [x0, y0, x1, y1] = bounds(bridge.polys);
  const e = JACRISPY.eyes;
  const [big, small] = e.sizes;
  assert.ok(x0 > -e.x - 0.02 && x0 < -e.x + (e.w * big) / 2, `starts at ${x0}`);
  assert.ok(x1 < e.x + 0.02 && x1 > e.x - (e.w * small) / 2, `ends at ${x1}`);
  assert.ok(Math.abs(-(y0 + y1) / 2 - e.y) < 0.05, `at ${-(y0 + y1) / 2}`);
  assert.ok(y1 - y0 < 0.15, `and it is a thin bar: ${y1 - y0}`);
});

test('his face goes on every other body: antennas on top and in the picture, the bar between its eyes', () => {
  for (const [id, base] of Object.entries(BODIES)) {
    const b = jacrispyFace(base);
    assert.equal(b.id, `${id}+jacrispy`);
    assert.ok(b.antennas, `${id} has antennas`);
    for (const yaw of [0, 35, -60]) {
      const d = drawAvatar(b, 'orange', still(yaw), 120);
      assert.doesNotMatch(JSON.stringify(d), /NaN/, `${id} at ${yaw}`);
      const ids = d.layers.map((l) => l.id);
      for (const want of ['antenna-left', 'antenna-right', 'bridge']) assert.ok(ids.includes(want), `${id} at ${yaw} has ${want}`);
    }
    for (const l of layerShapes(b, still(), 200).filter((x) => x.id.startsWith('antenna'))) {
      const [, y0] = bounds(l.polys);
      assert.ok(-y0 < 1.5 && -y0 > b.eyes.y + 0.2, `${id}: ${l.id} reaches ${-y0}`);
    }
  }
});

test('without antennas, rims or the bar, the face leaves them out', () => {
  const b = jacrispy({ antennas: false, rims: false, bridge: false });
  assert.equal(b.antennas, undefined);
  assert.equal(b.decals.length, 0);
  assert.equal(jacrispyFace(BODIES.blob, { antennas: false }).antennas, undefined);
  const f = jacrispyFull({ antennas: false, rims: false, bridge: false });
  assert.equal(f.antennas, undefined);
  assert.equal(f.decals.length, 0);
});

test('the antennas swing out to a held pose, and back, at once or over a time', () => {
  const rig = new Rig({ seed: 1, idle: false, blinks: false, body: JACRISPY });
  settle(rig);
  const tipX = () => {
    const [, right] = antennaPieces(JACRISPY.antennas, rig.state.antennas, 1);
    return right[1][1][0];
  };
  const rest = tipX();
  rig.setAntennas(deg(30), deg(30));
  settle(rig);
  assert.ok(Math.abs(rig.state.antennas[1] - deg(30)) < 1e-3, `held at ${rig.state.antennas[1]}`);
  assert.ok(tipX() > rest + 0.1, `the right tip goes out: ${rest} to ${tipX()}`);
  rig.setAntennas(0, 0, 1000);
  settle(rig, 400);
  const part = rig.state.antennas[1];
  assert.ok(part > deg(2) && part < deg(28), `part of the way after 400 ms: ${part}`);
  assert.ok(!rig.still, 'still moving');
  settle(rig);
  assert.ok(Math.abs(tipX() - rest) < 1e-3);
  assert.ok(rig.still, 'and it comes to rest');
});

test('a body without antennas has none in its state', () => {
  const rig = new Rig({ seed: 1, body: BODIES.wedge });
  rig.setAntennas(deg(20), deg(20));
  settle(rig, 500);
  assert.equal(rig.state.antennas, undefined);
});

test('his moves are clips the rig takes: each moves him, and each ends where it began', () => {
  checkClips(JACRISPY_CLIPS);
  for (const [name, clip] of Object.entries(JACRISPY_CLIPS)) {
    const zero = { yaw: 0, pitch: 0, roll: 0, eyeX: 0, eyeY: 0, lift: 0, stretch: 1, scale: 1, open: 1, eyeScale: 1, dot: 0, antL: 0, antR: 0 };
    const o = { ...zero };
    let p = start(clip), moved = 0;
    const view = { yaw: 0, room: 1 };
    while (p) {
      Object.assign(o, zero);
      p = advance(p, 16, o, view);
      moved = Math.max(moved, Math.abs(o.antL) + Math.abs(o.antR) + Math.abs(o.yaw) + Math.abs(o.pitch) + Math.abs(o.roll) + Math.abs(o.lift) * 4);
    }
    assert.ok(moved > deg(5), `${name} moves him`);
    const last = { ...zero };
    clip.apply(last, { clip, at: clip.ms, u: 1, cue: { dir: 1, amount: 1, from: 0 } }, view);
    for (const k of Object.keys(zero)) assert.ok(Math.abs(last[k] - zero[k]) < 1e-6, `${name} ends where it began (${k} ${last[k]})`);
  }
});

test('his lenses are cameras: no face, blink or look changes them', () => {
  for (const body of [JACRISPY, JACRISPY_FULL, jacrispyFace(BODIES.blob)]) {
    const plain = drawAvatar(body, '#fff', still(20), 120);
    for (const face of ['happy', 'sad', 'surprised', 'laughing']) {
      const s = { ...still(20), face: FACES[face], lid: 0.1, eye: { x: 1, y: -1 } };
      const d = drawAvatar(body, '#fff', s, 120);
      assert.deepEqual(d.eyes, plain.eyes, `${body.id} ${face}`);
      assert.deepEqual(d.layers, plain.layers, `${body.id} ${face}: frames and bar`);
    }
  }
});

test('every mood is an antenna pose, a move that exists and the recording it follows', () => {
  assert.deepEqual(JACRISPY_MOOD_NAMES.slice(0, 8), ['happy', 'curious', 'laughing', 'loving', 'thoughtful', 'surprised', 'sad', 'calm']);
  for (const [name, m] of Object.entries(JACRISPY_MOODS)) {
    assert.equal(m.antennas.length, 2);
    assert.ok(CUES.includes(m.cue) || Object.hasOwn(JACRISPY_CLIPS, m.cue), `${name}: move ${m.cue}`);
    assert.match(m.recording, /^[a-z_]+\d$/, `${name}: recording`);
  }
  for (const body of [JACRISPY, JACRISPY_FULL, jacrispyFace(BODIES.heart)]) {
    const rig = new Rig({ seed: 2, body, clips: JACRISPY_CLIPS });
    for (const m of Object.values(JACRISPY_MOODS)) {
      rig.setAntennas(deg(m.antennas[0]), deg(m.antennas[1]), m.ms ?? 0);
      assert.ok(rig.play(m.cue));
      settle(rig, 1200);
      assert.doesNotMatch(JSON.stringify(drawAvatar(body, '#fff', rig.state, 96)), /NaN/);
    }
  }
});

test('the antennas stay behind the head from every side', () => {
  for (const body of [JACRISPY, JACRISPY_FULL, jacrispyFace(BODIES.tablet), jacrispyFace(BODIES.blob)]) {
    for (const yaw of [-180, -135, -90, -60, -30, 0, 30, 60, 90, 135, 180]) {
      for (const l of drawAvatar(body, '#fff', still(yaw), 120).layers.filter((x) => x.id.startsWith('antenna'))) assert.equal(l.front, false, `${body.id} at ${yaw}: ${l.id}`);
    }
  }
});

test('turned away, his first-class bodies show his back; the legacy head and every body without showsBack draw their face, as shipped', () => {
  // Opted in (showsBack): bodyFor('jacrispy') and bodyFor('jacrispy-full'). No lens, frame, bar or camera on his back.
  for (const body of [bodyFor('jacrispy'), bodyFor('jacrispy-full')]) {
    assert.equal(body.showsBack, true, body.id);
    const front = drawAvatar(body, '#fff', still(0), 120);
    assert.ok(front.eyes.every((e) => e.length > 0) && front.layers.some((l) => l.id === 'camera'), `${body.id} from the front`);
    for (const yaw of [-180, -120, 120, 180]) {
      const d = drawAvatar(body, '#fff', still(yaw), 120);
      assert.deepEqual(d.eyes, ['', ''], `${body.id} at ${yaw}: lenses`);
      assert.deepEqual(d.layers.map((l) => l.id).filter((id) => !id.startsWith('antenna') && id !== 'neck'), [], `${body.id} at ${yaw}: decals`);
    }
  }
  // Not opted in: the legacy exports (and a blob) draw the face on the side turned to the viewer at every yaw, as the
  // shipped engine did (src/jacrispy-compat.test.mjs holds them to its bytes).
  for (const body of [JACRISPY, jacrispy(), jacrispyFace(BODIES.heart), BODIES.blob]) {
    assert.ok(!body.showsBack, body.id);
    for (const yaw of [-180, 180]) {
      const d = drawAvatar(body, '#fff', still(yaw), 120);
      assert.ok(d.eyes.some((e) => e.length > 0), `${body.id} at ${yaw}: its lenses or eyes drawn, as shipped`);
      if (body !== BODIES.blob) assert.ok(d.layers.some((l) => l.id === 'camera'), `${body.id} at ${yaw}: the camera drawn, as shipped`);
    }
  }
});

test('the antennas stay in the picture, held up as far as a pose holds them', () => {
  for (const body of [JACRISPY, JACRISPY_FULL]) {
    const rig = new Rig({ seed: 1, idle: false, blinks: false, body });
    rig.setAntennas(deg(-12), deg(-12));
    settle(rig);
    for (const l of layerShapes(body, rig.state, 200).filter((x) => x.id.startsWith('antenna'))) {
      const [, y0] = bounds(l.polys);
      assert.ok(-y0 < 1.5, `${body.id}: ${l.id} reaches ${-y0}`);
    }
  }
});

// ---- A first-class character: found by name, drawn by every entry ----

test('bodyFor and bodyOf find his head and his whole body by name; neither is in BODIES', () => {
  assert.equal(bodyFor('jacrispy'), JACRISPY_HEAD);
  assert.equal(bodyOf('jacrispy'), JACRISPY_HEAD);
  assert.equal(bodyFor('jacrispy-full'), JACRISPY_FULL);
  assert.equal(bodyOf('jacrispy-full'), JACRISPY_FULL);
  assert.ok(!Object.hasOwn(BODIES, 'jacrispy') && !Object.hasOwn(BODIES, 'jacrispy-full'));
  assert.ok(!Object.values(BODIES).includes(JACRISPY) && !Object.values(BODIES).includes(JACRISPY_HEAD));
  // His still picture: turned a little (his portrait pose) above the size where stills face front.
  assert.notEqual(stillState('jacrispy', 96).pose.yaw, 0);
  assert.equal(stillState('jacrispy', 20).pose.yaw, 0);
});

test('the package exports @blot/avatar/jacrispy, and it has every name his own package had, and the new ones', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(pkg.exports['./jacrispy'], './src/jacrispy.ts');
  const had = ['ANTENNA_POSES', 'JACRISPY', 'JACRISPY_CLIPS', 'JACRISPY_COLOUR', 'JACRISPY_EYE', 'JACRISPY_MOODS', 'JACRISPY_MOOD_NAMES', 'JACRISPY_PAINT', 'jacrispy', 'jacrispyFace'];
  const added = ['JACRISPY_FULL', 'jacrispyFull', 'jacrispyPaint', 'jacrispyMood', 'JACRISPY_MATERIAL', 'JACRISPY_PORTRAIT'];
  for (const name of [...had, ...added]) {
    assert.ok(name in J, `@blot/avatar/jacrispy exports ${name}`);
    assert.equal(E[name], J[name], `and the root entry exports the same ${name}`);
  }
  // His own package's values, unchanged.
  assert.equal(J.JACRISPY_COLOUR, '#F4F2EC');
  assert.equal(J.JACRISPY_EYE, '#2E3238');
  assert.deepEqual({ ...J.JACRISPY_PAINT }, { antenna: '#111111', rim: '#111111', bridge: '#111111', glass: '#2E3238' });
  assert.deepEqual(J.ANTENNA_POSES, { rest: [0, 0], up: [-8, -8], wide: [30, 30], out: [80, 80], droop: [115, 128], left: [32, -20], right: [-20, 32], cross: [-18, -18] });
});

// ---- His whole body: the head over a base that stays upright ----

test('his whole body: his head on top, his round body under it, as tall as both and in the picture', () => {
  const d = drawAvatar(JACRISPY_FULL, '#F4F2EC', still(0), 200);
  const polys = bodyShapes(JACRISPY_FULL, still(0), 200);
  const head = bounds([polys[0]]), base = bounds([polys[polys.length - 1]]);
  // Screen y grows down: the head's bottom is above the base's top, the platform showing between.
  assert.ok(head[3] < base[1] + 0.02, `head ${head[3]} over base ${base[1]}`);
  // Measured: the head 150 mm wide, 94 tall; the body 190 tall and up to 164 across.
  const hw = head[2] - head[0], hh = head[3] - head[1], bw = base[2] - base[0], bh = base[3] - base[1];
  assert.ok(Math.abs(hw / hh - 150 / 94) < 0.12, `head ${hw} by ${hh}`);
  // (The camera is near enough that the near rim of his body is drawn a little bigger: up to a tenth taller.)
  assert.ok(bh / hh > 190 / 94 && bh / hh < 1.12 * 190 / 94, `body ${bh} tall to the head's ${hh}`);
  assert.ok(Math.abs(bw / hw - 164 / 150) < 0.08, `body ${bw} across to the head's ${hw}`);
  assert.ok(base[3] < VIEW_HALF && -bounds(layerShapes(JACRISPY_FULL, still(), 200).filter((l) => l.id.startsWith('antenna')).flatMap((l) => l.polys))[1] < VIEW_HALF, 'feet and antenna tips in the picture');
  assert.ok(d.layers.some((l) => l.id === 'neck' && !l.front), 'the dark platform is drawn behind');
});

test('his head nods and leans over his body, and his body only turns with him', () => {
  const base = (s) => { const p = bodyShapes(JACRISPY_FULL, s, 200); return Array.from(p[p.length - 1]).map((v) => Math.round(v * 1e6)); };
  const head = (s) => Array.from(bodyShapes(JACRISPY_FULL, s, 200)[0]).map((v) => Math.round(v * 1e6));
  assert.deepEqual(base(still(0, 20, 12)), base(still(0)), 'a nod and a lean leave the body where it was');
  assert.notDeepEqual(head(still(0, 20, 12)), head(still(0)), 'and move the head');
  // His body is round: turned, it is the same width.
  const w = (yaw) => { const b = bounds([bodyShapes(JACRISPY_FULL, still(yaw), 200).at(-1)]); return b[2] - b[0]; };
  for (const yaw of [15, 45, 90, 160]) assert.ok(Math.abs(w(yaw) - w(0)) < 0.02, `turned ${yaw}: ${w(yaw)} to ${w(0)}`);
  // ... and the head on it does turn: at a quarter turn it is as narrow as it is deep.
  const hw = (yaw) => { const b = bounds([bodyShapes(JACRISPY_FULL, still(yaw), 200)[0]]); return b[2] - b[0]; };
  assert.ok(hw(90) < 0.7 * hw(0), `head ${hw(90)} side on, ${hw(0)} from the front`);
});

test('his registry head draws exactly as the legacy JACRISPY at every pose facing the viewer, and differs only turned away', () => {
  const all = (d) => JSON.stringify([d.body, d.eyes, d.layers.map((l) => [l.id, l.d, l.fill, l.front])]);
  for (const yaw of [-75, -45, -18, 0, 20, 45, 75]) for (const [pitch, roll] of [[0, 0], [10, -4], [-8, 6]]) for (const size of [48, 96, 256]) {
    assert.equal(all(drawAvatar(JACRISPY_HEAD, '#F4F2EC', still(yaw, pitch, roll), size)), all(drawAvatar(JACRISPY, '#F4F2EC', still(yaw, pitch, roll), size)), `yaw ${yaw} pitch ${pitch} roll ${roll} at ${size}`);
  }
  for (const yaw of [135, 180, 225]) assert.notEqual(all(drawAvatar(JACRISPY_HEAD, '#F4F2EC', still(yaw), 96)), all(drawAvatar(JACRISPY, '#F4F2EC', still(yaw), 96)), `turned away, ${yaw}`);
  // The whole body is a different picture.
  assert.notEqual(drawAvatar(JACRISPY_FULL, '#F4F2EC', still(20), 96).body, drawAvatar(JACRISPY_HEAD, '#F4F2EC', still(20), 96).body);
});

// ---- Morphs: the antennas grow out and are taken in ----

test('a change of shape to and from him grows his antennas out and takes them in, with no NaN', () => {
  const antennas = (d) => (d.layers ?? []).filter((l) => l.id.startsWith('antenna')).length;
  for (const [from, to] of [[JACRISPY, BODIES.heart], [BODIES.heart, JACRISPY], [JACRISPY, JACRISPY_FULL], [JACRISPY_FULL, BODIES.blob], [BODIES.wedge, JACRISPY_FULL], [JACRISPY, BODIES.cloud]]) {
    const rig = new Rig({ seed: 4, body: from, idle: false, blinks: false });
    settle(rig, 200);
    rig.setBody(to);
    const seen = [];
    for (let t = 0; t < 900; t += 16) {
      rig.step(16);
      const d = drawAvatar(to, '#F4F2EC', rig.state, 96);
      assert.doesNotMatch(JSON.stringify(d), /NaN/, `${from.id} to ${to.id} at ${t}`);
      seen.push(antennas(d));
    }
    const end = antennas(drawAvatar(to, '#F4F2EC', rig.state, 96));
    assert.equal(end, to.antennas ? 2 : 0, `${from.id} to ${to.id}: ${to.antennas ? 'his antennas at the end' : 'none left at the end'}`);
    if (from.antennas && !to.antennas) assert.ok(seen[0] === 2, `${from.id}'s antennas are there as it starts`);
    if (!from.antennas && to.antennas) assert.ok(seen[0] === 0 && seen.includes(2), `${to.id}'s grow out`);
    // His moves are known after the change, as if he had been given them.
    if (to.clips) assert.ok(rig.play('cheer'));
  }
});

test('a morph mid-frame at 0, a quarter, half, three quarters and all the way is drawn', () => {
  for (const [from, to] of [[JACRISPY, BODIES.heart], [BODIES.heart, JACRISPY], [JACRISPY, JACRISPY_FULL]]) {
    const pics = [0, 0.25, 0.5, 0.75, 1].map((k) => drawAvatar(to, '#F4F2EC', { ...still(10), body: to, morph: { from, k } }, 96));
    for (const d of pics) assert.ok(d.body.startsWith('M') && !/NaN/.test(d.body));
    assert.equal(new Set(pics.map((d) => d.body)).size, 5, `${from.id} to ${to.id}: five different outlines`);
  }
});

// ---- Moods ----

test('moods: the first eight are as his friend app knows them, and thirteen more follow named recordings of the library', () => {
  const library = JSON.parse(readFileSync(new URL('./jacrispy-recordings.json', import.meta.url), 'utf8'));
  assert.ok(Array.isArray(library.names) && library.names.length >= 82, `${library.names.length} names`);
  assert.ok(library.names.every((n) => typeof n === 'string'), 'names only');
  assert.deepEqual(Object.keys(library).sort(), ['library', 'licence', 'names', 'revision', 'what'], 'and nothing else from the library');
  assert.ok(JACRISPY_MOOD_NAMES.length >= 20, `${JACRISPY_MOOD_NAMES.length} moods`);
  const was = {
    happy: { antennas: [30, 12], cue: 'cheer', recording: 'cheerful1' }, curious: { antennas: [13, -5], cue: 'glance', recording: 'curious1' },
    laughing: { antennas: [18, 15], cue: 'laugh', recording: 'laughing1' }, loving: { antennas: [2, 2], cue: 'bashful', recording: 'loving1' },
    thoughtful: { antennas: [15, 10], cue: 'ponder', recording: 'thoughtful1' }, surprised: { antennas: [21, -3], cue: 'startle', recording: 'surprised1' },
    sad: { antennas: [115, 128], ms: 2200, cue: 'slump', recording: 'sad1' }, calm: { antennas: [-1, -3], cue: 'breathe', recording: 'serenity1' },
  };
  for (const [name, m] of Object.entries(was)) assert.deepEqual(JACRISPY_MOODS[name], m, name);
  const wanted = ['yes1', 'no1', 'shy1', 'success1', 'fear1', 'welcoming1', 'sleep1', 'proud1', 'understanding1', 'attentive1', 'confused1', 'relief1'];
  const used = Object.values(JACRISPY_MOODS).map((m) => m.recording);
  for (const r of wanted) assert.ok(used.includes(r), `a mood follows ${r}`);
  for (const [name, m] of Object.entries(JACRISPY_MOODS)) {
    assert.ok(library.names.includes(m.recording), `${name}: ${m.recording} is a recording of the library`);
    assert.ok(Object.hasOwn(JACRISPY_CLIPS, m.cue), `${name}: its move ${m.cue} is his`);
    assert.ok(m.antennas.every((a) => Number.isFinite(a) && a >= -40 && a <= 140), `${name}: antennas held within reach`);
  }
  assert.equal(new Set(used).size, used.length, 'each mood follows a recording of its own');
});

test('each mood changes the picture from rest: its held antennas, or its move at its peak', () => {
  const rest = new Rig({ seed: 3, body: JACRISPY, idle: false, blinks: false });
  settle(rest, 1000);
  const at = picture(drawAvatar(JACRISPY, '#F4F2EC', rest.state, 96));
  for (const name of JACRISPY_MOOD_NAMES) {
    const rig = new Rig({ seed: 3, body: JACRISPY, idle: false, blinks: false });
    settle(rig, 1000);
    assert.ok(jacrispyMood(rig, name), name);
    const m = JACRISPY_MOODS[name];
    let differs = 0;
    for (let t = 0; t < JACRISPY_CLIPS[m.cue].ms + (m.ms ?? 0) + 1500; t += 48) {
      rig.step(48);
      if (picture(drawAvatar(JACRISPY, '#F4F2EC', rig.state, 96)) !== at) differs++;
    }
    assert.ok(differs > 5, `${name} shows: ${differs} frames differ from rest`);
  }
  assert.equal(jacrispyMood(rest, 'grumpy'), false, 'a mood he does not have is refused');
});

// ---- What he is doing ----

test('every activity draws him, head and whole, and the ones with body language move his antennas or head', () => {
  const drawn = {};
  for (const body of [JACRISPY, JACRISPY_FULL]) {
    for (const act of ACTIVITIES) {
      const rig = new Rig({ seed: 6, body, blinks: false });
      settle(rig, 300);
      rig.setActivity(act);
      settle(rig, 2600);
      const d = drawAvatar(body, '#F4F2EC', rig.state, 96);
      assert.doesNotMatch(JSON.stringify(d), /NaN/, `${body.id} ${act}`);
      if (body === JACRISPY) drawn[act] = { ant: rig.state.antennas.slice(), pose: { ...rig.state.pose }, lift: rig.state.lift ?? 0 };
    }
  }
  const rest = drawn.idle.ant;
  const moved = (a, by) => Math.abs(a[0] - rest[0]) + Math.abs(a[1] - rest[1]) > by;
  assert.ok(moved(drawn.thinking.ant, deg(10)), 'thinking lifts one antenna and drops the other');
  assert.ok(drawn.working.ant[0] < rest[0] - deg(4) && drawn.working.ant[1] < rest[1] - deg(4), 'working draws both in');
  assert.ok(drawn.sleeping.ant[0] > deg(60) && drawn.sleeping.ant[1] > deg(60), `sleeping hangs them down: ${drawn.sleeping.ant}`);
  // Idle: they sway, slowly, against each other.
  const rig = new Rig({ seed: 6, body: JACRISPY, blinks: false });
  const seen = [];
  for (let t = 0; t < 6000; t += 16) { rig.step(16); seen.push(rig.state.antennas[0] - rig.state.antennas[1]); }
  assert.ok(Math.max(...seen) - Math.min(...seen) > deg(4), 'idle, his antennas sway');
  // Waiting (listening for the person) rocks them; speaking flicks them out.
  const wait = new Rig({ seed: 6, body: JACRISPY, blinks: false, idle: false });
  wait.setActivity('waiting');
  const rocked = [];
  for (let t = 0; t < 4000; t += 16) { wait.step(16); rocked.push(wait.state.antennas[0]); }
  assert.ok(Math.max(...rocked) - Math.min(...rocked) > deg(4), 'waiting rocks them');
  const talk = new Rig({ seed: 6, body: JACRISPY, blinks: false, idle: false });
  talk.setActivity('speaking');
  const flicked = [];
  for (let t = 0; t < 3000; t += 16) { talk.setLevel(t % 400 < 200 ? 1 : 0); talk.step(16); flicked.push(talk.state.antennas[0]); }
  assert.ok(Math.max(...flicked) > deg(3), 'speaking flicks them out');
});

test('pokes move him, and his lenses never blink', () => {
  for (const kind of ['spin', 'nod', 'hop']) {
    const rig = new Rig({ seed: 2, body: JACRISPY, idle: false, blinks: false });
    settle(rig, 300);
    const before = picture(drawAvatar(JACRISPY, '#F4F2EC', rig.state, 96));
    rig.poke(kind);
    let differs = 0;
    for (let t = 0; t < 1200; t += 16) { rig.step(16); if (picture(drawAvatar(JACRISPY, '#F4F2EC', rig.state, 96)) !== before) differs++; }
    assert.ok(differs > 5, `${kind} moves him`);
  }
  // A blink shuts nothing: his two lenses keep their widths through it.
  const rig = new Rig({ seed: 2, body: JACRISPY, idle: false, blinks: true });
  settle(rig, 300);
  const w0 = drawAvatar(JACRISPY, '#F4F2EC', rig.state, 200).eyes.map(width);
  assert.ok(rig.play('blink'));
  for (let t = 0; t < 600; t += 16) {
    rig.step(16);
    const w = drawAvatar(JACRISPY, '#F4F2EC', rig.state, 200).eyes.map(width);
    w.forEach((x, i) => assert.ok(Math.abs(x - w0[i]) < 0.05 * w0[i], `lens ${i} at ${t} ms: ${x} (was ${w0[i]})`));
  }
});

// ---- Paint, finish and hats ----

test('jacrispyPaint: a new shell keeps his frames, bar and glass dark, and his antennas show on a light or a dark page', () => {
  const white = jacrispyPaint('#F4F2EC');
  assert.equal(white.colour, '#F4F2EC');
  assert.equal(white.eyeFill, '#2E3238');
  for (const shell of ['#FFD25A', '#9FD3FF', '#F4A7B9', '#FD690F', '#7BC67E']) {
    const p = jacrispyPaint(shell);
    assert.ok(p, `${shell} is a shell he can have`);
    for (const k of ['rim', 'bridge', 'glass']) assert.equal(p.paint[k], J.JACRISPY_PAINT[k], `${shell}: ${k} is his`);
    assert.equal(p.paint.antenna, '#111111', `${shell}: black antennas on a white page`);
  }
  const dark = jacrispyPaint('#F4F2EC', '#141418');
  assert.notEqual(dark.paint.antenna, '#111111', 'on a dark page they are steel, not black');
  const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  assert.ok(contrast(dark.paint.antenna, '#141418') >= 3, 'and they show on it');
  assert.ok(contrast(jacrispyPaint('#F4F2EC').paint.antenna, '#FFFFFF') >= 3, 'black ones show on white');
  // A shell his black parts would be lost on is refused, as an unreadable Percy is.
  for (const shell of ['#000000', '#1C1C1C', '#2E3238', '#3A2F5B']) assert.equal(jacrispyPaint(shell), null, `${shell} is refused`);
  for (const bad of ['white', '#fff', '', 'url(x)']) assert.equal(jacrispyPaint(bad), null, `${bad} is not a colour he takes`);
  // Drawn with it: the layers in his paint, the body in the new shell.
  const d = drawAvatar(JACRISPY, '#FFD25A', still(), 96);
  assert.equal(d.fill, '#FFD25A');
  assert.equal(d.layers.find((l) => l.id === 'rim-left').fill, '#111111');
});

test('every finish asked of him is shown glossy: he is plastic, and no coat grows on him', () => {
  for (const body of [JACRISPY, JACRISPY_FULL]) {
    for (const m of ['flat', 'glossy', 'short-hair', 'long-hair', 'fluffy', undefined]) assert.equal(materialFor(body, m), 'glossy', `${body.id} ${m}`);
  }
  for (const shape of ['jacrispy', 'jacrispy-full']) for (const material of ['flat', 'short-hair', 'long-hair']) assert.equal(paintedMaterial({ shape, size: 96, material }), 'glossy');
  // His face on another body is that body's: its finish is its own.
  assert.equal(materialFor(jacrispyFace(BODIES.blob), 'short-hair'), 'short-hair');
  assert.equal(J.JACRISPY_MATERIAL, 'glossy');
});

test('he wears no hat, glasses or eyes: each is refused by name, before any renderer is set up', () => {
  assert.equal(REGISTRY.dotRenderer, undefined, 'no renderer yet');
  const headwear = DOT_EXTRAS.filter((x) => x !== 'None');
  assert.ok(headwear.length >= 8);
  for (const shape of ['jacrispy', 'jacrispy-full']) {
    for (const extra of headwear) assert.throws(() => avatarParts(shape, { extra }), new RegExp(`^Error: jacrispy wears no "${extra}": his antennas stand where its crown would sit`), `${shape} ${extra}`);
    assert.throws(() => avatarParts(shape, { glasses: 'Monocle' }), /jacrispy takes no glasses "Monocle"/);
    assert.throws(() => avatarParts(shape, { eyes: 'Oval' }), /jacrispy takes no eyes "Oval"/);
    assert.equal(avatarParts(shape, { extra: 'None' }).body, bodyFor(shape), 'none is no hat');
    assert.equal(avatarParts(shape).body, bodyFor(shape), 'and asked for nothing he is as he is');
  }
  assert.throws(() => avatarParts(JACRISPY, { extra: 'Crown' }), /jacrispy wears no "Crown"/);
  assert.equal(REGISTRY.dotRenderer, undefined, 'still no renderer: nothing was set up to draw a hat on him');
});

test('his face goes on every body in BODIES and on percy: lenses fixed, the bar between, antennas in the picture', () => {
  for (const [id, base] of [...Object.entries(BODIES), ['percy', bodyOf('percy')]]) {
    const b = jacrispyFace(base), s = id === 'percy' ? stillState('percy', 128) : still(20);
    const d = drawAvatar(b, '#F4F2EC', s, 128);
    assert.doesNotMatch(JSON.stringify(d), /NaN/, id);
    const ids = d.layers.map((l) => l.id);
    for (const want of ['antenna-left', 'antenna-right', 'bridge', 'rim-left', 'rim-right', 'camera']) assert.ok(ids.includes(want), `${id}: ${want}`);
    for (const l of layerShapes(b, s, 128).filter((x) => x.id.startsWith('antenna'))) {
      const [x0, y0, x1, y1] = bounds(l.polys);
      assert.ok(-y0 < VIEW_HALF && x0 > -VIEW_HALF && x1 < VIEW_HALF && y1 < VIEW_HALF, `${id}: ${l.id} in the picture`);
    }
    assert.ok(b.eyes.fixed, `${id}: fixed lenses`);
  }
});

/** Every pose his antennas are held in: each of ANTENNA_POSES (droop among them), the sad and lost moods' held angles, and asleep. */
const HELD_POSES = () => [
  ...Object.entries(J.ANTENNA_POSES).map(([name, a]) => [name, (rig) => rig.setAntennas(deg(a[0]), deg(a[1]))]),
  ['sad', (rig) => jacrispyMood(rig, 'sad')], ['lost', (rig) => jacrispyMood(rig, 'lost')], ['asleep', (rig) => rig.setActivity('sleeping')],
];

test('his antennas are behind his head and inside the svg mount draws him in, at every pose he holds, from every side', () => {
  // The box mount() draws in reaches OVERDRAW body units from the middle (1.53, the drawing box) times the body's
  // room. His head's antennas held out or hanging down reach 2.25, so his registry head asks for room 1.5 (2.30):
  // every pose is inside the svg that is really drawn, no allowance past it. His whole body fits in room 1.
  const { OVERDRAW, svgBox } = E;
  assert.ok(Math.abs(OVERDRAW - VIEW_HALF) < 1e-9);
  assert.equal(JACRISPY_HEAD.room, 1.5);
  assert.equal(JACRISPY_FULL.room, undefined);
  assert.equal(JACRISPY.room, undefined, 'the legacy head is as it was');
  let furthest = 0;
  for (const body of [JACRISPY_HEAD, JACRISPY_FULL]) {
    const half = OVERDRAW * (body.room ?? 1);
    const [, , side] = svgBox(96, body.room).viewBox.split(' ').map(Number);
    assert.ok(Math.abs(side / 2 / 18 - half) < 1e-3, `${body.id}: the view box is ${half} body units each way`);
    for (const [name, hold] of HELD_POSES()) {
      const rig = new Rig({ seed: 1, idle: false, blinks: false, body });
      hold(rig);
      settle(rig, 6500);
      for (let yaw = -180; yaw < 180; yaw += 15) for (const pitch of [-6, 0, 6]) {
        const s = { ...rig.state, pose: { yaw: deg(yaw), pitch: rig.state.pose.pitch + deg(pitch), roll: rig.state.pose.roll } };
        const shapes = layerShapes(body, s, 160).filter((x) => x.id.startsWith('antenna'));
        assert.equal(shapes.length, 2, `${body.id} ${name} at ${yaw}`);
        for (const a of shapes) {
          const [x0, y0, x1, y1] = bounds(a.polys);
          if (body === JACRISPY_HEAD) furthest = Math.max(furthest, -x0, x1, -y0, y1);
          assert.ok(-y0 < half && y1 < half && x0 > -half && x1 < half, `${body.id} ${name} at ${yaw}, ${pitch}: ${a.id} inside ${half.toFixed(2)}: ${[x0, y0, x1, y1].map((v) => v.toFixed(2))}`);
          assert.equal(a.front, false, `${body.id} ${name} at ${yaw}: ${a.id} behind`);
        }
      }
    }
  }
  assert.ok(furthest > OVERDRAW * 1.4, `his head needs the room: its antennas reach ${furthest.toFixed(2)}`);
});
// ---- A body's moves go with it: what a rig knows does not depend on what it wore before

test('a rig changed into a body knows what one made on it knows; leaving it, its moves go, the rig\'s own and its options\' stay', () => {
  const { JACRISPY_CLIPS: M } = J;
  // Two bodies with their own "wave", each a different move, and one with a move of its own besides.
  const A = { ...BODIES.heart, id: 'a', clips: { wave: M.cheer } };
  const B = { ...BODIES.blob, id: 'b', clips: { wave: M.no, bmove: M.yes } };
  const MINE = { mine: M.perk, wave: M.laugh };
  const opts = { seed: 3, idle: false, blinks: false };
  /** The pose, step by step, while it plays `name` after settling: what the move does on this rig. */
  const played = (rig, name) => {
    settle(rig, 3000);
    assert.ok(rig.play(name), `it knows ${name}`);
    const out = [];
    const round = (k, v) => (k === 'body' || k === 'morph' ? undefined : typeof v === 'number' ? Math.round(v * 1e6) : v);
    for (let t = 0; t < 1500; t += 32) { rig.step(32); out.push(JSON.stringify(rig.state, round)); }
    assert.ok(new Set(out).size > 3, `${name} moves it`);
    return out.join('\n');
  };
  const made = (body, o = {}) => new Rig({ ...opts, ...o, body });
  const changed = (path, o = {}) => { const rig = new Rig({ ...opts, ...o, body: path[0] }); for (const b of path.slice(1)) { rig.setBody(b); settle(rig, 1500); } return rig; };

  // Made on B, or changed from A into B: B's wave, and B's own move.
  assert.equal(played(changed([A, B]), 'wave'), played(made(B), 'wave'), 'A to B plays B\'s wave');
  assert.notEqual(played(made(A), 'wave'), played(made(B), 'wave'), 'the two waves differ');
  assert.equal(played(changed([A, B]), 'bmove'), played(made(B), 'bmove'));
  // A to B to A: A's wave again, and B's own move is gone.
  const aba = changed([A, B, A]);
  assert.equal(aba.play('bmove'), false, 'B\'s move left with B');
  assert.equal(played(changed([A, B, A]), 'wave'), played(made(A), 'wave'), 'A\'s wave again');
  // The rig's own moves and the options' stay through it all, and the options' win a clash of names.
  for (const rig of [changed([A, B, A], { clips: MINE }), changed([B, A], { clips: MINE })]) {
    for (const name of ['nod', 'spin', 'hop', 'mine']) assert.ok(rig.play(name), name);
  }
  assert.equal(played(changed([A, B], { clips: MINE }), 'wave'), played(made(A, { clips: MINE }), 'wave'), 'the options\' wave, on any body');
  // A heart after jacrispy: none of his moves, the heart's and the rig's own as a heart made fresh.
  const heart = changed([JACRISPY_HEAD, BODIES.heart]);
  for (const name of Object.keys(M)) assert.equal(heart.play(name), Object.hasOwn(E.CLIPS, name), `the heart after him: ${name}`);
  assert.equal(played(changed([JACRISPY_HEAD, BODIES.heart]), 'nod'), played(made(BODIES.heart), 'nod'));
  // Back to him: his moves again.
  const back = changed([JACRISPY_HEAD, BODIES.heart, JACRISPY_HEAD]);
  for (const name of Object.keys(M)) assert.ok(back.play(name), `him again: ${name}`);
});

test('a move of his playing when he changes into a heart plays to its end, and nothing breaks', () => {
  const rig = new Rig({ seed: 2, idle: false, blinks: false, body: JACRISPY_HEAD });
  settle(rig, 500);
  assert.ok(rig.play('cheer'));
  rig.poke('spin'); rig.poke('nod');
  rig.setBody(BODIES.heart);
  for (let t = 0; t < 6000; t += 16) { rig.step(16); assert.doesNotMatch(JSON.stringify(rig.state.pose), /NaN|null/); }
  assert.ok(rig.still || !rig.resting, 'settled');
  assert.equal(rig.play('cheer'), false);
});

// ---- His docs say what the code draws

test('the measurements table gives his head\'s width, height and depth as his bodies are built, head and full', () => {
  const doc = readFileSync(new URL('../docs/jacrispy.md', import.meta.url), 'utf8');
  const row = (name) => doc.split('\n').find((l) => l.startsWith(`| ${name} |`)) ?? '';
  /** Extent of a body's head piece along an axis: centres plus radius, both ways. */
  const extent = (body, axis) => { const p = body.pieces[0]; return Math.max(...p.map((s) => s[axis] + s[3])) - Math.min(...p.map((s) => s[axis] - s[3])); };
  const fmt = (v, d) => v.toFixed(d).replace(/0+$/, '').replace(/\.$/, '');
  for (const [name, axis, places] of [['head width', 0, [2, 3]], ['head height', 1, [2, 2]], ['head depth', 2, [2, 2]]]) {
    const head = extent(JACRISPY, axis), full = extent(JACRISPY_FULL, axis);
    assert.match(row(name), new RegExp(`head: ${head.toFixed(places[0]).replace('.', '\\.')}`), `${name}: head ${head}`);
    assert.match(row(name), new RegExp(`full: ${fmt(full, places[1]).replace('.', '\\.')}\\b`), `${name}: full ${full}`);
  }
  assert.ok(Math.abs(extent(JACRISPY_FULL, 0) - 1.125) < 1e-9, '150 mm at 0.0075');
  assert.doesNotMatch(row('head width'), /1\.17/);
});

test('the docs group with the drooped moods only those held drooped: relief is held near upright, its drop is its move', () => {
  const doc = readFileSync(new URL('../docs/jacrispy.md', import.meta.url), 'utf8').replace(/\s+/g, ' ');
  const drooped = Object.entries(JACRISPY_MOODS).filter(([, m]) => Math.min(...m.antennas) >= 115).map(([k]) => k);
  assert.deepEqual(drooped, ['sad', 'sleepy', 'lost']);
  const sentence = doc.match(/beside his head \(([^:]+):[^)]*\), they are held at 115 to 128/)?.[1];
  assert.equal(sentence, drooped.join(', '), 'the moods held at 115 to 128');
  assert.deepEqual(JACRISPY_MOODS.relieved.antennas, [-9, -1]);
  assert.match(doc, /Relief is held near upright \(-9, -1\)/);
});
