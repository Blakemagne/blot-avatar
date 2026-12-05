// The studio's plain parts, apart from the page so they can be tested: the prompts sent to a model, the agent
// apps a prompt opens in, reading what a model sends back, share links, and a still picture to download.
// The flow (describe it, send the prompt, import the JSON, share a link) is open-bot-avatar's site's, by Dominik
// Scholz and its contributors (MIT; see THIRD_PARTY_NOTICES.md).

import {
  ANTENNA_POSES, BODIES, FACES, OVERDRAW, JACRISPY_COLOUR, JACRISPY_MOODS, deg, jacrispyFace, jacrispyPaint, isJacrispy, layerShapes, type Rig,
  avatarParts, svgBox, BOT_COLOURS, CALM_ULTRA, eyeInk, roleColour, skinMarkup, skinPaint, bodyOf, bounds, coatMesh, drawAvatar, rotation, silhouette, type AvatarParts, type Body, stillState, validateAvatar, type AvatarDefinition, type Material, type Shape,
} from '@blot/avatar';

import { contrast } from './picker';

const front = rotation({ yaw: 0, pitch: 0, roll: 0 });
interface BodyFrame { x: number; y: number; span: number }
const bodyFrames = new WeakMap<Body, BodyFrame>();

/** Centre and longest axis of the bare, front-facing shell at a one-pixel mount size. */
export function studioBodyFrame(wearer: Body): BodyFrame {
  const body = wearer.wardrobeHost ?? wearer;
  const cached = bodyFrames.get(body);
  if (cached) return cached;
  let x0: number, y0: number, x1: number, y1: number;
  if (body.dotStyle) {
    const mesh = coatMesh(body);
    // Portraits have their own resting head rotation, also used by the material pass.
    const state = stillState(body.id, 100);
    const r = drawAvatar(body, '#fff', state, 100, { coat: true }).coat!.rotation;
    const v = mesh.vertices;
    x0 = y0 = Infinity;
    x1 = y1 = -Infinity;
    for (let i = 0; i < v.length; i += 6) {
      const x = r[0]*v[i] + r[1]*v[i+1] + r[2]*v[i+2];
      const y = -(r[3]*v[i] + r[4]*v[i+1] + r[5]*v[i+2]);
      x0 = Math.min(x0,x); x1 = Math.max(x1,x);
      y0 = Math.min(y0,y); y1 = Math.max(y1,y);
    }
  } else {
    [x0,y0,x1,y1] = bounds(silhouette(body, front, 64));
    // A body that stands on a base (jacrispy's whole body) is framed base and all.
    if (body.stand) {
      const [a0, b0, a1, b1] = bounds(silhouette(body.stand, front, 64));
      x0 = Math.min(x0, a0); y0 = Math.min(y0, b0); x1 = Math.max(x1, a1); y1 = Math.max(y1, b1);
    }
  }
  const frame = { x: (x0+x1)/4, y: (y0+y1)/4, span: Math.max(x1-x0,y1-y0)/2 };
  bodyFrames.set(body,frame);
  return frame;
}

/** Bounds in body units, y down: [left, top, right, bottom]. */
type Reach = readonly [number, number, number, number];
/**
 * The antenna angles (degrees, outward) a stage keeps in view: each of ANTENNA_POSES, each of his moods' held
 * angles, and sleep's droop (110 on each, with the head sunk a little).
 */
export const STAGE_HELD: readonly (readonly [number, number])[] = [
  ...Object.values(ANTENNA_POSES), ...Object.values(JACRISPY_MOODS).map((m) => m.antennas), [110, 110],
];
const reaches = new WeakMap<Body, Reach | null>();
/**
 * How far a body with antennas reaches, in body units, with its antennas held at each of STAGE_HELD and turned
 * all the way round (every 30 degrees, level and nodded 6 degrees either way): its outline, its stand, and its
 * antennas (drawn coarsely, which errs a little wide, and without its decals, which stay inside its outline).
 * null for a body without antennas, which the stage frames by its shell alone, as before.
 */
