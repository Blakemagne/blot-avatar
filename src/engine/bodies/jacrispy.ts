// jacrispy: Blake's robot character, shaped after the Reachy Mini robot by Pollen Robotics. A wide rounded head
// with two round black lenses (a big one on the viewer's left, a smaller one on the right, as the robot's own
// are), the bar that holds them with a camera in it, and two thin antennas that come up from the back of the
// head and swing. JACRISPY is his head alone; JACRISPY_FULL stands that head on its platform over his round body.
// jacrispyFace() puts the same face (the lenses, the bar and the antennas) on any other body.
//
// The proportions are measured from the Reachy Mini's published design (Pollen Robotics,
// https://github.com/pollen-robotics/reachy_mini): the head is 150 by 94 mm, the lenses are 41 and 32 mm across and
// 68 mm apart, the body is a round column 155 to 164 mm across and 190 mm tall. No geometry, mesh or file from that
// design is used or included here (its hardware design files are CC BY-NC-SA 4.0 and are not redistributed): the
// shapes are spheres written by hand to those numbers. Not affiliated with or endorsed by Pollen Robotics; Reachy
// and Reachy Mini are their names. See THIRD_PARTY_NOTICES.md and docs/jacrispy.md.

import type { Antennas, Body, Decal, Piece, Solid, Sphere } from '../body';
import { surfaceAt } from '../field';
import { deg, type Pose } from '../math';
import { JACRISPY_CLIPS } from './jacrispy-moves';

/** A rounded box: eight spheres of radius r, their centres at +-x, the two heights given, and +-z. */
function box(x: number, y0: number, y1: number, z: number, r: number): Piece {
  const out: Sphere[] = [];
  for (const sx of [-1, 1]) for (const y of [y0, y1]) for (const sz of [-1, 1]) out.push([sx * x, y, sz * z, r]);
  return out;
}

/**
 * His head, and nothing else of him: 150 mm wide and 94 tall on the robot, here 1.96 wide and 1.2 tall and a
 * little less deep, with well rounded corners: the white tablet of the station's icon. It sits low in the
 * picture to leave room above it for the antennas.
 */
const MID_Y = -0.42, HW = 0.62, HH = 0.24, HZ = 0.12, HR = 0.36;
const HEAD: Piece = box(HW, MID_Y - HH, MID_Y + HH, HZ, HR);
/** A millimetre on the robot, in body units: the head is 1.96 wide for 150 mm. */
const MM = (2 * (HW + HR)) / 150;

/**
 * Its colours: black antennas, a solid black frame round each lens, the black glasses holder for the bridge
 * with the camera enclosed in it, and smoked glass, a see-through black a shade lighter than the frames, in the
 * camera as in the lenses (the eyes, JACRISPY_EYE). A renderer may paint any of these over. (The full body adds
 * `neck`, the dark platform that shows between the head and the body.)
 */
export const JACRISPY_PAINT = { antenna: '#111111', rim: '#111111', bridge: '#111111', glass: '#2E3238' } as const;
/** The colour to draw its body in: the white of its shell. */
export const JACRISPY_COLOUR = '#F4F2EC';
/** The colour to draw its eyes in: the smoked glass of his lenses, lighter than their black frames. */
export const JACRISPY_EYE = '#2E3238';

/**
 * What makes a face his, measured from the Reachy Mini's model (mm, its head 150 wide). The lenses, with their
 * frames: 41 and 32 across, the frame a ring 5 mm wide round the glass (a little wider than on the robot, so
 * it reads at avatar size). The glasses holder shows as a bar between them at their middle height; drawn a
 * fifth as tall as a lens once drawn. The camera is enclosed in the middle of it, its glass 0.8 as tall as the holder, so the holder's own edges are its frame.
 * Each antenna: a rod about 4 across, a spring 10 across wound round it from 11 mm to 43 mm above the head,
 * and a cap on its tip.
 */
const LENS_BIG = 41, LENS_SMALL = 32, BAR = 0.28, CAMERA = 0.8, CAP = 5;

