// Refreshing the private copy of a company whose records are kept in Early. Early holds the only real copy, so
// this never merges and never asks: what changed in Early since the last refresh replaces what is here. Tasks,
// outcomes, briefs and meeting settings are replaced one by one. The team is built again beside the copy, with
// the code that opens a company, and then only the files that differ are replaced.
import { randomBytes } from 'node:crypto';
import { disk as fs } from './memory.mjs';
import path from 'node:path';
import { withCompanyConfigLock } from './company-registry.mjs';
import { addressesIn, bringInBriefs, bringInLocations, bringInMeetingSettings, bringInTeam, bringInWork, compare, downloadAll, onlyDisagreesInEarly } from './migrate-open.mjs';
import { downloadLists, idOf, migrationFile, uploadCompany } from './migrate-upload.mjs';
import { digest, json, readConfig, replaceFile, requireThat, store, withRecoverableLock } from './store.mjs';

const TEAM_LISTS = ['departments', 'departmentHeads', 'seats', 'people', 'employees', 'employeeDocuments', 'employeeChanges'];
export const TEAM_KINDS = new Set(['department', 'department-head', 'seat', 'person', 'employee', 'employee-document', 'employee-photo', 'employee-change']);
/** The team's texts: how each is asked for, by its row in Early's list. */
const TEXTS = {
  documents: { kind: 'employee-document', ask: key => { const [employee, kind, name = ''] = key.split('/'); return { employee, kind, key: name }; } },
  photos: { kind: 'employee-photo', ask: key => key },
  employeeChanges: { kind: 'employee-change', ask: key => key }
};
/** What an AI employee's folder holds from Early. Anything else there is left alone. */
const FROM_EARLY = /^(?:(?:role|onboarding|guidance)\.md|persona-config\.json|(?:playbooks|guidance)\/[^/]+\.md)$/;

/** Where this computer keeps what it knows of Early's records for a copy; readable by its owner only. */
export const copyFile = (config, workspace, companyId) => migrationFile(config, workspace, companyId).replace(/([^/\\]+)$/, 'copy-$1');

/** The call that gives one hour of access to the company. The key itself never leaves this computer. */
export function refreshAccess({ state, companyId, pluginVersion, remember }) {
  const next = { version: 1, ...state, key: state.key ?? randomBytes(32).toString('hex') };
  if (!state.key) remember(next);
  return { status: 'needs-access', call: { tool: 'begin_company_access', arguments: { companyId, keyHash: digest(next.key), pluginVersion } } };
}

/**
 * Whether Early keeps shared folders, as its latest answer said: a company without the field is in an Early that does not
 * have them, now or yet. Only setting and sending a folder depends on it. Saving and opening go on with what is known here.
 */
export const folderFeature = state => state.sharedFolders === true;

/**
 * Brings the copy in step with Early. Everything is downloaded before anything is written, and then written by one
 * conversation at a time. A download is thrown away and made again when another conversation refreshed the copy
 * meanwhile, since it may be the older of the two, or when the team changed in Early while it was sent.
 * `current` reads the company here: {state, company, org}.
 */
export async function refreshCompany({ file, current, ...rest }) {
  removeLeftovers(building(rest.config));
  removeTexts(file, rest.remember);
  for (let tries = 1; ; tries += 1) {
    const here = current(), write = await download({ ...here, ...rest });
    if (!write) {
      learnLocations({ file, current, run: rest.run });
      return { status: 'current', updated: 0, differs: [] };
    }
    const result = write !== 'again' && withRecoverableLock(file + '.lock', () => JSON.stringify(current().state) === JSON.stringify(here.state) ? write() : undefined);
    if (result) return result;
    requireThat(tries < 5, here.company.name + ' keeps changing in Early, so nothing was changed here; try again in a moment');
  }
}

/** An older version of this plugin also kept the team's texts here, all of them. */
function removeTexts(file, remember) {
  if (readConfig(file).texts) withRecoverableLock(file + '.lock', () => { const { texts: _texts, ...state } = readConfig(file); remember(state); });
}

