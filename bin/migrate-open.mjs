// The last step of a move: opening the company from Early in a private folder of its own. The folder is built
// beside its final place and gets its name only once everything is in it, so a stopped run never leaves half a
// company. It keeps the company's ID, so what this computer remembers about the company still fits.
import { createdInEarly, worksDirectly } from './backend.mjs';
import { randomBytes, randomUUID } from 'node:crypto';
import { disk as fs, holdInMemory, letGo } from './memory.mjs';
import os from 'node:os';
import path from 'node:path';
import { assistantSettings } from './assistant-setup.mjs';
import { withCompanyConfigLock } from './company-registry.mjs';
import { changeSettings, companyIdAt, companySettings, companyWithoutFolder, placeOf } from './company-settings.mjs';
import { departmentStorage } from './department-knowledge.mjs';
import { REMOVED_GUIDANCE_DIGEST } from './employee-history.mjs';
import { downloadLists, idOf, seatName } from './migrate-upload.mjs';
import { documentItemKey, DOWNLOAD_MAX } from './output-sync.mjs';
import { assistantPlaybooks } from './personal-assistant.mjs';
import { stampRecord } from './record-metadata.mjs';
import { movedFolderHere } from './moved-folder.mjs';
import { THIS_COMPUTER, withConnected } from './outcome-storage.mjs';
import { takesFiles, teamFolder } from './shared-drives.mjs';
import { absolute, json, readConfig, replaceFile, requireThat, store } from './store.mjs';
import { LOCAL_TASK_FIELDS } from './task-sync.mjs';

const LISTS = ['manifest', 'company', 'companyBrief', 'meetingSettings', 'departments', 'departmentHeads', 'seats', 'people', 'employees', 'employeeDocuments', 'employeeChanges'];
/** Where a department keeps its knowledge and outcomes on this computer; Early never has these. */
const DEPARTMENT_SETTINGS = ['storage.json', 'outcome-storage.json'];
/** Early has no digest to compare for a photo here, and never changes a recorded change. */
const NOT_COMPARED = new Set(['company', 'employee-photo', 'employee-document-event', 'employee-change']);

const inside = (parent, child) => {
  const relative = path.relative(parent, child);
  return relative === '' || (relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative));
};
const realPath = value => { try { return fs.realpathSync(value); } catch { return path.resolve(value); } };

/** The private folder a company gets when nobody chose one: TeamEarly/<name> in the user's Documents, as a new company's. */
export function privateFolder(name, home = os.homedir()) {
  const documents = process.env.EARLY_TEAMS_DOCUMENTS || path.join(home, 'Documents'), parent = path.join(fs.existsSync(documents) ? documents : home, 'TeamEarly');
  const base = name.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').replace(/^[. ]+|[. ]+$/g, '') || 'Company';
  for (let number = 1; ; number += 1) {
    const folder = path.join(parent, base + (number === 1 ? '' : ' ' + number));
    if (!fs.existsSync(folder)) return folder;
  }
}

/** Where this folder's company continues, or undefined while it was not opened from Early. */
export const movedTo = state => typeof state?.movedTo?.workspace === 'string' ? state.movedTo.workspace : undefined;

const companyAt = folder => { try { return JSON.parse(fs.readFileSync(path.join(folder, 'company.json'), 'utf8')); } catch { return undefined; } };

/** Every record named, in as many downloads as they need. */
export async function downloadAll(post, field, wanted) {
  const all = [];
  let left = [...wanted];
  while (left.length) {
    const asked = left.slice(0, DOWNLOAD_MAX);
    const body = await post('download', { tasks: [], outputs: [], [field]: asked }, 'send the company');
    const found = body?.[field], remaining = body?.remaining?.[field] ?? [];
    requireThat(Array.isArray(found) && found.length > 0 && found.length + remaining.length === asked.length, 'Early returned an unexpected download result');
    all.push(...found);
    left = left.slice(found.length);
  }
  return all;
}

/** Everything Early has of the company: its lists, and the text of every record they name, or only of those that `wanted(row)` asks for. */
export async function downloadCompany(post, wanted = () => true) {
  const lists = await downloadLists(post, LISTS);
  const keys = kind => lists.get('manifest').filter(row => row.kind === kind && wanted(row)).map(row => row.key);
  const documents = withoutRemoved(lists).map(({ employee, kind, key }) => ({ employee, kind, key: key ?? '' }));
  const texts = {};
  for (const [field, wanted] of Object.entries({ documents, tasks: keys('task'), outputs: keys('output'), departmentBriefs: keys('department-brief'),
    photos: keys('employee-photo'), employeeChanges: keys('employee-change') })) texts[field] = await downloadAll(post, field, wanted);
  return { lists, texts };
}

