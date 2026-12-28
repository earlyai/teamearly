// The shared path of an outcomes folder: the part below the drive, which is the same for the whole team and is kept in
// Early. Early checks the same rules in the same order and refuses; it never corrects. Nothing here reads the disk.
import path from 'node:path';
import { requireThat } from './store.mjs';

const MOST = 1000;
const names = value => value.split('/');
/** Each rule: its code, and whether it refuses this path. The first that does gives the code. */
const RULES = [
  ['path_required', value => typeof value !== 'string' || !value],
  ['path_too_long', value => value.length > MOST],
  ['path_invisible_character', value => /[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(value)],
  ['path_not_nfc', value => value.normalize('NFC') !== value],
  ['path_link', value => /^[a-z][a-z\d+.-]*:\/\//i.test(value)],
  ['path_drive_letter', value => /^[a-z]:/i.test(value)],
  ['path_backslash', value => value.includes('\\')],
  ['path_absolute', value => value.startsWith('/')],
  ['path_home', value => value.startsWith('~')],
  ['path_empty_name', value => names(value).some(name => !name.trim())],
  ['path_dot_name', value => names(value).some(name => /^[.\s]+$/.test(name))],
  ['path_email', value => names(value).some(name => /[^\s@]+@[^\s@]+\.[^\s@]+/.test(name))]
];

/** The code of the rule that refuses this shared path, or null. */
export const sharedPathProblem = value => RULES.find(([, refuses]) => refuses(value))?.[0] ?? null;

/** The way from `root` down to `folder`, '' for `root` itself, or undefined when it is not inside. macOS may give one name in two Unicode forms. */
export function below(folder, root, flavor = path) {
  const way = flavor.relative(root.normalize('NFC'), folder.normalize('NFC'));
  return way === '..' || way.startsWith('..' + flavor.sep) || flavor.isAbsolute(way) ? undefined : way;
}

/**
 * Splits a folder on this computer where its drive starts: {path}, the shared part, or {problem}, a rule's code or
 * 'outside_drive'. `flavor` is path.win32 or path.posix. A `\` inside a name on macOS is kept, and so refused.
 */
export function splitFolder(folder, driveRoot, flavor = path) {
  const way = below(folder, driveRoot, flavor);
  if (way === undefined) return { problem: 'outside_drive' };
  const shared = way.split(flavor.sep).join('/'), problem = sharedPathProblem(shared);
  return problem ? { problem } : { path: shared };
}

/** Where a shared path is in this computer's drive. Its names are used as they are: nothing in them is expanded. */
export function joinShared(driveRoot, sharedPath, flavor = path) {
  const problem = sharedPathProblem(sharedPath);
  requireThat(!problem, 'This shared path can\'t be used (' + problem + ')');
  const folder = flavor.join(driveRoot, ...names(sharedPath));
  requireThat(below(folder, driveRoot, flavor), 'This shared path leaves its drive');
  return folder;
}
