// What this computer keeps of a company that is only in Early: who it is, and what Early does not have, such as where a
// department's own folder is and which conversation worked on a task. Never a record of the company.
//
// It is one file, named by the company's ID, in `companies` beside the plugin's other settings. Next to it, a folder with the
// company's ID is only a name: nothing is ever there. It stands where other companies have the path of their folder, and it is
// the place of the company while a command holds it in memory, so nobody is ever told about it.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { disk as fs } from './memory.mjs';
import { withCompanyConfigLock } from './company-registry.mjs';
import { saveMigration } from './migrate-upload.mjs';
import { json, key, readConfig, replaceFile, requireThat, withRecoverableLock } from './store.mjs';

const settingsFolder = config => {
  const beside = path.dirname(path.resolve(config));
  return path.join(fs.existsSync(beside) ? fs.realpathSync(beside) : beside, 'companies');
};
/** The name that stands for the company's folder. */
export const placeOf = (config, companyId) => path.join(settingsFolder(config), key(companyId, 'company ID'));
const fileOf = (config, companyId) => placeOf(config, companyId) + '.json';

/** The ID of the company that this name stands for, or undefined when it is a folder's path. */
export const companyIdAt = (config, workspace) => typeof workspace === 'string' && path.dirname(path.resolve(workspace)) === settingsFolder(config) ? path.basename(workspace) : undefined;

/** What is kept of this company, or undefined when it is not open here without a folder. */
export function companySettings(config, companyId) {
  let file;
  try { file = fileOf(config, companyId); } catch { return undefined; } // Not an ID.
  return fs.existsSync(file) ? readConfig(file) : undefined;
}

/**
 * The company itself, as far as it is known without Early. `movedFromFolder` says that it was in a folder before it moved to
 * Early, and `formerId` is the ID it had there, where this computer knows it: the folders its departments chose then have that name.
 */
export function companyWithoutFolder(config, workspace) {
  const companyId = companyIdAt(config, workspace);
  if (companyId === undefined) return undefined;
  const kept = companySettings(config, companyId);
  requireThat(kept, 'What this computer keeps about this company is gone. Open it again with open-from-early');
  return { id: kept.id, schemaVersion: 2, name: kept.name, earlyCompanyId: kept.id, timeZone: kept.timeZone, openedFromEarly: true, savesDirectly: true,
    ...(kept.movedFromFolder ? { movedFromFolder: true } : {}), ...(kept.formerId ? { formerId: kept.formerId } : {}) };
}

/** Changes what is kept. Two conversations may change something at once, so `change` gets what is there now. */
export function changeSettings(config, companyId, change) {
  const file = fileOf(config, companyId);
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  withRecoverableLock(file + '.lock', () => saveMigration(file, { version: 1, id: companyId, ...change(readConfig(file)) }));
}

/** The company has another name in Early: it is listed here with that one from now on. */
export function renameSettings(config, companyId, name) {
  changeSettings(config, companyId, now => ({ ...now, name }));
  withCompanyConfigLock(config, () => {
    const settings = readConfig(config);
    if (settings.companies?.some(entry => entry.id === companyId)) replaceFile(config, json({ ...settings, companies: settings.companies.map(entry => entry.id === companyId ? { ...entry, name } : entry) }));
  });
}

/** An answer without the places in the company's folder, as there is none. */
export function withoutPlaces(result, place) {
  const names = [place, pathToFileURL(place).href];
  return JSON.parse(JSON.stringify(result, (_field, value) => typeof value === 'string' && names.some(name => value === name || value.startsWith(name + '/') || value.startsWith(name + path.sep)) ? undefined : value));
}