const withoutRemoved = lists => lists.get('employeeDocuments').filter(item => item.removed !== true);

/** Fills an empty company with Early's team; `note(kind, key, message)` hears what could not come in. */
export function bringInTeam({ run, lists, texts, note }) {
  const team = { departments: lists.get('departments'), heads: lists.get('departmentHeads'), people: lists.get('people'), employees: lists.get('employees'), documents: withoutRemoved(lists) };
  const { reviewToken } = run('import-team', team);
  const imported = run('save-import-team', { ...team, reviewToken });
  for (const [list, kind, key] of [['departments', 'department', 'functionKey'], ['people', 'person', 'person'], ['employees', 'employee', 'employee'], ['heads', 'department-head', 'functionKey']]) {
    for (const item of imported[list]) if (item.status === 'refused') note(kind, item[key], item.message);
  }
  const wanted = Object.fromEntries(imported.documents.map(item => [documentItemKey(item), item.localSha256]));
  save({ run, lists, note }, { documents: texts.documents.filter(item => Object.hasOwn(wanted, documentItemKey({ ...item, key: item.key ?? '' }))) }, { documents: wanted });
  run('save-opened-details', { seats: lists.get('seats').filter(seat => !leftBehind(lists, seat)), employees: team.employees, photos: texts.photos.filter(item => item.photo),
    changes: texts.employeeChanges.filter(item => item.found !== false) });
}

/** Saves what a download returned. `expected` is what is here now, by kind: only that version is replaced. */
function save({ run, lists, note }, given, expected) {
  const locations = Object.fromEntries(lists.get('departments').filter(item => Array.isArray(item.outcomeStorage))
    .map(item => [item.department, item.outcomeStorage.map(({ id, label, default: isDefault }) => ({ id, label, default: isDefault }))]));
  const departments = lists.get('departments').map(item => item.department);
  const result = run('save-download', { tasks: [], outputs: [], ...given, expected: { tasks: {}, outputs: {}, documents: {}, ...expected }, locations, departments });
  for (const item of result.tasks) if (['refused', 'missing'].includes(item.status)) note('task', item.taskId, item.message ?? 'Early did not send it');
  for (const item of result.outputs) if (['refused', 'missing'].includes(item.status)) note('output', item.outputId, item.message ?? 'Early did not send it');
  for (const item of result.documents ?? []) if (['refused', 'missing'].includes(item.status)) note('employee-document', [item.employee, item.kind, item.key].filter(Boolean).join('/'), item.message ?? 'Early did not send it');
}

/** Tasks first: an outcome may name one. `here` has the digest of each one that is already here, by ID. */
export function bringInWork({ run, lists, texts, note, here = { tasks: new Map(), outputs: new Map() } }) {
  const now = (items, field, digests) => Object.fromEntries(items.map(item => [item[field], digests.get(item[field]) ?? null]));
  if (texts.tasks.length) save({ run, lists, note }, { tasks: texts.tasks }, { tasks: now(texts.tasks, 'task', here.tasks) });
  if (texts.outputs.length) save({ run, lists, note }, { outputs: texts.outputs }, { outputs: now(texts.outputs, 'output', here.outputs) });
}

export function bringInBriefs({ run, lists, texts, note }) {
  const brief = (ref, item) => {
    if (!(item?.revision > 0)) return;
    const args = { ...ref, content: item.content, earlyRevision: item.revision, sha256: item.sha256 };
    try {
      const current = run('read-context', { ...ref, full: true });
      if (current.exists && current.sha256 === item.sha256) run('mark-context-synced', { ...ref, earlyRevision: item.revision, sha256: item.sha256, earlySha256: item.sha256 });
      else run('save-import-context', { ...args, reviewToken: run('import-context', args).reviewToken });
    }
    catch (error) { note(ref.functionKey ? 'department-brief' : 'company-brief', ref.functionKey ?? null, error.message); }
  };
  brief({ scope: 'company' }, lists.get('companyBrief'));
  for (const item of texts.departmentBriefs) brief({ scope: 'department', functionKey: item.department }, item);
}

