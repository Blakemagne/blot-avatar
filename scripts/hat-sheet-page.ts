import { avatarParts, mount, type Material } from '../src/index';
import type { Mounted } from '../src/mount';
import type { Shape } from '../src/still';

export interface Pose {
  wearer: string; colour: string; material: Material; background: string; extra: string;
  yaw: number; pitch: number; size: number; extraColour?: string; turn?: string;
}
let bot: Mounted | undefined;
const frame = () => new Promise<void>(resolve => requestAnimationFrame(() => resolve()));

/**
 * One wearer in one extra, held at one turn by the public mount, for the page to be photographed. Throws when a
 * finish that paints a coat never shows its canvas: the cell would be the flat SVG fallback, labelled as that finish.
 */
export async function hold(spec: Pose): Promise<void> {
  bot?.destroy();
  const host = document.querySelector<HTMLElement>('main')!;
  document.body.style.background = spec.background;
  host.style.width = host.style.height = spec.size + 'px';
  const { body } = avatarParts(spec.wearer as Shape, { extra: spec.extra, ...(spec.extraColour && { extraColour: spec.extraColour }) });
  bot = mount(host, { shape: spec.wearer as Shape, body, color: spec.colour, material: spec.material, size: spec.size, follow: false, seed: 1 });
  const rig = bot.live.rig;
  rig.step = () => true;
  const deadline = performance.now() + 15000;
  do {
    Object.assign(rig.state.pose, { yaw: spec.yaw, pitch: spec.pitch, roll: 0 });
    bot.live.motion();
    await frame();
  } while (!host.querySelector('canvas')?.getClientRects().length && performance.now() < deadline);
  if (spec.material !== 'flat' && !host.querySelector('canvas')?.getClientRects().length) {
    throw new Error(`no visible ${spec.material} canvas after 15 s: ${spec.wearer}, ${spec.extra}, ${spec.turn ?? `yaw ${spec.yaw}`}`);
  }
  for (let i = 0; i < 4; i++) {
    Object.assign(rig.state.pose, { yaw: spec.yaw, pitch: spec.pitch, roll: 0 });
    bot.live.motion();
    await frame();
  }
}
