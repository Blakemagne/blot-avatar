// The page scripts/jacrispy-sheet.mjs runs in a browser: jacrispy on mount()'s own avatars, each cell one of the
// states S01..S34 and S29 (labelled by its id), on a clock of the page's own, so every sheet is the same on every
// run. Bundled by that script; not part of the package.

import {
  ACTIVITIES, ANTENNA_POSES, BODIES, DOT_EXTRAS, JACRISPY_CLIPS, JACRISPY_MOODS, JACRISPY_MOOD_NAMES, avatarParts, bodyOf, deg, jacrispyFace,
  jacrispyMood, jacrispyPaint, mount, Rig, type MountOptions, type Mounted,
} from '../src/index';

// The page's clock: a frame comes only when pump() asks for one, 16 ms after the last. Everything counts as on screen.
let now = 1000;
const due = new Map<number, FrameRequestCallback>();
let ids = 0;
window.requestAnimationFrame = (fn) => { due.set(++ids, fn); return ids; };
window.cancelAnimationFrame = (id) => { due.delete(id); };
class Seen {
  constructor(private readonly told: IntersectionObserverCallback) {}
  observe(el: Element) { queueMicrotask(() => this.told([{ target: el, isIntersecting: true } as unknown as IntersectionObserverEntry], this as unknown as IntersectionObserver)); }
  unobserve() {}
  disconnect() {}
  takeRecords() { return []; }
}
(window as unknown as { IntersectionObserver: unknown }).IntersectionObserver = Seen;
// Reduced motion, as the person's setting would say it: off until S29 turns it on.
const motion = { matches: false, on: [] as (() => void)[], addEventListener(_: string, fn: () => void) { this.on.push(fn); }, removeEventListener() {} };
window.matchMedia = (() => motion) as unknown as typeof window.matchMedia;
const reduce = (on: boolean) => { motion.matches = on; for (const fn of motion.on) fn(); };
function pump(ms: number): void {
  for (let i = 0; i < Math.round(ms / 16); i++) {
    now += 16;
    const fns = [...due.values()];
    due.clear();
    for (const fn of fns) fn(now);
  }
}
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
async function until(ok: () => boolean, ms = 8000): Promise<boolean> {
  const end = performance.now() + ms;
  while (!ok()) { if (performance.now() > end) return false; await wait(20); }
  return true;
}
const coatShown = (host: Element) => { const c = host.querySelector('canvas'); return !!c && c.style.display !== 'none'; };

/** A cell: what to mount, what to do to it, how long to run it, and a note (a refusal) to show in place of it. */
interface Cell { id: string; label: string; o?: Partial<MountOptions>; act?: (m: Mounted) => void; ms?: number; note?: string; page?: string; reduced?: boolean }
interface Row { title: string; cells: Cell[] }

const base = (o: Partial<MountOptions> = {}): MountOptions => ({ shape: 'jacrispy', size: 112, seed: 3, ...o } as MountOptions);
// (A rig at rest stops its frame loop; a new rest pose set on the rig itself wakes it with motion().)
const turn = (yaw: number) => (m: Mounted) => { m.live.rig.rest({ yaw: deg(yaw), pitch: deg(4), roll: 0 }); m.live.motion(); };
const hold = ([l, r]: readonly [number, number]) => (m: Mounted) => { m.live.rig.setAntennas(deg(l), deg(r)); };
/** When a mood's move is furthest from where it started: found on a rig of its own, as the cell's will run. */
function peakOf(mood: string): number {
  const m = JACRISPY_MOODS[mood as keyof typeof JACRISPY_MOODS], clip = JACRISPY_CLIPS[m.cue];
  const probe = { live: { rig: new Rig({ seed: 3, body: bodyOf('jacrispy') }) } };
  jacrispyMood(probe.live.rig, mood);
  let best = 0, most = -1;
  for (let t = 16; t < clip.ms; t += 16) {
    probe.live.rig.step(16);
    const s = probe.live.rig.state, a = s.antennas ?? [0, 0];
    const far = Math.abs(s.pose.yaw) + Math.abs(s.pose.pitch) + Math.abs(s.pose.roll) + 3 * Math.abs(s.lift ?? 0) + 0.3 * (Math.abs(a[0]) + Math.abs(a[1]));
    if (far > most) { most = far; best = t; }
  }
  return best;
}

