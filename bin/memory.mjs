// A company held in memory instead of in a folder. It has the path of a folder, so every operation reads and
// changes it through the same calls: store.mjs, and `disk` below where a module makes a file call of its own.
//
// Early holds the only real copy, so what is here is only what was loaded for this command. A record that was not
// loaded is never said to be missing: reading it stops with an error. Many operations go on without a record they
// can't read, so the error is also kept, and requireLoaded stops the command before it answers or saves. The error says
// what was missing, so that it can be loaded and the command run again; see stillWanted.
import fs from 'node:fs';
import path from 'node:path';

/** The company in memory: its files by path, and what is directly in each of its folders. */
let held;
/** The IDs made for new records since the company was loaded: Early did not have these then, so nobody asks for them. */
const made = new Set();
export function madeHere(id) { made.add(id); return id; }

/**
 * Starts an empty company at `root`. Until sealMemory says what was loaded, all of it may be read and changed. The
 * path is also what this computer's settings know the company by, so it has to be the same every time.
 */
export function holdInMemory(root) {
  made.clear();
  held = { root, files: new Map(), folders: new Map([[root, new Map()]]), loaded: undefined, saving: false, looking: undefined, refused: [], since: Date.now() };
}
export function letGo() { held = undefined; }
/** Whether this path is in the company held in memory. */
export const inMemory = file => held !== undefined && typeof file === 'string' && (file === held.root || file.startsWith(held.root + path.sep));

/**
 * Says what was loaded; from now on, only that can be read. `employeeTexts`, `tasks`, `outputs` and `departmentBriefs` are 'all' or a
 * Set of the IDs that were asked for, also of those Early does not have: these really don't exist. `companyBrief` and `meetingSettings`
 * are true or false, and so is `meetings` for those this user may see; it is left out for a company whose meetings are in a folder here. The team is always loaded; `employeeTexts` are what each of its AI employees has: role, workflows, guidance, photo and history. `found` are the searches of which all matches were loaded: [{kind, where}], as
 * looksFor takes them, and `outcomeNames` has what outcomeNames returns, by department. `taskIndex` and `employeeWork` are Early's lists of that name, when they were asked for. `unavailable`
 * lists what Early has and this plugin could not bring in: [{kind, id, reason}].
 */
export function sealMemory({ unavailable = [], found = [], ...loaded }) {
  for (const { kind, id } of unavailable) if (kind === 'task') addFolder(path.join(held.root, 'work', id));
  held.loaded = { ...loaded, found: new Set(found.map(searchName)), unavailable: new Map(unavailable.map(({ kind, id, reason }) => [kind + ' ' + (id ?? ''), reason])) };
}

/** Stops with the first record that this command asked for and that was not loaded, also when it went on without it. */
export function requireLoaded() {
  if (held?.refused.length) throw held.refused[0];
}

/** What this command asked for and was not loaded, as {kind}, {kind, id} or {kind, where}; nothing when loading more would not help. */
export function stillWanted() {
  const wanted = (held?.refused ?? []).map(error => error.wanted);
  return wanted.every(Boolean) ? wanted : [];
}

/** Early has the change, so what was missing from here on is no reason to run the command again. */
export function saved() { if (held) held.refused = []; }

/** Runs `callback`, which may change the company: it puts in place what Early has saved. */
export function keepInMemory(callback) {
  if (!held) return callback();
  held.saving = true;
  try { return callback(); } finally { held.saving = false; }
}

// ---- What was loaded ----

const FIELDS = { task: 'tasks', output: 'outputs', 'department-brief': 'departmentBriefs', 'employee-texts': 'employeeTexts' };
const SEVERAL = { task: 'Some tasks', output: 'Some outcomes', 'employee-texts': 'The texts of some AI employees' };
const searchName = ({ kind, where }) => kind + ' ' + JSON.stringify(Object.entries(where).sort(([a], [b]) => a < b ? -1 : 1));

function refuse(why, wanted) {
  const error = Object.assign(new Error(why), { notLoaded: true, wanted });
  held.refused.push(error);
  return error;
}
const looking = (kinds, callback) => {
  const before = held.looking;
  held.looking = kinds;
  try { return callback(); } finally { held.looking = before; }
};