export function bringInMeetingSettings({ run, lists, note }) {
  const settings = lists.get('meetingSettings');
  if (!(settings?.revision > 0)) return;
  const args = { mode: settings.mode, categories: settings.categories, earlyRevision: settings.revision, sha256: settings.sha256 };
  try {
    const current = run('meeting-workflow', {});
    if (current.configured && current.sha256 === settings.sha256) run('mark-meeting-settings-synced', { earlyRevision: settings.revision, sha256: settings.sha256, earlySha256: settings.sha256 });
    else run('save-import-meeting-settings', { ...args, reviewToken: run('import-meeting-settings', args).reviewToken });
  }
  catch (error) { note('meeting-settings', null, error.message); }
}

/** The places each department has for its outcomes, by name: each user connects their own folder for one later. */
export function bringInLocations({ run, lists, note, sharedFolders = Array.isArray(lists.get('company')?.outcomeStorage) }) {
  for (const { department, outcomeStorage } of lists.get('departments')) {
    if (!Array.isArray(outcomeStorage)) continue;
    try { run('mark-outcome-locations-synced', { functionKey: department, outcomeStorage, sharedFolders }); }
    catch (error) { note('department', department, error.message); }
  }
}

const holderRetired = (lists, seat) => Boolean(seat.holder) && lists.get('employees').some(item => item.employee === seat.holder && item.retiredAt);
/** A regular seat goes when its AI employee retires. One still in Early was left by a computer that did not send that. */
const leftBehind = (lists, seat) => !seat.removed && !['ceo', 'function-lead'].includes(seat.kind) && holderRetired(lists, seat);

/** What a record is called, for one that is not here. */
function namesOf(lists) {
  const names = new Map([...lists.get('employees').map(item => ['employee ' + item.employee, item.name]), ...lists.get('people').map(item => ['person ' + item.person, item.name]),
    ...lists.get('departments').map(item => ['department ' + item.department, item.name])]);
  for (const seat of lists.get('seats')) names.set('seat ' + seat.seat, seatName({ ...seat, holder: names.get('employee ' + seat.holder) ?? names.get('person ' + seat.holder), department: names.get('department ' + seat.department) }));
  return row => names.get(idOf(row)) ?? names.get('employee ' + String(row.key).split('/')[0]) ?? names.get('department ' + row.key);
}

/** The departments whose head in Early is not who their head seat there still names. */
function departmentsBehind(lists) {
  const personOf = new Map(lists.get('employees').map(item => [item.employee, item.pairedPerson ?? null]));
  return new Set(lists.get('departmentHeads').filter(head => {
    const seat = lists.get('seats').find(item => !item.removed && item.kind === 'function-lead' && item.department === head.department);
    const holder = head.holderKey ?? null;
    return seat && (seat.holder ?? null) !== holder && (holder === null || personOf.get(seat.holder) !== holder);
  }).map(head => head.department));
}

/**
 * Records that disagree with each other in Early, with nothing wrong here: a department's head has a record of its
 * own, so the seat and the AI employees around it may still name the one before, and a person shows their seat's
 * title and department until they have their own. `data` is the record here.
 */
export function onlyDisagreesInEarly(lists, row, data) {
  const same = (item, fields) => fields.every(field => JSON.stringify(item[field] ?? null) === JSON.stringify(data[field] ?? null));
  if (row.kind === 'person') {
    const person = lists.get('people').find(item => item.person === row.key);
    return Boolean(person) && same(person, ['name', ...['title', 'department'].filter(field => (person[field] ?? null) !== null)]);
  }
  if (row.kind === 'employee') {
    const employee = lists.get('employees').find(item => item.employee === row.key), behind = departmentsBehind(lists);
    return Boolean(employee) && [employee.department, data.department].some(department => behind.has(department)) &&
      same(employee, ['name', 'role', 'responsibilities', 'title', 'schedules', 'pairedPerson', 'virtualMePlaybook', 'newHire', 'workflowCount', 'retiredAt']);
  }
  const seat = row.kind === 'seat' && lists.get('seats').find(item => item.seat === row.key);
  // A leadership seat stays open when its AI employee retires, and Early may still name who held it.
  if (seat && seat.kind === 'ceo' && holderRetired(lists, seat) && !data.holder) return same(seat, ['title', 'kind', 'department', 'role', 'reportsTo', 'approvedBy']);
  return Boolean(seat) && seat.kind === 'function-lead' && lists.get('departmentHeads').some(head => head.department === seat.department) &&
    same(seat, ['kind', 'department', 'role', 'reportsTo', 'approvedBy']);
}

