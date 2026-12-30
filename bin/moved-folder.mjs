// The folder that a company was kept in before it moved to Early. It goes on as the company's folder for outcomes, and the
// move adds nothing to it. So until its first new outcome no ID file of TeamEarly says whose it is; its company.json does.
import path from 'node:path';
import { disk as fs } from './memory.mjs';
import { digest, json, key, readConfig, store } from './store.mjs';

const COMPANY_FILE = 'company.json';
const idFor = (kind, earlyCompanyId, formerId) => 'storage_' + kind + '_' + digest(json([kind, earlyCompanyId, formerId])).slice(0, 32);
/** Whether Early's ID of a place says that it is such a folder. */
export const isMovedPlace = storageId => /^storage_(moved|copied)_[0-9a-f]{32}$/.test(storageId);
/** What proves whose folder it is while it has no ID file. */
export const movedGuard = root => path.join(root, COMPANY_FILE);

/** The ID of the company in this folder, or undefined when it has none or belongs to another company in Early. */
function idIn(root, earlyCompanyId) {
  try {
    const company = store(root).load([COMPANY_FILE]);
    return company.earlyCompanyId === undefined || company.earlyCompanyId === earlyCompanyId ? key(company.id) : undefined;
  } catch { return undefined; }
}
const real = folder => { try { return fs.realpathSync(folder); } catch { return undefined; } };
const previousOf = (settings, companyId) => settings.companies?.find(entry => entry?.id === companyId)?.previousWorkspace;
/** Whether the company was in this folder when it moved, as this computer remembers it. */
export const isPrevious = (root, { earlyCompanyId }, config) => {
  const previous = earlyCompanyId && previousOf(readConfig(config), earlyCompanyId);
  return typeof previous === 'string' && real(previous) === root && idIn(root, earlyCompanyId) !== undefined;
};

/**
 * Early's ID of this folder as the place for the company's outcomes, or undefined when it isn't the one the company was in.
 * It follows from the ID in the folder and the company's ID in Early, so every computer finds the same without a new file.
 * A copy that moved as a company of its own has another kind: then the ID in the folder is still the older company's.
 */
export function movedPlaceId(root, company, config) {
  const formerId = idIn(root, company.earlyCompanyId);
  if (!formerId) return undefined;
  const ids = ['moved', 'copied'].map(kind => idFor(kind, company.earlyCompanyId, formerId));
  const listed = ids.find(id => Array.isArray(company.outcomeStorage) && company.outcomeStorage.some(place => place?.id === id));
  return listed ?? (company.movedFromFolder && isPrevious(root, company, config) ? ids[company.formerId === formerId ? 0 : 1] : undefined);
}

/** The folder on this computer's list that a company in Early was in: {root, place, formerId, sameCompany}, or undefined. */
export function movedFolderHere(settings, early) {
  for (const { workspace } of settings.companies ?? []) {
    const root = typeof workspace === 'string' && real(workspace), formerId = root && idIn(root, early.id);
    if (!formerId) continue;
    const place = (early.outcomeStorage ?? []).find(({ id }) => ['moved', 'copied'].some(kind => id === idFor(kind, early.id, formerId)));
    if (place) return { root, place, formerId, sameCompany: place.id === idFor('moved', early.id, formerId) };
  }
  return undefined;
}

/** The folders with a company's records that are directly in such a folder: a department's folder never gets one of these names. */
export const RECORD_FOLDERS = ['work', 'outputs', 'knowledge', 'organization', 'meetings', 'dashboard', 'outcomes'];
/** Whether this path in such a folder is one of the company's older records. In "knowledge" and "Outcomes" people have files of their own too. */
export function isOldRecord(parts) {
  const [first, second] = parts.map(part => part.toLowerCase());
  return first === 'knowledge' ? ['context.md', 'categories', 'teams'].includes(second) : first !== 'outcomes' && RECORD_FOLDERS.includes(first);
}