/**
 * Runs `callback`, which goes through the tasks, outcomes or AI employees for those that `parts` name, by {kind, id}, by {kind, where}
 * with Early's own filters, or by {kind} for all. Of a company in memory only these need to be loaded, and `callback` finds only what is: it still
 * has to choose among them itself, as it does in a folder.
 */
export function looksFor(parts, callback) {
  if (!held?.loaded || held.saving) return callback();
  const errors = parts.flatMap(({ kind, id, where }) => {
    if (id !== undefined) { const refused = whyNotOne(kind, id); return refused ? [refuse(refused.why, refused.wanted)] : []; }
    const known = held.loaded[FIELDS[kind]] === 'all' || (where !== undefined && (held.loaded.found.has(searchName({ kind, where })) || Object.values(where).some(value => made.has(value))));
    return known ? [] : [refuse(SEVERAL[kind] + ' were' + NOT_LOADED, { kind, ...(where ? { where } : {}) })];
  });
  if (errors.length) throw errors[0];
  return looking(new Set(parts.map(({ kind }) => kind)), callback);
}
/** These parts, by {kind, id}, without those that Early has and this plugin could not bring in: for what a command can do without. */
export const readable = parts => parts.filter(({ kind, id }) => !held?.loaded?.unavailable.has(kind + ' ' + id));
/** Runs `callback` on only what was loaded, as if there were nothing else: for what is compared before and after a change, never for an answer. */
export const onlyLoaded = callback => held?.loaded ? looking('all', callback) : callback();

/** Whether this AI employee's texts are here. Without them only what Early's list of employees says is known of it, such as its name. */
export const textsHere = id => !held?.loaded || whyNotOne('employee-texts', id) === undefined;

/** Early's list of all tasks, for a command that finds or lists them without their records; undefined where all the records are here. */
export function taskIndex() {
  if (!held?.loaded || held.loaded.tasks === 'all') return undefined;
  if (!held.loaded.taskIndex) throw refuse('The list of tasks was' + NOT_LOADED, { kind: 'task-index' });
  return held.loaded.taskIndex;
}
/** The outcomes of a department, only as {id, location}: for a new one's name. Undefined where all the records are here. */
export function outcomeNames(department) {
  if (!held?.loaded || held.loaded.outputs === 'all') return undefined;
  const names = held.loaded.outcomeNames?.get(department);
  if (!names) throw refuse('Some outcomes were' + NOT_LOADED, { kind: 'outcome-names', department });
  return names;
}
/**
 * The work that AI employees finished in tasks that are not here, as one made-up finished task for each workflow. It only
 * says who did what, for the rules that ask whether someone has finished a task yet. It never becomes less, so a task
 * that is here as well changes nothing.
 */
export const finishedWork = () => !held?.loaded || held.loaded.tasks === 'all' ? [] : held.loaded.employeeWork.flatMap(({ employee, finished }) => finished.map(workflow =>
  ({ status: 'completed', steps: [{ status: 'done', contributorId: employee, actualContributorIds: [employee], playbookId: workflow ?? undefined }] })));

/** Made from the records, and made again whenever they are needed. */
const isMade = ([top, second]) => top === 'dashboard' || top === 'Outcomes' || (top === 'organization' && second === 'teams');
/** Where a department keeps its files; it comes with the team. */
const PLACES = new Set(['storage.json', 'outcome-storage.json']);
/** In the company's own folder on the computer, or not kept at all yet; a company opened from Early has none of these. */
const ON_COMPUTER = [['meetings', 'records.json'], ['meetings', 'action-index'], ['meetings', 'action-index.json'], ['knowledge', 'branded-assets']];
const startsWith = (parts, start) => start.every((part, index) => parts[index] === part);

const TEXTS = { task: 'Task ', output: 'Outcome ', 'department-brief': 'The knowledge of department ', 'company-brief': 'The company knowledge', 'meeting-settings': 'The meeting settings', 'employee-texts': 'The texts of AI employee ', meeting: 'The meetings' };
const WHOLE = { 'company-brief': 'companyBrief', 'meeting-settings': 'meetingSettings', meeting: 'meetings' };
const NOT_LOADED = ' not loaded from Early, so this was stopped. Nothing was changed';