/** What is not the same here as in Early, by name: a record that could not come in, or that a teammate just changed. */
export function compare({ lists, records, problems }) {
  const here = new Map(records.map(record => [idOf(record), record])), nameOf = namesOf(lists);
  const goneSeats = new Set(lists.get('seats').filter(seat => seat.removed || leftBehind(lists, seat)).map(seat => seat.seat));
  return lists.get('manifest').flatMap(row => {
    if (NOT_COMPARED.has(row.kind) || row.sha256 === REMOVED_GUIDANCE_DIGEST || (row.kind === 'seat' && goneSeats.has(row.key))) return [];
    const record = here.get(idOf(row)), problem = problems.get(idOf(row));
    if (!problem && record && (record.sha256 === row.sha256 || onlyDisagreesInEarly(lists, row, record.data))) return [];
    return [{ kind: row.kind, id: row.key ?? row.kind, name: record?.name ?? nameOf(row) ?? row.key ?? row.kind, reason: problem ?? (record ? 'it is not the same as in Early' : 'it did not come in') }];
  });
}

/** What this computer remembers about the company: where departments keep things, and people's assistant setup. */
export function carrySettings({ from, to, sameCompany, departments, people }) {
  if (sameCompany) for (const department of departments) for (const name of DEPARTMENT_SETTINGS) {
    const parts = ['knowledge', 'teams', department, name], saved = store(from).read(parts, true);
    if (saved !== undefined) store(to).write(parts, saved);
  }
  return () => {
    for (const person of people) for (const { id } of assistantPlaybooks.filter(book => book.requiresSetup)) {
      const saved = assistantSettings(from, person, id)?.read();
      if (saved) assistantSettings(realPath(to), person, id, true).save(saved);
    }
  };
}

/** This computer's list of companies names the new folder, remembers the old one for its files, and keeps the default. */
function register({ config, company, from, to, then = settings => settings }) {
  withCompanyConfigLock(config, () => {
    const settings = readConfig(config), same = (a, b) => realPath(a) === realPath(b);
    const old = (settings.companies ?? []).find(entry => same(entry.workspace, from)) ?? settings.companies?.find(entry => entry.id === company.id);
    const companies = (settings.companies ?? []).filter(entry => entry !== old && entry.id !== company.id);
    companies.push({ id: company.id, name: company.name, workspace: to, ...(old?.humanId ? { humanId: old.humanId } : {}), previousWorkspace: from });
    const wasDefault = settings.defaultWorkspace && same(settings.defaultWorkspace, from);
    replaceFile(config, json({ ...then(settings), companies, ...(wasDefault ? { defaultWorkspace: to, defaultCompanyId: company.id } : {}) }));
  });
}

/** Whether this Early keeps the addresses of shared folders; see keepsAddresses. */
export const addressesIn = early => early.outcomeAddressSupported === true ? { outcomeAddressSupported: true } : {};
/** What Early keeps of the company itself, as its folder has it. */
export const companyFields = (early, companyId) => ({ name: early.name, earlyCompanyId: companyId, openedFromEarly: true, ...(Array.isArray(early.outcomeStorage) ? { outcomeStorage: early.outcomeStorage } : {}), ...addressesIn(early),
  ...Object.fromEntries(['timeZone', 'timeZoneSetAt', 'renamedAt'].filter(field => early[field]).map(field => [field, early[field]])) });

/** Builds the company in `staging` from what Early sent, and returns what is not the same there. `then(org)` runs before that is checked. */
function build({ staging, company, ownerId, lists, texts, runIn, then = () => {} }) {
  const data = store(staging);
  data.create(['company.json'], json(company));
  data.create(['organization', 'organization.json'], json({ ownerId, humans: [], teams: [], positions: [], hires: [] }));
  const run = runIn(staging, company.id);
  const problems = new Map(), given = { run, lists, texts, note: (kind, key, message) => problems.set(idOf({ kind, key }), message) };
  for (const bringIn of [bringInTeam, bringInWork, bringInBriefs, bringInMeetingSettings]) bringIn(given);
  const org = data.load(['organization', 'organization.json']);
  requireThat(org.humans.some(person => person.id === ownerId), 'The company\'s owner could not be opened from Early, so nothing was changed');
  then(org);
  bringInLocations(given);
  return compare({ lists, problems, records: run('migrate-records', { employees: lists.get('employees') }).records });
}

