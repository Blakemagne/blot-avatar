// The no-mesh guard: what may be tracked in this repository, given jacrispy is measured from the Reachy Mini's
// design and moves without any of their files. Run over the tracked tree by src/jacrispy-notice.test.mjs, or by
// hand: node scripts/licence-guard.mjs (prints each problem, exits 1 if there is one).
//
// licenceGuard(files, read) takes the tracked paths and a reader of a path's text, and returns the problems:
// - a design or sound file by its extension (mesh, robot description, CAD, audio), or any path naming the robot's
//   repository (reachy_mini);
// - any tracked JSON outside the allow-list (ALLOWED_JSON), whatever it holds;
// - any tracked JSON, allowed or not, that holds a move recording's shape (its keys), or is named after one of the
//   library's recordings (assets/yes1.json, say);
// - a names list (src/jacrispy-recordings.json) that holds anything but names: its `names` must be an array of
//   short name strings, and its other keys short strings saying where the names are from.

/** Extensions of design and sound files: meshes, robot descriptions, CAD and audio. */
export const COVERED = /\.(stl|obj|dae|urdf|xml|mjcf|ply|step|stp|glb|gltf|3mf|ogg|wav|mp3|flac|m4a|part)$/i;
/** Every path naming the robot's repository. */
export const ROBOT_REPO = /reachy_mini/i;
/** The only JSON that may be tracked. */
export const ALLOWED_JSON = [/^package\.json$/, /^package-lock\.json$/, /^(.+\/)?tsconfig[^/]*\.json$/, /^site\/portraits\.json$/, /^golden\//, /^src\/jacrispy-recordings\.json$/];
export const NAMES_LIST = 'src/jacrispy-recordings.json';
/** The keys a move recording carries: a frame's head pose and antennas, and the times they are at. */
const RECORDING_KEY = /^(set_target_data|body_yaw|head_pose|antennas|antenna_positions|head|timestamps?|time|frames|check_collision)$/;
const NAMES_META = new Set(['library', 'revision', 'licence', 'what']);

/** The keys anywhere in a parsed JSON value: every entry of every array and object, however long or deep. */
export function keysOf(value) {
  const into = new Set(), todo = [value];
  while (todo.length) {
    const v = todo.pop();
    if (v === null || typeof v !== 'object') continue;
    if (Array.isArray(v)) { for (const x of v) todo.push(x); continue; }
    for (const [k, x] of Object.entries(v)) { into.add(k); todo.push(x); }
  }
  return into;
}

/** Does this JSON text hold a recording's shape: a recording's frame keys, two of them or the frame list itself? */
export function recordingShaped(text) {
  let keys;
  try { keys = keysOf(JSON.parse(text)); } catch { keys = new Set([...text.matchAll(/"([A-Za-z_]+)"\s*:/g)].map((m) => m[1])); }
  const hits = [...keys].filter((k) => RECORDING_KEY.test(k));
  return keys.has('set_target_data') || keys.has('body_yaw') || hits.length >= 2;
}

/** The problems with a names list's text, or none. */
export function namesListProblems(text) {
  let list;
  try { list = JSON.parse(text); } catch { return ['it is not JSON']; }
  if (!list || typeof list !== 'object' || Array.isArray(list)) return ['it is not an object of names and where they are from'];
  const out = [];
  if (!Array.isArray(list.names) || !list.names.length) out.push('`names` is not a list');
  else {
    const bad = list.names.filter((n) => typeof n !== 'string' || !/^[a-z0-9_-]{1,40}$/.test(n));
    if (bad.length) out.push(`\`names\` holds ${bad.length} that are not names: ${JSON.stringify(bad.slice(0, 3)).slice(0, 120)}`);
    if (new Set(list.names).size !== list.names.length) out.push('`names` repeats a name');
  }
  for (const [k, v] of Object.entries(list)) {
    if (k === 'names') continue;
    if (!NAMES_META.has(k)) out.push(`it has a key \`${k}\` that is not a name or where they are from`);
    else if (typeof v !== 'string' || v.length > 400) out.push(`\`${k}\` is not a short string`);
  }
  return out;
}

/** The problems with the tracked tree: `files` the tracked paths, `read(path)` a path's text. */
export function licenceGuard(files, read) {
  const out = [];
  let names = [];
  try { const n = JSON.parse(read(NAMES_LIST)).names; if (Array.isArray(n)) names = n; } catch { /* checked below if it is tracked */ }
  const recordingNames = new Set(names.filter((n) => typeof n === 'string'));
  for (const f of files) {
    if (COVERED.test(f)) out.push(`${f}: a design or sound file`);
    if (ROBOT_REPO.test(f)) out.push(`${f}: names the robot's repository`);
    const base = f.split('/').pop().replace(/\.[^.]+$/, '');
    if (recordingNames.has(base)) out.push(`${f}: named after a recording in the library`);
    if (!/\.json$/i.test(f)) continue;
    if (!ALLOWED_JSON.some((re) => re.test(f))) out.push(`${f}: JSON outside the allow-list`);
    const text = read(f);
    if (recordingShaped(text)) out.push(`${f}: holds a move recording's shape`);
    if (f === NAMES_LIST) for (const p of namesListProblems(text)) out.push(`${f}: ${p}`);
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { execFileSync } = await import('node:child_process');
  const { readFileSync } = await import('node:fs');
  const files = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n').filter(Boolean);
  const problems = licenceGuard(files, (f) => readFileSync(f, 'utf8'));
  console.log(problems.length ? problems.join('\n') : `licence guard: ${files.length} tracked files, no problem`);
  process.exit(problems.length ? 1 : 0);
}