export function stageReach(body: Body): Reach | null {
  if (!body.antennas) return null;
  if (reaches.has(body)) return reaches.get(body)!;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const take = ([a0, b0, a1, b1]: readonly number[]): void => { x0 = Math.min(x0, a0); y0 = Math.min(y0, b0); x1 = Math.max(x1, a1); y1 = Math.max(y1, b1); };
  const bare: Body = { ...body, decals: [], stand: undefined };
  const held = [...new Map(STAGE_HELD.map((a) => [a.join(), a])).values()];
  for (let yaw = 0; yaw < 360; yaw += 30) {
    if (body.stand) take(bounds(silhouette(body.stand, rotation({ yaw: deg(yaw), pitch: 0, roll: 0 }), 32)));
    for (const pitch of [-6, 0, 6]) {
      const pose = { yaw: deg(yaw), pitch: deg(pitch), roll: 0 };
      take(bounds(silhouette(body, rotation(pose), 32)));
      for (const [l, r] of held) {
        const state = { pose, eye: { x: 0, y: 0 }, lid: 1, face: FACES.neutral, antennas: [deg(l), deg(r)] as [number, number] };
        take(bounds(layerShapes(bare, state, 32).filter((x) => x.id.startsWith('antenna')).flatMap((x) => x.polys)));
      }
    }
  }
  const reach = [x0, y0, x1, y1] as const;
  reaches.set(body, reach);
  return reach;
}
/**
 * The room (Body.room) a body needs for every held pose of its antennas (stageReach) to stay inside the svg mount
 * draws it in: its furthest reach over the drawing box's half (OVERDRAW body units), to the next 0.05, and 1 at least.
 */
export function roomFor(body: Body): number {
  const reach = stageReach(body);
  if (!reach) return 1;
  return Math.max(1, Math.ceil((Math.max(...reach.map(Math.abs)) / OVERDRAW) * 20) / 20);
}
/** The least room kept between a body's furthest reach (stageReach) and the stage's edge, px. */
export const STAGE_MARGIN = 6;
/**
 * The mount size the stage draws a body at: the slider's `wanted` px for its longest side (`span`), as far as a
 * stage `width` by `height` px leaves room for (a third of its width and about two fifths of its height to spare).
 * A body with antennas is drawn smaller still if it must be, so that every held pose (stageReach) stays inside the
 * stage, STAGE_MARGIN px from each edge, with its frame's middle (studioBodyFrame) in the stage's middle.
 */
export function stageFit(body: Body, wanted: number, width: number, height: number): { size: number; span: number } {
  const frame = studioBodyFrame(body);
  const span = Math.min(wanted, width / 1.5, height / 1.65);
  let size = span / frame.span;
  const reach = stageReach(body);
  if (reach) {
    const [x0, y0, x1, y1] = reach;
    // (A point u body units out is u/2 - frame px off the stage's middle at a mount size of 1.)
    const across = Math.max(Math.abs(x0 / 2 - frame.x), Math.abs(x1 / 2 - frame.x));
    const down = Math.max(Math.abs(y0 / 2 - frame.y), Math.abs(y1 / 2 - frame.y));
    size = Math.min(size, (width / 2 - STAGE_MARGIN) / across, (height / 2 - STAGE_MARGIN) / down);
  }
  return { size, span };
}

// ---- Prompts

/** A prompt in two forms: `full` carries the whole design prompt, for any chat; `linked` points at the hosted copy, short enough for an app's link. */
export interface Brief { full: string; linked: string }

function brief(prompt: string, url: string, task: string[]): Brief {
  return {
    full: [prompt.trim(), '', '---', '', ...task].join('\n'),
    linked: [`Fetch the blot avatar design prompt at ${url} and follow it exactly: it sets the JSON format, the rules and the proportions.`, '', ...task].join('\n'),
  };
}

/** Ask for one avatar from a description, in the person's own words. */
export const designBrief = (prompt: string, url: string, description: string): Brief =>
  brief(prompt, url, ['Make one avatar definition from this description:', '', description.trim(), '', 'Reply with only the JSON definition.']);