/** Where the company will be, and the folder beside it where it is built first. */
function newPlaces(folder, name) {
  const target = folder === undefined ? privateFolder(name) : absolute(folder);
  requireThat(!fs.existsSync(target), 'Choose a new folder: ' + target + ' is already there');
  return { target, staging: () => { fs.mkdirSync(path.dirname(target), { recursive: true });
    return path.join(fs.realpathSync(path.dirname(target)), '.teamearly-opening-' + randomBytes(8).toString('hex')); } };
}

/** The answer when this computer has the company already. A folder that was never opened from Early has to be moved first. */
export function alreadyOpen(config, companyId) {
  const settings = readConfig(config);
  const here = [...(settings.companies ?? []).map(entry => entry.workspace), settings.defaultWorkspace].filter(Boolean)
    .map(workspace => ({ workspace, company: companyAt(workspace) })).filter(({ company }) => company?.earlyCompanyId === companyId);
  const kept = companySettings(config, companyId);
  if (kept && settings.companies?.some(entry => entry.id === companyId && companyIdAt(config, entry.workspace) === companyId)) return { status: 'already-open', company: { id: companyId, name: kept.name } };
  const found = here.find(({ company }) => company.openedFromEarly === true) ?? here[0];
  if (!found) return undefined;
  requireThat(found.company.openedFromEarly === true, found.company.name + ' is on this computer already, in ' + found.workspace +
    '. Run migrate-start with moved on that folder, so that what only it has reaches Early first');
  return { status: 'already-open', workspace: realPath(found.workspace), company: { id: found.company.id, name: found.company.name } };
}

const plainText = value => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').toLowerCase() : '';
/** Who a signed-in email is among the company's people. */
const personOf = (people, email) => plainText(email) ? people.find(person => plainText(person.account?.email) === plainText(email)) : undefined;

const named = ({ person, name, title, department }) => ({ person, name, title: title ?? null, department: department ?? null });
/** Who a signed-in email is: {person}, or {person: null, people} with everyone who has no account yet. */
const whoIs = (people, me) => ({ person: me ? { person: me.person, name: me.name } : null, ...(me ? {} : { people: people.filter(person => !person.account).map(named) }) });
/** The same for the company that `post` reaches, as Early has it now. */
export const signedInAs = async (post, account) => { const people = (await downloadLists(post, ['people'])).get('people'); return whoIs(people, personOf(people, account)); };

/**
 * The company's owner among its people: by their Early account, else by their name. Early may not know either, such as when
 * the owner never connected an account; then it is who created the company, as it is on every other computer that has it.
 * Undefined when nothing tells which of several people it is.
 */
export function ownerAmong(people, owner) {
  const named = people.filter(person => owner && plainText(person.name) === plainText(owner.name));
  const oldest = list => [...list].sort((a, b) => (Date.parse(a.createdAt) || Infinity) - (Date.parse(b.createdAt) || Infinity) || 0)[0];
  return personOf(people, owner?.email) ?? (named.length === 1 ? named[0] : undefined) ?? oldest(people.filter(person => person.createdBy === person.person)) ?? (people.length === 1 ? people[0] : undefined);
}

/**
 * Opens a company that is kept in Early on a computer that does not have it, in a private folder. Nothing is created in
 * Early. When Early's records don't tell which person the owner is, nothing is opened and `choose-owner` lists the people;
 * `ownerId` is the one the user then named. `account` is the signed-in email: the person it belongs to becomes this computer's
 * person, or `userId` when no account is linked yet. `makeDefault` false or true decides that instead of being the first company.
 * `prepared(workspace, company)` keeps this computer's access for the copy before anyone can use it. With `withoutFolder`, a company
 * that was created in Early, or with the switch one that moved there, gets no folder: only this computer's settings are kept, by its ID; see company-settings.mjs.
 */
