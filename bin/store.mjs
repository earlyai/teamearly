import fs from 'node:fs';
import path from 'node:path';
import { hostname, tmpdir } from 'node:os';
import { createHash, randomUUID } from 'node:crypto';
import { disk, inMemory, keepInMemory, listInMemory, madeHere, removeInMemory, statInMemory, writeInMemory } from './memory.mjs';

export function requireThat(condition, message) {
  if (!condition) throw new Error(message);
}

export const id = (kind) => madeHere(kind + '_' + randomUUID());
export const digest = (value) => createHash('sha256').update(value).digest('hex');
export const json = (value) => JSON.stringify(value, null, 2) + '\n';

export function key(value, label = 'key') {
  requireThat(typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(value), 'Invalid ' + label);
  return value;
}

export function text(value, label) {
  requireThat(typeof value === 'string' && value.trim(), label + ' is required');
  return value;
}

function stat(file) {
  if (inMemory(file)) return statInMemory(file);
  try { return fs.lstatSync(file); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}

function workspaceLocked(message = 'Workspace record is being written; retry after the other writer finishes') {
  return Object.assign(new Error(message), { code:'WORKSPACE_LOCKED' });
}

// Saves made by this process, so a failed command can say whether anything was written.
let saves = 0;
export const saveCount = () => saves;

// Changes held in memory instead of written: path -> its new content, or null when removed. Only while stage() runs.
let staged;
// What must be there before anything is written in a folder outside the workspace, such as a shared drive: its path -> {root, guard, storageId}.
let guards;

/**
 * Changes held in memory for this folder are written only while `guard`, a file or folder in it, is there; see writeGuarded.
 * `storageId` is the place it is connected for, so that they still find it after it is connected again at another path.
 */
export function guardFolder(root, guard, storageId) { if (staged) guards.set(guard, { root, guard, storageId }); }

/**
 * Runs `callback` with every change to a workspace, or to this computer's settings, held in memory: reads see the
 * changes, the disk does not. Returns {result, writes}; writeStaged puts them on disk.
 */
export function stage(callback) {
  requireThat(!staged, 'Changes are already being prepared');
  staged = new Map();
  guards = new Map();
  try {
    const result = callback();
    requireThat(typeof result?.then !== 'function', 'Only an operation that finishes at once can be prepared');
    // One drive can hold several storages: each file goes with the one whose own folder it is in.
    const within = (file, { guard }) => file.startsWith(path.dirname(guard) + path.sep) ? path.dirname(guard).length : 0;
    const guardOf = file => [...guards.values()].filter(({ root, guard }) => file !== guard && file.startsWith(root + path.sep))
      .sort((a, b) => within(file, b) - within(file, a))[0];
    const writes = [...staged].map(([file, content]) => ({ file, content, before: onDisk(file), ...guardOf(file) }));
    return { result, writes };
  } finally { staged = undefined; guards = undefined; }
}

/** Whether changes are being held in memory right now. */
export const staging = () => staged !== undefined;

/** What the changes held in memory add to a folder or remove from it: [[name, 'file' | 'folder' | null when removed]]. */
export function heldIn(dir) {
  const found = new Map();
  for (const [file, content] of staged ?? []) {
    if (!file.startsWith(dir + path.sep)) continue;
    const [name, ...deeper] = file.slice(dir.length + 1).split(path.sep);
    if (!deeper.length) found.set(name, content === null ? null : 'file');
    else if (content !== null) found.set(name, 'folder');
  }
  return [...found];
}

const onDisk = file => stat(file)?.isFile() ? digest(disk.readFileSync(file)) : null;

/** Writes what stage() held back in the workspace. Returns false, with nothing written, when one of the files changed since. */
export function writeStaged(all) {
  const writes = all.filter(({ guard }) => !guard);
  if (writes.some(({ file, before }) => onDisk(file) !== before)) return false;
  keepInMemory(() => writes.forEach(put));
  return true;
}

/** Writes only those whose file is still as it was: after a refresh, what Early does not keep, such as an outcome's files. */
export function writeUntouched(writes) {
  keepInMemory(() => { for (const write of writes) if (!write.guard && onDisk(write.file) === write.before) put(write); });
}

/**
 * Writes what stage() held back in a folder outside the workspace, and returns what has to wait: a drive that is not
 * connected has no such folder, and making it would leave the files where nobody looks for them. A folder that takes no
 * files right now is waited for too. A file that changed there since is left as it is; when that is a saved version's
 * own file, which nothing else may write, this one waits. Each that waits says why in `reason`, unless its folder is away.
 * `refused(write)` is asked just before each one is written, and says why its folder may not be used, if so.
 */
export function writeGuarded(writes, refused = () => undefined) {
  return writes.flatMap(({ reason: _before, ...write }) => {
    if (!write.guard) return [];
    try {
      if (!stat(write.guard)) return [write];
      const reason = refused(write);
      if (reason) return [{ ...write, reason }];
      const now = onDisk(write.file);
      if (now === write.before) put(write);
      else if (path.basename(path.dirname(write.file)) === 'revisions' && write.content !== null && now !== digest(write.content)) {
        return [{ ...write, reason: 'Another ' + path.basename(write.file) + ' is in its place. Move it away to add this one.' }];
      }
      return [];
    } catch (error) { return [{ ...write, reason: 'The folder is there, but it takes no files right now (' + (error.code ?? error.message) + ').' }]; }
  });
}

/**
 * Writes everything stage() held back at once, for a save that can't wait for a folder. Returns false, with nothing
 * written, when one of the files changed since, and throws, with every file as it was, when one of them can't be written.
 */
export function writeAll(writes) {
  if (writes.some(({ file, before }) => onDisk(file) !== before)) return false;
  const old = writes.map(({ file, before }) => before === null ? null : disk.readFileSync(file));
  try {
    requireThat(!writeGuarded(writes).length, 'The shared folder can\'t be reached, so nothing was saved; try again when it is back');
    return writeStaged(writes);
  } catch (error) {
    writes.forEach(({ file, content, before }, index) => {
      // One that can't be put back doesn't stop the others.
      try { if (onDisk(file) !== before) put({ file, content: old[index] }); } catch { /* the error below says that the save failed */ }
    });
    throw error;
  }
}

function put({ file, content }) {
  if (inMemory(file)) { if (content === null) removeInMemory(file); else writeInMemory(file, content); return; }
  if (content === null) { ignoreFsErrors(() => fs.unlinkSync(file), ['ENOENT']); return; }
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  replaceFile(file, content);
}

const BLOCKED = new Set(['EACCES', 'EPERM', 'EROFS', 'EBUSY']);
/** The folder a blocked file-system write was refused in, or undefined for any other error. */
export function blockedFolder(error) {
  if (!BLOCKED.has(error?.code) || typeof error.path !== 'string') return undefined;
  return error.syscall === 'mkdir' ? error.path : path.dirname(error.path);
}

function ignoreFsErrors(run, codes) {
  try { return run(); }
  catch (error) { if (!codes.includes(error.code)) throw error; }
}

function removeEmptyLock(lock) {
  ignoreFsErrors(() => fs.rmdirSync(lock), ['ENOENT', 'ENOTEMPTY', 'EEXIST']);
}

// An owner-recorded lock is never empty while held. Locks that older plugin builds took as a bare
// folder may be empty and live, so a recent empty one is respected for this long before recovery.
export const LEGACY_LOCK_GRACE_MS = 2 * 60 * 1000;

function recentEmptyLock(lock, graceMs) {
  if (!graceMs) return false;
  const info = stat(lock);
  if (!info?.isDirectory()) return false;
  const entries = ignoreFsErrors(() => fs.readdirSync(lock), ['ENOENT']);
  // A far-future time (clock skew) cannot prove a live writer, so it ages out like an old one.
  return entries?.length === 0 && Math.abs(Date.now() - info.mtimeMs) < graceMs;
}

const pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function removeAbandonedOwner(lock, host, graceMs) {
  const entries = ignoreFsErrors(() => fs.readdirSync(lock, { withFileTypes:true }), ['ENOENT']);
  if (!entries) return;
  if (!entries.length) return recentEmptyLock(lock, graceMs) ? undefined : removeEmptyLock(lock);
  const [entry] = entries;
  if (entries.length !== 1 || !entry.isFile() || !/^owner-[a-f0-9-]{36}\.json$/.test(entry.name)) {
    throw workspaceLocked('Cannot verify the workspace lock owner; check with the workspace operator before recovering it');
  }
  const file = path.join(lock, entry.name);
  const raw = ignoreFsErrors(() => fs.readFileSync(file, 'utf8'), ['ENOENT']);
  if (raw === undefined) return;
  let owner;
  try { owner = JSON.parse(raw); }
  catch (error) { if (!(error instanceof SyntaxError)) throw error; }
  if (typeof owner?.host !== 'string' || !Number.isInteger(owner.pid) || owner.pid < 1 || owner.pid > 0x7fffffff) {
    throw workspaceLocked('Cannot verify the workspace lock owner; check with the workspace operator before recovering it');
  }
  if (owner.host !== host) {
    throw workspaceLocked('The workspace lock belongs to another computer (' + owner.host.split(':').slice(1).join(':') + '); retry when its save finishes');
  }
  try { process.kill(owner.pid, 0); }
  catch (error) {
    if (error.code === 'ESRCH') {
      // The unique marker cannot belong to a contender that acquired the same lock path.
      ignoreFsErrors(() => fs.unlinkSync(file), ['ENOENT']);
      // Remove the emptied folder now so it is not mistaken for a recent legacy lock. rmdir fails
      // harmlessly if a contender has already published its own owner record there.
      return removeEmptyLock(lock);
    }
    if (error.code !== 'EPERM' && error.code !== 'EACCES') throw error;
  }
  throw workspaceLocked();
}

// A save holds a lock for well under a second, so a busy lock is waited for this long.
const LOCK_WAIT_MS = 3000;

export function withRecoverableLock(lock, callback, graceMs = 0) {
  const host = process.platform + ':' + hostname();
  const staging = fs.mkdtempSync(path.join(path.dirname(lock), '.newco-lock-'));
  const ownerFile = 'owner-' + randomUUID() + '.json';
  try {
    fs.writeFileSync(path.join(staging, ownerFile), json({ host, pid:process.pid }), { mode:0o600, flag:'wx' });
    const deadline = Date.now() + LOCK_WAIT_MS;
    let busy = workspaceLocked();
    for (let wait = 50; ; wait = Math.min(wait * 2, 500)) {
      // Renaming onto an empty folder replaces it on POSIX, so check a recent one first: it may be
      // an older plugin build's live lock or a release in progress.
      if (!recentEmptyLock(lock, graceMs)) {
        let published = false;
        try {
          // Publish a complete owner record atomically. A live lock directory is never empty.
          fs.renameSync(staging, lock);
          published = true;
        } catch (error) {
          const existing = stat(lock);
          if (existing?.isDirectory()) {
            // Clears a lock whose owner on this computer is gone; otherwise reports who holds it.
            try { removeAbandonedOwner(lock, host, graceMs); }
            catch (locked) { if (locked.code !== 'WORKSPACE_LOCKED') throw locked; busy = locked; }
          } else if (existing || !['ENOENT','ENOTEMPTY','EEXIST','EPERM','EACCES'].includes(error.code)) throw error;
          // No competing lock: a permission error that lasts past the wait is a blocked write, not a busy lock.
          else if (['EPERM','EACCES'].includes(error.code)) busy = error;
        }
        if (published) {
          try { return callback(); }
          finally {
            ignoreFsErrors(() => fs.unlinkSync(path.join(lock, ownerFile)), ['ENOENT']);
            removeEmptyLock(lock);
          }
        }
      }
      if (Date.now() >= deadline) throw busy;
      pause(wait);
    }
  } finally {
    fs.rmSync(staging, { recursive:true, force:true });
  }
}

// A workspace often lives in a synced folder. OneDrive warns everyone syncing a shared library
// each time a file there is deleted, and a lock is deleted after every save, so a workspace's
// locks live on this computer, keyed by the workspace folder they guard.
export function localLockRoot() {
  const user = typeof process.getuid === 'function' ? '-' + process.getuid() : '';
  const root = process.env.EARLY_TEAMS_LOCK_DIR || path.join(tmpdir(), 'early-teams-locks' + user);
  fs.mkdirSync(root, { recursive:true, mode:0o700 });
  requireThat(stat(root)?.isDirectory(), 'Lock folder must be a directory: ' + root);
  return fs.realpathSync(root);
}

export function localLockPath(lock) {
  const folder = fs.realpathSync(path.dirname(lock));
  return path.join(localLockRoot(), digest(folder).slice(0, 32) + '-' + path.basename(lock));
}

// Older plugin builds still lock inside the workspace. While this computer holds the local lock,
// wait for such a lock the same way, so an older build and this one never write at once.
function waitForLegacyLock(lock, graceMs) {
  const host = process.platform + ':' + hostname();
  const deadline = Date.now() + LOCK_WAIT_MS;
  for (let wait = 50; ; wait = Math.min(wait * 2, 500)) {
    let busy;
    if (!stat(lock)) return;
    try { removeAbandonedOwner(lock, host, graceMs); }
    catch (locked) { if (locked.code !== 'WORKSPACE_LOCKED') throw locked; busy = locked; }
    if (!stat(lock)) return;
    if (Date.now() >= deadline) throw busy ?? workspaceLocked();
    pause(wait);
  }
}

export function withWorkspaceLock(lock, callback, graceMs = 0) {
  return withRecoverableLock(localLockPath(lock), () => {
    waitForLegacyLock(lock, graceMs);
    return callback();
  }, graceMs);
}

export function absolute(value) {
  requireThat(typeof value === 'string' && path.isAbsolute(value), 'Supply an absolute path');
  return path.resolve(value);
}

export function readConfig(file) {
  const info = stat(file);
  if (!info && !staged?.get(file)) return {};
  requireThat(staged?.get(file) || info.isFile(), 'Config must be a regular file');
  const config = JSON.parse(staged?.get(file) ?? fs.readFileSync(file, 'utf8'));
  requireThat(config && typeof config === 'object' && !Array.isArray(config), 'Invalid config');
  return config;
}

export function replaceFile(file, value) {
  const info = stat(file);
  requireThat(!info || info.isFile(), 'Expected a regular file: ' + file);
  if (staged) { staged.set(file, value); return; }
  if (inMemory(file)) { writeInMemory(file, value); return; }
  const staging = path.join(path.dirname(file), '.newco-' + randomUUID());
  try {
    fs.writeFileSync(staging, value, { flag: 'wx', mode: 0o600 });
    // Windows refuses a rename onto a file another process is replacing, or that OneDrive or antivirus
    // holds for a moment. Retry briefly (10 ms doubling to 640 ms, about 1.3 s) before giving up.
    for (let wait = 10; ; wait *= 2) {
      try { fs.renameSync(staging, file); break; }
      catch (error) { if (wait > 640 || !['EPERM', 'EACCES', 'EBUSY'].includes(error.code)) throw error; pause(wait); }
    }
    saves++;
  } finally {
    if (stat(staging)) fs.unlinkSync(staging);
  }
}

// A workspace never lives inside a product source checkout or an installed plugin bundle.
function isProductSource(dir) {
  const legacyCheckout = stat(path.join(dir, 'product', 'catalog', 'roles')) &&
    stat(path.join(dir, 'spec', 'architecture', 'early-newco-poc.md'));
  const pluginBundle = stat(path.join(dir, 'bin', 'teams.mjs')) &&
    (stat(path.join(dir, '.claude-plugin', 'plugin.json')) || stat(path.join(dir, '.codex-plugin', 'plugin.json')));
  const pluginCheckout = stat(path.join(dir, 'plugins', 'early-teams', 'bin', 'teams.mjs'));
  return Boolean(legacyCheckout || pluginBundle || pluginCheckout);
}

function checkNotProduct(directory) {
  for (let dir = directory; ; dir = path.dirname(dir)) {
    requireThat(!isProductSource(dir), 'Select a workspace outside the product checkout');
    if (dir === path.dirname(dir)) return;
  }
}

export function newFolder(value) {
  const target = absolute(value);
  // The parent may not exist yet (e.g. Documents/TeamEarly on a first run): resolve the nearest
  // existing ancestor, check the whole path, and only then create the missing folders.
  let existing = path.dirname(target);
  while (!stat(existing) && existing !== path.dirname(existing)) existing = path.dirname(existing);
  const resolved = path.join(fs.realpathSync(existing), path.relative(existing, target));
  checkNotProduct(resolved);
  for (let dir = path.dirname(resolved); ; dir = path.dirname(dir)) {
    requireThat(!stat(path.join(dir, 'company.json')), 'Cannot nest a workspace inside another workspace');
    if (dir === path.dirname(dir)) break;
  }
  fs.mkdirSync(path.dirname(resolved), { recursive: true, mode: 0o700 });
  fs.mkdirSync(resolved, { mode: 0o700 });
  saves++;
  return resolved;
}

/** A saved record from its text; one that is damaged says which file it is. */
export function parseRecord(source, parts) {
  try { return JSON.parse(source); }
  catch (error) { throw new SyntaxError(parts.join('/') + ' could not be read: ' + error.message); }
}

/** A folder's name as people write it, which is never a way out of the folder it is in. */
function anyName(part) {
  requireThat(typeof part === 'string' && part && !['.', '..'].includes(part) && !/[\\/\0]/.test(part), 'Invalid folder name');
  return part;
}

/** With `places`, the folders directly in `root` may have any name, as the departments' in a company folder that people browse. */
export function store(root, { places = false } = {}) {
  root = absolute(root);
  if (!inMemory(root)) {
    root = fs.realpathSync(root);
    if (!inMemory(root)) checkNotProduct(root);
  }
  requireThat(stat(root)?.isDirectory(), 'Workspace must be a directory');

  function at(parts, makeParents = false) {
    let dir = root;
    for (const [depth, part] of parts.slice(0, -1).entries()) {
      dir = path.join(dir, places && depth === 0 ? anyName(part) : key(part));
      let info = stat(dir);
      if (!info && makeParents && !staged && !inMemory(root)) {
        fs.mkdirSync(dir, { mode: 0o700 });
        info = stat(dir);
      }
      if (info) requireThat(info.isDirectory(), 'Expected a workspace directory: ' + dir);
    }
    const leaf = parts.at(-1);
    requireThat(leaf && /^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(leaf), 'Invalid workspace filename');
    return path.join(dir, leaf);
  }

  function read(parts, optional = false, encoding = 'utf8') {
    const file = at(parts);
    const held = staged?.get(file);
    if (typeof held === 'string' || Buffer.isBuffer(held)) {
      const bytes = Buffer.from(held);
      return encoding ? bytes.toString(encoding) : bytes;
    }
    const info = held === null ? undefined : stat(file);
    if (!info && optional) return undefined;
    requireThat(info?.isFile(), 'Missing or unsafe workspace file: ' + parts.join('/'));
    return disk.readFileSync(file, encoding);
  }

  /**
   * The names of the files, or of the folders, directly in this folder, with the changes held in memory. `wanted` is the
   * only record they are listed for, by its ID: a company held in memory may have been loaded for that one alone.
   */
  function names(parts, folders, wanted) {
    const dir = path.dirname(at([...parts, 'placeholder']));
    const found = new Set((inMemory(dir) ? listInMemory(dir, wanted) : !stat(dir) ? [] : fs.readdirSync(dir, { withFileTypes: true }))
      .filter(entry => folders ? entry.isDirectory() : entry.isFile()).map(entry => entry.name));
    for (const [name, kind] of heldIn(dir)) {
      if (kind === (folders ? 'folder' : 'file')) found.add(name); else if (kind === null && !folders) found.delete(name);
    }
    return [...found];
  }

  function fileIds(parts,extension) {
    return names(parts, false).filter(name => name.endsWith(extension))
      .map(name => name.slice(0, -extension.length))
      .filter(name => /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/.test(name)).sort();
  }

  /** Locks are real also while changes are held in memory. */
  function lockAt(parts) {
    const file = at(parts, true);
    if (staged) fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
    return file;
  }

  // A company held in memory is this process's own; Early decides between two that change the same record.
  const locked = (parts, callback, graceMs) => inMemory(root) ? callback() : withWorkspaceLock(lockAt(parts), callback, graceMs);

  return {
    root, read,
    // Dashboard and meeting locks were bare folders in older builds; see LEGACY_LOCK_GRACE_MS.
    withLock: (parts, callback) => locked(parts, callback, LEGACY_LOCK_GRACE_MS),
    withRecoverableLock: (parts, callback) => locked(parts, callback),
    isFile: parts => staged?.has(at(parts)) ? staged.get(at(parts)) !== null : stat(at(parts))?.isFile() === true,
    load: (parts) => parseRecord(read(parts), parts),
    write: (parts, value) => replaceFile(at(parts, true), value),
    create: (parts, value) => {
      if (staged) {
        const file = at(parts);
        requireThat(staged.has(file) ? staged.get(file) === null : !stat(file), 'Workspace file already exists: ' + parts.join('/'));
        staged.set(file, value);
        return;
      }
      if (inMemory(root)) {
        requireThat(!stat(at(parts)), 'Workspace file already exists: ' + parts.join('/'));
        writeInMemory(at(parts), value);
        return;
      }
      fs.writeFileSync(at(parts, true), value, { flag: 'wx', mode: 0o600 });
      saves++;
    },
    createTree(parts, files, publish) {
      const destination = at(parts, true);
      requireThat(!stat(destination) && !names(parts.slice(0, -1), true, parts.at(-1)).includes(parts.at(-1)), 'Workspace folder already exists: ' + parts.join('/'));
      if (staged) {
        const held = new Map(staged);
        try {
          for (const [relative, value] of files) staged.set(at([...parts, ...relative]), value);
          publish();
        } catch (error) { staged = held; throw error; }
        return;
      }
      if (inMemory(root)) {
        for (const [relative, value] of files) writeInMemory(at([...parts, ...relative]), value);
        publish();
        return;
      }
      const staging = fs.mkdtempSync(path.join(path.dirname(destination), '.newco-staffing-'));
      let installed = false;
      try {
        for (const [relative, value] of files) {
          const leaf = relative.at(-1);
          requireThat(leaf && /^[A-Za-z0-9][A-Za-z0-9_.-]*$/.test(leaf), 'Invalid workspace filename');
          const dir = path.join(staging,...relative.slice(0,-1).map(part=>key(part)));
          fs.mkdirSync(dir,{recursive:true,mode:0o700});
          fs.writeFileSync(path.join(dir,leaf),value,{flag:'wx',mode:0o600});
        }
        fs.renameSync(staging,destination);
        installed = true;
        saves++;
        publish();
      } catch (error) {
        if (installed) fs.rmSync(destination,{recursive:true,force:true});
        throw error;
      } finally {
        fs.rmSync(staging,{recursive:true,force:true});
      }
    },
    remove(parts) {
      const file = at(parts);
      if (staged?.has(file)) { staged.set(file, null); return; }
      const info = stat(file);
      if (!info) return;
      requireThat(info.isFile(), 'Expected a workspace file: ' + parts.join('/'));
      if (staged) { staged.set(file, null); return; }
      if (inMemory(file)) { removeInMemory(file); return; }
      fs.unlinkSync(file);
    },
    markdownIds: parts => fileIds(parts,'.md'),
    jsonIds: parts => fileIds(parts,'.json'),
    dirs: (parts, wanted) => names(parts, true, wanted).filter(name => (places && !parts.length) || /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/.test(name)).sort()
  };
}