/** A copy from before this plugin kept them: the places for outcomes that Early named earlier, although nothing changed since. */
function learnLocations({ file, current, run }) {
  const sharedFolders = () => folderFeature(current().state);
  const missing = ({ department, outcomeStorage }) => {
    // A department that is not here has no places to learn.
    try { return Boolean(outcomeStorage?.length) && run('department-outcome-locations-plan', { functionKey: department, outcomeStorage, sharedFolders: sharedFolders() }).record === true; }
    catch { return false; }
  };
  const unknown = () => Object.entries(current().state.departments ?? {}).map(([department, { outcomeStorage }]) => ({ department, outcomeStorage })).filter(missing);
  if (unknown().length) withRecoverableLock(file + '.lock', () => bringInLocations({ run, lists: new Map([['departments', unknown()]]), note: () => {}, sharedFolders: sharedFolders() }));
}

/**
 * Before the first refresh: sends what changed here while the company was kept in step by the sync, and was not in
 * Early yet, since a refresh replaces it. Nothing is replaced before the user has seen what can't be sent: it
 * returns {status: 'choose', differs} for what changed on both sides, until `keep` says which to keep, and
 * {status: 'unsent', unsent} for what Early did not take, until `accept`. Otherwise nothing.
 */
export async function sendUnsent({ state, company, keep, accept = false, post, run, remember, pluginVersion }) {
  if (state.etags) return undefined;
  const adjust = (plan, lists) => {
    const rows = new Map(lists.get('manifest').map(row => [idOf(row), row]));
    const settled = record => onlyDisagreesInEarly(lists, rows.get(idOf(record)) ?? {}, record.data);
    // The sync never sent seats. They follow the team here, unless a teammate's newer team is about to come in.
    const behind = plan.kept.some(record => ['department', 'department-head', 'person', 'employee'].includes(record.kind));
    const seats = plan.differs.filter(record => record.kind === 'seat' && !settled(record));
    plan.differs = plan.differs.filter(record => record.kind !== 'seat' && !settled(record));
    plan.send = plan.send.filter(({ record }) => rows.get(idOf(record))?.sha256 !== record.sha256 || !record.sha256).filter(({ record }) => !settled(record));
    if (!behind) plan.send.push(...seats.map(record => ({ record, data: { ...record.data, baseRevision: rows.get(idOf(record)).revision } })));
  };
  const result = await uploadCompany({ state: { known: {}, earlyCompanyId: company.earlyCompanyId }, companyId: company.earlyCompanyId, keep, post, pluginVersion, adjust,
    also: ['people', 'departmentHeads', 'seats'], remember: () => {}, read: employees => run('migrate-records', { employees }) });
  if (result.status === 'choose') return { status: 'choose', differs: result.differs };
  const unsent = [...result.refused, ...result.missing];
  if (unsent.length && !accept) return { status: 'unsent', unsent };
  remember({ version: 1, ...state, etags: {} });
  return undefined;
}