export interface FaceOptions {
  /** A frame round each lens, in the rim colour (default on). */
  rims?: boolean;
  /** The bar between the lenses (default on). */
  bridge?: boolean;
  /** The camera set into the middle of the bar (default on). */
  camera?: boolean;
  /** The two antennas (default on). */
  antennas?: boolean;
}

/**
 * The face: two lenses of the robot's two sizes, each glass in its frame, the bar between them and the camera
 * on it, all worked out from a body's own eyes, so it fits any body: the frames take the eyes' place and
 * average size, and the glass (the eyes) sits inside them. The lenses are fixed cameras: they never open as
 * the body turns, blink, slide to look or change shape with a face. His mood is in his head and antennas.
 */
function lenses(eyes: Body['eyes'], o: FaceOptions): { eyes: Body['eyes']; decals: Decal[] } {
  const rims = o.rims ?? true, mean = (LENS_BIG + LENS_SMALL) / 2, glass = rims ? mean - 2 * CAP : mean;
  const sizes = [(LENS_BIG - (rims ? 2 * CAP : 0)) / glass, (LENS_SMALL - (rims ? 2 * CAP : 0)) / glass] as const;
  const k = glass / mean;
  const inner = { ...eyes, w: eyes.w * k, h: eyes.h * k, sizes: [sizes[0], sizes[1]] as const, open: 0, fixed: true, slideX: 0, slideY: 0 };
  const decals: Decal[] = [];
  if (o.bridge ?? true) decals.push({ id: 'bridge', at: [0, 0], w: 0, h: BAR * eyes.w, shape: 'rounded', paint: 'bridge', eye: 'both', span: true });
  if (rims) {
    // Each frame is drawn behind its glass, sized against that glass: its own outer size over its glass's.
    const big = LENS_BIG / (LENS_BIG - 2 * CAP), small = LENS_SMALL / (LENS_SMALL - 2 * CAP);
    for (const [eye, f] of [['left', big], ['right', small]] as const) {
      decals.push({ id: `rim-${eye}`, at: [0, 0], w: inner.w * f, h: inner.h * f, shape: 'circle', paint: 'rim', eye });
    }
  }
  if ((o.bridge ?? true) && (o.camera ?? true)) {
    // No frame of its own: the bar round it is its frame, cut off flat at its top and bottom.
    const d = CAMERA * BAR * eyes.w;
    decals.push({ id: 'camera', at: [0, 0], w: d, h: d, shape: 'circle', paint: 'glass', eye: 'both' });
  }
  return { eyes: inner, decals };
}

/**
 * His antennas, for a stalk that pivots at `pivot` and shows `shown` of its length above the top of the head
 * (the rest is behind it). Proportions from the robot: the spring from 6% to 30% of what shows, the rod 4 mm
 * across for a head 150 mm wide, here given as `mm` body units to the millimetre.
 */
function stalks(pivot: readonly [number, number, number], hidden: number, shown: number, mm: number): Antennas {
  const len = hidden + shown, coilFrom = hidden + 0.06 * shown, coilTo = hidden + 0.3 * shown;
  return {
    pivot, base: coilTo, whip: len - coilTo,
    radii: [2.6 * mm, 2 * mm, 1.9 * mm], rest: deg(6), follow: 0.08, paint: 'antenna',
    coil: { from: coilFrom / coilTo, to: 1, r: 6 * mm, turns: 4 },
    cap: { len: 9 * mm, r: 2.6 * mm },
  };
}

/**
 * His eyes, from the robot: the lenses' middles 68 mm apart at the middle of the head's height, and their
 * average size (lenses() makes them 41 and 32 mm across).
 */
const EYES: Body['eyes'] = { x: 34 * MM, y: MID_Y, w: ((LENS_BIG + LENS_SMALL) / 2) * MM, h: ((LENS_BIG + LENS_SMALL) / 2) * MM, slideX: 0.04, slideY: 0.03 };