const SHEETS: Record<string, () => Row[]> = {
  'head-full': () => [
    { title: 'S01 head, idle, rest', cells: [{ id: 'S01', label: 'head idle', ms: 2000 }] },
    { title: 'S02 full body, idle', cells: [{ id: 'S02', label: 'full idle', o: { shape: 'jacrispy-full' }, ms: 2000 }] },
    { title: 'S03 head, 4 turns', cells: [0, -35, -90, 180].map((y) => ({ id: 'S03', label: `yaw ${y}`, o: { rests: true }, act: turn(y), ms: 1200 })) },
    { title: 'S04 full, 4 turns', cells: [0, -35, -90, 180].map((y) => ({ id: 'S04', label: `yaw ${y}`, o: { shape: 'jacrispy-full', rests: true }, act: turn(y), ms: 1200 })) },
  ],
  moods: () => JACRISPY_MOOD_NAMES.map((mood, i) => {
    const id = i < 8 ? `S${String(5 + i).padStart(2, '0')}` : i < 20 ? `S${13 + i - 8}` : 'S24+';
    const m = JACRISPY_MOODS[mood], peak = peakOf(mood);
    return {
      title: `${id} ${mood} (${m.recording})`,
      cells: [
        { id, label: `held ${m.antennas.join(', ')}`, act: (x: Mounted) => { jacrispyMood(x.live.rig, mood); }, ms: JACRISPY_CLIPS[m.cue].ms + (m.ms ?? 0) + 800 },
        { id, label: `peak ${(peak / 1000).toFixed(2)} s`, act: (x: Mounted) => { jacrispyMood(x.live.rig, mood); }, ms: peak },
        { id, label: 'whole, peak', o: { shape: 'jacrispy-full' }, act: (x: Mounted) => { jacrispyMood(x.live.rig, mood); }, ms: peak },
      ],
    };
  }),
  'poses-activities': () => [
    { title: 'S25 ANTENNA_POSES', cells: Object.entries(ANTENNA_POSES).map(([k, v]) => ({ id: 'S25', label: k, o: { idle: false } as Partial<MountOptions>, act: hold(v), ms: 1600 })) },
    { title: 'S26 activities (head)', cells: ACTIVITIES.map((a) => ({ id: 'S26', label: a, o: { activity: a }, ms: 2600 })) },
    { title: 'S26 activities (whole)', cells: ACTIVITIES.map((a) => ({ id: 'S26', label: a, o: { shape: 'jacrispy-full', activity: a }, ms: 2600 })) },
    { title: 'S27 sizes 24, 48, 96, 256', cells: [24, 48, 96, 256].map((size) => ({ id: 'S27', label: `${size} px`, o: { size, rests: true }, ms: 600 })) },
  ],
  'look-paint': () => {
    const dark = jacrispyPaint('#F4F2EC', '#141418')!;
    return [
      { title: 'S28 light page, dark page', cells: [
        { id: 'S28', label: 'light', o: { rests: true }, ms: 600, page: '#FFFFFF' },
        { id: 'S28', label: 'dark (steel antennas)', o: { rests: true, paint: dark.paint }, ms: 600, page: '#141418' },
      ] },
      { title: 'S30 materials (all glossy)', cells: (['flat', 'glossy', 'short-hair', 'long-hair'] as const).map((material) => ({ id: 'S30', label: material, o: { material, rests: true }, ms: 600 })) },
      { title: 'S31 recolours', cells: ['#FFD25A', '#9FD3FF', '#F4A7B9', '#1C1C1C'].map((c) => {
        const p = jacrispyPaint(c);
        return p ? { id: 'S31', label: c, o: { color: p.colour, paint: p.paint, rests: true }, ms: 600 } : { id: 'S31', label: c, note: `${c} refused: his black parts would be lost on it` };
      }) },
      { title: 'S32 headwear on him (refused)', cells: DOT_EXTRAS.map((extra) => {
        try { const { body } = avatarParts('jacrispy', { extra }); return { id: 'S32', label: `${extra}: as he is`, o: { body, rests: true }, ms: 400 }; }
        catch (e) { return { id: 'S32', label: extra, note: (e as Error).message }; }
      }) },
    ];
  },
  faces: () => [
    { title: 'S33 his face on every body and Percy', cells: [...Object.keys(BODIES), 'percy'].map((id) => ({ id: 'S33', label: id, o: { shape: id, body: jacrispyFace(bodyOf(id)), rests: true }, ms: 600 })) },
  ],
  // Each cell is stopped at a quarter of the morph's time (to a 16 ms frame) and labelled with the morph's own k as
  // the rig has it then (eased from the time, so not the quarter), read after the frames are pumped.
  morphs: () => ([['heart', 'jacrispy'], ['jacrispy', 'heart'], ['jacrispy', 'jacrispy-full']] as const).map(([from, to]) => ({
    title: `S34 ${from} to ${to} (each labelled with the morph's k, read from the rig)`,
    cells: [0, 0.25, 0.5, 0.75, 1].map((k) => ({ id: 'S34', label: `k ${k}`, o: { shape: from, idle: false } as Partial<MountOptions>, act: (m: Mounted) => { pump(300); m.update({ shape: to }); }, ms: Math.round((k * 400) / 16) * 16 })),
  })),
  reduced: () => [
    { title: 'S29 reduced motion: no move plays, his held pose shows', cells: [
      { id: 'S29', label: 'calm', reduced: true, ms: 3000 },
      { id: 'S29', label: 'sad, held', reduced: true, act: (m) => { jacrispyMood(m.live.rig, 'sad'); m.play('slump'); }, ms: 3000 },
      { id: 'S29', label: 'lost, held', reduced: true, act: (m) => { jacrispyMood(m.live.rig, 'lost'); }, ms: 3000 },
      { id: 'S29', label: 'head, asleep', reduced: true, o: { activity: 'sleeping' }, ms: 3000 },
      { id: 'S29', label: 'whole, asleep', reduced: true, o: { shape: 'jacrispy-full', activity: 'sleeping' }, ms: 3000 },
      ...Object.entries(ANTENNA_POSES).filter(([name]) => name !== 'rest').map(([name, [l, r]]) => ({
        id: 'S29', label: `${name}, held`, reduced: true, act: (m: Mounted) => { m.live.rig.setAntennas(deg(l), deg(r), 400); }, ms: 3000 } as Cell)),
    ] },
  ],
};

