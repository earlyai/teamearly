// A company held in memory instead of in a folder. It has the path of a folder, so every operation reads and
// changes it through the same calls: store.mjs, and `disk` below where a module makes a file call of its own.
//
// Early holds the only real copy, so what is here is only what was loaded for this command. A record that was not
// loaded is never said to be missing: reading it stops with an error. Many operations go on without a record they
// can't read, so the error is also kept, and requireLoaded stops the command before it answers or saves.
import fs from 'node:fs';
import path from 'node:path';

/** The company in memory: its files by path, and what is directly in each of its folders. */
let held;

/**
 * Starts an empty company at `root`. Until sealMemory says what was loaded, all of it may be read and changed. The
 * path is also what this computer's settings know the company by, so it has to be the same every time.
 */
export function holdInMemory(root) {
  held = { root, files: new Map(), folders: new Map([[root, new Map()]]), loaded: undefined, saving: false, refused: [], since: Date.now() };
}
export function letGo() { held = undefined; }
/** Whether this path is in the company held in memory. */
export const inMemory = file => held !== undefined && typeof file === 'string' && (file === held.root || file.startsWith(held.root + path.sep));

/**
 * Says what was loaded; from now on, only that can be read. `tasks`, `outputs` and `departmentBriefs` are 'all' or a Set of the
 * IDs that were asked for, also of those Early does not have: these really don't exist. `companyBrief` and `meetingSettings`
 * are true or false. The team is always loaded. `unavailable` lists what Early has and this plugin could not bring in:
 * [{kind, id, reason}].
 */
export function sealMemory({ unavailable = [], ...loaded }) {
  for (const { kind, id } of unavailable) if (kind === 'task') addFolder(path.join(held.root, 'work', id));
  held.loaded = { ...loaded, unavailable: new Map(unavailable.map(({ kind, id, reason }) => [kind + ' ' + (id ?? ''), reason])) };
}

/** Stops with the first record that this command asked for and that was not loaded, also when it went on without it. */
export function requireLoaded() {
  if (held?.refused.length) throw held.refused[0];
}

/** Runs `callback`, which may change the company: it puts in place what Early has saved. */
export function keepInMemory(callback) {
  if (!held) return callback();
  held.saving = true;
  try { return callback(); } finally { held.saving = false; }
}

// ---- What was loaded ----

/** Made from the records, and made again whenever they are needed. */
const isMade = ([top, second]) => top === 'dashboard' || top === 'Outcomes' || (top === 'organization' && second === 'teams');
/** Where a department keeps its files; it comes with the team. */
const PLACES = new Set(['storage.json', 'outcome-storage.json']);
/** In the company's own folder on the computer, or not kept at all yet; a company opened from Early has none of these. */
const ON_COMPUTER = [['meetings', 'records.json'], ['meetings', 'action-index'], ['meetings', 'action-index.json'], ['knowledge', 'branded-assets']];
const startsWith = (parts, start) => start.every((part, index) => parts[index] === part);

const TEXTS = { task: 'Task ', output: 'Outcome ', 'department-brief': 'The knowledge of department ', 'company-brief': 'The company knowledge', 'meeting-settings': 'The meeting settings' };
const NOT_LOADED = ' not loaded from Early, so this was stopped. Nothing was changed';

/** Why this can't be read, or undefined when it can. `listing` is for what is in a folder; `wanted` is the only ID there it is for. */
function whyNot(parts, listing, wanted) {
  const { loaded } = held, [top, second, third, fourth] = parts;
  const one = (kind, id = '') => {
    const reason = loaded.unavailable.get(kind + ' ' + id), of = { task: loaded.tasks, output: loaded.outputs, 'department-brief': loaded.departmentBriefs }[kind];
    if (reason !== undefined) return TEXTS[kind] + id + ' could not be read from Early: ' + reason;
    const has = of === undefined ? loaded[kind === 'company-brief' ? 'companyBrief' : 'meetingSettings'] : of === 'all' || of.has(id);
    return has ? undefined : TEXTS[kind] + id + (kind === 'meeting-settings' ? ' were' : ' was') + NOT_LOADED;
  };
  if (top === undefined) {
    const all = loaded.tasks === 'all' && loaded.outputs === 'all' && loaded.departmentBriefs === 'all' && loaded.companyBrief && loaded.meetingSettings;
    return !listing || all ? undefined : 'Not everything of the company was loaded from Early, so this was stopped. Nothing was changed';
  }
  if (isMade(parts) || top === 'company.json' || top === 'organization') return undefined;
  if (ON_COMPUTER.some(start => startsWith(parts, start))) return undefined;
  if (top === 'work') return second !== undefined ? one('task', second) : !listing || loaded.tasks === 'all' ? undefined : 'Not all tasks were' + NOT_LOADED;
  if (top === 'outputs') {
    if (fourth !== undefined) return one('output', fourth);
    if (!listing) return undefined;
    if (wanted !== undefined) return one('output', wanted);
    if (loaded.outputs !== 'all') return 'Not all outcomes were' + NOT_LOADED;
    // Its folder is not known, so it can't be listed as a task is.
    const missing = [...loaded.unavailable.keys()].find(id => id.startsWith('output '));
    return missing && one('output', missing.slice('output '.length));
  }
  if (top === 'knowledge') {
    if (second === undefined) return listing ? one('company-brief') : undefined;
    if (second !== 'teams') return one('company-brief');
    return third === undefined || (fourth === undefined && !listing) || PLACES.has(fourth) ? undefined : one('department-brief', third);
  }
  if (top === 'meetings') return second === undefined && !listing ? undefined : one('meeting-settings');
  return '"' + parts.join('/') + '" is not kept in Early, so this was stopped. Nothing was changed';
}

