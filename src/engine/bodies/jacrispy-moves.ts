// jacrispy's moods and moves. Each mood is a pose for his antennas and a move of his head, measured from a named
// recording in Pollen Robotics' Reachy Mini emotions library (Hugging Face `pollen-robotics/reachy-mini-emotions-library`,
// Apache 2.0): how far and how fast the head turns, nods, leans and rises, and where the antennas swing, read every
// quarter or half second and written here by hand as curves. No recording, sound or other file from that library is
// included (see THIRD_PARTY_NOTICES.md and docs/jacrispy.md); the names of the recordings are in jacrispy-recordings.json.
//
// Signs, as the engine's: yaw positive turns the face to the viewer's right, pitch positive is up, lift positive is
// up, antennas positive swing outward (the viewer's left one, then the right). On the robot a nod down is a positive
// pitch: the curves below are already turned into the engine's signs.

import type { Channels, Clip } from '../clips';
import { track } from '../ease';
import { deg } from '../math';

/** A millimetre on his head, in body units (his head is 1.96 wide for 150 mm, as in jacrispy.ts). */
const MM = (2 * (0.62 + 0.36)) / 150;
/** A degree. */
const D1 = deg(1);

/** The moods he can be in: the eight his friend app sends, and thirteen more from the same library. */
export type JacrispyMood =
  | 'happy' | 'curious' | 'laughing' | 'loving' | 'thoughtful' | 'surprised' | 'sad' | 'calm'
  | 'yes' | 'no' | 'shy' | 'success' | 'afraid' | 'welcoming' | 'sleepy' | 'proud' | 'understanding' | 'attentive' | 'confused' | 'relieved' | 'lost';

/** A mood: where the antennas are held, how long they take to get there, the move it plays and the recording it is. */
export interface JacrispyMoodSpec { antennas: readonly [number, number]; ms?: number; cue: string; recording: string }

/**
 * What each mood looks like: where the antennas are held (degrees outward, the viewer's left and right), how long
 * they take to get there (ms; a spring's swing when not given), and the move it plays as it comes on: the recording
 * in Pollen Robotics' Reachy Mini emotions library (Apache 2.0) that the mood is, as measured below. The held
 * antennas are where each recording leaves them. (Sad hangs them as far down as they can still be seen beside the
 * head; on the robot they go further, behind it. Sleepy and lost hang them as far, for the same reason.)
 */
export const JACRISPY_MOODS: Readonly<Record<JacrispyMood, JacrispyMoodSpec>> = {
  happy: { antennas: [30, 12], cue: 'cheer', recording: 'cheerful1' },
  curious: { antennas: [13, -5], cue: 'glance', recording: 'curious1' },
  laughing: { antennas: [18, 15], cue: 'laugh', recording: 'laughing1' },
  loving: { antennas: [2, 2], cue: 'bashful', recording: 'loving1' },
  thoughtful: { antennas: [15, 10], cue: 'ponder', recording: 'thoughtful1' },
  surprised: { antennas: [21, -3], cue: 'startle', recording: 'surprised1' },
  sad: { antennas: [115, 128], ms: 2200, cue: 'slump', recording: 'sad1' },
  calm: { antennas: [-1, -3], cue: 'breathe', recording: 'serenity1' },
  yes: { antennas: [24, 13], cue: 'yes', recording: 'yes1' },
  no: { antennas: [-31, -36], ms: 500, cue: 'no', recording: 'no1' },
  shy: { antennas: [29, 33], ms: 5000, cue: 'shy', recording: 'shy1' },
  success: { antennas: [30, 16], cue: 'success', recording: 'success1' },
  afraid: { antennas: [19, 33], cue: 'fear', recording: 'fear1' },
  welcoming: { antennas: [29, 18], ms: 2000, cue: 'welcome', recording: 'welcoming1' },
  sleepy: { antennas: [115, 128], ms: 1200, cue: 'doze', recording: 'sleep1' },
  proud: { antennas: [9, 3], cue: 'proud', recording: 'proud1' },
  understanding: { antennas: [0, 12], cue: 'understand', recording: 'understanding1' },
  attentive: { antennas: [46, 7], cue: 'attend', recording: 'attentive1' },
  confused: { antennas: [10, 7], cue: 'puzzle', recording: 'confused1' },
  relieved: { antennas: [-9, -1], cue: 'relief', recording: 'relief1' },
  lost: { antennas: [120, 128], ms: 6000, cue: 'lost', recording: 'lost1' },
};
export const JACRISPY_MOOD_NAMES = Object.keys(JACRISPY_MOODS) as JacrispyMood[];

