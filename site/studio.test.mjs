// The studio's plain parts: reading a model's reply, share links, prompts, agent links and the still to download.
// Run with: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';

const S = await import('./studio.ts');
const { GALLERY, galleryAvatar } = await import('../src/index.ts');

const cat = galleryAvatar('cat').definition;
const ACTIVITIES = ['idle', 'thinking', 'working', 'waiting', 'speaking', 'sleeping'];

test('a reply is read in a code fence, in words round it, or bare; a list adds each', () => {
  const one = JSON.stringify(cat);
  for (const text of [one, `\`\`\`json\n${one}\n\`\`\``, `Here you go:\n${one}\nEnjoy!`, `${one}\nWant changes?`]) {
    const r = S.parseImport(text);
    assert.ok(r.ok, text);
    assert.deepEqual(r.values, [cat]);
  }
  assert.deepEqual(S.parseImport(`Here:\n\`\`\`\n${one}\n\`\`\``).notes, ['read the JSON inside the code fence.']);
  assert.deepEqual(S.parseImport(`\`\`\`\n${one}\n\`\`\``).notes, [], 'nothing to say when the fence is all there is');
  const two = S.parseImport(JSON.stringify([cat, galleryAvatar('egg').definition]));
  assert.ok(two.ok && two.values.length === 2);
  const twice = S.parseImport(JSON.stringify([{ ...cat, name: 'A' }, { ...cat, name: 'B' }]));
  assert.ok(twice.ok);
  assert.deepEqual(twice.values.map((d) => d.name), ['B'], 'one per id, the later one');
});

test('a name that would end a line in code is refused', () => {
  for (const name of ['a\u2028b', 'a\u2029b', 'a\u0085b', 'a<b']) assert.equal(S.parseImport(JSON.stringify({ ...cat, name })).ok, false, JSON.stringify(name));
});

test('a definition from a link that has one of yours\' ids goes under another, and the same one is not added twice', () => {
  const mine = { ...cat, name: 'Mine' };
  assert.equal(S.freeId([], cat), cat);
  assert.equal(S.freeId([cat], cat), cat, 'the same definition keeps its id');
  assert.equal(S.freeId([mine], cat).id, 'cat-2');
  assert.equal(S.freeId([mine, { ...cat, id: 'cat-2', name: 'Other' }], cat).id, 'cat-3');
  assert.equal(S.freeId([mine, { ...cat, id: 'cat-2' }], cat).id, 'cat-2', 'already there under cat-2');
  const long = { ...cat, id: 'a'.repeat(39) + 'b' };
  const moved = S.freeId([{ ...long, name: 'x' }], long);
  assert.ok(moved.id.length <= 40 && S.parseImport(JSON.stringify(moved)).ok, moved.id);
});

test('brackets in the words round the JSON, two code fences, a cut-off reply and a stray comma are each read right', () => {
  const one = JSON.stringify(cat), egg = JSON.stringify(galleryAvatar('egg').definition);
  for (const text of [`${one}
Want the eyes {bigger}?`, `Here (a [teapot]):
${one}`, `﻿${one}`]) {
    const r = S.parseImport(text);
    assert.ok(r.ok && r.values[0].id === 'cat', text);
  }
  const fences = S.parseImport(`\`\`\`json
${one}
\`\`\`
and
\`\`\`json
${egg}
\`\`\``);
  assert.ok(fences.ok);
  assert.deepEqual(fences.values.map((d) => d.id), ['cat', 'egg']);
  // Cut off, the reply is said to be cut off, and the repair prompt gets all of it, not the body inside it.
  const cut = S.parseImport(`Sure: ${one.slice(0, -30)}`);
  assert.ok(!cut.ok && cut.hints.some((h) => h.includes('cut off')) && cut.source.startsWith('{"version":1'));
  const comma = S.parseImport(one.replace(/}}$/, '},}'));
  assert.ok(!comma.ok && comma.hints.some((h) => h.includes('comma')) && comma.source.startsWith('{"version":1'));
});

test('a reply that is not an avatar says why, with hints, and keeps the text for a repair prompt', () => {
  const empty = S.parseImport('  ');
  assert.equal(empty.ok, false);
  assert.equal(empty.source, '');
  const comma = S.parseImport('{"version":1,}');
  assert.ok(!comma.ok && comma.errors[0].startsWith('that is not JSON') && comma.hints.some((h) => h.includes('comma')));
  const bad = S.parseImport(JSON.stringify([cat, { ...cat, id: 'Bad Id' }]));
  assert.ok(!bad.ok && bad.errors.some((e) => e.startsWith('item 2: id must be')), JSON.stringify(bad));
  assert.equal(bad.source, JSON.stringify([cat, { ...cat, id: 'Bad Id' }]));
  assert.equal(S.parseImport('[]').ok, false);
});

