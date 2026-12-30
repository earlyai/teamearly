// The folder for outcomes that stay "only on this computer", of a company that has no working copy here. It is a normal folder
// that the user sees and approved, laid out as the company folder that a team shares. Early never hears of it.
import os from 'node:os';
import path from 'node:path';
import { disk as fs } from './memory.mjs';
import { withCompanyConfigLock } from './company-registry.mjs';
import { configFile, isLocalFolder, nameLocalFolder, THIS_COMPUTER, withConnected } from './outcome-storage.mjs';
import { companyFolderName, realFolder, takesFiles, usedByAnother } from './shared-drives.mjs';
import { below } from './shared-path.mjs';
import { json, readConfig, replaceFile, requireThat } from './store.mjs';

const isFolder = folder => { try { return fs.statSync(folder).isDirectory(); } catch { return false; } };
const named = company => ({ earlyCompanyId: company });
/** Where to suggest it: a folder in Documents with the company's name that is not there yet, is empty or is this company's. `own` are its IDs in Early. */
export function suggestLocal(name, own = []) {
  const home = os.homedir(), documents = process.env.EARLY_TEAMS_DOCUMENTS || path.join(home, 'Documents'), parent = isFolder(documents) ? documents : home;
  const isFree = folder => !fs.existsSync(folder) || (isFolder(folder) && (own.some(id => isLocalFolder(realFolder(folder), named(id))) || fs.readdirSync(folder).every(item => item.startsWith('.'))));
  for (let number = 1; ; number += 1) {
    const root = path.join(parent, companyFolderName(name) + (number === 1 ? '' : ' ' + number));
    if (isFree(root)) return { root, ...(fs.existsSync(root) ? {} : { create: true }) };
  }
}
/** The folder as the user knows it: "Documents/Acme". */
export function shownFolder(root) {
  const inHome = below(root, os.homedir());
  return inHome ? inHome.split(path.sep).join('/') : root;
}

/** Refuses a folder that can't be it, and returns its path. */
function checked({ root, create }, own) {
  requireThat(typeof root === 'string' && path.isAbsolute(root), 'Pass an existing absolute folder');
  requireThat(create === undefined || typeof create === 'boolean', 'create must be true or false');
  const folder = path.resolve(root), there = isFolder(folder);
  requireThat(there || !fs.existsSync(folder), folder + ' is a file, not a folder. Nothing was changed');
  requireThat(there || create === true, 'There is no folder at ' + folder + '. Nothing was changed');
  const real = there ? realFolder(folder) : folder, settings = path.dirname(path.resolve(configFile()));
  requireThat(below(settings, real) === undefined && real !== settings && below(real, settings) === undefined && path.dirname(real) !== real, 'Choose a folder of its own for the outcomes, such as one in Documents. Nothing was changed');
  requireThat(!usedByAnother(real, own), 'Another company already keeps its outcomes in this folder. Choose another one, so that their departments don\'t mix. Nothing was changed');
  requireThat(takesFiles(real), 'This folder takes no files from this computer. Choose one that you can edit. Nothing was changed');
  return real;
}

/** What a new company's folder will be, as its preview shows it. `given` is the user's own choice, {root, create?}; without one it is suggested. */
export function localForNewCompany(name, given, own) {
  const root = checked(given ?? suggestLocal(name, own), own);
  return { onlyHere: true, place: 'only on this computer, ' + shownFolder(root), root, ...(isFolder(root) ? {} : { isNew: true }) };
}

/** Uses this folder from now on. It is made only when that was approved, and never again when it is gone. */
export function connectLocal(company, given) {
  const folder = checked(given, [company.earlyCompanyId]);
  fs.mkdirSync(folder, { recursive: true });
  const root = realFolder(folder);
  nameLocalFolder(root, company);
  withCompanyConfigLock(configFile(), () => replaceFile(configFile(), json(withConnected(readConfig(configFile()), company, [{ id: THIS_COMPUTER, root }]))));
  return root;
}
