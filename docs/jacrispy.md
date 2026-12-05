# jacrispy

jacrispy is Blake's robot character, shaped after the Reachy Mini robot by Pollen Robotics, and a first-class
character of this engine, as Percy is. His head is a white rounded tablet with two framed camera lenses of two sizes,
the bar that holds them with a camera in it, and two spring antennas behind the head. His whole body stands that head
on its platform over a round white body. His lenses are cameras: they never blink, look or change with a face. His
mood is in his antennas and his head.

![jacrispy](characters/jacrispy.png) ![his back](characters/jacrispy-back.png) ![his whole body](characters/jacrispy-full.png)

![turning](characters/jacrispy-turn.webp) ![his moods](characters/jacrispy-moods.webp)

## Use him

```ts
import { mount } from '@blot/avatar/mount';
import { JACRISPY, JACRISPY_FULL, jacrispyMood, jacrispyPaint } from '@blot/avatar/jacrispy';

const jac = mount(host, { shape: 'jacrispy', size: 96 });   // or 'jacrispy-full'
jacrispyMood(jac.live.rig, 'yes');                           // his antennas held, and the nod played
jac.update({ activity: 'thinking' });                        // one antenna up, the other down
```

| what | how |
|---|---|
| entry | `@blot/avatar/jacrispy` (also exported by `@blot/avatar` and `@blot/avatar/engine`; no DOM) |
| by name | `bodyFor('jacrispy')`, `bodyOf('jacrispy')` (his head, `JACRISPY_HEAD`: `JACRISPY` with a back, see below); `'jacrispy-full'` (`JACRISPY_FULL`). Neither is in `BODIES`, as Percy is not. |
| mount, createLive, useLiveAvatar | `shape: 'jacrispy'` alone draws his body in his white (`JACRISPY_COLOUR`), his lenses in smoked glass (`JACRISPY_EYE`), his parts in `JACRISPY_PAINT`, and knows his moves (`JACRISPY_CLIPS`). Any of `body`, `color`, `eyeFill`, `paint` or `clips` you pass wins. `useLiveAvatar` returns `own: { colour, eyeFill }` to fill its paths with. |
| his face on another body | `jacrispyFace(BODIES.heart)`: his lenses, bar, camera and antennas on any body (all of `BODIES`, and Percy) |
| moods | `JACRISPY_MOODS`, `JACRISPY_MOOD_NAMES`, `jacrispyMood(rig, name)` |
| antenna poses | `ANTENNA_POSES` (rest, up, wide, out, droop, left, right, cross), held with `rig.setAntennas(deg(l), deg(r), ms)` |
| a new shell | `jacrispyPaint(colour, page?)`: `{ colour, eyeFill, paint }` or `null` |
| finish | always glossy: `flat`, `glossy`, `short-hair` and `long-hair` are all shown glossy plastic (`materialFor`) |
| hats | none: `avatarParts('jacrispy', { extra })` throws for every headwear, and for glasses and eyes |

## His back

A robot has no lenses on the back of its head, so his first-class bodies show their plain white back when they turn
away. They ask for it with `showsBack: true`, a `Body` field added to the engine and off unless a body sets it: its
eyes and decals are drawn on its front only. A body without it draws as it always has, its face projected on the side
turned to the viewer.

- `bodyFor('jacrispy')` and `bodyOf('jacrispy')` give `JACRISPY_HEAD`, which is `JACRISPY` with `showsBack: true`.
  `mount`, `createLive` and `useLiveAvatar` with `shape: 'jacrispy'` use it, and `JACRISPY_FULL` sets it too.
- The legacy exports `JACRISPY`, `jacrispy()` and `jacrispyFace()` do not set it. They draw byte for byte as the
  previously shipped package drew them, at every yaw, front, side and back (`src/jacrispy-compat.test.mjs` checks
  them against hashes of those renders in `golden/fixed-lens-shipped.json`).
- So `bodyFor('jacrispy')` differs from `JACRISPY` at rear poses only, when he is turned away. At every pose facing
  the viewer the two draw exactly the same paths (tested). Spread `{ ...JACRISPY, showsBack: true }` to give the
  legacy head, or any body of your own, a back.

His head's antennas held out (`out`, `wide`) or hanging down (`droop`, sad, lost, asleep) reach 2.25 body units
from the middle, past the drawing box (1.53 each way). So `JACRISPY_HEAD` also asks for `room: 1.5` (a `Body`
field): `mount()` draws it in an svg and view box half as wide again about the middle (`svgBox(size, room)`), at the
same scale, so no pose is cut. A renderer of your own should do the same. His whole body fits the box as it is, and
the legacy `JACRISPY` has no room and is drawn in the box it always was. On the demo's stage he is drawn smaller,
when the stage is narrow, so that every pose stays inside it.