test('definitions kept in a browser are checked again, and any that no longer pass are dropped', () => {
  assert.deepEqual(S.reviveYours([cat, { nope: 1 }, 'x']), [cat]);
  assert.deepEqual(S.reviveYours([{ ...cat, name: 'A' }, cat]), [cat], 'one per id');
  assert.deepEqual(S.reviveYours({}), []);
});

test('a share link names a body or a gallery avatar by id and carries one of yours whole', () => {
  const base = 'https://example.test/blot-avatar/';
  assert.equal(S.shareLink(base, { id: 'heart', kind: 'body' }, '#FD690F', '#FD690F', 'idle'), `${base}?avatar=heart`);
  assert.equal(S.shareLink(base, { id: 'cat', kind: 'gallery', definition: cat }, '#1E86FC', '#F59312', 'working'), `${base}?gallery=cat&color=blue&doing=working`);
  assert.equal(S.shareLink(base, { id: 'cat', kind: 'gallery', definition: cat }, '#123abc', '#F59312', 'idle'), `${base}?gallery=cat&color=123ABC`);
  // The gallery's cloud is not the body called cloud.
  assert.deepEqual(S.readShare(new URL(S.shareLink(base, { id: 'cloud', kind: 'gallery' }, '#13B7A2', '#13B7A2', 'idle')).search, ACTIVITIES), { gallery: 'cloud' });
  const mine = { ...cat, id: 'my-cat', name: 'Mine ✓' };
  const link = S.shareLink(base, { id: mine.id, kind: 'yours', definition: mine }, '#FD690F', '#FD690F', 'idle');
  const read = S.readShare(new URL(link).search, ACTIVITIES);
  assert.deepEqual(read.definition, mine, 'a name outside ASCII comes back the same');
  assert.equal(read.avatar, undefined);
});

test('a link\'s query is read with care: anything wrong is left out, and a bad definition says why', () => {
  assert.deepEqual(S.readShare('?avatar=cat&color=Blue&doing=THINKING', ACTIVITIES), { avatar: 'cat', colour: '#1E86FC', doing: 'thinking' });
  assert.deepEqual(S.readShare('?color=abc&doing=dancing', ACTIVITIES), { colour: '#AABBCC' });
  assert.deepEqual(S.readShare('?color=red;x', ACTIVITIES), {});
  assert.match(S.readShare('?def=%%%', ACTIVITIES).problem, /neither base64url nor JSON/);
  assert.match(S.readShare(`?def=${encodeURIComponent(JSON.stringify({ ...cat, version: 2 }))}`, ACTIVITIES).problem, /version must be 1/);
  assert.deepEqual(S.readShare(`?def=${encodeURIComponent(JSON.stringify(cat))}`, ACTIVITIES).definition, cat, 'JSON as it is works too');
});

test('a prompt carries the description; its short form points at the hosted prompt instead of carrying it', () => {
  const b = S.designBrief('# The prompt', 'https://example.test/prompt.md', '  a teapot \n');
  assert.ok(b.full.startsWith('# The prompt\n\n---\n') && b.full.includes('\na teapot\n'));
  assert.ok(b.linked.includes('https://example.test/prompt.md') && !b.linked.includes('# The prompt') && b.linked.includes('\na teapot\n'));
  const r = S.repairBrief('# P', 'u', '{"x":1}', ['one', 'two']);
  assert.ok(r.full.includes('- one\n- two') && r.full.includes('{"x":1}'));
});

test('an agent link fills the prompt in, every character encoded, + as %2B', () => {
  assert.equal(S.AGENTS.claude.link('a+b c&d'), 'claude://code/new?q=a%2Bb%20c%26d');
  assert.equal(S.AGENTS.cursor.link('x'), 'cursor://anysphere.cursor-deeplink/prompt?text=x');
  assert.ok(S.isAgent('codex') && !S.isAgent('toString') && !S.isAgent(null));
});

