# Consuming @blot/avatar

How an app takes the engine as a package. The package is `"private": true` (it is not on npm): install it from
GitHub, pinned to a commit, or from a tarball made with `npm pack`.

```
npm install github:Blakemagne/blot-avatar#<commit>
npm install ./blot-avatar-0.1.0.tgz
```

App code written against an older vendored copy of the engine maps its imports onto the entries below; everything
it used is still exported.

## Compiling it

The package is TypeScript source with no build step, so the app's bundler or runner compiles it: Vite, esbuild,
or `tsx` in node. The app's `tsconfig` needs:

- `moduleResolution: "bundler"` (the entries point at `.ts` files);
- `lib` ES2022 or later **with `DOM`**, even for code that only uses `./engine` (see below);
- `skipLibCheck` does not help: these are `.ts` files, not declarations.

Checked with TypeScript 5.9 and 7.0, React 18.3 and 19.2, Vite 5 and Node 22 or later.

**Peer dependencies.** React (`^18.3.1 || ^19.0.0`) is an optional peer, needed only for `@blot/avatar/react`.
There are no other dependencies.

## Entries

| import | what it is | DOM |
|---|---|---|
| `@blot/avatar` | everything: the engine, `createLive`, `mount`, the ticker, the dot models and their wardrobe (`avatarParts`, `dotAvatar`), the coat (WebGL), ultracode | yes |
| `@blot/avatar/engine` | the engine alone: bodies, faces, `Rig`, the clips, `drawAvatar` to SVG path strings, `stillState`, `svgBox`, the gallery, palettes, Percy, jacrispy | none at run time |
| `@blot/avatar/react` | `useLiveAvatar`, the hook | yes |
| `@blot/avatar/mount` | `mount(host, options)`: a live avatar on any page | yes |
| `@blot/avatar/moves` | writing a move in plain words (`cue`, `head`, `eyes`, `wave`, …) | none |
| `@blot/avatar/percy` | `PERCY` (his body), `PERCY_COLOUR`, `PERCY_MATERIAL`, `percyPortrait` | none |
| `@blot/avatar/jacrispy` | `JACRISPY` (his head), `JACRISPY_FULL` (head on body), `jacrispyFace`, `JACRISPY_MOODS`, `JACRISPY_CLIPS`, `jacrispyMood`, `jacrispyPaint`, `ANTENNA_POSES` and his colours ([docs/jacrispy.md](jacrispy.md)) | none |
| `@blot/avatar/bodies` | `BODIES`, `bodyFor`, `SAME_BODY`, `bodyId` | none |

**The `./engine` contract.** It loads no module that touches the DOM, WebGL or `requestAnimationFrame`, so it
runs in node or a worker. The repo's `src/core.test.mjs` holds it to that: it bundles the entry with esbuild,
checks the module graph, then draws Percy and jacrispy and runs a rig in node. Type-checking it still needs `lib: ["DOM"]`,
because a type in the dot renderer registry names WebGL and the dot data decodes with `atob`.

**Body libraries.** A body published as its own package imports only the root entry: `deg`, `surfaceAt`,
`track` and the types `Antennas`, `Body`, `Channels`, `Clip`, `Decal`, `Piece` and `Sphere`. jacrispy began as
one and is now in the package (`@blot/avatar/jacrispy`, every name it had kept); a body can carry its own
`colour`, `eyeFill` and `clips`, and a `stand` it turns on, as his do.

## On a page

```ts
import { mount } from '@blot/avatar/mount';
import { PERCY_COLOUR, PERCY_MATERIAL } from '@blot/avatar/percy';

const percy = mount(document.getElementById('percy')!, {
  shape: 'percy', color: PERCY_COLOUR, material: PERCY_MATERIAL, size: 96, pokeable: true, label: 'Percy',
});
percy.play('bounce');
// later: percy.update({ activity: 'thinking' }); percy.destroy();
```

Hats come from the root entry: `avatarParts('percy', { extra: 'Fedora' })`, and also `Beret`, `Beanie`, `Hat`,
`Crown`, `Headphones` and `Bow tie`. Drawn flat, the SVG drawing carries the hat; mounted glossy, the coat renders it.

jacrispy needs only his shape: his body, white shell, smoked glass and moves come with him (anything you pass wins).

```ts
import { mount } from '@blot/avatar/mount';
import { jacrispyMood, jacrispyPaint } from '@blot/avatar/jacrispy';

const jac = mount(document.getElementById('jac')!, { shape: 'jacrispy', size: 96, pokeable: true, label: 'jacrispy' });
jacrispyMood(jac.live.rig, 'curious');                 // antennas held, and the move measured from curious1
const yellow = jacrispyPaint('#FFD25A', '#141418');    // a new shell; steel antennas for a dark page (null if unreadable)
if (yellow) jac.update({ color: yellow.colour, paint: yellow.paint });
// 'jacrispy-full' is his whole body. He wears no hats: avatarParts('jacrispy', { extra }) throws.
```

## In React

```tsx
import { useLiveAvatar } from '@blot/avatar/react';
import { svgBox } from '@blot/avatar/engine';

const size = 96, box = svgBox(size);

export function Avatar() {
  const a = useLiveAvatar({ shape: 'heart', size });
  return (
    <span ref={a.host} style={{ position: 'relative', display: 'inline-block', width: size, height: size }}>
      <svg width={box.width} height={box.height} viewBox={box.viewBox}
           style={{ position: 'absolute', left: box.left, top: box.top }}>
        <g ref={a.layers[0]} />
        <path ref={a.paths[0]} d={a.first.body} fill="tomato" />
        <g ref={a.layers[1]} />
        <path ref={a.paths[1]} d={a.first.eyes[0]} />
        <path ref={a.paths[2]} d={a.first.eyes[1]} />
      </svg>
    </span>
  );
}
```

A move written in plain words plays through either: `clips: { waggle }` in the options, then `play('waggle')`,
where `const waggle = cue(900, [head.lean(toward, 7).along(wave(1.5).dwindling())])` from `@blot/avatar/moves`.

## SVG in node

`drawAvatar` returns path strings, so a still SVG needs no DOM:

```ts
import { drawAvatar, stillState, type Drawing } from '@blot/avatar/engine';
import { PERCY, PERCY_COLOUR } from '@blot/avatar/percy';

const size = 256, d: Drawing = drawAvatar(PERCY, PERCY_COLOUR, stillState('percy', size), size);
const path = (p: string, fill: string) => `<path d="${p}" fill="${fill}"/>`;
const layers = d.layers ?? [];
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${d.viewBox}">`
  + layers.filter(l => !l.front).map(l => path(l.d, l.fill)).join('')
  + path(d.body, d.fill)
  + layers.filter(l => l.front && !l.overEyes).map(l => path(l.d, l.fill)).join('')
  + d.eyes.map(e => path(e, d.eyeFill)).join('')
  + layers.filter(l => l.overEyes).map(l => path(l.d, l.fill)).join('')
  + '</svg>';
```

## What the package holds

The TypeScript source under `src/` without its tests, the README and the licence files. It is about 18.6 MB packed:
almost all of that is the dot models' baked data. A bundle carries only what it imports: a React page with the
hook, `mount` and Percy comes to about 540 kB (about 200 kB gzipped).

## Desktop apps

A desktop app that renders in a webview (Electron or Tauri) takes the entries as a browser app does. A main or
worker process that only draws (for example SVG for a tray icon) should take `@blot/avatar/engine`.
