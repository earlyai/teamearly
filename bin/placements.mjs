// What this computer still has to place in Outcomes. In a company opened from Early several computers can have the same
// department folder connected, and two of them that write the same files there make conflict copies. So only the computer
// where an outcome was approved places it: approving leaves a note here, and it goes once the outcome is placed.
// Each outcome has a file of its own beside this computer's settings, so approving one never touches another's note.
import fs from 'node:fs';
import path from 'node:path';
import { isWithoutFolder } from './outcome-storage.mjs';
import { json, key, readConfig, replaceFile, staging } from './store.mjs';

const folderOf = (config, companyId) => path.join(path.dirname(config), 'placements', key(companyId));
const noteOf = (config, companyId, outputId) => path.join(folderOf(config, companyId), key(outputId) + '.json');

const notesIn = folder => !fs.existsSync(folder) ? []
  : fs.readdirSync(folder).filter(name => /^[A-Za-z0-9][A-Za-z0-9_-]*\.json$/.test(name)).map(name => name.slice(0, -'.json'.length));

/** Whether only the computer that approved this outcome places it. A folder never opened from Early places all of its own. */
export const placedByApprover = (company, record) => company.openedFromEarly === true && (Boolean(record.storageId) || isWithoutFolder(company));

/** The outcomes that this computer still has to place. */
export const waitingToPlace = (config, companyId) => notesIn(folderOf(config, companyId));

/** The version of this outcome that this computer still has to place, or undefined. */
export function toPlace(config, companyId, outputId) {
  try { return readConfig(noteOf(config, companyId, outputId)).revision; }
  catch { return undefined; } // A damaged note must not stop the other outcomes.
}

/** While changes are held in memory this note is one of them, so it is kept only when the approval is. */
export function rememberPlacement(config, companyId, outputId, revision) {
  if (!staging()) fs.mkdirSync(folderOf(config, companyId), { recursive: true, mode: 0o700 });
  replaceFile(noteOf(config, companyId, outputId), json({ revision }));
}

export const forgetPlacement = (config, companyId, outputId) => fs.rmSync(noteOf(config, companyId, outputId), { force: true });

// The same for the folder of an outcome placed here, until its finished task in Early names it; see outcome-folder.mjs.
const folderNotesOf = (config, companyId) => path.join(path.dirname(config), 'outcome-folders', key(companyId));

/** The outcomes placed here whose tasks may not name their folder yet. */
export const foldersToTell = (config, companyId) => notesIn(folderNotesOf(config, companyId));

/** `waitsAt` is the folder here whose ID in Google Drive isn't there yet; everything else of the outcome is told. */
export function rememberFolder(config, companyId, outputId, waitsAt) {
  fs.mkdirSync(folderNotesOf(config, companyId), { recursive: true, mode: 0o700 });
  replaceFile(path.join(folderNotesOf(config, companyId), key(outputId) + '.json'), json(waitsAt ? { waitsAt } : {}));
}

/** The folder that this outcome's note waits for, or undefined. */
export function folderWaitsAt(config, companyId, outputId) {
  try { return readConfig(path.join(folderNotesOf(config, companyId), key(outputId) + '.json')).waitsAt; } catch { return undefined; }
}

export const forgetFolder = (config, companyId, outputId) => fs.rmSync(path.join(folderNotesOf(config, companyId), key(outputId) + '.json'), { force: true });