test('the still to download is an SVG of the body and both eyes, for a body and a definition alike', () => {
  for (const shape of ['heart', GALLERY[0].definition]) {
    const svg = S.stillSvg(shape, '#FD690F', 128);
    assert.match(svg, /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" width="128" height="128" viewBox="[-\d. ]+">/);
    assert.equal((svg.match(/<path /g) ?? []).length >= 3, true);
    assert.ok(svg.includes('fill="#FD690F"') && svg.includes('fill="#FFFFFF"'));
  }
});

test('the powered SVG download retains its rainbow behind the fitted beret', async () => {
  const { avatarParts } = await import('../src/index.ts');
  const brush=galleryAvatar('paint-brush').definition;
  const {body}=avatarParts(brush,{extra:'Beret',extraColour:'#FA70AB'});
  const svg=S.stillSvg(brush,'#14C16F',256,body,undefined,true);
  assert.match(svg,/<linearGradient[^>]*id="blot-power-rainbow"/);
  assert.ok(svg.indexOf('blot-power-rainbow') < svg.lastIndexOf('fill="#FA70AB"'));
  assert.ok(!S.stillSvg(brush,'#14C16F',256,body).includes('blot-power-rainbow'));
});

test('a share link carries a fluffy finish and leaves a flat one out, and the finish comes back from it', () => {
  const base = 'https://example.test/blot-avatar/';
  assert.equal(S.shareLink(base, { id: 'heart', kind: 'body' }, '#FD690F', '#FD690F', 'idle', 'flat'), `${base}?avatar=heart`);
  assert.equal(S.shareLink(base, { id: 'heart', kind: 'body' }, '#FD690F', '#FD690F', 'idle'), `${base}?avatar=heart`, 'flat is the default');
  const fluffy = S.shareLink(base, { id: 'cat', kind: 'gallery', definition: cat }, '#1E86FC', '#F59312', 'working', 'fluffy');
  assert.equal(fluffy, `${base}?gallery=cat&color=blue&doing=working&material=fluffy`);
  assert.deepEqual(S.readShare(new URL(fluffy).search, ACTIVITIES), { gallery: 'cat', colour: '#1E86FC', doing: 'working', material: 'fluffy' });
  for (const length of ['short-hair','long-hair']) {
    const url = S.shareLink(base,{id:'heart',kind:'body'},'#FD690F','#FD690F','idle',length);
    assert.equal(S.readShare(new URL(url).search,ACTIVITIES).material,length);
  }
  const mine = { ...cat, id: 'my-cat' };
  const read = S.readShare(new URL(S.shareLink(base, { id: mine.id, kind: 'yours', definition: mine }, '#FD690F', '#FD690F', 'idle', 'fluffy')).search, ACTIVITIES);
  assert.equal(read.material, 'fluffy');
  assert.deepEqual(read.definition, mine);
  // Without one the visitor's own finish stays; a hand-written one is read with care.
  assert.equal(S.readShare('?avatar=heart', ACTIVITIES).material, undefined);
  assert.equal(S.readShare('?avatar=heart&material=Fluffy', ACTIVITIES).material, 'fluffy');
  assert.equal(S.readShare('?avatar=heart&material=flat', ACTIVITIES).material, 'flat');
  assert.equal(S.readShare('?avatar=heart&material=furry', ACTIVITIES).material, undefined);
  assert.equal(S.readMaterial(null), undefined);
});

test('percy keeps his preset colours and his facial details remain legible on custom bodies', async () => {
  const {bodyOf, DOT_COLOURS, BOT_COLOURS} = await import('../src/index.ts');
  const {contrast} = await import('./picker.ts');
  const original = bodyOf('percy').paint;
  assert.equal(S.percyPaint('#DBD8EB'), undefined);
  for (const [skin] of [...DOT_COLOURS,...BOT_COLOURS,['#332F3C'],['#625B70']]) {
    const paint = {...original,...S.percyPaint(skin)};
    assert.equal(paint.hair,paint.ink);
    assert.equal(paint['crown hair'],paint.ink);
    for (const [key,minimum] of [['ink',4],['stubble',2.6],['chin shade',1.8]]) {
      assert.ok(contrast(skin,paint[key])>=minimum,skin+' '+key);
    }
  }
  const dark = {...original,...S.percyPaint('#000000')};
  const svg = S.stillSvg('percy','#000000');
  for (const key of ['ink','stubble','chin shade','crown hair']) assert.ok(svg.includes(dark[key]));
});

test('jacrispy: a link names his head or his whole body, and comes back the same, colour, finish and all', async () => {
  const { JACRISPY_COLOUR } = await import('../src/index.ts');
  const base = 'https://example.test/blot-avatar/';
  assert.deepEqual(S.JACRISPY_PICKS.map((p) => [p.id, p.name]), [['jacrispy', 'jacrispy'], ['jacrispy-full', 'jacrispy (full body)']]);
  for (const { id } of S.JACRISPY_PICKS) {
    assert.ok(S.isJacrispyPick(id));
    const own = S.shareLink(base, { id, kind: 'body' }, JACRISPY_COLOUR, JACRISPY_COLOUR, 'idle', 'glossy');
    assert.equal(own, `${base}?avatar=${id}&material=glossy`);
    assert.deepEqual(S.readShare(new URL(own).search, ACTIVITIES), { avatar: id, material: 'glossy' });
    const blue = S.shareLink(base, { id, kind: 'body' }, '#1E86FC', JACRISPY_COLOUR, 'thinking', 'glossy');
    assert.equal(blue, `${base}?avatar=${id}&color=blue&doing=thinking&material=glossy`);
    assert.deepEqual(S.readShare(new URL(blue).search, ACTIVITIES), { avatar: id, colour: '#1E86FC', doing: 'thinking', material: 'glossy' });
  }
  // The deep link as written by hand.
  assert.deepEqual(S.readShare('?avatar=jacrispy', ACTIVITIES), { avatar: 'jacrispy' });
  assert.ok(!S.isJacrispyPick('percy') && !S.isJacrispyPick('blob'));
});

test('jacrispy in the studio: his ink in a new shell, a shell his frames are lost on refused, his antennas against the page', async () => {
  const { JACRISPY_COLOUR, JACRISPY_EYE, JACRISPY_PAINT, JACRISPY_STEEL } = await import('../src/index.ts');
  const own = S.jacrispyInk(JACRISPY_COLOUR);
  assert.deepEqual([own.color, own.eyeFill, own.refused], [JACRISPY_COLOUR, JACRISPY_EYE, false]);
  assert.equal(own.paint.rim, JACRISPY_PAINT.rim);
  const blue = S.jacrispyInk('#1E86FC');
  assert.equal(blue.color, '#1E86FC');
  assert.equal(blue.refused, false);
  const black = S.jacrispyInk('#000000');
  assert.deepEqual([black.color, black.refused], [JACRISPY_COLOUR, true], 'he keeps his own white');
  assert.equal(S.jacrispyInk(JACRISPY_COLOUR, '#141414').paint.antenna, JACRISPY_STEEL);
  assert.notEqual(own.paint.antenna, JACRISPY_STEEL);
});

test('jacrispy in the studio: his head, his whole body, or his face on each body of the panel, percy too', async () => {
  const { BODIES, JACRISPY_HEAD, JACRISPY_FULL, drawAvatar, stillState } = await import('../src/index.ts');
  assert.equal(S.jacrispyWear(false, null).body, JACRISPY_HEAD);
  assert.equal(S.jacrispyWear(true, null).body, JACRISPY_FULL);
  assert.equal(S.jacrispyWear(false, 'nonsense').body, JACRISPY_HEAD, 'a body that is not in the panel is his own head');
  assert.deepEqual(S.JACRISPY_FACE_ON, [...Object.keys(BODIES), 'percy']);
  for (const on of S.JACRISPY_FACE_ON) {
    const { shape, body } = S.jacrispyWear(false, on);
    assert.equal(shape, on);
    const ids = drawAvatar(body, '#FD690F', stillState(on, 96), 96).layers.map((l) => l.id);
    for (const id of ['antenna-left', 'antenna-right', 'bridge', 'camera']) assert.ok(ids.includes(id), `${on}: ${id}`);
  }
  // The still to download draws him: shell, lenses and parts.
  const svg = S.stillSvg('jacrispy', '#F4F2EC', 128);
  assert.ok(svg.includes('fill="#F4F2EC"') && (svg.match(/<path /g) ?? []).length >= 8, svg.slice(0, 200));
});

test('the page has his picker entries and his panel: moods, antenna poses, head or full body, and his face on', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8'), main = readFileSync(new URL('./main.ts', import.meta.url), 'utf8');
  for (const hook of ['id="seg-jacrispy"', 'id="play-jacrispy"', 'data-jac-pick="jacrispy"', 'data-jac-pick="jacrispy-full"', 'data-jacrispy-moods', 'data-jacrispy-poses', 'data-jacrispy-on'])
    assert.ok(html.includes(hook), hook);
  assert.match(main, /pickerShapes = \[\.\.\.BODY_ENTRIES, \.\.\.JACRISPY_ENTRIES/);
  assert.match(main, /found = \[\.\.\.BODY_ENTRIES, percyEntry, \.\.\.JACRISPY_ENTRIES/, 'a link to him finds him');
  assert.ok(JSON.parse(readFileSync(new URL('./portraits.json', import.meta.url), 'utf8')).keys.includes('jacrispy'), 'his portrait');
});

test('his whole body is framed on the stage base and all, not by his head on top of it alone', async () => {
  const { JACRISPY_FULL } = await import('../src/index.ts');
  const whole = S.studioBodyFrame(JACRISPY_FULL), top = S.studioBodyFrame({ ...JACRISPY_FULL, stand: undefined });
  assert.ok(whole.span > 1.5 * top.span, `${whole.span} against ${top.span}`);
  assert.notEqual(whole.y, top.y);
});

// ---- jacrispy turned round on the stage (the panel's "turn away" and "face front", and a drag across the stage)

const turnKit = async () => {
  const E = await import('../src/index.ts');
  const settle = (rig, ms) => { for (let t = 0; t < ms; t += 16) rig.step(16); };
  const lensless = (d) => d.eyes.every((e) => e === '') && !d.layers.some((l) => /^(camera|rim-|bridge)/.test(l.id));
  return { ...E, settle, lensless };
};

test('"turn away" eases his head and his whole body round to his back and holds them there, no lens drawn; "face front" brings his face back', async () => {
  const { Rig, bodyFor, deg, drawAvatar, settle, lensless } = await turnKit();
  for (const id of ['jacrispy', 'jacrispy-full']) {
    const body = bodyFor(id);
    assert.ok(S.stageTurns(body), `${id} turns on the stage`);
    const rig = new Rig({ body, seed: 7, idle: false });
    settle(rig, 600);
    S.holdTurn(rig, S.TURNED_AWAY);
    settle(rig, 4000);
    assert.ok(Math.abs(rig.state.pose.yaw - Math.PI) < 0.01, `${id}: turned to ${rig.state.pose.yaw}`);
    assert.ok(lensless(drawAvatar(body, '#F4F2EC', rig.state, 120)), `${id}: his back, no lens, bar or camera`);
    settle(rig, 5000);
    assert.ok(Math.abs(rig.state.pose.yaw - Math.PI) < 0.01, `${id}: held there`);
    S.holdTurn(rig, null);
    settle(rig, 4000);
    assert.ok(Math.abs(rig.state.pose.yaw) < deg(1), `${id}: front again, at ${rig.state.pose.yaw}`);
    const d = drawAvatar(body, '#F4F2EC', rig.state, 120);
    assert.ok(d.eyes.every((e) => e.length > 0) && d.layers.some((l) => l.id === 'camera'), `${id}: his lenses and camera again`);
  }
});

test('a drag across the stage turns him past 150 degrees, as far as his back each way, and no further', async () => {
  const { Rig, bodyFor, deg, drawAvatar, settle, lensless } = await turnKit();
  for (const width of [358, 390, 430, 1280]) {
    assert.ok(S.dragTurn(0, 0.45 * width, width) > deg(150), `${width}: a drag of under half the stage passes 150 degrees`);
    assert.ok(S.dragTurn(0, -0.45 * width, width) < -deg(150), `${width}: the other way too`);
    assert.equal(S.dragTurn(0, width, width), Math.PI);
    assert.equal(S.dragTurn(0, -width, width), -Math.PI);
    assert.equal(S.dragTurn(Math.PI, 40, width), Math.PI, 'no further than his back');
    assert.ok(Math.abs(S.dragTurn(Math.PI, -width / 2, width)) < 1e-9, 'and back to the front from there');
  }
  const body = bodyFor('jacrispy-full'), rig = new Rig({ body, seed: 7, idle: false });
  S.holdTurn(rig, S.dragTurn(0, -0.46 * 390, 390));
  settle(rig, 4000);
  assert.ok(rig.state.pose.yaw < -deg(150), `turned to ${rig.state.pose.yaw}`);
  assert.ok(lensless(drawAvatar(body, '#F4F2EC', rig.state, 120)), 'his back');
});

test('no other body is turned by the stage: Percy, a dot body, the blob, his face on the heart and the legacy head follow the pointer as far as before', async () => {
  const { BODIES, DOT_CHARACTERS, JACRISPY, Rig, bodyOf, dotAvatar, jacrispyFace, settle } = await turnKit();
  const dot = dotAvatar(DOT_CHARACTERS.Blossie).body;
  for (const body of [bodyOf('percy'), dot, BODIES.blob, jacrispyFace(BODIES.heart), JACRISPY]) assert.equal(S.stageTurns(body), false, body.id);
  // The yaw a full look turns each to, as it did before (measured on the commit before this one).
  for (const [body, most] of [[bodyOf('percy'), 27.36], [BODIES.blob, 38.4], [dot, 3.151]]) for (const x of [1, -1]) {
    const rig = new Rig({ body, idle: false, blinks: false, seed: 7 });
    rig.look(x, 0);
    settle(rig, 4000);
    assert.ok(Math.abs((rig.state.pose.yaw * 180) / Math.PI - x * most) < 0.01, `${body.id} at a full look ${x}: ${(rig.state.pose.yaw * 180) / Math.PI}`);
  }
});

test('his panel has the turn control, and the stage turns him by a drag', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8'), main = readFileSync(new URL('./main.ts', import.meta.url), 'utf8');
  assert.ok(html.includes('data-jacrispy-turn'), 'the turn chips');
  assert.match(main, /chips\(\$\('\[data-jacrispy-turn\]'\), TURNS/);
  assert.match(main, /jacYaw = dragTurn\(drag\.from, dx, stage\.clientWidth\)/);
  assert.match(readFileSync(new URL('./style.css', import.meta.url), 'utf8'), /\[data-turns="true"\] \{ touch-action: pan-y/);
});

// ---- jacrispy framed on the stage: every pose of his antennas inside the stage and inside the svg mount draws

/**
 * The studio's stage at each width checked, [width, height] px, and the slider's size there, as the built page
 * lays it out in headless Chromium (viewports 358x740, 358x640, 390x844, 430x932 and 1280x900).
 */
const STAGES = { '358': [324, 220, 150], '358 short': [324, 190, 150], '390': [356, 251, 150], '430': [396, 278, 150], '1280': [595, 438, 180] };

test('on the stage at 358, 390, 430 and 1280 px wide, every pose of his antennas is inside the stage and inside the svg, head, whole body and face on the heart', async () => {
  const { BODIES, OVERDRAW, Rig, bodyFor, bounds, deg, layerShapes, jacrispyMood, svgBox } = await import('../src/index.ts');
  const held = [
    ...Object.entries((await import('../src/index.ts')).ANTENNA_POSES).map(([name, [l, r]]) => [name, (rig) => rig.setAntennas(deg(l), deg(r)), 2500]),
    ['sad', (rig) => jacrispyMood(rig, 'sad'), 3000], ['lost', (rig) => jacrispyMood(rig, 'lost'), 6600], ['asleep', (rig) => rig.setActivity('sleeping'), 6500],
  ];
  const bodies = [['head', bodyFor('jacrispy')], ['whole body', bodyFor('jacrispy-full')], ['face on the heart', S.jacrispyWear(false, 'heart').body]];
  // Where each pose's antennas reach, body units, at every 15 degrees round and nodded 6 either way.
  const reach = new Map();
  for (const [what, body] of bodies) {
    let r = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [, hold, ms] of held) {
      const rig = new Rig({ seed: 1, idle: false, blinks: false, body });
      hold(rig);
      for (let t = 0; t < ms; t += 16) rig.step(16);
      for (let yaw = 0; yaw < 360; yaw += 15) for (const pitch of [-6, 0, 6]) {
        const s = { ...rig.state, pose: { ...rig.state.pose, yaw: deg(yaw), pitch: rig.state.pose.pitch + deg(pitch) } };
        const [x0, y0, x1, y1] = bounds(layerShapes(body, s, 160).filter((l) => l.id.startsWith('antenna')).flatMap((l) => l.polys));
        r = [Math.min(r[0], x0), Math.min(r[1], y0), Math.max(r[2], x1), Math.max(r[3], y1)];
      }
    }
    reach.set(what, r);
  }
  assert.equal(S.jacrispyWear(false, 'heart').body, S.jacrispyWear(false, 'heart').body, 'his face on the heart is the same body on every update');
  for (const [at, [width, height, wanted]] of Object.entries(STAGES)) for (const [what, body] of bodies) {
    const { size } = S.stageFit(body, wanted, width, height), frame = S.studioBodyFrame(body);
    const [x0, y0, x1, y1] = reach.get(what);
    // On the stage: u body units out is (u / 2 - frame) * size px from the stage's middle.
    const px = [(x0 / 2 - frame.x) * size, (y0 / 2 - frame.y) * size, (x1 / 2 - frame.x) * size, (y1 / 2 - frame.y) * size];
    assert.ok(px[0] > -width / 2 && px[2] < width / 2 && px[1] > -height / 2 && px[3] < height / 2,
      `${at}: ${what} inside the ${width} x ${height} stage at size ${size.toFixed(1)}: ${px.map((v) => v.toFixed(1))}`);
    // In the svg: mount's box reaches OVERDRAW times the body's room, body units from the middle.
    const half = OVERDRAW * (body.room ?? 1);
    assert.ok(-x0 < half && x1 < half && -y0 < half && y1 < half, `${at}: ${what} inside its svg (${half.toFixed(2)}): ${reach.get(what).map((v) => v.toFixed(2))}`);
    assert.ok(Math.abs(svgBox(size, body.room).width - size * half) < 1e-9, `${at}: ${what}'s svg`);
  }
  // At 1280 there is room: he is drawn at the slider's size, as before.
  const head = bodyFor('jacrispy'), [w, h, want] = STAGES['1280'];
  assert.equal(S.stageFit(head, want, w, h).size, Math.min(want, w / 1.5, h / 1.65) / S.studioBodyFrame(head).span);
  // A body without antennas is framed as it always was.
  for (const body of [BODIES.blob, BODIES.heart]) for (const [width, height, wanted] of Object.values(STAGES))
    assert.equal(S.stageFit(body, wanted, width, height).size, Math.min(wanted, width / 1.5, height / 1.65) / S.studioBodyFrame(body).span, body.id);
  assert.equal(S.roomFor(head), head.room, 'his head\'s room is the least that holds every pose (to 0.05)');
});

// ---- jacrispy in a link and a saved look: his head or whole body, his face on another body, the pose he holds

test('a link to him keeps his head or whole body, his face on another body and his antenna pose, and reads them back', () => {
  const base = 'https://example.test/blot-avatar/';
  const head = { id: 'jacrispy', kind: 'body' }, full = { id: 'jacrispy-full', kind: 'body' };
  const trip = (pick, jac, colour = '#F4F2EC') => S.readShare(new URL(S.shareLink(base, pick, colour, '#F4F2EC', 'idle', 'glossy', jac)).search, ['idle', 'thinking']);
  // His head, and his whole body.
  let back = trip(head, { on: null, antennas: null });
  assert.equal(back.avatar, 'jacrispy'); assert.equal(back.on, undefined); assert.equal(back.antennas, undefined);
  back = trip(full, { on: null, antennas: null });
  assert.equal(back.avatar, 'jacrispy-full');
  // His face on the heart.
  back = trip(head, { on: 'heart', antennas: null });
  assert.deepEqual([back.avatar, back.on, back.antennas], ['jacrispy', 'heart', undefined]);
  assert.equal(S.jacrispyWear(back.avatar === 'jacrispy-full', back.on).shape, 'heart', 'and the stage wears his face on the heart');
  // A pose he holds, on his head, his whole body and his face on Percy.
  for (const [pick, on] of [[head, null], [full, null], [head, 'percy']]) for (const antennas of ['out', 'droop', 'cross']) {
    back = trip(pick, { on, antennas }, '#FD690F');
    assert.deepEqual([back.avatar, back.on, back.antennas, back.colour], [pick.id, on ?? undefined, antennas, '#FD690F'], `${pick.id} ${on} ${antennas}`);
  }
  // An old link, without the keys: his own head, as before.
  back = S.readShare('?avatar=jacrispy&material=glossy', ['idle']);
  assert.deepEqual([back.avatar, back.on, back.antennas, back.material], ['jacrispy', undefined, undefined, 'glossy']);
  // Anything else in the keys is left out, and another avatar's link never carries them.
  back = S.readShare('?avatar=jacrispy&on=toaster&antennas=sideways', ['idle']);
  assert.deepEqual([back.on, back.antennas], [undefined, undefined]);
  const other = new URL(S.shareLink(base, { id: 'heart', kind: 'body' }, '#FD690F', '#FD690F', 'idle', 'flat', { on: 'blob', antennas: 'out' }));
  assert.equal(other.searchParams.has('on') || other.searchParams.has('antennas'), false);
});

test('his panel keeps the pose or mood held through a change of body: "out", then his face on the heart, links "out" and reopens with it', () => {
  const base = 'https://example.test/blot-avatar/';
  const head = { id: 'jacrispy', kind: 'body' }, full = { id: 'jacrispy-full', kind: 'body' };
  // What the copy link and Save Look write (shareLink of the panel as a link keeps it), and what reopening reads back.
  const link = (pick, panel) => S.shareLink(base, pick, '#F4F2EC', '#F4F2EC', 'idle', 'glossy', S.panelLook(panel));
  const reopen = (url) => S.panelOf(S.readShare(new URL(url).search, ['idle']));
  let p = S.jacrispyPanel(S.JACRISPY_PANEL, { pose: 'out' });
  p = S.jacrispyPanel(p, { on: 'heart' });
  assert.deepEqual(p, { on: 'heart', mood: null, pose: 'out' }, 'his face on the heart, still holding "out"');
  const url = new URL(link(head, p));
  assert.equal(url.searchParams.get('antennas'), 'out');
  assert.equal(url.searchParams.get('on'), 'heart');
  assert.deepEqual(reopen(url.href), p, 'reopened: on the heart, "out" held');
  // The saved look is the same link's query.
  assert.deepEqual(S.panelOf(S.readShare(url.search, ['idle'])), p);
  // A mood, then his whole body, then his face on Percy and back to his own head: the mood stays.
  let q = S.jacrispyPanel(S.JACRISPY_PANEL, { mood: 'sad' });
  for (const pick of [{ body: true }, { on: 'percy' }, { body: true }]) q = S.jacrispyPanel(q, pick);
  assert.deepEqual(q, { on: null, mood: 'sad', pose: null });
  assert.deepEqual(reopen(link(full, q)), q, 'his whole body, sad');
  // A pose and a mood replace each other: each holds his antennas.
  assert.deepEqual(S.jacrispyPanel(q, { pose: 'droop' }), { on: null, mood: null, pose: 'droop' });
  assert.deepEqual(S.jacrispyPanel(S.jacrispyPanel(q, { pose: 'droop' }), { mood: 'happy' }), { on: null, mood: 'happy', pose: null });
  // The F9 cases that passed: head, whole body, face on the heart, each pose, and an old link without the keys.
  for (const [pick, on] of [[head, null], [full, null], [head, 'heart']]) for (const pose of [null, 'out', 'cross']) {
    const r = { on, mood: null, pose };
    assert.deepEqual(reopen(link(pick, r)), r, `${pick.id} ${on} ${pose}`);
  }
  assert.deepEqual(reopen(`${base}?avatar=jacrispy&material=glossy`), S.JACRISPY_PANEL, 'an old link: his own head, nothing held');
});

test('a link to him keeps his mood: the full body, sad, reopens sad; anything else in the key is left out', () => {
  const base = 'https://example.test/blot-avatar/';
  const url = new URL(S.shareLink(base, { id: 'jacrispy-full', kind: 'body' }, '#F4F2EC', '#F4F2EC', 'idle', 'glossy', { on: null, antennas: null, mood: 'sad' }));
  assert.equal(url.searchParams.get('mood'), 'sad');
  const back = S.readShare(url.search, ['idle']);
  assert.deepEqual([back.avatar, back.mood, back.antennas, back.on], ['jacrispy-full', 'sad', undefined, undefined]);
  assert.equal(S.readShare('?avatar=jacrispy&mood=grumpy', ['idle']).mood, undefined, 'not one of his moods');
  assert.equal(S.readShare('?avatar=jacrispy&mood=LOST', ['idle']).mood, 'lost');
  // Another avatar's link never carries it.
  const heart = new URL(S.shareLink(base, { id: 'heart', kind: 'body' }, '#FD690F', '#FD690F', 'idle', 'flat', { on: null, antennas: null, mood: 'sad' }));
  assert.equal(heart.searchParams.has('mood'), false);
});

test('the same held turn lights the same chip, whichever way he was dragged to his back', () => {
  const width = 600;
  const right = S.dragTurn(0, width, width), left = S.dragTurn(0, -width, width);
  assert.equal(right, S.TURNED_AWAY);
  assert.equal(left, -S.TURNED_AWAY);
  assert.equal(S.turnChip(right), 'turn away', 'dragged right to his back');
  assert.equal(S.turnChip(left), 'turn away', 'dragged left to his back');
  assert.equal(S.turnChip(S.TURNED_AWAY), 'turn away', 'the button');
  assert.equal(S.turnChip(null), 'face front');
  assert.equal(S.turnChip(S.dragTurn(left, width / 2, width)), 'face front', 'dragged back to the front');
  assert.equal(S.turnChip(S.dragTurn(0, width / 4, width)), null, 'part way round: neither');
  assert.equal(S.turnChip(S.TURNED_AWAY, 'heart'), null, 'his face on another body: neither');
});

test('the caption under the stage buttons keeps its line when empty, so a mood\'s name moves nothing', async () => {
  const { readFileSync } = await import('node:fs');
  const css = readFileSync(new URL('./style.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /\.action-said:empty\s*\{[^}]*display:\s*none/, 'not taken out of the layout while empty');
  const rule = css.match(/\.action-said\s*\{([^}]*)\}/)?.[1] ?? '';
  assert.match(rule, /min-height:\s*1\.5em/);
  assert.match(rule, /flex-basis:\s*100%/, 'a line of its own, there before it says anything');
  assert.doesNotMatch(rule, /display:\s*none|visibility:\s*hidden/);
  assert.match(readFileSync(new URL('./index.html', import.meta.url), 'utf8'), /<span class="action-said" data-said role="status"><\/span>/);
});