const mounted: Mounted[] = [];
let sheet: HTMLElement;

async function draw(cell: Cell, into: HTMLElement): Promise<Record<string, unknown>> {
  const box = document.createElement('div');
  box.className = 'cell';
  const slot = document.createElement('div'), label = document.createElement('div');
  label.className = 'label'; label.textContent = `${cell.id} ${cell.label}`;
  const size = cell.o?.size ?? 112;
  slot.style.cssText = `width:${size}px;height:${size}px;margin:${Math.round(size * 0.28)}px;position:relative`;
  if (cell.page) { box.style.background = cell.page; box.style.color = cell.page === '#FFFFFF' ? '#555' : '#aaa'; }
  box.append(slot, label);
  into.append(box);
  if (cell.note) {
    slot.className = 'note';
    slot.textContent = cell.note;
    return { id: cell.id, label: cell.label, refused: cell.note };
  }
  if (cell.reduced) reduce(true);
  const m = mount(slot, base(cell.o));
  mounted.push(m);
  // (It is attached once it is seen, which the page's observer says in a microtask: then its frames come.)
  await wait(0);
  cell.act?.(m);
  // (Under reduced motion nothing ticks: what the act told the rig is drawn when it is asked to draw again.)
  if (cell.reduced) m.live.motion();
  if (!cell.reduced) pump(cell.ms ?? 600);
  const coat = await until(() => coatShown(slot), 4000);
  if (!cell.reduced) m.live.rig.pause(true);
  else pump(32);
  const s = m.live.rig.state;
  if (cell.id === 'S34') {
    // (The morph's k as drawn: none left means it has landed, k 1.)
    const k = s.morph ? s.morph.k : 1;
    label.textContent = `${cell.id} k ${k.toFixed(3)}`;
    return { id: cell.id, label: label.textContent, k, coat, yaw: Math.round(s.pose.yaw * 180 / Math.PI) };
  }
  return { id: cell.id, label: cell.label, coat, yaw: Math.round(s.pose.yaw * 180 / Math.PI) };
}

(window as unknown as { sheet: unknown }).sheet = async (name: string, dark: boolean) => {
  sheet = document.getElementById('sheet')!;
  document.body.className = dark ? 'dark' : 'light';
  const cells: Record<string, unknown>[] = [];
  for (const row of SHEETS[name]()) {
    const r = document.createElement('div'), title = document.createElement('div');
    r.className = 'row'; title.className = 'title'; title.textContent = row.title;
    r.append(title);
    sheet.append(r);
    for (const cell of row.cells) cells.push(await draw(cell, r));
  }
  return { name, dark, cells };
};
(window as unknown as { sheets: unknown }).sheets = Object.keys(SHEETS);

/** One picture for the docs: his head or whole body, turned, on its own, at `size` px; or a frame of a sequence. */
(window as unknown as { portrait: unknown }).portrait = async (shape: string, yaw: number, size: number, mood?: string, at?: number) => {
  sheet = document.getElementById('sheet')!;
  sheet.innerHTML = '';
  for (const m of mounted.splice(0)) m.destroy();
  const slot = document.createElement('div');
  slot.style.cssText = `width:${size}px;height:${size}px;margin:${Math.round(size * 0.27)}px;position:relative`;
  sheet.append(slot);
  const m = mount(slot, base({ shape, size, rests: !mood, idle: !!mood, seed: 3 }));
  mounted.push(m);
  await wait(0);
  if (mood) { jacrispyMood(m.live.rig, mood); pump(at ?? 0); }
  else { m.live.rig.rest({ yaw: deg(yaw), pitch: deg(5), roll: deg(yaw === 180 ? 0 : 2) }); m.live.motion(); pump(1400); }
  await until(() => coatShown(slot), 4000);
  m.live.rig.pause(true);
  pump(16);
  return true;
};
