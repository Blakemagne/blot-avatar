// @blot/avatar/engine: the avatar with no DOM. Bodies, faces, the rig and its moves, and drawing a frame as SVG path
// strings. It loads no DOM module and runs the same in node, a worker or a browser (core.test.mjs proves both).
// The live avatar, mount(), the React hook and the dot models' wardrobe (WebGL) are in '@blot/avatar'.
// shortcut: type-checking it still needs lib DOM (the dot renderer registry's type names WebGL, and dot data uses
// atob); split that type out if a consumer must compile it without DOM.

export * from './engine/index';
export { ACTIVITIES, POKES, type Activity, type PokeKind } from './engine/rig';
export { FACE_NAMES, ACTIVITY_FACES, MANNERS, PLAIN, mannerFor, type Manner } from './engine/faces';
export { FORMS, type FigureShape, type Form } from './engine/figures';
export { SAME_BODY, bodyId } from './engine/bodies/index';
export { portraitFor } from './engine/bodies/portraits';
export { CLIPS, CUES, PERSONALITY, PICKUP_MS, advance, checkClips, start, type Channels, type Clip, type Cue, type Lane, type Personality, type Playing, type View } from './engine/clips';
export { FX_KINDS, type Fx, type FxKind, type FxPart, type FxRole } from './engine/fx';
export { smooth, track } from './engine/ease';
export { OVERDRAW, PORTRAIT_FROM, bodyOf, stillState, svgBox, type Shape } from './still';
export { DOT_PICKER_SHAPES, DOT_SHAPES } from './dot-shapes';
export { BOT_COLOURS, DOT_COLOURS, DOT_EXTRA_COLOURS } from './palette';
export { GALLERY, galleryAvatar, galleryColour, type GalleryAvatar } from './gallery';
export { PERCY, PERCY_COLOUR, PERCY_MATERIAL, percyPortrait } from './percy';
export * from './jacrispy';