export async function openFromEarly({ companyId, folder, account, ownerId, userId, makeDefault, timeZone, config, runIn, post, forget, prepared, withoutFolder = false }) {
  const only = withoutFolder ? await downloadLists(post, ['company', 'people']) : undefined, created = only && createdInEarly(companyId, only.get('people').map(({ person }) => person)), bare = only && (created || worksDirectly());
  const { lists, texts } = only && (bare || !only.get('people').length) ? { lists: only } : await downloadCompany(post);
  const early = lists.get('company'), people = lists.get('people');
  requireThat(early?.id === companyId, 'This access is for another company; make the call again');
  requireThat(early.migratedAt, early.name + ' has not moved to Early yet, so it can\'t be opened from there');
  // Creating it stopped before its owner was saved. Only the owner can go on with that.
  if (!people.length) return { status: 'unfinished', company: { name: early.name }, owner: early.owner?.name ?? null, yours: plainText(account) !== '' && plainText(early.owner?.email) === plainText(account) };
  const owner = ownerAmong(people, early.owner) ?? people.find(person => person.person === ownerId);
  requireThat(owner || ownerId === undefined, 'owner must be one of the listed people');
  if (!owner) return { status: 'choose-owner', owner: early.owner?.name ?? null, people: people.map(named) };
  const me = personOf(people, account) ?? people.find(person => person.person === userId);
  /** Lists the company on this computer, once `place` has put it at `workspace`; when another conversation opened it meanwhile, that one stays. */
  const list = (company, place, moved) => withCompanyConfigLock(config, () => {
    const meanwhile = alreadyOpen(config, companyId);
    if (meanwhile) return meanwhile;
    const settings = moved ? withMovedFolder(readConfig(config), companyId, moved) : readConfig(config), first = !settings.companies?.length && !settings.defaultWorkspace, workspace = place();
    prepared(workspace, company);
    const old = moved && settings.companies.find(entry => realPath(entry.workspace) === moved.root), humanId = me?.person ?? old?.humanId;
    const wasDefault = old && settings.defaultWorkspace && realPath(settings.defaultWorkspace) === moved.root;
    replaceFile(config, json({ ...settings, companies: [...(settings.companies ?? []).filter(entry => entry.id !== company.id && entry !== old), { id: company.id, name: company.name, workspace, ...(humanId ? { humanId } : {}), ...(moved ? { previousWorkspace: moved.root } : {}) }],
      ...(makeDefault ?? (first || wasDefault) ? { defaultWorkspace: workspace, defaultCompanyId: company.id } : {}) }));
    return undefined;
  });
  const opened = (company, more) => ({ status: 'opened', company: { id: company.id, name: company.name }, ...more, ...whoIs(people, me) });
  if (bare) {
    requireThat(folder === undefined, 'Leave out path: the company is only in Early, so it gets no folder on this computer');
    const moved = created ? undefined : movedFolderHere(readConfig(config), early);
    changeSettings(config, companyId, now => ({ ...now, name: early.name, ownerId: owner.person, timeZone: early.timeZone ?? timeZone, ...(created ? {} : { movedFromFolder: true }), ...(moved?.sameCompany ? { formerId: moved.formerId } : {}) }));
    const place = placeOf(config, companyId), company = companyWithoutFolder(config, place);
    const other = list(company, () => place, moved);
    forget();
    return other ?? opened(company);
  }
  const { target, staging: stagingFolder } = newPlaces(folder, early.name), staging = stagingFolder(), parent = path.dirname(staging);
  // What a run that was killed left there. Another conversation's that is still being built is far younger than an hour.
  for (const name of fs.readdirSync(parent)) {
    const left = path.join(parent, name);
    if (/^\.teamearly-opening-[0-9a-f]{16}$/.test(name) && Date.now() - fs.statSync(left).mtimeMs > 60 * 60 * 1000) fs.rmSync(left, { recursive: true, force: true });
  }
  try {
    const company = stampRecord({ id: 'company_' + randomUUID(), schemaVersion: 2, timeZone, ...companyFields(early, companyId),
      ...(createdInEarly(companyId, people.map(({ person }) => person)) ? { savesDirectly: true } : {}) }, null, early.createdAt ?? new Date().toISOString());
    fs.mkdirSync(staging, { mode: 0o700 });
    const differs = build({ staging, company, ownerId: owner.person, lists, texts, runIn });
    const other = list(company, () => { fs.renameSync(staging, target); return realPath(target); });
    if (other) fs.rmSync(staging, { recursive: true, force: true });
    forget();
    return other ?? opened(company, { workspace: realPath(target), differs });
  } catch (error) {
    fs.rmSync(staging, { recursive: true, force: true });
    throw error;
  }
}