const partsOf = file => file === held.root ? [] : file.slice(held.root.length + 1).split(path.sep);

function check(file, listing = false, wanted = undefined) {
  if (!held.loaded || held.saving) return;
  const why = whyNot(partsOf(file), listing, wanted);
  if (why === undefined) return;
  const error = Object.assign(new Error(why), { notLoaded: true });
  held.refused.push(error);
  throw error;
}

function checkChange(file) {
  if (!held.loaded || held.saving || isMade(partsOf(file))) return;
  const error = new Error('"' + partsOf(file).join('/') + '" can only be changed by a command whose change is kept in Early, so this was stopped. Nothing was changed');
  held.refused.push(error);
  throw error;
}

// ---- Files and folders ----

const entry = (name, kind) => ({ name, isFile: () => kind === 'file', isDirectory: () => kind === 'folder', isSymbolicLink: () => false });
const missing = (call, file) => Object.assign(new Error('ENOENT: no such file or directory, ' + call + ' \'' + file + '\''), { code: 'ENOENT', syscall: call, path: file });

function addFolder(folder) {
  if (held.folders.has(folder)) return;
  addFolder(path.dirname(folder));
  held.folders.set(folder, new Map());
  held.folders.get(path.dirname(folder)).set(path.basename(folder), 'folder');
}

/** What is at this path, as fs.lstatSync tells it, or undefined when there is nothing. */
export function statInMemory(file) {
  check(file);
  const saved = held.files.get(file), kind = saved ? 'file' : held.folders.has(file) ? 'folder' : undefined;
  return kind && { ...entry(path.basename(file), kind), size: saved?.bytes.length ?? 0, mtimeMs: saved?.at ?? held.since };
}
export function readInMemory(file, encoding) {
  check(file);
  const saved = held.files.get(file);
  if (!saved) throw missing('open', file);
  return encoding ? saved.bytes.toString(encoding) : Buffer.from(saved.bytes);
}
/** What is directly in this folder, as fs.readdirSync lists it; none when it is not there. `wanted` is the one ID it is for. */
export function listInMemory(folder, wanted) {
  check(folder, true, wanted);
  return [...held.folders.get(folder) ?? []].map(([name, kind]) => entry(name, kind));
}
export function writeInMemory(file, content) {
  checkChange(file);
  addFolder(path.dirname(file));
  held.files.set(file, { bytes: Buffer.from(content), at: Date.now() });
  held.folders.get(path.dirname(file)).set(path.basename(file), 'file');
}
export function removeInMemory(file) {
  checkChange(file);
  held.files.delete(file);
  held.folders.get(path.dirname(file))?.delete(path.basename(file));
}

/** Removes a file, or a folder with all that is in it; nothing when it is not there. */
function removeAll(file) {
  checkChange(file);
  for (const each of held.files.keys()) if (each === file || each.startsWith(file + path.sep)) held.files.delete(each);
  for (const each of held.folders.keys()) if (each === file || each.startsWith(file + path.sep)) held.folders.delete(each);
  held.folders.get(path.dirname(file))?.delete(path.basename(file));
}

const encodingOf = options => typeof options === 'string' ? options : options?.encoding;
const statAt = (call, file, options) => {
  const info = statInMemory(file);
  if (!info && options?.throwIfNoEntry !== false) throw missing(call, file);
  return info;
};
const listAt = (folder, options) => {
  const entries = listInMemory(folder);
  if (!held.folders.has(folder)) throw missing('scandir', folder);
  return options?.withFileTypes ? entries : entries.map(({ name }) => name);
};
const OPEN = Symbol('open in memory');
const IN_MEMORY = {
  existsSync: file => statInMemory(file) !== undefined,
  statSync: (file, options) => statAt('stat', file, options),
  lstatSync: (file, options) => statAt('lstat', file, options),
  readFileSync: (file, options) => readInMemory(file, encodingOf(options)),
  readdirSync: listAt,
  realpathSync: file => file,
  accessSync: file => { statAt('access', file); },
  openSync: file => { statAt('open', file); return OPEN; },
  writeFileSync: writeInMemory,
  rmSync: removeAll
};

/**
 * node:fs for what may be in a company: it sees the company held in memory, and the disk everywhere else. A call that
 * has no answer for memory throws, so that it never reaches a folder on the disk that has the same path.
 */
export const disk = new Proxy(fs, {
  get(target, name) {
    const call = target[name];
    if (typeof call !== 'function') return call;
    if (name === 'closeSync') return file => file === OPEN ? undefined : fs.closeSync(file);
    return (...args) => {
      if (!inMemory(args[0]) && !(name === 'renameSync' && inMemory(args[1]))) return call.apply(target, args);
      if (!IN_MEMORY[name]) throw new Error(name + ' is not possible for a company held in memory');
      return IN_MEMORY[name](...args);
    };
  }
});
