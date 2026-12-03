// @blot/avatar/percy: Percy, the glossy pale-lavender blot with wire frames and a low ponytail (also called Perseus).
//
//   import { mount } from '@blot/avatar';
//   import { PERCY_COLOUR, PERCY_MATERIAL } from '@blot/avatar/percy';
//   mount(host, { shape: 'percy', color: PERCY_COLOUR, material: PERCY_MATERIAL, size: 96 });
//
// He is also in BODIES as 'percy'. His hats come from avatarParts('percy', { extra }) in '@blot/avatar'.

export { percy as PERCY, percyPortrait } from './engine/bodies/percy';
/** His own colour. */
export const PERCY_COLOUR = '#DBD8EB';
/** His own finish: glossy (a flat request is shown glossy; any fur is shown as short hair). */
export const PERCY_MATERIAL = 'glossy' as const;