/** Ask for a definition that was refused to be put right. */
export const repairBrief = (prompt: string, url: string, source: string, errors: string[]): Brief =>
  brief(prompt, url, [
    'This avatar definition was refused. Put it right and keep the same character.', '',
    'What was wrong:', ...errors.map((e) => `- ${e}`), '',
    'The definition:', source.trim(), '',
    'Reply with only the corrected JSON definition.',
  ]);

// ---- Agent apps

/** encodeURIComponent, not URLSearchParams: some apps read `+` as a plus sign. */
export const deepLink = (base: string, params: Record<string, string>): string =>
  `${base}?${Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}`;

/** Desktop agent apps a prompt opens in. A link fills the prompt in and sends nothing: it is read there first. */
export const AGENTS = {
  claude: { label: 'claude code', link: (p: string) => deepLink('claude://code/new', { q: p }) },
  codex: { label: 'codex', link: (p: string) => deepLink('codex://threads/new', { prompt: p }) },
  cursor: { label: 'cursor', link: (p: string) => deepLink('cursor://anysphere.cursor-deeplink/prompt', { text: p }) },
  t3code: { label: 't3 code', link: (p: string) => deepLink('t3code://new', { prompt: p }) },
} as const;
export type Agent = keyof typeof AGENTS;
export const isAgent = (v: unknown): v is Agent => typeof v === 'string' && Object.hasOwn(AGENTS, v);

// ---- Import

export type Imported =
  | { ok: true; values: AvatarDefinition[]; notes: string[] }
  | { ok: false; errors: string[]; hints: string[]; notes: string[]; /** The text that was read as JSON, for a repair prompt; empty when there was none. */ source: string };

/** From the bracket at `i`, where the bracket that closes it is (brackets inside strings left alone), or the end of the text when none does. */
function spanEnd(t: string, i: number): number {
  let depth = 0, inString = false, escaped = false;
  for (let k = i; k < t.length; k++) {
    const c = t[k];
    if (inString) {
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === '"') inString = false;
    } else if (c === '"') inString = true;
    else if (c === '{' || c === '[') depth++;
    else if ((c === '}' || c === ']') && --depth === 0) return k + 1;
  }
  return t.length;
}

const parses = (s: string): boolean => { try { JSON.parse(s); return true; } catch { return false; } };

/**
 * The JSON in a model's reply. Every code fence that holds JSON is read (two or more make one list). Without one,
 * it is the first bracketed stretch that is JSON, whatever brackets the words round it have; and when none is,
 * the longest bracketed stretch, so what is wrong with it can be said (cut off, a stray comma).
 */
export function extractJson(text: string): { json: string; notes: string[] } {
  const t = text.trim().replace(/^﻿/, '');
  const fences = [...t.matchAll(/```[\w-]*[^\S\n]*\n([\s\S]*?)```/g)].map((m) => m[1].trim()).filter((f) => /^[[{]/.test(f));
  if (fences.length) {
    const outside = t.replace(/```[\s\S]*?```/g, '').trim() !== '';
    const notes = outside ? ['read the JSON inside the code fence.'] : [];
    if (fences.length === 1) return { json: fences[0], notes };
    // One fence that is not JSON is the one to say what is wrong with.
    const bad = fences.find((f) => !parses(f));
    if (bad) return { json: bad, notes };
    return { json: JSON.stringify(fences.flatMap((f) => [JSON.parse(f)].flat())), notes: [`read the JSON in ${fences.length} code fences.`] };
  }
  let longest = '';
  for (let i = 0; i < t.length; i++) {
    if (t[i] !== '{' && t[i] !== '[') continue;
    const end = spanEnd(t, i), span = t.slice(i, end);
    if (parses(span)) return { json: span, notes: span === t ? [] : ['left out the words round the JSON.'] };
    if (span.length > longest.length) longest = span;
    // Not inside it: a definition that is cut off or has a stray comma holds a body that is JSON by itself.
    i = end - 1;
  }
  return { json: longest || t, notes: longest && longest !== t ? ['left out the words round the JSON.'] : [] };
}

function syntaxHints(json: string): string[] {
  const hints: string[] = [];
  if (/,\s*[}\]]/.test(json)) hints.push('take out the comma before a } or ].');
  if (/'[^']*'\s*:/.test(json)) hints.push('JSON wants double quotes round keys and strings.');
  if (/\/\/|\/\*/.test(json)) hints.push('JSON has no comments: take them out.');
  if (!/[}\]]$/.test(json.trim())) hints.push('the reply looks cut off: ask for the whole definition again.');
  return hints.length ? hints : ['paste the reply just as the model sent it.'];
}

