// Data for a command that runs outside the host's sandbox, such as Codex's. The host shows the whole command when it asks for
// permission, so data in that command would show Early's token, and the host could not remember the answer. So the data is
// handed over first, by a command that stays inside the sandbox, and the command that is asked about only names it: --from <id>.
// It holds a token, so it waits in a file that only this user can read, is deleted as it is read, and lasts ten minutes.
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const LASTS = 10 * 60 * 1000;
const NAME = /^[0-9a-f]{32}$/;
/** Added to the name of one that is being taken. */
const TAKEN = '.taken';
const failure = (code, message) => Object.assign(new Error(message), { code });
/** The temporary folder is one place that both sides of the sandbox can use. */
const folder = () => path.join(os.tmpdir(), 'teamearly-' + (process.getuid?.() ?? 'user'));

/** Only a real folder of this user that nobody else can open is used: on some computers everyone shares the temporary folder. */
function checked(at) {
  const info = fs.lstatSync(at);
  const own = process.getuid === undefined || (info.uid === process.getuid() && (info.mode & 0o077) === 0);
  if (!info.isDirectory() || !own) throw failure('HAND_OVER_BLOCKED', 'The temporary folder for TeamEarly is not private, so nothing was handed over');
  return at;
}

function read(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return undefined; }
}
const lasts = kept => kept?.until > Date.now() && kept.until <= Date.now() + LASTS;

function removeEnded(at) {
  for (const name of fs.readdirSync(at)) {
    const file = path.join(at, name);
    // One that can't be read may be written right now by another conversation, so its own time decides.
    if (NAME.test(name.replace(TAKEN, '')) && !lasts(read(file) ?? { until: fs.statSync(file, { throwIfNoEntry: false })?.mtimeMs + LASTS })) fs.rmSync(file, { force: true });
  }
}

function put(id, kept) {
  const at = folder();
  fs.mkdirSync(at, { recursive: true, mode: 0o700 });
  fs.writeFileSync(path.join(checked(at), id), JSON.stringify(kept), { mode: 0o600, flag: 'wx' });
}

/** Keeps the JSON text of one command and returns the ID to run it with. */
export function handOver(data) {
  const id = randomBytes(16).toString('hex');
  try {
    put(id, { data, until: Date.now() + LASTS });
  } catch (error) {
    if (error.code === 'HAND_OVER_BLOCKED') throw error;
    // A code of its own: the answer to WRITE_BLOCKED is to ask for permission, which would show this data.
    throw failure('HAND_OVER_BLOCKED', 'The temporary folder can\'t be written here, so nothing was handed over (' + error.code + ')');
  }
  try { removeEnded(folder()); } catch { /* This one is kept; the next one tries again. */ }
  return id;
}

/** Takes what was handed over: {data, putBack()}. `putBack` is for a command that stopped before it did anything. */
export function takeHandedOver(id) {
  const gone = () => failure('HAND_OVER_GONE', 'What was handed over is used or has ended. Hand it over again');
  if (!NAME.test(id)) throw gone();
  const at = folder(), file = path.join(at, id), taken = file + TAKEN;
  // Only one run can move it, so two with the same ID never both get it.
  try { checked(at); fs.renameSync(file, taken); }
  catch (error) { throw error.code === 'ENOENT' ? gone() : error; }
  const kept = read(taken);
  fs.rmSync(taken, { force: true });
  if (!lasts(kept) || typeof kept.data !== 'string') throw gone();
  return { data: kept.data, putBack() { try { put(id, kept); return true; } catch { return false; } } };
}