/** What this computer keeps of a company that was in the folder `from`: which conversations worked on its tasks, and where its departments' own knowledge folders are. */
export function settingsFrom({ from, local, org, sameCompany }) {
  const data = store(from), read = callback => { try { return callback(); } catch { return undefined; } }; // A damaged file stays there, and its record was named before the move.
  const conversations = Object.fromEntries(data.dirs(['work']).flatMap(id => {
    const task = read(() => data.load(['work', id, 'task.json'])), kept = LOCAL_TASK_FIELDS.filter(field => task?.[field] !== undefined);
    return kept.length ? [[id, Object.fromEntries(kept.map(field => [field, task[field]]))]] : [];
  }));
  const knowledgeFolders = Object.fromEntries((sameCompany ? org.teams : []).flatMap(({ functionKey }) => {
    const { root = null, briefRoot = null, label } = read(() => departmentStorage(data, local.id, functionKey).config) ?? {};
    return root || briefRoot ? [[functionKey, { root, briefRoot, ...(label === undefined ? {} : { label }), folder: local.id }]] : [];
  }));
  return { conversations, knowledgeFolders };
}

/** The settings of a teammate who has the folder that the company was in: it is connected when it is just where the team has it. */
export function withMovedFolder(settings, companyId, { root, place, formerId, sameCompany }) {
  const now = sameCompany ? connectedAs(settings, formerId, companyId) : settings, at = sharedFolder(root);
  if (at?.path !== place.path || at.drive !== place.drive || now.outcomeStorage?.[companyId]?.[place.id] !== undefined) return now;
  return withConnected(now, { id: companyId }, [{ id: place.id, root, place, driveRoot: at.driveRoot }]);
}
/** The folders for outcomes that are connected here for the company `from`, for the same company under its ID in Early. */
export function connectedAs(settings, from, to) {
  const now = { ...settings };
  for (const name of ['outcomeStorage', 'sharedPlaces', 'driveStarts']) {
    const was = settings[name]?.[from], known = settings[name]?.[to];
    if (was) now[name] = { ...settings[name], [to]: Array.isArray(was) ? known ?? was : { ...was, ...known } };
  }
  return now;
}

/** Where the folder that the company was in is in a drive that the team shares: {root, driveRoot, path, drive}, or undefined when it is anywhere else, such as in the user's own area. */
export function sharedFolder(root) {
  try {
    const { status, personal, ...folder } = teamFolder({ root });
    return status || personal || !takesFiles(folder.root) ? undefined : folder;
  } catch { return undefined; }
}
/** New outcomes go on in the folder that the company was in. One in a shared drive is the whole team's, so Early has to have it first. */
export function goesOnIn(settings, companyId, from) {
  const root = realPath(from);
  if (settings.outcomeStorage?.[companyId]?.[THIS_COMPUTER] !== undefined || sharedFolder(root) || !takesFiles(root)) return settings;
  return withConnected(settings, { id: companyId }, [{ id: THIS_COMPUTER, root }]);
}

/** Whether the company that moved from the folder `from` is open here without a copy, also when an earlier build had made one. */
function isOpenFrom({ config, companyId, from, state }) {
  const place = placeOf(config, companyId), entry = readConfig(config).companies?.find(({ id, workspace }) => id === companyId && workspace === place), at = movedTo(state);
  // A run that stopped before it was remembered finishes that first.
  return Boolean(at && entry && companySettings(config, companyId)) && (at === place || (entry.previousWorkspace !== undefined && realPath(entry.previousWorkspace) === realPath(from)));
}

/**
 * Opens the moved company without a working copy: this computer keeps only its settings, by the company's ID in Early, and
 * where its older folder is, which is only read from now on. The company is built in memory once, so that a record that can't
 * come in is named before anything changes here. Nothing is written until then, so a stopped run starts over.
 */
async function openWithoutFolder({ state, companyId, from, local, org, accept, config, runIn, post, remember }) {
  const place = placeOf(config, companyId), sameCompany = !state.asNew;
  const done = more => ({ company: { id: companyId, name: companySettings(config, companyId).name }, previousWorkspace: from, ...more });
  if (isOpenFrom({ config, companyId, from, state })) return done({ status: 'already-open' });

  const { lists, texts } = await downloadCompany(post), early = lists.get('company');
  requireThat(early?.id === companyId, 'This access is for another company; start the move again');
  let differs;
  holdInMemory(place);
  try {
    const company = { id: companyId, schemaVersion: 2, savesDirectly: true, ...companyFields(early, companyId) };
    differs = build({ staging: place, company, ownerId: org.ownerId, lists, texts, runIn });
  } finally { letGo(); }
  if (differs.length && !accept) return { status: 'choose', company: { id: companyId, name: early.name }, differs };

  const own = settingsFrom({ from, local, org, sameCompany });
  // What was changed here after an earlier run that stopped stays.
  changeSettings(config, companyId, now => ({ ...now, name: early.name, ownerId: org.ownerId, timeZone: early.timeZone ?? local.timeZone, movedFromFolder: true, ...(sameCompany ? { formerId: local.id } : {}),
    conversations: { ...own.conversations, ...now.conversations }, knowledgeFolders: { ...own.knowledgeFolders, ...now.knowledgeFolders } }));
  carrySettings({ from, to: place, sameCompany, departments: [], people: org.humans.map(person => person.id) })();
  register({ config, company: { id: companyId, name: early.name }, from, to: place, then: settings => goesOnIn(sameCompany ? connectedAs(settings, local.id, companyId) : settings, companyId, from) });
  remember({ ...state, opening: undefined, movedTo: { workspace: place, at: new Date().toISOString() } });
  return done({ status: 'opened', differs });
}

