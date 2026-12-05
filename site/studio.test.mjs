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
