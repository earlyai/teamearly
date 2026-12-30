// The files an agent uses in the middle of a task, of a company that has no working copy here: research notes, drafts and working
// results. They are in a hidden folder for that task beside this computer's settings, never in Early, and go when the task is
// closed or after 30 days without use. When one of them was never saved as a result, the user hears that a week before.
import path from 'node:path';
import { disk as fs } from './memory.mjs';
import { digest, json, key, readConfig, replaceFile } from './store.mjs';

const DAY = 24 * 60 * 60 * 1000, UNUSED = 30 * DAY, AFTER_WARNING = 7 * DAY;
const KEPT = 'used.json';
/** In a task's folder: `notes` are never worth a warning, and `saved` has the text of its working results. */
const NOTES = 'notes';
export const SAVED = 'saved';
const allOf = (config, companyId) => path.join(path.dirname(path.resolve(config)), 'tasks', key(companyId));
export const taskFolder = (config, companyId, taskId) => path.join(allOf(config, companyId), key(taskId));

const read = folder => { try { return readConfig(path.join(folder, KEPT)); } catch { return {}; } }; // A damaged one counts as just used.
const remember = (folder, kept) => replaceFile(path.join(folder, KEPT), json(kept));

/** Makes the folder of a task that is worked on, or notes that it is still used. */
export function useTaskFolder(config, companyId, taskId, now = Date.now()) {
  const folder = taskFolder(config, companyId, taskId);
  fs.mkdirSync(path.join(folder, NOTES), { recursive: true, mode: 0o700 });
  const { warnedAt: _warnedAt, closed: _closed, ...kept } = read(folder);
  remember(folder, { ...kept, usedAt: now });
  return folder;
}

const sameText = text => digest(text.trim());
/** Notes for a folder that is there: `texts` and `files` (their digests) are saved now, and `closed` says that the task is done. */
export function noteTaskFiles(config, companyId, taskId, { texts = [], files = [], closed = false }, now = Date.now()) {
  const folder = taskFolder(config, companyId, taskId);
  if (!fs.existsSync(folder)) return;
  const { warnedAt: _warnedAt, ...kept } = read(folder);
  remember(folder, { ...kept, usedAt: now, savedAs: [...new Set([...kept.savedAs ?? [], ...texts.map(sameText), ...files])], ...(closed ? { closed } : {}) });
}

/** The files in a task's folder that are no notes and are not the same as something that was saved. */
function neverSaved(folder, savedAs = []) {
  const known = new Set(savedAs);
  const under = (at, names) => fs.readdirSync(path.join(folder, ...at), { withFileTypes: true }).filter(({ name }) => !name.startsWith('.') && names(name))
    .flatMap(entry => entry.isDirectory() ? under([...at, entry.name], () => true) : [[...at, entry.name]]);
  return under([], name => ![NOTES, SAVED, KEPT].includes(name)).filter(parts => {
    const file = path.join(folder, ...parts);
    if (!fs.lstatSync(file).isFile()) return false; // Such as a link: what it leads to stays.
    const bytes = fs.readFileSync(file);
    return bytes.length && !known.has(digest(bytes)) && !known.has(sameText(bytes.toString('utf8')));
  }).map(parts => parts.join('/'));
}

/**
 * Removes the folders of this company's tasks that are closed or were not used for 30 days. One with a file that was never
 * saved stays another week, and is returned once so that the user hears of it, unless nobody can be told now (`tell` false).
 */
export function tidyTaskFolders(config, companyId, tell = true, now = Date.now()) {
  const all = allOf(config, companyId);
  if (!fs.existsSync(all)) return [];
  return fs.readdirSync(all, { withFileTypes: true }).filter(entry => entry.isDirectory()).flatMap(({ name: taskId }) => {
    const folder = path.join(all, taskId);
    try {
      const { usedAt, warnedAt, warnedOf = [], closed, savedAs } = read(folder);
      if (!usedAt) { remember(folder, { usedAt: now }); return []; }
      if (!closed && now - usedAt < UNUSED) return [];
      const files = neverSaved(folder, savedAs);
      // A file that was added after the warning needs one too.
      const wasTold = warnedAt && files.every(name => warnedOf.includes(name));
      if (files.length && !(wasTold && now - warnedAt >= AFTER_WARNING)) {
        if (wasTold || !tell) return [];
        remember(folder, { usedAt, savedAs, warnedAt: now, warnedOf: files, ...(closed ? { closed } : {}) });
        return [{ taskId, folder, neverSaved: files, removedAfter: new Date(now + AFTER_WARNING).toISOString().slice(0, 10) }];
      }
      fs.rmSync(folder, { recursive: true, force: true });
    } catch { /* Such as a file that is open: it is tried again at the next command. */ }
    return [];
  });
}
