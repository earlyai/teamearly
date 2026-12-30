// The working copy that an earlier build made of a company in Early. Once Early has all that was changed in it, it isn't used
// any more: this computer keeps only the company's settings, as for one that never had a copy. The copy is only read from then
// on, for the files that Early never had, and it is removed only when the user says so and nothing is only there.
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import { withCompanyConfigLock } from './company-registry.mjs';
import { changeSettings, companyIdAt, placeOf } from './company-settings.mjs';
import { disk as fs } from './memory.mjs';
import { carrySettings, connectedAs, goesOnIn, settingsFrom, withMovedFolder } from './migrate-open.mjs';
import { movedFolderHere } from './moved-folder.mjs';
import { digest, json, readConfig, replaceFile, requireThat } from './store.mjs';

const real = folder => { try { return fs.realpathSync(folder); } catch { return undefined; } };
const inside = (folder, parent) => folder === parent || folder.startsWith(parent + path.sep);
const entryOf = (config, companyId) => readConfig(config).companies?.find(entry => entry.id === companyId && companyIdAt(config, entry.workspace) === companyId);

/** The copy that this computer still has of a company without a folder: {path, id, sha256}, or undefined. */
export const earlierCopyOf = (config, companyId) => entryOf(config, companyId)?.earlierCopy;

/** What the folder holds, as one digest. The dashboard is left out, as it is made from the rest; so is what macOS adds to a folder that is looked at. */
function digestOf(root) {
  const files = (...parts) => fs.readdirSync(path.join(root, ...parts), { withFileTypes: true }).filter(({ name }) => name !== '.DS_Store' && (parts.length || name !== 'dashboard'))
    .flatMap(entry => entry.isDirectory() ? files(...parts, entry.name) : [[[...parts, entry.name].join('/'), entry.isFile() ? digest(fs.readFileSync(path.join(root, ...parts, entry.name))) : null]]);
  return digest(json(files().sort(([a], [b]) => a < b ? -1 : 1)));
}

/** What is in a copy and not in Early, by kind, from what a preview of a move says of it; {} when there is nothing. */
export const onlyIn = ({ stays: { outcomeFiles, meetings, knowledgeFiles, otherFiles }, refused }) => Object.fromEntries(Object.entries({
  outcomeFiles, meetings: meetings ?? 0, knowledgeFiles, otherFiles, records: refused.map(({ name, reason }) => ({ name, reason }))
}).filter(([, found]) => Array.isArray(found) ? found.length : found));

/** Goes on without the copy at `workspace`, which has nothing left to send. A run that stopped starts over, as the list of companies is changed last. */
export function leaveCopy({ config, workspace, company, org }) {
  const companyId = company.earlyCompanyId, place = placeOf(config, companyId), wasMoved = company.savesDirectly !== true;
  const isCopy = entry => real(entry.workspace) === workspace, listed = readConfig(config).companies?.find(isCopy);
  // A teammate who opened it from Early may have the folder that it was in too.
  const folder = wasMoved && !listed?.previousWorkspace ? movedFolderHere(readConfig(config), { id: companyId, outcomeStorage: company.outcomeStorage }) : undefined;
  const own = settingsFrom({ from: workspace, local: company, org, sameCompany: true }), first = listed?.previousWorkspace ?? folder?.root;
  // A copy never got the conversations from before the move: the folder that the company was in has them.
  const older = first && fs.existsSync(first) ? settingsFrom({ from: first, local: company, org, sameCompany: false }).conversations : {};
  changeSettings(config, companyId, now => ({ ...now, name: company.name, ownerId: org.ownerId, timeZone: company.timeZone, ...(wasMoved ? { movedFromFolder: true } : {}),
    formerId: folder?.sameCompany ? folder.formerId : company.id,
    conversations: { ...older, ...own.conversations, ...now.conversations }, knowledgeFolders: { ...own.knowledgeFolders, ...now.knowledgeFolders } }));
  carrySettings({ from: workspace, to: place, sameCompany: true, departments: [], people: org.humans.map(person => person.id) })();
  const sha256 = digestOf(workspace);
  withCompanyConfigLock(config, () => {
    const before = readConfig(config), old = before.companies?.find(isCopy), previousWorkspace = old?.previousWorkspace ?? first;
    let settings = connectedAs(before, company.id, companyId);
    if (folder) settings = withMovedFolder(settings, companyId, folder);
    if (wasMoved && previousWorkspace && fs.existsSync(previousWorkspace)) settings = goesOnIn(settings, companyId, previousWorkspace);
    const wasDefault = settings.defaultWorkspace && [workspace, folder?.root].includes(real(settings.defaultWorkspace));
    replaceFile(config, json({ ...settings, companies: [...(settings.companies ?? []).filter(entry => !isCopy(entry) && entry.id !== companyId && !(folder && real(entry.workspace) === folder.root)),
      { id: companyId, name: company.name, workspace: place, ...(old?.humanId ? { humanId: old.humanId } : {}), ...(previousWorkspace ? { previousWorkspace } : {}), earlierCopy: { path: workspace, id: company.id, sha256 } }],
    ...(wasDefault ? { defaultWorkspace: place, defaultCompanyId: companyId } : {}) }));
  });
  return { companyId, previousWorkspace: entryOf(config, companyId).previousWorkspace };
}