/** Downloads what changed; returns the function that writes it, nothing when nothing changed, or 'again'. */
async function download({ state, workspace, company, org, config, post, run, runIn, remember }) {
  const lists = await downloadLists(post, ['manifest', 'company']);
  requireThat(lists.get('company')?.id === company.earlyCompanyId, 'This access is for another company; ask for access again');
  const rows = new Map(lists.get('manifest').map(row => [idOf(row), row]));
  const known = state.etags ?? {};
  const changed = [...rows].filter(([id, row]) => known[id] !== row.etag).map(([, row]) => row);
  const gone = Object.keys(known).filter(id => !rows.has(id));
  const places = lists.get('company').outcomeStorage, sharedFolders = Array.isArray(places);
  // Also when only an update of this plugin, or of Early, brings the company's shared folders, or takes them away.
  const learned = sharedFolders !== folderFeature(state) || Boolean(company.outcomeAddressSupported) !== Boolean(addressesIn(lists.get('company')).outcomeAddressSupported) || (sharedFolders && JSON.stringify(places) !== JSON.stringify(company.outcomeStorage));
  if (!changed.length && !gone.length && !learned) return undefined;

  const has = kind => changed.some(row => row.kind === kind), keys = kind => changed.filter(row => row.kind === kind).map(row => row.key);
  const more = [...TEAM_LISTS, ...(has('company-brief') ? ['companyBrief'] : []), ...(has('meeting-settings') ? ['meetingSettings'] : [])];
  for (const [name, list] of await downloadLists(post, more)) lists.set(name, list);
  const teamChanged = changed.some(row => TEAM_KINDS.has(row.kind)) || gone.some(id => TEAM_KINDS.has(id.split(' ')[0]));
  const removed = new Set(lists.get('employeeDocuments').filter(item => item.removed === true)
    .map(item => [item.employee, item.kind, item.key].filter(Boolean).join('/')));
  const team = {};
  if (teamChanged) for (const [field, { kind, ask }] of Object.entries(TEXTS)) {
    const wanted = [...rows.values()].filter(row => row.kind === kind && !(kind === 'employee-document' && removed.has(row.key)));
    const found = await downloadAll(post, field, wanted.map(row => ask(row.key)));
    // Listed a moment ago and gone now. Without it an AI employee would be only half here.
    if (found.some(item => item.found === false || (field === 'photos' && !item.photo))) return 'again';
    team[field] = found;
  }
  const texts = { tasks: await downloadAll(post, 'tasks', keys('task')), outputs: await downloadAll(post, 'outputs', keys('output')),
    departmentBriefs: await downloadAll(post, 'departmentBriefs', keys('department-brief')),
    ...Object.fromEntries(Object.keys(TEXTS).map(field => [field, team[field] ?? []])) };

  return () => {
    const problems = new Map(), note = (kind, key, message) => problems.set(idOf({ kind, key }), message);
    const early = lists.get('company');
    if (teamChanged || has('company') || learned) {
      const build = teamChanged ? buildTeam({ config, company, early, org, lists, texts, runIn, note }) : undefined;
      try { run('save-refreshed-team', { from: build, company: early }); }
      finally { if (build) fs.rmSync(build, { recursive: true, force: true }); }
      if (early.name !== company.name) renameHere(config, workspace, company.id, early.name);
    }
    bringInLocations({ run, lists, note });
    bringInBriefs({ run, lists, texts, note });
    bringInMeetingSettings({ run, lists, note });
    // Early's version replaces whatever is here, so each is named as it is now.
    bringInWork({ run, lists, texts, note, here: {
      tasks: texts.tasks.length ? new Map(run('task-sync-state', {}).tasks.map(item => [item.taskId, item.sha256])) : new Map(),
      outputs: texts.outputs.length ? new Map(run('output-sync-state', {}).outputs.map(item => [item.outputId, item.sha256])) : new Map() } });

    const differs = compare({ lists, problems, records: run('migrate-records', { employees: lists.get('employees') }).records });
    // One that is not the same yet counts as changed next time, so it is tried again.
    const again = new Set(differs.map(item => idOf({ kind: item.kind, key: item.id === item.kind ? null : item.id })));
    remember({ ...state, sharedFolders, etags: Object.fromEntries([...rows].filter(([id]) => !again.has(id)).map(([id, row]) => [id, row.etag])),
      // Shown and compared when someone here chooses another place for a department's files.
      departments: Object.fromEntries(lists.get('departments').map(({ department, knowledgeStorage, outcomeStorage }) => [department, { knowledgeStorage, outcomeStorage }])) });
    return { status: 'refreshed', updated: changed.length + gone.length, differs };
  };
}

const building = config => path.join(path.dirname(config), 'refreshing');
const HOUR = 60 * 60 * 1000;

/** Removes what a refresh that was stopped by force left behind. One that still runs is far younger than an hour. */
function removeLeftovers(parent) {
  if (!fs.existsSync(parent)) return;
  for (const name of fs.readdirSync(parent)) {
    const folder = path.join(parent, name);
    try {
      if (/^team-[A-Za-z0-9]{6}$/.test(name) && Date.now() - fs.statSync(folder).mtimeMs > HOUR) fs.rmSync(folder, { recursive: true, force: true });
    } catch { /* another refresh removed it, or it is tried again next time */ }
  }
}