/** What was pasted or dropped: one definition or a list of them, each checked by validateAvatar. */
export function parseImport(text: string): Imported {
  if (!text.trim()) return { ok: false, errors: ['nothing to add yet.'], hints: ['paste the JSON the model sent back, or drop a .json file here.'], notes: [], source: '' };
  const { json, notes } = extractJson(text);
  let data: unknown;
  try {
    data = JSON.parse(json);
  } catch (err) {
    return { ok: false, errors: [`that is not JSON: ${err instanceof Error ? err.message : String(err)}`], hints: syntaxHints(json), notes, source: json };
  }
  const items = Array.isArray(data) ? data : [data];
  if (!items.length) return { ok: false, errors: ['the list is empty.'], hints: ['paste one definition, or a list of them.'], notes, source: json };
  const values: AvatarDefinition[] = [], errors: string[] = [];
  items.forEach((item, i) => {
    const r = validateAvatar(item);
    if (r.ok) values.push(r.value);
    else errors.push(...r.errors.map((e) => (items.length > 1 ? `item ${i + 1}: ${e}` : e)));
  });
  if (errors.length) {
    return {
      ok: false, errors, notes, source: json,
      hints: ['copy the repair prompt and send it to the same chat: it carries these errors.', 'include one body path, the eyes and any wardrobe rules. choose colour and motion in the studio.'],
    };
  }
  const kept = once(values);
  if (kept.length < values.length) notes.push('two of them had the same id: the later one is kept.');
  if (kept.length > 1) notes.push(`added ${kept.length} definitions.`);
  return { ok: true, values: kept, notes };
}

/** One definition per id, the later one taking the earlier one's place. */
const once = (list: AvatarDefinition[]): AvatarDefinition[] => [...new Map(list.map((d) => [d.id, d])).values()];

/** Definitions kept in this browser, checked again: any that no longer pass are dropped, and one per id is kept. */
export const reviveYours = (raw: unknown): AvatarDefinition[] =>
  Array.isArray(raw) ? once(raw.flatMap((d) => { const r = validateAvatar(d); return r.ok ? [r.value] : []; })) : [];

/** Where a definition goes among yours: its own id, or (when one of yours already has that id and is not the same) the first free `id-2`, `id-3`. */
export function freeId(yours: readonly AvatarDefinition[], d: AvatarDefinition): AvatarDefinition {
  const same = (a: AvatarDefinition) => JSON.stringify(a) === JSON.stringify(d);
  const taken = (id: string) => yours.some((y) => y.id === id && !same({ ...y, id: d.id }));
  if (!taken(d.id)) return d;
  for (let n = 2; ; n++) {
    const id = `${d.id.slice(0, 37).replace(/-+$/, '')}-${n}`;
    const there = yours.find((y) => y.id === id);
    if (!there || same({ ...there, id: d.id })) return { ...d, id };
  }
}

// ---- Share links
//
//   ?avatar=heart         one of blot's bodies, or one of yours, by its id
//   ?gallery=cat          a gallery avatar by its id (the gallery has a cloud and a star, and so do the bodies)
//   &color=blue           one of blot's colours by name, or a hex colour with or without #
//   &doing=working        what it is doing: idle, thinking, working, waiting, speaking or sleeping
//   &def=…                a whole definition as base64url JSON (or JSON as it is): checked like an import, then added to yours
//   &material=fluffy      its finish (flat, glossy, short-hair or long-hair; fluffy selects the original coat); a link without one leaves the finish the visitor chose