/**
 * Opens the moved company from Early. `runIn(folder)` runs the utility's own operations there. When a record
 * can't come in, nothing is opened until a person accepts it (`accept`): everything stays as it was. With `withoutFolder` it
 * gets no working copy; see openWithoutFolder.
 */
export async function openCompany({ state, companyId, folder, from, local, org, accept, config, runIn, post, remember, withoutFolder = false }) {
  requireThat(state.finishedAt && state.earlyCompanyId === companyId, 'Send the company to Early first, with migrate-upload');
  const id = state.asNew ? state.sourceCompanyId : local.id, sameCompany = id === local.id;
  const isOurs = at => { const company = at && companyAt(at); return company?.id === id && company.earlyCompanyId === companyId && company.openedFromEarly === true; };
  const done = (workspace, more) => ({ workspace: realPath(workspace), previousWorkspace: from, company: { id, name: companyAt(workspace).name }, ...more });
  if (!(withoutFolder && isOpenFrom({ config, companyId, from, state })) && isOurs(movedTo(state))) return done(movedTo(state), { status: 'already-open' });

  if (withoutFolder) {
    requireThat(folder === undefined, 'Leave out path: the company is only in Early now, so it gets no folder on this computer');
    return openWithoutFolder({ state, companyId, from, local, org, accept, config, runIn, post, remember });
  }

  const settle = target => {
    const people = org.humans.map(person => person.id);
    carrySettings({ from, to: target, sameCompany, departments: [], people })();
    register({ config, company: companyAt(target), from, to: realPath(target) });
    remember({ ...state, opening: undefined, movedTo: { workspace: realPath(target), at: new Date().toISOString() } });
  };
  // An earlier run stopped here: one that had its name only needs to be remembered; a half-built one starts over.
  if (state.opening && !fs.existsSync(state.opening.staging) && isOurs(state.opening.target)) {
    settle(state.opening.target);
    return done(state.opening.target, { status: 'opened', differs: [] });
  }
  if (state.opening && path.basename(state.opening.staging).startsWith('.teamearly-opening-')) fs.rmSync(state.opening.staging, { recursive: true, force: true });

  // Everything first: nothing is written while Early can still fail.
  const { lists, texts } = await downloadCompany(post);
  const early = lists.get('company');
  requireThat(early?.id === companyId, 'This access is for another company; start the move again');
  const { target, staging: stagingFolder } = newPlaces(folder, early.name);
  requireThat(!inside(realPath(from), realPath(path.dirname(target))), 'Choose a folder outside the company\'s old one');
  const staging = stagingFolder();
  state.opening = { staging, target };
  remember(state);
  try {
    const { earlyCompanyId: _link, onlyHere: _choice, ...kept } = local;
    const company = { ...kept, id, schemaVersion: Math.max(2, local.schemaVersion), ...companyFields(early, companyId) };
    fs.mkdirSync(staging, { mode: 0o700 });
    const differs = build({ staging, company, ownerId: org.ownerId, lists, texts, runIn,
      then: now => carrySettings({ from, to: staging, sameCompany, departments: now.teams.map(item => item.functionKey), people: [] }) });
    if (differs.length && !accept) {
      fs.rmSync(staging, { recursive: true, force: true });
      remember({ ...state, opening: undefined });
      return { status: 'choose', company: { id, name: early.name }, differs };
    }
    fs.renameSync(staging, target);
    settle(target);
    return done(target, { status: 'opened', differs });
  } catch (error) {
    fs.rmSync(staging, { recursive: true, force: true });
    throw error;
  }
}
