# Third-party notices

This package is MIT-licensed (see `LICENSE`). It has no runtime dependency. Its development tools (TypeScript, tsx, esbuild, React and its types) are covered by their own licences, included in their packages.

## bot-hq

This package was written for blot, which began as a fork of bot-hq by Nick Vasilescu (MIT). That copyright notice is kept in `LICENSE`, as the MIT license requires.

Before this engine, blot drew each avatar as one flat SVG silhouette with two eye holes, from the bot-hq design export. The engine replaced them on 14 November 2026 and none of that artwork is in this package. The bodies were sized to the bounding boxes of those silhouettes, so that each shape kept its proportions: the measured boxes are the numbers in `src/engine/bodies/flat.mjs`, which the tests hold each of those bodies to. The pentagon came later and was drawn here as a regular pentagon: it has no flat original and no entry there. Artwork that originated in third-party apps remains the property of its owners; the MIT license does not grant rights to it. Inclusion does not imply affiliation or endorsement.

## open-bot-avatar

Avatar definitions (one SVG path in a 0 0 100 100 box and where the eyes sit), their rules, and the editor's way of making one (describe it, have a model write it, paste it in) come from open-bot-avatar by Dominik Scholz (https://github.com/DominikScholz/open-bot-avatar), MIT licensed:

> MIT License
>
> Copyright (c) 2026 Dominik Scholz
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

What is taken from it: the path parser and flattener (`src/engine/outline/path.ts`), the definition format and its validation rules (`src/engine/outline/definition.ts`), the 23 starter and gallery avatars (`src/gallery.ts`, their colours mapped onto blot's), the design prompt the studio copies (`site/prompt.md`, rewritten for this engine), and the studio's layout and flow on the demo page (`site/main.ts`, `site/studio.ts`: the stage with Export and Copy, the Bot tab, and making a new one by describing it and bringing back the reply, agent-app links, reading a model's reply, share links), written again without React. The volume is not taken: this engine makes a body of spheres from the outline (`src/engine/outline/inflate.ts`), where open-bot-avatar stacks cross-sections. The fluffy coat is a port of its fluffy renderer (`packages/core/src/dom/fluffy/`, as of its commit ef1ecfc): the hair roots and their level of detail (`src/engine/coat.ts`), the dye (`src/engine/dye.ts`), the shaders and the renderer (`src/coat/shaders.ts`, `src/coat/renderer.ts`) and the eye mask's distance sweep (`src/coat/mask.ts`), changed for this engine's camera, units and eyes; and the idea of the studio's Flat and Fluffy switch, carried in a link as `?material=` (`site/main.ts`, `site/studio.ts`), written again here.

## Reachy Mini (Pollen Robotics)

The `jacrispy` character (`src/engine/bodies/jacrispy.ts`, entry `src/jacrispy.ts`, `@blot/avatar/jacrispy`) is Blake's robot character, shaped after the Reachy Mini robot by Pollen Robotics. Its proportions (the head's width, height and depth, the sizes of the two lenses and their rims, the bar between them and its camera, where the antennas sit and the length of their springs, the round body's height and its width at each height, how high the head stands over it, and the colours of those parts) were measured from the Reachy Mini's published design (https://github.com/pollen-robotics/reachy_mini). No geometry, mesh, image or other file from that design is included in this package: the head and the body are spheres written by hand to the measured numbers, and the measurements are listed in `docs/jacrispy.md`. Pollen Robotics publishes the Reachy Mini's software under the Apache License 2.0 (Apache-2.0) and its hardware design files (including its URDF, MJCF and STL meshes) under CC BY-NC-SA 4.0; those files are not redistributed here. Reachy and Reachy Mini are trademarks of Pollen Robotics. No Pollen Robotics logo or wordmark is used. This package is not affiliated with or endorsed by Pollen Robotics.

The timing and size of jacrispy's mood moves (`JACRISPY_CLIPS`, see `JACRISPY_MOODS`) were measured from recordings in Pollen Robotics' Reachy Mini emotions library (`pollen-robotics/reachy-mini-emotions-library` on Hugging Face, Apache-2.0): how far and how fast the head turns, tilts and bobs and the antennas swing in each. The moves are written by hand as curves; no recording, sound or other file from that library is included in this package. `src/jacrispy-recordings.json` lists the library's recording names only, so each mood can name the one it was measured from. Because no Apache-2.0 file is redistributed, the Apache-2.0 licence text is not included.

Pollen Robotics' Reachy Mini sticker generator and jacrispy's own app icon were looked at for the look of the face only. Nothing from either is in this package.