## Measurements

Measured from the Reachy Mini's published design (Pollen Robotics, https://github.com/pollen-robotics/reachy_mini):
the parts' bounding boxes and the body's radius at each height, read as numbers only. Nothing from the design is in
this repository; the shapes are spheres written by hand to these numbers. His head alone is drawn at 1.96 body units
for its 150 mm (0.01307 a millimetre); the whole robot at 0.0075 a millimetre, so that it fits the picture antennas
and all.

| part | on the robot (mm) | where from | in body units (as drawn) |
|---|---|---|---|
| head width | 150 | head shell, front and back | head: 1.96 (`2 * (0.62 + 0.36)`, 150 mm at 0.01307); full: 1.125 (the same head at 0.0075) |
| head height | 94 (93.5) | head shell | head: 1.20 (`2 * (0.24 + 0.36)`, 92 mm at 0.01307); full: 0.69 |
| head depth | 93 | head shell, front and back | head: 0.96 (`2 * (0.12 + 0.36)`, 73 mm: drawn shallower, as his package drew it, so the face reads); full: 0.55 |
| lens, big (viewer's left) | 41 across (40.4 glass) | big lens | its frame 41 mm across (`rim-left`), its glass 31 (eyes `sizes[0]` 31 / 26.5 = 1.17 of the glass's mean) |
| lens, small (viewer's right) | 32 across | small lens cap | its frame 32 mm across (`rim-right`), its glass 22 (`sizes[1]` 22 / 26.5 = 0.83) |
| lens spacing | 68 between middles | lens holder | eyes `x` = 34 mm a side (head: 0.444) |
| lens frame | 5 wide (drawn a little wider than the robot's) | lens caps | a ring 5 mm wide round each glass (rim decals) |
| bar (glasses holder) | 113 wide, 13 tall | glasses holder | a decal spanning from lens to lens, 0.28 of a lens (36.5 mm) tall: 10.2 mm |
| camera | in the middle of the bar | camera mount | a decal 0.8 as tall as the bar (8.2 mm), in glass |
| antenna | rod about 4 across, spring 10 across from 11 to 43 mm above the head, cap on the tip; 165 long in all | antenna and its holder | rod 5.2 mm across at its foot, 3.8 at its tip; spring 6 mm out from the rod's middle (drawn wider than the robot's, so it reads) along 6% to 30% of what shows; cap 9 mm long. Shown above the head: head 1.0 (77 mm at 0.01307); full 0.9 of that (0.52) |
| body height | 190 (floor to its open top) | body shells, top and bottom | full: 1.425 |
| body width | 144 at the floor, 164 a third of the way up, 152 at 130 mm, 128 at its top | body shells, radius at every 10 mm | full: rings of balls at 10, 60, 130 and 180 mm, 154, 164, 152 and 128 mm across (1.155, 1.23, 1.14 and 0.96) |
| head over body | head's middle 235 above the floor at rest (its bottom just clears the body's top) | the kinematics' head height (177 mm above the body's base frame) and the body shells | drawn 8 mm higher (its middle at 243 mm), so the dark platform shows between |
| platform | dark, inside the body's top | the Stewart platform | `neck`, a dark column 60 across (0.45), moving with the head |
| colours | white shell, black antennas, frames and bar, smoked glass | photographs of the robot and its design | `JACRISPY_COLOUR` `#F4F2EC`, `JACRISPY_PAINT`, `JACRISPY_EYE` `#2E3238` |

