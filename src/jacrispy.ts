// @blot/avatar/jacrispy: jacrispy, Blake's robot character, shaped after the Reachy Mini robot by Pollen Robotics.
//
//   import { mount } from '@blot/avatar';
//   const jac = mount(host, { shape: 'jacrispy', size: 96 });   // his body, colour, glass and moves, as given here
//   jacrispyMood(jac.live.rig, 'happy');                          // a mood: his antennas held, and its move played
//
// bodyFor('jacrispy') and bodyOf('jacrispy') return his head (JACRISPY_HEAD: JACRISPY with a back, so turned
// away he shows his white back); 'jacrispy-full' returns the whole robot, head on body (JACRISPY_FULL), with a back
// too. JACRISPY, jacrispy() and jacrispyFace() are his own package's, and draw as it did at every pose. Neither
// registry body is in BODIES, which holds the dot-shape bodies. jacrispyFace() puts his face on any other body. He wears no hats (avatarParts('jacrispy', { extra }) refuses each), and every finish is
// shown glossy (he is plastic).
//
// Credit: his proportions are measured from the Reachy Mini's published design (Pollen Robotics,
// https://github.com/pollen-robotics/reachy_mini; software Apache-2.0, hardware design files CC BY-NC-SA 4.0), and
// his moves from Pollen Robotics' Reachy Mini emotions library (Apache-2.0). No geometry, mesh, image, recording or
// other file from either is included: the shapes are spheres and the moves curves, written by hand to the measured
// numbers. Not affiliated with or endorsed by Pollen Robotics. Reachy and Reachy Mini are trademarks of Pollen Robotics. See
// THIRD_PARTY_NOTICES.md and docs/jacrispy.md.

export {
  ANTENNA_POSES, JACRISPY, JACRISPY_COLOUR, JACRISPY_EYE, JACRISPY_FULL, JACRISPY_HEAD, JACRISPY_LEAST, JACRISPY_MATERIAL, JACRISPY_PAINT, JACRISPY_PORTRAIT,
  JACRISPY_STEEL, jacrispy, jacrispyFace, jacrispyFull, jacrispyPaint, jacrispyRefuses, isJacrispy, type FaceOptions,
} from './engine/bodies/jacrispy';
export {
  JACRISPY_CLIPS, JACRISPY_MOODS, JACRISPY_MOOD_NAMES, jacrispyMood, type JacrispyMood, type JacrispyMoodSpec, type MoodTarget,
} from './engine/bodies/jacrispy-moves';
