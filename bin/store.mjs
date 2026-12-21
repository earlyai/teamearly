import fs from 'node:fs';
import path from 'node:path';
import { hostname, tmpdir } from 'node:os';
import { createHash, randomUUID } from 'node:crypto';

export function requireThat(condition, message) {
  if (!condition) throw new Error(message);
}

export const id = (kind) => kind + '_' + randomUUID();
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
  try { return fs.lstatSync(file); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}

function workspaceLocked(message = 'Workspace record is being written; retry after the other writer finishes') {
  return Object.assign(new Error(message), { code:'WORKSPACE_LOCKED' });
}

// Saves made by this process, so a failed command can say whether anything was written.
let saves = 0;
export const saveCount = () => saves;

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
  if (!info) return {};
  requireThat(info.isFile(), 'Config must be a regular file');
  const config = JSON.parse(fs.readFileSync(file, 'utf8'));
  requireThat(config && typeof config === 'object' && !Array.isArray(config), 'Invalid config');
  return config;
}

export function replaceFile(file, value) {
  const info = stat(file);
  requireThat(!info || info.isFile(), 'Expected a regular file: ' + file);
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

export function store(root) {
  root = fs.realpathSync(absolute(root));
  checkNotProduct(root);
  requireThat(stat(root)?.isDirectory(), 'Workspace must be a directory');

  function at(parts, makeParents = false) {
    let dir = root;
    for (const part of parts.slice(0, -1)) {
      dir = path.join(dir, key(part));
      let info = stat(dir);
      if (!info && makeParents) {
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
    const info = stat(file);
    if (!info && optional) return undefined;
    requireThat(info?.isFile(), 'Missing or unsafe workspace file: ' + parts.join('/'));
    return fs.readFileSync(file, encoding);
  }

  function fileIds(parts,extension) {
    const dir = path.dirname(at([...parts, 'placeholder']));
    if (!stat(dir)) return [];
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter(entry => entry.isFile() && entry.name.endsWith(extension))
      .map(entry => entry.name.slice(0, -extension.length))
      .filter(name => /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/.test(name)).sort();
  }

  return {
    root, read,
    // Dashboard and meeting locks were bare folders in older builds; see LEGACY_LOCK_GRACE_MS.
    withLock: (parts, callback) => withWorkspaceLock(at(parts, true), callback, LEGACY_LOCK_GRACE_MS),
    withRecoverableLock: (parts, callback) => withWorkspaceLock(at(parts, true), callback),
    isFile: parts => stat(at(parts))?.isFile() === true,
    load: (parts) => JSON.parse(read(parts)),
    write: (parts, value) => replaceFile(at(parts, true), value),
    create: (parts, value) => { fs.writeFileSync(at(parts, true), value, { flag: 'wx', mode: 0o600 }); saves++; },
    createTree(parts, files, publish) {
      const destination = at(parts, true);
      requireThat(!stat(destination), 'Workspace folder already exists: ' + parts.join('/'));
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
      const info = stat(file);
      if (!info) return;
      requireThat(info.isFile(), 'Expected a workspace file: ' + parts.join('/'));
      fs.unlinkSync(file);
    },
    markdownIds: parts => fileIds(parts,'.md'),
    jsonIds: parts => fileIds(parts,'.json'),
    dirs(parts) {
      const directory = at([...parts, 'placeholder']);
      const dir = path.dirname(directory);
      if (!stat(dir)) return [];
      return fs.readdirSync(dir, { withFileTypes: true })
        .filter((entry) => entry.isDirectory() && /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/.test(entry.name))
        .map((entry) => entry.name).sort();
    }
  };
}