/** Every folder that this computer uses for a company, for its files or as the company itself. */
function foldersInUse(config) {
  const settings = readConfig(config), text = value => typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(text) : [];
  const beside = path.join(path.dirname(path.resolve(config)), 'companies');
  const foldersOf = name => {
    try { return text(readConfig(path.join(beside, name)).knowledgeFolders); }
    catch { throw new Error('The settings of another company on this computer can\'t be read, so its folders aren\'t known: ' + name + '. Nothing was removed'); }
  };
  const kept = !fs.existsSync(beside) ? [] : fs.readdirSync(beside).filter(name => name.endsWith('.json')).flatMap(foldersOf);
  return [...(settings.companies ?? []).flatMap(({ workspace, previousWorkspace }) => text([workspace, previousWorkspace])), ...text(settings.outcomeStorage), ...kept]
    .filter(path.isAbsolute).map(folder => real(folder)).filter(Boolean);
}

/** Removes the copy after the user's yes (`confirmed`), and otherwise only says which folder that would be. `onlyThere(copy)` gives what is only in it. */
export function removeCopy({ config, company, confirmed, onlyThere }) {
  const copy = earlierCopyOf(config, company.id), answer = { company: { id: company.id, name: company.name }, folder: copy?.path };
  requireThat(copy, company.name + ' has no earlier copy on this computer');
  const forget = () => withCompanyConfigLock(config, () => {
    const settings = readConfig(config);
    replaceFile(config, json({ ...settings, companies: settings.companies.map(({ earlierCopy, ...entry }) => entry.id === company.id || !earlierCopy ? entry : { ...entry, earlierCopy }) }));
  });
  if (!fs.existsSync(copy.path)) { forget(); return { status: 'removed', ...answer }; }
  const nothing = '. Nothing was removed';
  requireThat(real(copy.path) === copy.path, 'The folder ' + copy.path + ' is a link now' + nothing);
  requireThat(!foldersInUse(config).some(folder => inside(folder, copy.path)), 'A folder in ' + copy.path + ' is still used for a company' + nothing);
  requireThat(!Object.keys(onlyThere(copy)).length, 'Something of ' + company.name + ' is only in that folder, ' + copy.path + nothing);
  requireThat(digestOf(copy.path) === copy.sha256, 'Something in ' + copy.path + ' was changed since the company went on without it' + nothing);
  if (!confirmed) return { status: 'preview', ...answer };
  // At once under another name, so that a stopped run never leaves half a company in its place.
  const leaving = path.join(path.dirname(copy.path), '.teamearly-removing-' + randomBytes(8).toString('hex'));
  fs.renameSync(copy.path, leaving);
  forget();
  try { fs.rmSync(leaving, { recursive: true, force: true }); }
  catch { return { status: 'removed', ...answer, left: leaving }; }
  return { status: 'removed', ...answer };
}