/** A curve in degrees: (u, degrees) pairs, as track() takes them, read at u. */
const degs = (pts: readonly number[], u: number): number => D1 * track(pts, u);

const both = (o: Channels, l: number, r: number): void => { o.antL += l; o.antR += r; };
/** dir -1 plays a move the other way round: the turn and the lean mirrored, the antennas swapped. */
const sides = (o: Channels, dir: number, l: number, r: number): void => { if (dir < 0) both(o, r, l); else both(o, l, r); };
/**
 * His moves, for RigOptions.clips. The mood moves are the recordings in Pollen Robotics' Reachy Mini emotions
 * library, measured every quarter or half second (head turn, nod and lean, antennas, and height) and drawn as
 * curves, each ending where it began so it plays over any held pose; the comments give what was measured.
 * The others are short antenna moves to play any time.
 */
export const JACRISPY_CLIPS: Readonly<Record<string, Clip>> = {
  /**
   * cheerful1, 2.8 s: antennas held (30 and 12 degrees out); the head leans 6 degrees one way in the first
   * half second, comes back, and drifts 7 degrees the other way.
   */
  cheer: {
    lane: 'cue', ms: 2800,
    apply(o, p) {
      o.roll += p.cue.dir * p.cue.amount * deg(7) * track([0, 0, 0.18, 0.9, 0.36, 0, 0.55, -0.5, 0.72, -0.7, 0.9, -1, 1, 0], p.u);
      o.lift += p.cue.amount * 0.03 * Math.max(0, Math.sin(p.u * 4 * Math.PI)) * Math.sin(Math.PI * p.u);
    },
  },
  /**
   * curious1, the first 5.4 s: it looks 40 degrees to one side as the antenna on the other side swings out to
   * 77 degrees, comes back, then looks 41 degrees the other way with the other antenna out to 85. It leans
   * away from the side it looks to, about a quarter of the turn.
   */
  glance: {
    lane: 'cue', ms: 5400,
    apply(o, p, v) {
      const a = p.cue.amount, d = p.cue.dir, u = p.u;
      const turn = a * deg(40) * track([0, 0, 0.09, 0.27, 0.185, 0.52, 0.28, 0.95, 0.37, 1, 0.46, 0.97, 0.556, 0.48, 0.65, 0.07, 0.74, -0.46, 0.83, -1, 0.92, -0.9, 1, 0], u);
      o.yaw += d * turn * v.room;
      o.roll -= d * 0.25 * turn;
      o.eyeX += d * 0.5 * v.room * (turn / deg(40));
      sides(o, d, a * deg(64) * track([0, 0, 0.14, 0, 0.185, 0.39, 0.28, 1, 0.37, 1, 0.46, 0.55, 0.556, 0, 1, 0], u),
        a * deg(90) * track([0, 0, 0.65, 0, 0.74, 0.79, 0.83, 1, 0.9, 0.8, 0.97, 0, 1, 0], u));
    },
  },
  /**
   * laughing1, 4.6 s: the head goes back 22 degrees and holds there two seconds, leaning about 7 degrees and
   * rocking 3 either side of that about 1.3 times a second, bobbing up to 10 mm about twice a second. The
   * antennas open 2 degrees, then dip 9 together and come back.
   */
  laugh: {
    lane: 'cue', ms: 4600,
    apply(o, p) {
      const a = p.cue.amount, u = p.u, t = u * 4.6;
      const held = track([0, 0, 0.16, 0, 0.22, 0.1, 0.27, 1, 0.75, 1, 0.81, 0.8, 0.86, 0.5, 0.92, 0.18, 1, 0], u);
      o.pitch += a * deg(22) * held;
      o.roll += p.cue.dir * a * held * (deg(-7) + deg(3) * Math.sin(t * 2 * Math.PI * 1.3));
      o.lift += a * 10 * MM * held * (0.5 - 0.5 * Math.cos(t * 2 * Math.PI * 2));
      const k = a * deg(9) * track([0, 0, 0.2, 0, 0.27, 0.25, 0.38, 0.25, 0.48, -0.1, 0.6, -1, 0.66, -1, 0.72, -0.8, 0.76, 0, 1, 0], u);
      both(o, k, k);
    },
  },
  /**
   * loving1, 5.6 s: the head goes down 13 degrees more and turns 12 away, and stays; the antennas flutter out
   * 3 degrees either way, about once a second.
   */
  bashful: {
    lane: 'cue', ms: 5600,
    apply(o, p, v) {
      const a = p.cue.amount, u = p.u, t = u * 5.6;
      o.pitch -= a * deg(13) * track([0, 0, 0.1, 0, 0.18, 0.6, 0.27, 1, 0.85, 1, 1, 0], u);
      const env = track([0, 0, 0.1, 1, 0.85, 1, 1, 0], u);
      o.yaw -= p.cue.dir * a * deg(12) * env * v.room;
      o.eyeY -= 0.3 * env;
      const k = a * deg(3) * Math.sin(t * 2 * Math.PI) * env;
      both(o, k, k);
    },
  },
  /**
   * thoughtful1, 5.9 s: the head goes up 20 degrees and leans 10, slowly (by 2.5 s), holds two seconds,
   * and comes back. Antennas held (15 and 10 out).
   */
  ponder: {
    lane: 'cue', ms: 5900,
    apply(o, p) {
      const a = p.cue.amount, u = p.u;
      const k = track([0, 0, 0.1, 0.05, 0.17, 0.13, 0.25, 0.56, 0.34, 0.77, 0.42, 1, 0.78, 1, 0.85, 0.66, 0.93, 0.25, 1, 0], u);
      o.pitch += a * deg(20) * k;
      o.roll -= p.cue.dir * a * deg(10) * k;
      o.eyeY += 0.5 * k;
    },
  },
  /**
   * surprised1, 2.5 s: still for a second, then the antennas fling out, 98 and 102 degrees, in a quarter
   * second, hold a quarter, and are back by 2 s; the head turns 6 degrees and sinks 5 mm as they do, and
   * comes up 4 mm above where it was as they come back.
   */
  startle: {
    lane: 'cue', ms: 2480,
    apply(o, p, v) {
      const a = p.cue.amount, u = p.u;
      const k = track([0, 0, 0.31, 0, 0.4, 0.36, 0.5, 1, 0.6, 1, 0.7, 0.47, 0.81, 0, 1, 0], u);
      sides(o, p.cue.dir, a * deg(98) * k, a * deg(102) * k);
      o.yaw -= p.cue.dir * a * deg(6) * track([0, 0, 0.45, 0, 0.5, 1, 0.7, 1, 0.81, 0.1, 1, 0], u) * v.room;
      o.lift += a * MM * track([0, 0, 0.45, 0, 0.6, -5, 0.7, -5, 0.81, 2, 0.9, 4, 1, 0], u);
    },
  },
  /**
   * sad1, 9 s: the head goes down 13 degrees and leans 3 more, rising 7 mm and then sinking 11 (the antennas
   * fall over the same time: the mood holds them down, in JACRISPY_MOODS); it stays low, then comes back.
   */
  slump: {
    lane: 'cue', ms: 9000,
    apply(o, p) {
      const a = p.cue.amount, u = p.u;
      const k = track([0, 0, 0.11, 0, 0.17, 0.45, 0.22, 0.75, 0.28, 0.55, 0.33, 0.92, 0.39, 0.85, 0.45, 1, 0.88, 1, 1, 0], u);
      o.pitch -= a * deg(13) * k;
      o.roll += p.cue.dir * a * deg(3) * k;
      o.eyeY -= 0.35 * k;
      o.lift += a * MM * track([0, 0, 0.06, 7, 0.11, 8, 0.17, 1, 0.22, -4, 0.33, -8, 0.45, -11, 0.88, -11, 1, 0], u);
      o.stretch *= 1 - a * 0.03 * k;
    },
  },
  /**
   * serenity1, 4.6 s: the head is still; the antennas rise together, to 88 and 76 degrees out, over two
   * seconds (a breath in), and come back down in one.
   */
  breathe: {
    lane: 'cue', ms: 4580,
    apply(o, p) {
      const a = p.cue.amount, k = track([0, 0, 0.11, 0, 0.22, 0.3, 0.33, 0.6, 0.44, 0.95, 0.55, 1, 0.66, 0.5, 0.76, 0, 1, 0], p.u);
      sides(o, p.cue.dir, a * deg(88) * k, a * deg(76) * k);
      o.stretch *= 1 + a * 0.02 * k;
    },
  },
  /** Both antennas flick up and settle: "oh!". */
  perk: {
    lane: 'cue', ms: 520,
    apply(o, p) {
      const k = p.cue.amount * deg(-18) * track([0, 0, 0.18, 1, 0.42, -0.25, 0.66, 0.1, 1, 0], p.u);
      both(o, k, k); o.lift += p.cue.amount * 0.04 * track([0, 0, 0.18, 1, 0.5, 0, 1, 0], p.u);
    },
  },
  /** The antennas sway against each other, as his idle does (15 degrees, half a second each way). */
  wiggle: {
    lane: 'cue', ms: 2000,
    apply(o, p) {
      const k = p.cue.amount * deg(15) * Math.sin(p.u * 2 * 2 * Math.PI) * Math.sin(Math.PI * p.u);
      both(o, k, -k);
    },
  },
  /** One antenna twitches (the side `dir` says, +1 the viewer's right). */
  twitch: {
    lane: 'cue', ms: 360,
    apply(o, p) {
      const k = p.cue.amount * deg(20) * track([0, 0, 0.15, 1, 0.35, -0.4, 0.6, 0.15, 1, 0], p.u);
      if (p.cue.dir > 0) o.antR += k; else o.antL += k;
    },
  },
  /**
   * yes1, 3.4 s: still for 1.2 s, then two nods down, 19 degrees each (the first at 1.75 s, back up to 10 between,
   * the second at 2.5 s), and up 5 past where it began before it settles. Antennas held (24 and 13 out).
   */
  yes: {
    lane: 'cue', ms: 3400,
    apply(o, p) {
      o.pitch -= p.cue.amount * deg(19) * track([0, 0, 0.35, 0, 0.44, 0.57, 0.51, 1, 0.59, 0.78, 0.66, 0.53, 0.74, 1, 0.81, -0.09, 0.88, -0.29, 0.95, -0.2, 1, 0], p.u);
    },
  },
  /**
   * no1, 2.7 s: the antennas fold in (31 and 36 degrees, held: JACRISPY_MOODS) in the first 0.75 s; then the head
   * shakes, 10 degrees one way, 6 the other, 6, and 7 again, about four times a second, dipping 5 as it does.
   */
  no: {
    lane: 'cue', ms: 2700,
    apply(o, p, v) {
      const a = p.cue.amount, u = p.u;
      o.yaw += p.cue.dir * a * deg(10) * track([0, 0, 0.33, 0, 0.37, 0.99, 0.465, -0.62, 0.56, 0.59, 0.65, 0.02, 0.74, -0.15, 0.83, 0.71, 0.93, 0.02, 1, 0], u) * v.room;
      o.pitch -= a * deg(5) * track([0, 0, 0.33, 0, 0.465, 0.8, 0.74, 1, 0.93, 0.8, 1, 0], u);
    },
  },
  /**
   * shy1, 7.8 s: the head goes down 13 degrees and sinks 24 mm over five seconds, glancing away and back (up to 26
   * degrees) and leaning up to 9; the antennas stay down the first five seconds (the mood brings them up over that
   * long) and flutter 10 to 16 degrees in as they come up; it comes back up over the last two seconds.
   */
  shy: {
    lane: 'cue', ms: 7800,
    apply(o, p, v) {
      const a = p.cue.amount, d = p.cue.dir, u = p.u;
      o.lift += a * MM * track([0, 0, 0.13, -4, 0.19, -10, 0.32, -13, 0.45, -16, 0.58, -20, 0.64, -24, 0.8, -20, 0.83, -13, 0.9, 0, 1, 0], u);
      o.pitch -= a * deg(13) * track([0, 0, 0.13, 0.54, 0.29, 0.6, 0.58, 1, 0.64, 1, 0.8, 0.85, 0.86, 0.3, 0.9, 0.1, 1, 0], u);
      o.yaw += d * a * degs([0, 0, 0.13, -1, 0.19, -11, 0.26, 8, 0.32, -4, 0.39, 16, 0.45, -10, 0.48, -10, 0.55, 26, 0.58, -4, 0.64, 5, 0.7, 12, 0.8, 10, 0.9, 6.5, 1, 0], u) * v.room;
      o.roll += d * a * degs([0, 0, 0.13, 2, 0.22, 4.4, 0.45, 1.2, 0.55, 8.7, 0.58, -1, 0.64, -3, 0.8, -1, 0.9, 0.7, 1, 0], u);
      const k = a * degs([0, 0, 0.64, 0, 0.67, -14, 0.7, -2, 0.74, -10, 0.77, -11, 0.8, 0, 1, 0], u);
      both(o, k, k);
    },
  },
  /**
   * success1, 2.3 s: still for a second; then the antennas fling out to 86 degrees in a quarter second and are back
   * (to 30 and 16, held) by 1.75 s, as the head drops 25 mm and springs up 5 above where it was, tipping up 6.
   */
  success: {
    lane: 'cue', ms: 2270,
    apply(o, p) {
      const a = p.cue.amount, u = p.u;
      const k = track([0, 0, 0.33, 0, 0.44, 0.4, 0.55, 1, 0.66, 0.4, 0.77, 0, 1, 0], u);
      sides(o, p.cue.dir, a * deg(56) * k, a * deg(70) * k);
      o.lift += a * MM * track([0, 0, 0.44, -1, 0.55, -25, 0.66, 5, 0.77, 7, 0.9, 5, 1, 0], u);
      o.pitch += a * deg(6) * track([0, 0, 0.55, 0.2, 0.66, 0.6, 0.77, 1, 0.9, 1, 1, 0], u);
    },
  },
  /**
   * fear1, 3.5 s: in half a second the head recoils, turning 17 degrees away, up 22 and leaning 24, rising 6 mm;
   * the antennas fly out to 78 and 85 by 1 s and hold; by 2 s it is all back (antennas to 19 and 33, held).
   */
  fear: {
    lane: 'cue', ms: 3480,
    apply(o, p, v) {
      const a = p.cue.amount, d = p.cue.dir, u = p.u;
      const env = track([0, 0, 0.14, 1, 0.43, 0.85, 0.57, 0.15, 0.72, 0.1, 1, 0], u);
      o.yaw += d * a * deg(17) * env * v.room;
      o.pitch += a * deg(22) * env;
      o.roll -= d * a * deg(24) * env;
      o.lift += a * MM * track([0, 0, 0.29, 5, 0.43, 5.6, 0.57, 0, 1, 0], u);
      const k = track([0, 0, 0.14, 0.45, 0.29, 1, 0.43, 1, 0.57, 0, 1, 0], u);
      sides(o, d, a * deg(59) * k, a * deg(52) * k);
    },
  },
  /**
   * welcoming1, 3.5 s: still for 1.2 s, then the head leans 8.5 degrees one way, the antennas open wide (66 and 67
   * degrees) at 2 s as it leans 20 the other way at 2.5 s, and they settle (29 and 18, held) as it comes back.
   */
  welcome: {
    lane: 'cue', ms: 3460,
    apply(o, p) {
      const a = p.cue.amount, u = p.u;
      o.roll += p.cue.dir * a * degs([0, 0, 0.35, 0, 0.43, 8.5, 0.58, -2.8, 0.72, -20, 0.87, -4.6, 1, 0], u);
      sides(o, p.cue.dir, a * degs([0, 0, 0.35, 0, 0.43, -12, 0.58, 37, 0.72, 0, 1, 0], u), a * degs([0, 0, 0.35, 0, 0.43, -1, 0.58, 49, 0.72, 0, 1, 0], u));
    },
  },
  /**
   * sleep1, the first 7.5 s and the last 1.5 of its 19.8 (the middle is more of the same breaths): the antennas fall
   * (the mood holds them down) and the head nods off, 17 degrees down by 3.5 s, sinking 28 mm by 5 s; it breathes up
   * 22 mm and down again; at the end it wakes, coming back up in a second and a half.
   */
  doze: {
    lane: 'cue', ms: 9000,
    apply(o, p) {
      const a = p.cue.amount, u = p.u;
      o.pitch -= a * degs([0, 0, 0.11, 1.7, 0.17, 7.4, 0.22, 11.2, 0.28, 12.8, 0.33, 15.4, 0.39, 16.8, 0.67, 16.8, 0.72, 15, 0.78, 9.5, 0.83, 15.2, 0.9, 10, 0.96, 3, 1, 0], u);
      o.lift += a * MM * track([0, 0, 0.17, 0, 0.22, -3.2, 0.28, -8.1, 0.33, -14, 0.39, -18.8, 0.44, -23.8, 0.56, -28.3, 0.67, -19.8, 0.78, -6.7, 0.83, -12, 0.9, -4, 0.96, 0, 1, 0], u);
    },
  },
  /**
   * proud1, 3.8 s: he looks about, pleased: the head turns 5 degrees and rocks 2 to 8 either way, tipping up 3; at
   * 1.5 s the antennas wag together, both to one side (one in 36, the other out 31), then the other way (out 34, in
   * 35) at 2.5 s, and settle (9 and 3, held).
   */
  proud: {
    lane: 'cue', ms: 3770,
    apply(o, p, v) {
      const a = p.cue.amount, d = p.cue.dir, u = p.u;
      sides(o, d, a * degs([0, 0, 0.33, 0, 0.4, -36, 0.53, -23, 0.66, 33, 0.8, 0, 1, 0], u), a * degs([0, 0, 0.33, 0, 0.4, 31, 0.53, 18, 0.66, -35, 0.8, 0, 1, 0], u));
      o.roll += d * a * degs([0, 0, 0.27, -2.3, 0.4, 1.6, 0.53, -5.4, 0.66, 2.3, 0.8, -2.6, 0.93, -5.1, 1, 0], u);
      o.yaw += d * a * degs([0, 0, 0.27, -2, 0.53, -4, 0.66, -4.8, 0.93, -4.4, 1, 0], u) * v.room;
      o.pitch += a * deg(3) * track([0, 0, 0.4, 0.2, 0.66, 1, 0.93, 0.4, 1, 0], u);
    },
  },
  /**
   * understanding1, 4 s: the antennas lift (16 to 22 degrees more) from 1 s to 2.5 s; the head nods down 9.5 at 2 s,
   * leaning 4, and comes up 10 past where it began by 3.5 s; the antennas settle (0 and 12, held).
   */
  understand: {
    lane: 'cue', ms: 3950,
    apply(o, p) {
      const a = p.cue.amount, d = p.cue.dir, u = p.u;
      o.pitch += a * degs([0, 0, 0.38, -1.3, 0.51, -9.5, 0.64, -3.2, 0.76, 6.2, 0.89, 10.1, 1, 0], u);
      o.roll += d * a * degs([0, 0, 0.38, 1.3, 0.51, 3.7, 0.64, 2.4, 0.76, -0.2, 0.89, -2.5, 1, 0], u);
      sides(o, d, a * degs([0, 0, 0.25, 7, 0.38, 16, 0.51, 12, 0.64, 21.6, 0.76, 0, 1, 0], u), a * degs([0, 0, 0.25, -5, 0.38, 8, 0.51, 6.4, 0.64, 15.8, 0.76, 0, 1, 0], u));
    },
  },
  /**
   * attentive1, 4.3 s: listening. The head is up, 17 to 20 degrees, and nods three times to 6 to 10 (at 1 s, 1.75 s
   * and 3.5 s) as if saying "go on"; one antenna stands out (37 to 55 degrees, held at 46) and twitches, the other
   * near rest (7, held) flicks out to 22 and 27.
   */
  attend: {
    lane: 'cue', ms: 4290,
    apply(o, p) {
      const a = p.cue.amount, d = p.cue.dir, u = p.u;
      o.pitch += a * degs([0, 0, 0.06, 17.5, 0.12, 20.5, 0.23, 5.5, 0.35, 8, 0.47, 10.2, 0.58, 17.5, 0.7, 12.7, 0.82, 6.2, 0.93, 13.6, 1, 0], u);
      o.roll += d * a * degs([0, 0, 0.12, -0.4, 0.23, 2.1, 0.58, -1.4, 0.82, 1.9, 0.93, -0.6, 1, 0], u);
      sides(o, d, a * degs([0, 0, 0.06, -9, 0.12, 5, 0.23, -18, 0.35, -8, 0.47, 9, 0.58, 9, 0.7, -8.5, 0.82, -8.5, 1, 0], u), a * degs([0, 0, 0.06, 22, 0.12, 22, 0.23, 2, 0.35, 12, 0.47, 14, 0.58, 27, 0.7, 7, 0.82, 0, 1, 0], u));
    },
  },
  /**
   * confused1, 7.9 s: the antennas go out sideways (115 and 109 degrees) by 1.5 s and stay; the head turns 35
   * degrees one way (at 3 s, leaning 7), then 42 the other (at 5 s, leaning 25), and back by 6 s; the antennas come
   * down (10 and 7, held) by 7.5 s.
   */
  puzzle: {
    lane: 'cue', ms: 7890,
    apply(o, p, v) {
      const a = p.cue.amount, d = p.cue.dir, u = p.u;
      o.yaw += d * a * degs([0, 0, 0.13, -3.8, 0.19, -5.5, 0.25, -7.8, 0.32, -14, 0.38, -34.4, 0.44, -35.3, 0.51, 6.2, 0.57, 40.9, 0.63, 41.6, 0.7, 31.3, 0.76, 0.2, 0.82, -1.8, 0.89, -2, 0.95, -6.3, 1, 0], u) * v.room;
      o.roll += d * a * degs([0, 0, 0.32, 0.3, 0.38, -6.5, 0.44, -6.6, 0.51, 2.6, 0.57, 23.8, 0.63, 24.9, 0.7, 20.3, 0.76, 6, 0.89, 5.1, 1, 0], u);
      const k = track([0, 0, 0.06, 0.04, 0.13, 0.45, 0.19, 1, 0.76, 1, 0.82, 0.65, 0.89, 0.05, 1, 0], u);
      sides(o, d, a * deg(105) * k, a * deg(102) * k);
    },
  },
  /**
   * relief1, 5 s: still for 1.5 s; then a sigh: the antennas drop (to 128 and 113 degrees: here as far as they
   * still show) by 2.5 s and hold half a second, the head sinking 18 mm and going down 9; by 4 s they are back up
   * (in 9 and 1, held) and the head rises 7 mm above where it was before it settles.
   */
  relief: {
    lane: 'cue', ms: 5010,
    apply(o, p) {
      const a = p.cue.amount, u = p.u;
      const k = track([0, 0, 0.3, 0, 0.4, 0.93, 0.5, 1, 0.6, 1, 0.7, 0.55, 0.8, 0, 1, 0], u);
      sides(o, p.cue.dir, a * deg(137) * k, a * deg(114) * k);
      o.lift += a * MM * track([0, 0, 0.3, 2, 0.4, -11, 0.5, -18, 0.6, -16.5, 0.7, -9.6, 0.8, -1.7, 0.9, 7, 1, 0], u);
      o.pitch += a * degs([0, 0, 0.3, 0, 0.4, -2.6, 0.5, -5.3, 0.6, -6.4, 0.7, -9.2, 0.8, -2.4, 0.9, 2.9, 1, 0], u);
    },
  },
  /**
   * lost1, 8.1 s: he looks about, 39 degrees one way at 1.5 s and 23 the other at 3 s (leaning 17), then back to 25
   * and stays; at 5 s his head goes down 18 and leans 15 as the antennas fall (the mood lets them down over six
   * seconds), sinking 10 mm; it comes back over the last second.
   */
  lost: {
    lane: 'cue', ms: 8130,
    apply(o, p, v) {
      const a = p.cue.amount, d = p.cue.dir, u = p.u;
      o.yaw += d * a * degs([0, 0, 0.06, 10, 0.12, 18, 0.18, 38.8, 0.25, 33, 0.31, -4.3, 0.37, -23.3, 0.43, 0.5, 0.49, 22.5, 0.55, 20.5, 0.62, 23.5, 0.68, 24.4, 0.74, 25.6, 0.8, 26.3, 0.86, 24.1, 0.92, 18.9, 1, 0], u) * v.room;
      o.roll += d * a * degs([0, 0, 0.25, -0.2, 0.31, 12, 0.37, 17, 0.43, 8.8, 0.49, 1.5, 0.55, -3.2, 0.62, 2.1, 0.68, 8.9, 0.74, 12.7, 0.8, 15.1, 0.86, 11.2, 0.92, 0.5, 1, 0], u);
      o.pitch -= a * degs([0, 0, 0.62, -1.6, 0.68, 9, 0.74, 16, 0.8, 18, 0.86, 12, 0.92, 7, 1, 0], u);
      o.lift += a * MM * track([0, 0, 0.31, -2.4, 0.37, -9, 0.43, -4.4, 0.55, 5.6, 0.62, 2.4, 0.68, -3.4, 0.74, -8.1, 0.8, -10, 0.86, -4, 0.92, 2.1, 1, 0], u);
    },
  },
};

/** What a mood needs of a rig: its antennas held, and its move played. */
export interface MoodTarget { setAntennas(left: number, right: number, ms?: number): void; play(name: string, cue?: { dir?: number; amount?: number }): boolean }

/**
 * Put him in a mood: his antennas held where it holds them (over its time, or at once with a spring's swing) and its
 * move played. `rig` is a Rig (or mount()'s live.rig). False for a mood he does not have.
 */
export function jacrispyMood(rig: MoodTarget, mood: string, cue?: { dir?: number; amount?: number }): boolean {
  if (!Object.hasOwn(JACRISPY_MOODS, mood)) return false;
  const m = JACRISPY_MOODS[mood as JacrispyMood];
  rig.setAntennas(deg(m.antennas[0]), deg(m.antennas[1]), m.ms ?? 0);
  return rig.play(m.cue, cue);
}