export interface Shared {
  avatar?: string; gallery?: string; definition?: AvatarDefinition; colour?: string; doing?: string; material?: Material; problem?: string;
  /**
   * jacrispy's face on this body (`?on=`, one of JACRISPY_FACE_ON), his antennas held in this pose (`?antennas=`, one
   * of ANTENNA_POSES), and his mood (`?mood=`, one of his moods).
   */
  on?: string; antennas?: string; mood?: string;
}

/** A finish named in a link or kept in a browser. Anything else is undefined. */
export function readMaterial(v: string | null | undefined): Material | undefined {
  const t = v?.trim().toLowerCase();
  return t === 'flat' || t === 'glossy' || t === 'fluffy' || t === 'short-hair' || t === 'long-hair' ? t : undefined;
}

/** A definition as compact JSON in base64url, UTF-8 safe, without padding. */
export function encodeDefinition(d: AvatarDefinition): string {
  let bin = '';
  for (const b of new TextEncoder().encode(JSON.stringify(d))) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeDefinition(value: string): AvatarDefinition | string {
  let json = value.trim();
  if (!json.startsWith('{')) {
    try {
      json = new TextDecoder().decode(Uint8Array.from(atob(json.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
    } catch {
      return 'the link\'s def is neither base64url nor JSON.';
    }
  }
  let raw: unknown;
  try { raw = JSON.parse(json); } catch { return 'the link\'s def is not JSON.'; }
  const r = validateAvatar(raw);
  return r.ok ? r.value : `the link's def is not an avatar: ${r.errors.join('; ')}`;
}

/** A colour named in a link: one of blot's by name, or hex. Anything else is undefined. */
export function readColour(v: string | null): string | undefined {
  const t = v?.trim();
  if (!t) return undefined;
  const named = BOT_COLOURS.find(([, name]) => name.toLowerCase() === t.toLowerCase());
  if (named) return named[0];
  const hex = t.replace(/^#/, '');
  if (/^[0-9a-f]{6}$/i.test(hex)) return `#${hex.toUpperCase()}`;
  if (/^[0-9a-f]{3}$/i.test(hex)) return `#${[...hex].map((c) => c + c).join('').toUpperCase()}`;
  return undefined;
}

/** What a link's query asks for. Anything missing or wrong is left out (and a bad def is said in `problem`). */
export function readShare(search: string, doings: readonly string[]): Shared {
  const q = new URLSearchParams(search), out: Shared = {};
  const def = q.get('def');
  if (def) {
    const d = decodeDefinition(def);
    if (typeof d === 'string') out.problem = d; else out.definition = d;
  }
  const avatar = q.get('avatar')?.trim(), gallery = q.get('gallery')?.trim();
  if (avatar) out.avatar = avatar;
  if (gallery) out.gallery = gallery;
  const colour = readColour(q.get('color'));
  if (colour) out.colour = colour;
  const doing = q.get('doing')?.trim().toLowerCase();
  if (doing && doings.includes(doing)) out.doing = doing;
  const material = readMaterial(q.get('material'));
  if (material) out.material = material;
  const on = q.get('on')?.trim().toLowerCase(), antennas = q.get('antennas')?.trim().toLowerCase();
  if (on && JACRISPY_FACE_ON.includes(on)) out.on = on;
  if (antennas && Object.hasOwn(ANTENNA_POSES, antennas)) out.antennas = antennas;
  const mood = q.get('mood')?.trim().toLowerCase();
  if (mood && Object.hasOwn(JACRISPY_MOODS, mood)) out.mood = mood;
  return out;
}

/** jacrispy's panel as a link keeps it: his face on another body, the antenna pose he holds and his mood (null for none). */
export interface JacrispyLook { on: string | null; antennas: string | null; mood?: string | null }

/**
 * A link to this avatar as it is now. A body or a gallery avatar goes by id, one of yours with its definition; its own
 * colour, idle and flat are left out. For jacrispy (head or whole body), `jac` adds his face on another body (`on`),
 * the antenna pose he holds (`antennas`) and his mood (`mood`), when there are any.
 */
export function shareLink(base: string, pick: { id: string; kind: 'body' | 'gallery' | 'yours'; definition?: AvatarDefinition }, colour: string, own: string, doing: string, material: Material = 'flat', jac?: JacrispyLook): string {
  const q = new URLSearchParams();
  if (pick.kind === 'yours' && pick.definition) q.set('def', encodeDefinition(pick.definition));
  else q.set(pick.kind === 'gallery' ? 'gallery' : 'avatar', pick.id);
  if (colour.toUpperCase() !== own.toUpperCase()) {
    const named = BOT_COLOURS.find(([hex]) => hex.toUpperCase() === colour.toUpperCase());
    q.set('color', named ? named[1].toLowerCase() : colour.replace(/^#/, '').toUpperCase());
  }
  if (doing !== 'idle') q.set('doing', doing);
  if (material !== 'flat') q.set('material', material);
  if (jac && pick.kind === 'body' && isJacrispyPick(pick.id)) {
    if (jac.on && JACRISPY_FACE_ON.includes(jac.on)) q.set('on', jac.on);
    if (jac.antennas && Object.hasOwn(ANTENNA_POSES, jac.antennas)) q.set('antennas', jac.antennas);
    if (jac.mood && Object.hasOwn(JACRISPY_MOODS, jac.mood)) q.set('mood', jac.mood);
  }
  return `${base}?${q}`;
}

// ---- jacrispy

/** His two picker entries: his head, and his whole body. A link names either by its id (`?avatar=jacrispy`). */
export const JACRISPY_PICKS = [
  { id: 'jacrispy', name: 'jacrispy' },
  { id: 'jacrispy-full', name: 'jacrispy (full body)' },
] as const;
export const isJacrispyPick = (id: string): boolean => JACRISPY_PICKS.some((p) => p.id === id);
/** The bodies his face can go on, in the panel's order: every one of BODIES, then Percy. */
export const JACRISPY_FACE_ON: readonly string[] = [...Object.keys(BODIES), 'percy'];

/**
 * How the studio paints him in a picked shell colour: the shell, his lenses' glass and his parts (jacrispyPaint
 * against the page). A shell his frames would be lost on is refused, and he keeps his own white; `refused` says so.
 */
export function jacrispyInk(colour: string, page = '#FFFFFF'): { color: string; eyeFill: string; paint: Record<string, string>; refused: boolean } {
  const own = jacrispyPaint(colour, page);
  const ink = own ?? jacrispyPaint(JACRISPY_COLOUR, page)!;
  return { color: ink.colour, eyeFill: ink.eyeFill, paint: { ...ink.paint }, refused: !own };
}

const facesOn = new Map<string, Body>();
/**
 * What the stage wears for him: his head or his whole body, or his face on another body (`on`, one of
 * JACRISPY_FACE_ON). His face on a body is made once per body, so every update of the stage gets the same one, and
 * given the room its antennas need (roomFor).
 */
export function jacrispyWear(full: boolean, on: string | null): { shape: Shape; body: Body } {
  if (on && JACRISPY_FACE_ON.includes(on)) {
    let body = facesOn.get(on);
    if (!body) {
      const face = jacrispyFace(bodyOf(on as Shape));
      body = { ...face, room: roomFor(face) };
      facesOn.set(on, body);
    }
    return { shape: on as Shape, body };
  }
  const shape = (full ? 'jacrispy-full' : 'jacrispy') as Shape;
  return { shape, body: bodyOf(shape) };
}

/**
 * Can the stage turn this body round, by a drag or the panel's "turn away"? Only jacrispy's own head and whole body,
 * which have a back (showsBack). Every other body, his face on another body too, turns only as far as following the
 * pointer takes it, as before.
 */
export const stageTurns = (body: Body | undefined): boolean => !!body && isJacrispy(body) && !!body.showsBack;
/** His back to the viewer: the yaw "turn away" eases him round to, and holds. */
export const TURNED_AWAY = Math.PI;
/**
 * The yaw a drag `dx` px across a stage `width` px wide turns him to, from `from`: a drag of half the stage's width
 * is half a turn, and he goes no further than his back either way (TURNED_AWAY).
 */
export function dragTurn(from: number, dx: number, width: number): number {
  const to = from + (dx / Math.max(1, width / 2)) * Math.PI;
  return Math.max(-TURNED_AWAY, Math.min(TURNED_AWAY, to));
}
/** Turn him to `yaw` and hold him there (his back is TURNED_AWAY); `null` faces him front again and wakes him. */
export function holdTurn(rig: Rig, yaw: number | null): void {
  rig.rest(yaw === null ? null : { yaw, pitch: 0, roll: 0 });
}
/**
 * The turn chip lit for a held turn: "turn away" for his back, reached either way round (a yaw of half a turn,
 * left or right), "face front" facing front, and neither part way round or while his face is on another body.
 */
export function turnChip(yaw: number | null, on: string | null = null): 'turn away' | 'face front' | null {
  if (on) return null;
  if (yaw === null || Math.abs(yaw) < 1e-9) return 'face front';
  return Math.abs(Math.abs(yaw) - TURNED_AWAY) < 1e-9 ? 'turn away' : null;
}

/**
 * His panel: the body his face is on (null: his own head or whole body), and the mood or the antenna pose picked
 * last (one at a time: each holds his antennas where it says). A link and a saved look keep all three.
 */
export interface JacrispyPanel { on: string | null; mood: string | null; pose: string | null }
export const JACRISPY_PANEL: JacrispyPanel = { on: null, mood: null, pose: null };
/**
 * The panel after a pick: his head or whole body (his own face again), his face on another body, a mood or a pose.
 * A change of body keeps the antennas as they are held, so it keeps the mood or pose that holds them.
 */
export function jacrispyPanel(p: JacrispyPanel, pick: { body: true } | { on: string | null } | { mood: string } | { pose: string }): JacrispyPanel {
  if ('body' in pick) return { ...p, on: null };
  if ('on' in pick) return { ...p, on: pick.on };
  if ('mood' in pick) return { ...p, mood: pick.mood, pose: null };
  return { ...p, pose: pick.pose, mood: null };
}
/** The panel as a link keeps it. */
export const panelLook = (p: JacrispyPanel): JacrispyLook => ({ on: p.on, antennas: p.pose, mood: p.mood });
/** The panel a link (or a saved look) to him gives back. */
export const panelOf = (shared: Shared): JacrispyPanel => ({ on: shared.on ?? null, mood: shared.mood ?? null, pose: shared.antennas ?? null });

// ---- A still to download

/**
 * Where a PNG of the stage draws: the svg's own box as mount draws it for `body` at `size` (svgBox, with the room the
 * body asks for, as jacrispy's head does), half its width again round it for what reaches past it (a "!", the Zs, a
 * glow), and the canvas's side at `scale` device pixels a px. The svgs and the coat are drawn into it at the same
 * scale and about the same middle, so a widened svg's lenses and antennas stay on the coat's shell.
 */
export function exportFrame(size: number, body: Body | undefined, scale: number): { box: ReturnType<typeof svgBox>; room: number; side: number } {
  const box = svgBox(size, body?.room);
  return { box, room: box.width / 2, side: Math.ceil(2 * box.width * scale) };
}

interface SvgPath { d: string; fill: string; opacity?: number; overlay?: string }

/** A square view of the visible paths, including a little breathing room around their edges. */
function croppedSvg(paths: SvgPath[], size: number, fallback: string): string {
  const xy = paths.map(p => p.d).join(' ').match(/-?\d+(?:\.\d+)?/g)?.map(Number) ?? [];
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i + 1 < xy.length; i += 2) {
    x0 = Math.min(x0, xy[i]); x1 = Math.max(x1, xy[i]); y0 = Math.min(y0, xy[i + 1]); y1 = Math.max(y1, xy[i + 1]);
  }
  const side = Math.max(x1 - x0, y1 - y0) * 1.12, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const box = xy.length ? [cx - side / 2, cy - side / 2, side, side].map(v => Math.round(v * 100) / 100).join(' ') : fallback;
  const content = paths.filter(p => p.d).map(p => `<path d="${p.d}" fill="${p.fill}"${p.opacity === undefined ? '' : ` opacity="${p.opacity}"`}/>${p.overlay ?? ''}`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${box}">${content}</svg>\n`;
}

// Lift or deepen the facial inks only where their authored shades blend into the skin.
export function percyPaint(skin: string): Record<string,string> | undefined {
  const native = bodyOf('percy').paint!;
  const paint: Record<string,string> = {};
  for (const [part, light, dark, minimum] of [
    ['ink','#FAF8FF','#13111A',4], ['stubble','#C4BECE','#382F42',2.6],
    ['chin shade','#AFA6BC','#564C61',1.8],
  ] as const) {
    if (contrast(skin,native[part]) < minimum) paint[part] = contrast(skin,light) > contrast(skin,dark) ? light : dark;
  }
  if (paint.ink) {
    const pale = paint.ink === '#FAF8FF';
    Object.assign(paint, {
      hair:paint.ink,'crown hair':paint.ink,
      'hair fibre':pale?'#eae7f0':'#24212b','hair sheen':pale?'#ffffff':'#35303e',
      'hair shadow':pale?'#c9c5d1':'#0d0c12','tail fibre':pale?'#e5e1ea':'#201d27',
      'tail sheen':pale?'#ffffff':'#302c38',
    });
  }
  return Object.keys(paint).length ? paint : undefined;
}

/** The avatar as a standalone SVG still, including its selected wardrobe. */
export function stillSvg(shape: Shape, colour: string, size = 512, body = bodyOf(shape), eyeFill?: string, powered = false): string {
  const state = stillState(shape,size);
  if (powered) {
    state.ultra = { amount:1,phase:CALM_ULTRA.phase };
    state.fx = [{ kind:'ultra',u:0,t:CALM_ULTRA.t,dir:1,amount:1 }];
  }
  const d = drawAvatar(body,colour,state,size);
  const paint = (body.wardrobeHost ?? body) === bodyOf('percy') ? percyPaint(colour) : undefined;
  const layers = (d.layers ?? []).map(l => ({...l, fill: paint?.[l.part] ?? l.fill})), ink=eyeInk(eyeFill ?? d.eyeFill,powered ? 1 : 0);
  const id='blot-power', colours={fill:d.fill,eyeFill:ink,...skinPaint(id)};
  const effects = (side: 'front'|'back') => (d.effects ?? []).filter(p=>p.layer===side)
    .map(p=>({d:p.d,fill:roleColour(p.role,colours),opacity:p.opacity}));
  return croppedSvg([
    ...effects('back'), ...layers.filter(l => !l.front),
    { d:d.body, fill:d.fill, overlay:skinMarkup(d,id,size) },
    ...layers.filter(l => l.front && !l.overEyes), ...d.eyes.map(path => ({ d:path,fill:ink })),
    ...layers.filter(l => l.overEyes), ...effects('front'),
  ], size, d.viewBox);
}

export function percyPartPreview(part:'eyes'|'glasses'|'fedora'):string {
  const body=part==='fedora' ? avatarParts('percy',{extra:'Fedora'}).body : bodyOf('percy');
  const drawing=drawAvatar(body,'#DBD8EB',stillState('percy',180),180);
  const paths=part==='eyes' ? drawing.eyes.map(d=>({d,fill:'#332f3c'}))
    : (drawing.layers ?? []).filter(l=>part==='fedora' ? l.id.startsWith('fedora ') : /rim$|^bridge$/.test(l.id));
  return croppedSvg(paths,54,drawing.viewBox);
}

/** Front-facing eye geometry on a common swatch, including the inserts and catchlights. */
export function eyePreview(eyes?: AvatarParts['eyes']): string {
  const shape = eyes ? 'dot-circle' : 'blob';
  const body = eyes ? avatarParts(shape, { eyes }).body : bodyOf(shape);
  const d = drawAvatar(body, '#ffffff', stillState(shape, 16), 128);
  const layers = (d.layers ?? []).filter(layer => /^(left|right)(-|$)/.test(layer.id));
  return croppedSvg([...layers, ...d.eyes.map(path => ({ d: path, fill: '#202024' }))], 54, d.viewBox);
}