/** What every body of his carries besides its shape: his colour, the glass of his lenses and his moves. */
const HIS = { colour: JACRISPY_COLOUR, eyeFill: JACRISPY_EYE, clips: JACRISPY_CLIPS } as const;

/**
 * A jacrispy body: his head, his face and his antennas. The antennas stand on the back of the head, near its
 * outer corners as on the robot, and show above it about 0.7 times the head's width (a little shorter than on
 * the robot, so the head can be big in the picture).
 */
export function jacrispy(opts: FaceOptions = {}): Body {
  const face = lenses(EYES, opts);
  const top = MID_Y + HH + HR;
  const body: Body = { id: 'jacrispy', pieces: [HEAD], eyes: face.eyes, decals: face.decals, paint: { ...JACRISPY_PAINT }, ...HIS };
  if (opts.antennas ?? true) body.antennas = stalks([0.72, top - 0.34, -0.24], 0.34, 1.0, MM);
  return body;
}

/**
 * Jacrispy as he is: his head, his lenses, the bar and its camera, and his antennas. This is the head his own
 * package exported, and it draws as that package did at every pose: turned away, it shows his face drawn on the
 * side turned to you, as every body without `showsBack` does.
 */
export const JACRISPY: Body = jacrispy();

/**
 * His head as `bodyFor('jacrispy')`, `bodyOf('jacrispy')` and `mount({ shape: 'jacrispy' })` draw it: JACRISPY
 * with a back (`showsBack`), so turned away it shows his white back, as the robot has no lenses on the back of its
 * head. From the front, and at every pose that faces the viewer, it draws exactly as JACRISPY does. Its antennas
 * held out or hanging down reach 2.25 body units from the middle, past the drawing box (1.53), so it asks for half
 * as much room again (`room: 1.5`): mount() draws it in a box that wide, at the same scale.
 */
export const JACRISPY_HEAD: Body = { ...JACRISPY, showsBack: true, room: 1.5 };

/**
 * The whole robot, measured (mm, from the floor; see docs/jacrispy.md). His body is a round column 190 tall: 144
 * across at the floor, swelling to 164 a third of the way up and narrowing to 128 at its open top. The head's
 * middle is 235 above the floor at rest, its 94 mm height just clearing the top of the body; here it is drawn
 * GAP mm higher, so the dark platform it stands on shows between the two at avatar size.
 */
const FLOOR_RINGS: readonly (readonly [height: number, radius: number])[] = [[10, 77], [60, 82], [130, 76], [180, 64]];
const BODY_TOP = 190, HEAD_MID = 235, HEAD_TALL = 94, GAP = 8, ROUND = 10, SEGMENTS = 16;
/** Body units a millimetre in the full figure, and where the floor is: it fits, antennas and all, in the picture. */
const FULL_MM = 0.0075, FLOOR = -1.38;
/** The head is his head as above, scaled from its own millimetre to the full figure's. */
const FIT = FULL_MM / MM;
const fy = (mm: number): number => FLOOR + mm * FULL_MM;

/** His round body: rings of balls, each ROUND mm across, round the vertical axis, their outer edge at each ring's measured radius. */
const BASE: Solid = {
  pieces: [FLOOR_RINGS.flatMap(([h, r]) => Array.from({ length: SEGMENTS }, (_, i): Sphere => {
    const a = (2 * Math.PI * i) / SEGMENTS, c = (r - ROUND) * FULL_MM;
    return [c * Math.sin(a), fy(h), c * Math.cos(a), ROUND * FULL_MM];
  }))],
};

/**
 * The whole of him: his head (as JACRISPY, at the full figure's scale) on its platform over his round body. The
 * body is what he stands on (Body.stand): his head turns, nods and leans over it, and the body only turns with
 * him. The platform (dark, `neck`) moves with the head and shows in the gap between the two.
 */