/** Builds the team from Early in a folder of its own, and returns that folder. */
function buildTeam({ config, company, early, org, lists, texts, runIn, note }) {
  const parent = building(config);
  fs.mkdirSync(parent, { recursive: true, mode: 0o700 });
  const folder = fs.mkdtempSync(path.join(fs.realpathSync(parent), 'team-'));
  try {
    const data = store(folder);
    data.create(['company.json'], json({ ...company, name: early.name }));
    data.create(['organization', 'organization.json'], json({ ownerId: org.ownerId, humans: [], teams: [], positions: [], hires: [] }));
    bringInTeam({ run: runIn(folder, company.id), lists, texts, note });
    requireThat(data.load(['organization', 'organization.json']).humans.some(person => person.id === org.ownerId),
      'The company\'s owner could not be read from Early, so nothing was changed');
    return folder;
  } catch (error) {
    fs.rmSync(folder, { recursive: true, force: true });
    throw error;
  }
}

const filesIn = (root, parts = []) => {
  const at = path.join(root, ...parts);
  return !fs.existsSync(at) ? [] : fs.readdirSync(at, { withFileTypes: true }).flatMap(entry => entry.name.startsWith('.') ? []
    : entry.isDirectory() ? filesIn(root, [...parts, entry.name]) : entry.isFile() ? [[...parts, entry.name]] : []);
};

/** Replaces the team here with the one built in `from`, file by file, and takes over the company's own fields. */
export function saveRefreshedTeam({ data, company, org, from, early }) {
  if (from !== undefined) {
    const built = store(from), next = built.load(data.orgPath);
    // Departments that came here before their internal ID was worked out from their key have another one, and keep it.
    const own = new Map(org.teams.map(team => [team.functionKey, team.id]));
    let text = built.read(data.orgPath);
    for (const team of next.teams) if (own.has(team.functionKey)) text = text.replaceAll(JSON.stringify(team.id), JSON.stringify(own.get(team.functionKey)));
    const roleOf = hire => hire && JSON.stringify([hire.roleId, hire.roleVersion ?? null, hire.roleSource ?? null]);
    const roles = list => new Map([...list.hires, ...(list.retiredHires ?? [])].map(hire => [hire.id, roleOf(hire)]));
    const before = roles(org), after = roles(next), people = data.peoplePath;
    const files = filesIn(from, ['organization']).filter(parts => parts.join('/') !== data.orgPath.join('/'));
    for (const parts of files) {
      const [id, folder] = parts.slice(people.length);
      // The role as it was hired stays: this plugin's Talent pool may no longer have that version.
      if (folder === 'catalog' && before.get(id) === after.get(id) && data.isFile(parts)) continue;
      const value = built.read(parts);
      if (data.read(parts, true) !== value) data.write(parts, value);
    }
    const wanted = new Set(files.map(parts => parts.join('/')));
    for (const id of after.keys()) for (const parts of filesIn(data.root, [...people, id])) {
      if (FROM_EARLY.test(parts.slice(people.length + 1).join('/')) && !wanted.has(parts.join('/'))) data.remove(parts);
    }
    // Last: it names the people and AI employees whose files are now all here.
    if (data.read(data.orgPath) !== text) data.write(data.orgPath, text);
  }
  const fields = Object.fromEntries(['name', 'timeZone', 'timeZoneSetAt', 'renamedAt'].filter(field => early[field]).map(field => [field, early[field]]));
  if (Array.isArray(early.outcomeStorage)) fields.outcomeStorage = early.outcomeStorage;
  const { outcomeAddressSupported: known, ...rest } = company, now = addressesIn(early);
  if (known !== now.outcomeAddressSupported || Object.entries(fields).some(([field, value]) => JSON.stringify(company[field]) !== JSON.stringify(value))) data.write(['company.json'], json({ ...rest, ...fields, ...now }));
  return { status: 'saved' };
}

/** This computer's list of companies shows the name a teammate gave it. */
function renameHere(config, workspace, companyId, name) {
  withCompanyConfigLock(config, () => {
    const settings = readConfig(config);
    if (!settings.companies?.some(entry => entry.id === companyId && entry.workspace === workspace)) return;
    replaceFile(config, json({ ...settings, companies: settings.companies.map(entry => entry.id === companyId && entry.workspace === workspace ? { ...entry, name } : entry) }));
  });
}