/** Why this record can't be read, or undefined when it can: {why, wanted}. */
function whyNotOne(kind, id = '') {
  const { loaded } = held, reason = loaded.unavailable.get(kind + ' ' + id);
  if (reason !== undefined) return { why: TEXTS[kind] + id + ' could not be read from Early: ' + reason };
  if (made.has(id)) return undefined;
  const of = loaded[FIELDS[kind]], has = of === undefined ? loaded[WHOLE[kind]] : of === 'all' || of.has(id);
  return has ? undefined : { why: TEXTS[kind] + id + (['meeting-settings', 'employee-texts', 'meeting'].includes(kind) ? ' were' : ' was') + NOT_LOADED, wanted: { kind, ...(id ? { id } : {}) } };
}

/** As whyNotOne, for a file, or with `listing` for what is in a folder; `wanted` is the only ID there it is for. */
function whyNot(parts, listing, wanted) {
  const { loaded } = held, [top, second, third, fourth] = parts, found = kind => held.looking?.has(kind) || loaded[FIELDS[kind]] === 'all';
  if (top === undefined) {
    const all = loaded.employeeTexts === 'all' && loaded.tasks === 'all' && loaded.outputs === 'all' && loaded.departmentBriefs === 'all' && loaded.companyBrief && loaded.meetingSettings;
    return !listing || all ? undefined : { why: 'Not everything of the company was loaded from Early, so this was stopped. Nothing was changed', wanted: { kind: 'everything' } };
  }
  if (top === 'organization' && second === 'people') {
    if (third !== undefined || wanted !== undefined) return whyNotOne('employee-texts', third ?? wanted);
    return !listing || found('employee-texts') ? undefined : { why: SEVERAL['employee-texts'] + ' were' + NOT_LOADED, wanted: { kind: 'employee-texts' } };
  }
  if (isMade(parts) || top === 'company.json' || top === 'organization') return undefined;
  if (loaded.meetings !== undefined && top === 'meetings' && second === 'records.json') {
    // They are in one file, so one that could not be brought in is missing for all that read it.
    const missing = [...loaded.unavailable].find(([id]) => id.startsWith('meeting '));
    return missing ? { why: 'A meeting could not be read from Early: ' + missing[1] } : whyNotOne('meeting');
  }
  if (ON_COMPUTER.some(start => startsWith(parts, start))) return undefined;
  if (top === 'work') return second !== undefined || wanted !== undefined ? whyNotOne('task', second ?? wanted) : !listing || found('task') ? undefined : { why: SEVERAL.task + ' were' + NOT_LOADED, wanted: { kind: 'task' } };
  if (top === 'outputs') {
    if (fourth !== undefined) return whyNotOne('output', fourth);
    if (!listing) return undefined;
    if (wanted !== undefined) return whyNotOne('output', wanted);
    if (!found('output')) return { why: SEVERAL.output + ' were' + NOT_LOADED, wanted: { kind: 'output' } };
    // Its folder is not known, so it can't be listed as a task is.
    const missing = [...loaded.unavailable.keys()].find(id => id.startsWith('output '));
    return missing && whyNotOne('output', missing.slice('output '.length));
  }
  if (top === 'knowledge') {
    if (second === undefined) return listing ? whyNotOne('company-brief') : undefined;
    if (second !== 'teams') return whyNotOne('company-brief');
    return third === undefined || (fourth === undefined && !listing) || PLACES.has(fourth) ? undefined : whyNotOne('department-brief', third);
  }
  if (top === 'meetings') return second === undefined && !listing ? undefined : whyNotOne('meeting-settings');
  return { why: '"' + parts.join('/') + '" is not kept in Early, so this was stopped. Nothing was changed' };
}

const partsOf = file => file === held.root ? [] : file.slice(held.root.length + 1).split(path.sep);

function check(file, listing = false, wanted = undefined) {
  if (!held.loaded || held.saving || held.looking === 'all') return;
  const refused = whyNot(partsOf(file), listing, wanted);
  if (refused) throw refuse(refused.why, refused.wanted);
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