export function jacrispyFull(opts: FaceOptions = {}): Body {
  const mid = fy(HEAD_MID + GAP), hh = HH * FIT, hr = HR * FIT;
  const head: Piece = box(HW * FIT, mid - hh, mid + hh, HZ * FIT, hr);
  const eyes: Body['eyes'] = { ...EYES, x: EYES.x * FIT, y: mid, w: EYES.w * FIT, h: EYES.h * FIT, slideX: EYES.slideX * FIT, slideY: EYES.slideY * FIT };
  const face = lenses(eyes, opts);
  // The platform: a dark column 60 mm across, from inside the body's top up into the head (no wider than the head is deep, so it shows only between the two).
  const neckR = 30 * FULL_MM, neck: Piece = [[0, fy(BODY_TOP - 10), 0, neckR], [0, mid - (HEAD_TALL / 4) * FULL_MM, 0, neckR]];
  const body: Body = {
    id: 'jacrispy-full', pieces: [head], eyes: face.eyes, decals: face.decals, stand: BASE, showsBack: true,
    backDetails: [{ pieces: [neck], paint: 'neck' }],
    paint: { ...JACRISPY_PAINT, neck: '#1A1A1C' }, ...HIS,
  };
  const top = mid + hh + hr;
  // (Shown 0.9 as long as on his head alone, so that seen side on, the near one nearer the camera, it is still in the picture.)
  if (opts.antennas ?? true) body.antennas = stalks([0.72 * FIT, top - 0.34 * FIT, -0.24 * FIT], 0.34 * FIT, 0.9 * FIT, FULL_MM);
  return body;
}

/** The whole of him, head on body. */
export const JACRISPY_FULL: Body = jacrispyFull();

/** His portrait pose: a little turned, a little up, as his picker portrait shows him. */
export const JACRISPY_PORTRAIT: Pose = { yaw: deg(-18), pitch: deg(6), roll: deg(3) };

/**
 * His face on another body: round lenses as far apart and as big against that body's face as his are on his
 * head (a little less, since most bodies are rounder than his head and their sides turn away sooner), with
 * the bar, and his antennas behind its top, as far apart as on him and as long as there is room for in the
 * picture. The body is otherwise as it was.
 */
export function jacrispyFace(base: Body, opts: FaceOptions = {}): Body {
  // Half the body's width at the height of its eyes, seen from the front.
  const half = halfWidthAt(base, base.eyes.y) ?? 0.8;
  // As on his head: the lenses' middles at 34 mm either side of a head 75 mm to the side, 36.5 mm across on average.
  const size = Math.min(0.5, (36.5 / 75) * half);
  const eyes: Body['eyes'] = { ...base.eyes, x: Math.min(0.45, (34 / 75) * half), w: size, h: size };
  const face = lenses(eyes, opts);
  const out: Body = { ...base, id: `${base.id}+jacrispy`, eyes: face.eyes, decals: [...(base.decals ?? []), ...face.decals], paint: { ...JACRISPY_PAINT, ...base.paint }, eyeFill: JACRISPY_EYE, clips: { ...base.clips, ...JACRISPY_CLIPS } };
  if (opts.antennas ?? true) {
    const x = Math.min(1.6 * eyes.x, 0.62), top = topAt(base, x);
    if (top !== null) {
      // A millimetre as on him: his eyes 65 mm apart, centre to centre.
      const mm = (2 * eyes.x) / 65, hidden = 0.36;
      out.antennas = stalks([x, top - hidden, -0.2], hidden, Math.max(0.3, Math.min(0.62, 1.44 - top)), mm);
    } else delete out.antennas;
  }
  return out;
}

/** Half a body's width at height y, seen from the front: searched in from the side. */
function halfWidthAt(b: Body, y: number): number | null {
  const hit = { z: 0, nx: 0, ny: 0, nz: 0 };
  for (let x = 1.6; x > 0; x -= 0.01) {
    if (surfaceAt(b, x, y, hit)) {
      let lo = x, hi = x + 0.01;
      for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (surfaceAt(b, mid, y, hit)) lo = mid; else hi = mid; }
      return lo;
    }
  }
  return null;
}