His whole body is a head over a stand (`Body.stand`, an addition to the engine): the round body turns with the pose's
yaw only, so his head nods and leans over a body that stays upright, as the robot's head does over its platform. A
turn of the whole robot (the robot's body yaw) reads the same, since the body is round.

## Moods

Each mood holds his antennas (degrees outward, the viewer's left and right; over `ms`, or at once with a spring's
swing) and plays a move written by hand from a recording in Pollen Robotics' Reachy Mini emotions library
(`pollen-robotics/reachy-mini-emotions-library` on Hugging Face, Apache-2.0). The recordings were read every quarter or
half second (head turn, nod and lean, height, antennas) and written as curves; what was measured is in each clip's
comment in `src/engine/bodies/jacrispy-moves.ts`. No recording or sound is in this repository:
`src/jacrispy-recordings.json` holds the library's recording names only, and a test checks every mood names one of
them. The first eight are the moods his friend app sends, unchanged.

| mood | recording | move | antennas held | over | move lasts |
|---|---|---|---|---|---|
| happy | cheerful1 | cheer | 30, 12 | spring | 2.8 s |
| curious | curious1 | glance | 13, -5 | spring | 5.4 s |
| laughing | laughing1 | laugh | 18, 15 | spring | 4.6 s |
| loving | loving1 | bashful | 2, 2 | spring | 5.6 s |
| thoughtful | thoughtful1 | ponder | 15, 10 | spring | 5.9 s |
| surprised | surprised1 | startle | 21, -3 | spring | 2.5 s |
| sad | sad1 | slump | 115, 128 | 2200 ms | 9.0 s |
| calm | serenity1 | breathe | -1, -3 | spring | 4.6 s |
| yes | yes1 | yes (two nods) | 24, 13 | spring | 3.4 s |
| no | no1 | no (a shake) | -31, -36 | 500 ms | 2.7 s |
| shy | shy1 | shy | 29, 33 | 5000 ms | 7.8 s |
| success | success1 | success | 30, 16 | spring | 2.3 s |
| afraid | fear1 | fear | 19, 33 | spring | 3.5 s |
| welcoming | welcoming1 | welcome | 29, 18 | 2000 ms | 3.5 s |
| sleepy | sleep1 | doze | 115, 128 | 1200 ms | 9.0 s |
| proud | proud1 | proud | 9, 3 | spring | 3.8 s |
| understanding | understanding1 | understand | 0, 12 | spring | 4.0 s |
| attentive | attentive1 | attend | 46, 7 | spring | 4.3 s |
| confused | confused1 | puzzle | 10, 7 | spring | 7.9 s |
| relieved | relief1 | relief | -9, -1 | spring | 5.0 s |
| lost | lost1 | lost | 120, 128 | 6000 ms | 8.1 s |

Where a recording holds the antennas further down than they can be seen beside his head (sad, sleepy, lost: 120
to 146 degrees), they are held at 115 to 128, as far as they still show. Relief is held near upright (-9, -1): its
recording's drop (to 128 and 113 degrees) is part of its move, which plays the drop and brings them back up.
His other moves, to play any time: `perk`, `wiggle`, `twitch`.

## What he is doing

Every engine activity draws him (`ACTIVITIES`); the engine has no "listening" activity: `waiting` is the one for
attending to someone, and the `attentive` mood is listening's body language.

| activity | his antennas | his head |
|---|---|---|
| idle | sway slowly against each other (5 degrees each way, every 4 s) | breathes and wanders, as every body does |
| thinking | the one on the side he looks to lifts 22 degrees, the other drops | turns to look aside |
| working | both draw in 9 degrees | reads, sweeping side to side |
| waiting | rock 10 degrees with his sway | rocks and nods now and then |
| speaking | each syllable flicks them out (12 degrees at a full one) | bobs with the voice |
| sleeping | hang down beside the head (110 degrees: the sleep1 recording lets them fall 120 to 145); held lower (a droop, or sad, sleepy or lost), no further than 128 degrees, where they still show beside it | sinks; his lenses stay open, as a camera's do |

Pokes (`spin`, `nod`, `hop`) and every cue play on him; a blink changes nothing on his lenses.

## Paint, finish and hats

`jacrispyPaint(colour, page = '#FFFFFF')` gives him a new shell. His frames, bar and platform stay black and his glass
smoked; a shell they would be lost on (contrast under 3 with black, `JACRISPY_LEAST`) is refused (`null`), as an
unreadable Percy is. His antennas stand against the page, not the shell: black on a light page, steel grey
(`JACRISPY_STEEL`) on a dark one. He is plastic: every finish is shown glossy. No hat fits between or over his
antennas, so each one is refused by name, before any renderer is set up; so are glasses and eyes (his lenses are his
eyes).

## Licence

This repository is MIT. jacrispy's proportions are measured from the Reachy Mini's published design by Pollen Robotics
(https://github.com/pollen-robotics/reachy_mini): its software is Apache-2.0 and its hardware design files (URDF, MJCF
and STL meshes) are CC BY-NC-SA 4.0; none of those files, and no geometry from them, is in this repository. His moves
are measured from Pollen Robotics' Reachy Mini emotions library (Apache-2.0); no recording from it is in this
repository. Reachy and Reachy Mini are trademarks of Pollen Robotics. No Pollen Robotics logo or wordmark is used,
and this project is not affiliated with or endorsed by Pollen Robotics. See [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).

## Pictures

The pictures above are drawn by the engine itself, through `mount()` in headless Chromium:
`node scripts/jacrispy-sheet.mjs <dir>` renders the contact sheets of every state, and `--docs` writes these images.