/** The top of a body's outline from the front at x (or null if it has none there): searched down from above. */
function topAt(b: Body, x: number): number | null {
  const hit = { z: 0, nx: 0, ny: 0, nz: 0 };
  for (let v = 1.6; v > -1.6; v -= 0.01) {
    if (surfaceAt(b, x, v, hit)) {
      // And back up in small steps, to the edge.
      let lo = v, hi = v + 0.01;
      for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (surfaceAt(b, x, mid, hit)) lo = mid; else hi = mid; }
      return lo;
    }
  }
  return null;
}

/** Antenna poses to try, in degrees outward, the viewer's left and right. */
export const ANTENNA_POSES: Readonly<Record<string, readonly [number, number]>> = {
  rest: [0, 0], up: [-8, -8], wide: [30, 30], out: [80, 80], droop: [115, 128], left: [32, -20], right: [-20, 32], cross: [-18, -18],
};

/** True for a body of his own (head or whole), not his face on another. */
export const isJacrispy = (b: Body | undefined): boolean => b === JACRISPY || b === JACRISPY_HEAD || b === JACRISPY_FULL || b?.id === 'jacrispy' || b?.id === 'jacrispy-full';

/**
 * His finish. He is a robot: a white plastic shell. Every finish asked for (flat, glossy, short hair, long hair)
 * is shown glossy, as Percy shows fur as short hair. No coat of fur grows on him.
 */
export const JACRISPY_MATERIAL = 'glossy' as const;

/**
 * Hats: none fits. His antennas stand where a hat's crown would sit, and a hat over them would hide them or be
 * pierced by them, so every headwear is refused, with the same kind of error as an unknown one. Eyes and glasses
 * are refused too: his lenses are his eyes. The message for the part asked of him.
 */
export function jacrispyRefuses(value: string, part: 'extra' | 'glasses' | 'eyes' = 'extra'): string {
  return part === 'extra'
    ? `jacrispy wears no ${JSON.stringify(value)}: his antennas stand where its crown would sit (no headwear fits him)`
    : `jacrispy takes no ${part} ${JSON.stringify(value)}: his lenses are his eyes`;
}

/** Relative luminance of '#rrggbb' (WCAG). */
function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG contrast of two '#rrggbb' colours, 1..21. */
export function contrastOf(a: string, b: string): number {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/** Below this contrast with his shell his black parts would be lost on it: the shell colour is refused. */
export const JACRISPY_LEAST = 3;

/** His antennas on a dark page, where black ones would be lost: a steel grey that still reads as dark metal. */
export const JACRISPY_STEEL = '#8E949C';

/**
 * His shell in another colour, as `percyPaint` recolours Percy: the colours for his parts (Body.paint keys) over
 * his own, with the colour for the shell itself in `colour` and his lenses' glass in `eyeFill`. The frames, the
 * bar and the platform stay black and the glass stays smoked: they are his, and they sit on the shell. A shell
 * they would be lost on (contrast under JACRISPY_LEAST with black) is refused: null. The antennas stand against
 * the page, not the shell: black on a light `page` (the default, white), steel grey (JACRISPY_STEEL) on one where
 * black would be lost. Pass `paint` to mount() or writeLayers, `colour` as the body's colour and `eyeFill` as
 * the eyes'.
 */
export function jacrispyPaint(colour: string, page = '#FFFFFF'): { colour: string; eyeFill: string; paint: Record<string, string> } | null {
  if (!/^#[0-9a-f]{6}$/i.test(colour) || !/^#[0-9a-f]{6}$/i.test(page)) return null;
  if (contrastOf(colour, JACRISPY_PAINT.rim) < JACRISPY_LEAST) return null;
  const antenna = contrastOf(page, JACRISPY_PAINT.antenna) < JACRISPY_LEAST ? JACRISPY_STEEL : JACRISPY_PAINT.antenna;
  return { colour: colour.toUpperCase(), eyeFill: JACRISPY_EYE, paint: { ...JACRISPY_PAINT, antenna, neck: '#1A1A1C' } };
}
