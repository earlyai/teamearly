// Loads a company from Early into memory, for one command. It is built by the same steps that open a company from Early
// in a folder, so every command finds in it what it finds in that folder. Early keeps the records; this computer's own
// settings, such as where a department's files are, come from the working copy.
//
// The team is always loaded, and of the texts of AI employees, the tasks, outcomes and briefs only what the command uses. It
// starts with what its input names, and an outcome brings the tasks that made it. When it turns out to need more, that is
// loaded too and the command starts again (see runLoading).
import path from 'node:path';
import { DEFAULT_KNOWLEDGE_STORAGE_LABEL } from './department-knowledge.mjs';
import { changeSettings, companyIdAt, companySettings, companyWithoutFolder, renameSettings } from './company-settings.mjs';
import { holdInMemory, inMemory, keepInMemory, onlyLoaded, requireLoaded, sealMemory, stillWanted } from './memory.mjs';
import { bringInBriefs, bringInLocations, bringInMeetingSettings, bringInTeam, bringInWork, companyFields, compare } from './migrate-open.mjs';
import { idOf, saveMigration } from './migrate-upload.mjs';
import { bringInMeetings, USES_MEETINGS } from './meetings.mjs';
import { DOWNLOAD_MAX, localOutput } from './output-sync.mjs';
import { copyFile, TEAM_KINDS } from './refresh.mjs';
import { json, readConfig, requireThat, store } from './store.mjs';
import { LOCAL_TASK_FIELDS } from './task-sync.mjs';

/** Where a department keeps its files on this computer. */
const DEPARTMENT_SETTINGS = ['storage.json', 'outcome-storage.json'];
const TRIES = 5;
/** How often a command may turn out to need more before all of the kinds it asks for are loaded, and then everything. */
const ROUNDS = { some: 3, most: 6 };
/** Early takes at most this many parts of its list in one request. */
const MOST_PARTS = 20;

/** The records of each kind in a download: their field, and how Early's list names one. */
const RECORDS = {
  task: ['tasks', item => item.task], output: ['outputs', item => item.output], 'department-brief': ['departmentBriefs', item => item.department],
  'employee-document': ['documents', item => [item.employee, item.kind, item.key].filter(Boolean).join('/')], 'employee-photo': ['photos', item => item.employee],
  'employee-change': ['employeeChanges', item => item.change], meeting: ['meetings', item => item.meeting]
};
const TEAM_LISTS = ['company', 'departments', 'departmentHeads', 'seats', 'people', 'employees', 'employeeWork'];
const TEAM_PARTS = ['company', 'department', 'department-head', 'person', 'employee', 'seat'].map(kind => ({ kind }));
/** The records that together are the texts of an AI employee, and how many employees one search may name. */
const TEXT_KINDS = ['employee-document', 'employee-photo', 'employee-change'], MOST_NAMED = 100;
/** Above this many, the list of what everyone has is asked for at once, instead of one for each. */
const MOST_LISTED = 10;
/** The lists that come with a part, besides its rows. */
const PART_LISTS = { 'company-brief': 'companyBrief', 'meeting-settings': 'meetingSettings', 'task-index': 'taskIndex' };
const LOADS = { employeeTexts: 'employee-texts', tasks: 'task', outputs: 'output', departmentBriefs: 'department-brief', companyBrief: 'company-brief', meetingSettings: 'meeting-settings', meetings: 'meeting' };
/** Without the meetings: only a command that is about them asks for them. */
const EVERYTHING = Object.values(LOADS).filter(kind => kind !== 'meeting').map(kind => ({ kind }));

const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/;
/** What a command most likely needs, by its input: a wrong guess costs little, and a missing one only another request. */
export function firstGuess(command, { taskId, outputId, scope, functionKey, outputKind, hireId, contributorId, draftedBy, steps, savedAt } = {}) {
  const is = value => typeof value === 'string' && ID.test(value), parts = [];
  if (is(taskId)) parts.push({ kind: 'task', id: taskId }, { kind: 'output', where: { task: taskId } });
  if (is(outputId)) parts.push({ kind: 'output', id: outputId }, { kind: 'task', where: { output: outputId } });
  const actors = [hireId, contributorId, draftedBy, ...(Array.isArray(steps) ? steps.map(step => step?.contributorId) : [])];
  for (const id of new Set(actors.filter(is))) parts.push({ kind: 'employee-texts', id });
  if (scope === 'company') parts.push({ kind: 'company-brief' });
  if (scope === 'department' && is(functionKey)) parts.push({ kind: 'department-brief', id: functionKey });
  if (command === 'save-output' && !outputId && outputKind === 'deliverable' && is(functionKey)) parts.push({ kind: 'outcome-names', department: functionKey });
  if (USES_MEETINGS.has(command)) parts.push({ kind: 'meeting' });
  if (command === 'meetings-for-owner' || (command === 'delete-meeting' && savedAt !== undefined)) parts.push({ kind: 'owner-meetings' });
  if (['list-tasks', 'find-task'].includes(command)) parts.push({ kind: 'task-index' });
  if (command === 'list-tasks') parts.push({ kind: 'task', where: { open: true } }, { kind: 'output', where: { open: true } });
  return parts;
}
/** `wanted` of companyInMemory as parts. */
function partsOf(wanted) {
  requireThat(Object.keys(wanted).every(name => Object.hasOwn(LOADS, name)), 'Unknown part of a company to load');
  return Object.entries(wanted).flatMap(([name, value]) => value === true || value === 'all' ? [{ kind: LOADS[name] }] : (value || []).map(id => ({ kind: LOADS[name], id })));
}
/** Parts that are not records of the company in memory, but only tell about them. */
const LISTED_APART = ['task-index', 'outcome-names', 'owner-meetings'];
/** The lists of what these AI employees have: for each, or for everyone. */
function textLists(parts) {
  const own = parts.filter(({ kind }) => kind === 'employee-texts');
  return own.length > MOST_LISTED || own.some(({ id }) => id === undefined) ? ['employeeDocuments'] : own.map(({ id }) => ({ list: 'employeeDocuments', employee: id }));
}
const samePart = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const inGroups = (items, most) => Array.from({ length: Math.ceil(items.length / most) }, (_, at) => items.slice(at * most, (at + 1) * most));
/** The parts of Early's list to ask for: one for each kind as a whole, for the IDs of a kind, and for each search. */
function asRequested(parts, records) {
  const kinds = [...new Set(parts.map(({ kind }) => kind))].filter(kind => !LISTED_APART.includes(kind));
  return kinds.flatMap(kind => {
    const own = parts.filter(part => part.kind === kind), ids = own.filter(part => part.id !== undefined).map(({ id }) => id), served = records && (RECORDS[kind] || kind === 'employee-texts') ? { records: true } : {};
    const whole = own.some(({ id, where }) => id === undefined && where === undefined);
    if (kind === 'employee-texts') return TEXT_KINDS.flatMap(each => whole ? [{ kind: each, ...served }] : inGroups(ids, MOST_NAMED).map(employee => ({ kind: each, where: { employee }, ...served })));
    if (whole) return [{ kind, ...served }];
    const groups = inGroups(ids, DOWNLOAD_MAX).map(keys => ({ kind, keys, ...served }));
    return [...groups, ...own.filter(({ where }) => where).map(({ where }) => ({ kind, where, ...served }))];
  });
}

/** Asks for lists and records until Early sent all of them: {lists, found (by list part), records (by field)}. */
async function ask(post, parts, names, records) {
  const lists = new Map(), rows = new Map(), got = Object.fromEntries(Object.values(RECORDS).map(([field]) => [field, []]));
  const only = asRequested(parts, records), manifests = inGroups(only, MOST_PARTS).map(some => ({ list: 'manifest', only: some }));
  let left = { lists: [...names, ...manifests] }, waiting = 0;
  while (Object.values(left).some(items => items.length)) {
    const asked = Object.fromEntries(Object.entries(left).map(([field, items]) => [field, items.slice(0, field === 'lists' ? MOST_PARTS : DOWNLOAD_MAX)]));
    const body = await post('download', { etags: true, ...asked }, 'send the company'), next = {};
    requireThat(Array.isArray(body?.lists), 'Early returned an unexpected list of records');
    let came = body.lists.length;
    for (const { list, employee, result } of body.lists) {
      requireThat(Array.isArray(result) || list !== 'manifest', 'Early returned an unexpected list of records');
      if (list !== 'manifest') { lists.set(list, employee === undefined ? result : [...lists.get(list) ?? [], ...result]); continue; }
      for (const row of result) rows.set(idOf(row), row);
    }
    for (const field of Object.keys(got)) { got[field].push(...body[field] ?? []); came += body[field]?.length ?? 0; }
    requireThat(came > 0, 'Early returned an unexpected download result');
    for (const field of ['lists', ...Object.keys(got)]) next[field] = [...body.remaining?.[field] ?? [], ...(left[field] ?? []).slice(asked[field]?.length ?? 0)];
    // Early has no field for meetings in a request: those that did not fit are asked for as a part of its list.
    const { meetings: later, ...others } = next;
    requireThat(!later.length || later.length !== waiting, 'Early returned an unexpected download result');
    waiting = later.length;
    left = { ...others, lists: [...others.lists, ...inGroups(later, DOWNLOAD_MAX).map(keys => ({ list: 'manifest', only: [{ kind: 'meeting', keys, records: true }] }))] };
  }
  return { lists, rows, records: got };
}

/** That a meeting exists, for the company's owner, who may delete it: [{meeting, firstSavedBy, savedAt, etag}], or null for anyone else. */
async function meetingsForOwner(post) {
  let body;
  try { body = await post('download', { lists: ['meetingsForOwner'] }, 'send the list of meetings'); } catch (error) {
    if (error.code === 'owner_required') return null;
    throw error;
  }
  const { result } = body?.lists?.find(({ list }) => list === 'meetingsForOwner') ?? {};
  requireThat(Array.isArray(result), 'Early returned an unexpected list of meetings');
  return result;
}

/** What this computer remembers of a company that commands hold in memory: the key of its access, and a save that Early has not confirmed yet. Never a record. */
export const memoryFile = (config, root, companyId) => copyFile(config, root, companyId).replace(/copy-([^/\\]+)$/, 'memory-$1');

/** This computer's own settings of the company at `root`: {local, ownerId, places(departments), conversations}. */
function settingsAt(config, root) {
  const companyId = companyIdAt(config, root);
  if (companyId === undefined) {
    const copy = store(root), places = copy.dirs(['knowledge', 'teams']).flatMap(department => DEPARTMENT_SETTINGS.map(name => ['knowledge', 'teams', department, name]))
      .map(parts => [parts, copy.read(parts, true)]).filter(([, saved]) => saved !== undefined);
    return { local: copy.load(['company.json']), ownerId: copy.load(['organization', 'organization.json']).ownerId, places: () => places, conversations: {} };
  }
  const { ownerId, knowledgeFolders = {}, conversations = {} } = companySettings(config, companyId);
  // Only the folder is kept here. Early has the topics in it.
  const places = departments => Object.entries(knowledgeFolders).map(([functionKey, chosen]) => {
    const folder = chosen ?? { root: null, briefRoot: null };
    const inEarly = departments.find(({ department }) => department === functionKey)?.knowledgeStorage;
    const catalog = inEarly?.categories && inEarly.label === (folder.label ?? DEFAULT_KNOWLEDGE_STORAGE_LABEL) ? { catalog: inEarly.categories.map(({ title, status }) => ({ title, status })) } : {};
    return [knowledgeFolder(functionKey), json({ format: 'early-teams-department-storage', companyId, functionKey, ...folder, ...catalog })];
  });
  return { companyId, local: companyWithoutFolder(config, root), ownerId, places, conversations, knowledgeFolders };
}
const taskPath = id => ['work', id, 'task.json'];
const knowledgeFolder = functionKey => ['knowledge', 'teams', functionKey, 'storage.json'];
const pick = (record, fields) => Object.fromEntries(fields.filter(field => record[field] !== undefined).map(field => [field, record[field]]));
const sameValue = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Keeps the company at `root` in memory, in its place. That is a working copy, which is only read for this computer's own
 * settings, or the name of a company that has none; see company-settings.mjs. `first` are the parts to begin with: {kind}, {kind, id} or {kind, where}. `wanted` names all that may be loaded
 * instead, and a command that needs more is stopped: for tests. `runIn(folder, companyId)` runs the utility's own operations there.
 */
export function companyInMemory({ root, config, first = [], wanted, runIn }) {
  const { companyId, local, ownerId, places, conversations, knowledgeFolders } = settingsAt(config, root), file = memoryFile(config, root, local.id);
  let parts = wanted ? partsOf(wanted) : first, received, loaded, fresh = false, older = false, rounds = 0;

  /** What of the parts Early has not sent yet, all as of one time or none: a record that is not as its row says was saved meanwhile. */
  const receive = async post => {
    const already = received?.parts ?? [], missing = parts.filter(part => !already.some(other => samePart(part, other)));
    if (received && !missing.length) return true;
    const names = [...(received ? [] : TEAM_LISTS), ...new Set(missing.map(({ kind }) => PART_LISTS[kind]).filter(Boolean)), ...textLists(missing)];
    const more = await ask(post, [...(received ? [] : TEAM_PARTS), ...missing], names, true);
    // Asked for apart: were these outcomes brought in, the tasks that made them would have to come too.
    const outcomeNames = new Map(received?.outcomeNames);
    for (const { department } of missing.filter(({ kind }) => kind === 'outcome-names')) {
      const { records: { outputs } } = await ask(post, [{ kind: 'output', where: { department, outputKind: 'deliverable' } }], [], true);
      outcomeNames.set(department, outputs.flatMap(({ output, record }) => { try { return [{ id: output, location: JSON.parse(record).location }]; } catch { return []; } }));
    }
    const ownerMeetings = missing.some(({ kind }) => kind === 'owner-meetings') ? await meetingsForOwner(post) : received?.ownerMeetings;
    // Of someone who was loaded before, the list that came with their texts then is the one that fits them.
    const known = new Set(already.filter(({ kind }) => kind === 'employee-texts').map(({ id }) => id)), now = more.lists.get('employeeDocuments');
    if (now) more.lists.set('employeeDocuments', [...(received?.lists.get('employeeDocuments') ?? []).filter(({ employee }) => known.has(employee)), ...now.filter(({ employee }) => !known.has(employee))]);
    const records = Object.fromEntries(Object.values(RECORDS).map(([field, keyOf]) => [field, new Map([...received?.records[field] ?? [], ...more.records[field].map(item => [keyOf(item), item])])]));
    received = { parts: [...already, ...missing], lists: new Map([...received?.lists ?? [], ...more.lists]), rows: new Map([...received?.rows ?? [], ...more.rows]),
      records, outcomeNames, ownerMeetings };
    return [...received.rows.values()].every(row => !RECORDS[row.kind] || records[RECORDS[row.kind][0]].get(row.key)?.etag === row.etag);
  };

  /** The tasks that made a version of an outcome that is here: its approval is in the task, so it can't be read without. */
  const makers = () => [...received.records.outputs.values()].flatMap(({ record }) => {
    try { return JSON.parse(record).revisions.map(revision => revision.producedBy.taskId).filter(id => ID.test(id)); } catch { return []; } // Said when it comes in.
  }).filter(id => !received.rows.has(idOf({ kind: 'task', key: id })) && !received.parts.some(part => part.kind === 'task' && part.id === id))
    .map(id => ({ kind: 'task', id })).filter((part, at, all) => all.findIndex(other => samePart(part, other)) === at);

  /** Puts this computer's own settings in the company in memory. */
  const putPlaces = data => { const { teams } = data.load(['organization', 'organization.json']);
    for (const [parts, saved] of places(received.lists.get('departments'))) if (teams.some(team => team.functionKey === parts[2])) data.write(parts, saved); };
  const putConversations = data => { for (const id of data.dirs(['work'])) if (conversations[id] && data.isFile(taskPath(id))) data.write(taskPath(id), json({ ...data.load(taskPath(id)), ...conversations[id] })); };

  /** Builds the company from what Early sent. */
  const build = () => {
    const { lists, records } = received, rows = [...received.rows.values()], early = lists.get('company');
    const texts = Object.fromEntries(Object.entries(records).map(([field, items]) => [field, [...items.values()].filter(item => !item.removed)]));
    const whole = kind => received.parts.some(part => samePart(part, { kind })), has = kind => whole(kind) ? 'all' : new Set([
      ...received.parts.filter(part => part.kind === kind && part.id !== undefined).map(({ id }) => id), ...rows.filter(row => row.kind === kind).map(row => row.key)]);
    const employeeTexts = has('employee-texts'), withTexts = id => employeeTexts === 'all' || employeeTexts.has(id);
    const given = new Map([...lists, ['manifest', rows], ['employeeDocuments', (lists.get('employeeDocuments') ?? []).filter(({ employee }) => withTexts(employee))]]);
    holdInMemory(root);
    const data = store(root), run = runIn(root, local.id), problems = new Map();
    const bring = { run, lists: given, texts, note: (kind, key, message) => problems.set(idOf({ kind, key }), message) };
    data.create(['company.json'], json({ ...local, ...companyFields(early, local.earlyCompanyId), ...(local.movedFromFolder && early.migratedAt ? { movedAt: early.migratedAt } : {}) }));
    data.create(['organization', 'organization.json'], json({ ownerId, humans: [], teams: [], positions: [], hires: [] }));
    bringInTeam(bring);
    const org = data.load(['organization', 'organization.json']);
    requireThat(org.humans.some(person => person.id === ownerId), 'The company\'s owner could not be read from Early, so this was stopped. Nothing was changed');
    putPlaces(data);
    for (const bringIn of [bringInWork, bringInBriefs, bringInMeetingSettings, bringInLocations]) bringIn(bring);
    if (companyId !== undefined && whole('meeting')) bringInMeetings(data, texts.meetings, (id, message) => problems.set(idOf({ kind: 'meeting', key: id }), message));
    putConversations(data);
    const sealed = { employeeTexts, tasks: has('task'), outputs: has('output'), departmentBriefs: has('department-brief'), companyBrief: whole('company-brief'), meetingSettings: whole('meeting-settings'), ...(companyId === undefined ? {} : { meetings: whole('meeting') }),
      found: received.parts.filter(({ where }) => where), outcomeNames: received.outcomeNames, taskIndex: lists.get('taskIndex')?.map(task => ({ ...task, ...conversations[task.id] })), employeeWork: lists.get('employeeWork') };
    // Who is new follows from all tasks, so this has to be known before the records are compared with Early's.
    sealMemory(sealed);

    const differs = compare({ lists: given, problems, records: onlyLoaded(() => run('migrate-records', { employees: lists.get('employees') })).records })
      // Without its texts it can't be compared; whatever would change it asks for them first.
      .filter(({ kind, id }) => kind !== 'employee' || withTexts(id) || problems.has(idOf({ kind, key: id })));
    const behind = new Set(differs.map(({ kind, id }) => idOf({ kind, key: id === kind ? null : id })));
    // Every command reads the team, so it has to be whole. Any other record stops only the commands that need it.
    const refused = differs.find(({ kind, id }) => TEAM_KINDS.has(kind) && problems.has(idOf({ kind, key: id })));
    requireThat(!refused, refused?.name + ' could not be read from Early, so this was stopped. Nothing was changed: ' + refused?.reason);
    const isHere = { meeting: id => !problems.has(idOf({ kind: 'meeting', key: id })), task: id => data.isFile(['work', id, 'task.json']), output: id => localOutput(data, id) !== null,
      'department-brief': id => run('read-context', { scope: 'department', functionKey: id }).exists === true,
      'company-brief': () => run('read-context', { scope: 'company' }).exists === true, 'meeting-settings': () => data.isFile(['meetings', 'config.json']) };
    sealMemory({ ...sealed, unavailable: onlyLoaded(() => differs.filter(({ kind, id }) => isHere[kind] && !isHere[kind](id))).map(({ kind, id, reason }) => ({ kind, id: id === kind ? undefined : id, reason })) });
    const etags = kept => Object.fromEntries(rows.filter(row => kept === behind.has(idOf(row))).map(row => [idOf(row), row.etag]));
    loaded = { rows, etags: etags(false), behind: etags(true), differs, places: early.outcomeStorage, sharedFolders: Array.isArray(early.outcomeStorage),
      departments: Object.fromEntries(lists.get('departments').map(({ department, knowledgeStorage, outcomeStorage }) => [department, { knowledgeStorage, outcomeStorage }])) };
  };

  /** Whether Early still has exactly what was loaded. */
  const isCurrent = async post => {
    const { lists, rows } = await ask(post, [...TEAM_PARTS, ...received.parts], ['company'], false), known = { ...loaded.behind, ...loaded.etags };
    loaded.rows = [...rows.values()];
    return rows.size === Object.keys(known).length && loaded.rows.every(row => known[idOf(row)] === row.etag) &&
      JSON.stringify(lists.get('company').outcomeStorage) === JSON.stringify(loaded.places);
  };
  /** Loads what is missing, and all of it again as long as something changes in Early while it is sent. */
  const load = async post => {
    for (let tries = 1; ; tries += 1) {
      let whole = await receive(post);
      for (let needed; whole && (needed = makers()).length;) { parts = [...parts, ...needed]; whole = await receive(post); }
      requireThat(received.lists.get('company')?.id === local.earlyCompanyId, 'This access is for another company; ask for access again');
      if (whole) {
        build();
        // One that is not as Early listed it may have changed while it was sent; when Early's list is the same now, it did not.
        if (!loaded.differs.length || await isCurrent(post)) { fresh = true; return; }
      }
      received = undefined;
      requireThat(tries < TRIES, local.name + ' keeps changing in Early, so this was stopped; try again in a moment');
    }
  };

  return {
    file, load,
    state: () => ({ ...readConfig(file), ...(loaded ? { etags: loaded.etags, departments: loaded.departments, sharedFolders: loaded.sharedFolders } : {}) }),
    remember({ etags, departments, sharedFolders: _shared, texts: _texts, ...kept }) {
      if (loaded) loaded = { ...loaded, etags: etags ?? loaded.etags, departments: departments ?? loaded.departments };
      saveMigration(file, kept);
    },
    /** Whether this computer has no folder for the company, so that its own settings are kept apart; see keepSettings. */
    withoutFolder: companyId !== undefined,
    /** What the command changed of this computer's own settings, or undefined when that is nothing. */
    ownChanges() {
      if (companyId === undefined) return undefined;
      const data = store(root), at = parts => data.isFile(parts) ? data.load(parts) : {};
      return onlyLoaded(() => {
        const chats = Object.fromEntries(data.dirs(['work']).map(id => [id, pick(at(taskPath(id)), LOCAL_TASK_FIELDS)]).filter(([id, now]) => !sameValue(now, conversations[id] ?? {})));
        const folders = Object.fromEntries(data.load(['organization', 'organization.json']).teams.map(({ functionKey }) => {
          const { root: chosen = null, briefRoot = null, ...kept } = at(knowledgeFolder(functionKey));
          return [functionKey, chosen || briefRoot ? { root: chosen, briefRoot, ...pick(kept, ['label', 'folder']) } : null];
        }).filter(([functionKey, now]) => !sameValue(now, knowledgeFolders[functionKey] ?? null)));
        return Object.keys(chats).length || Object.keys(folders).length ? { conversations: chats, knowledgeFolders: folders } : undefined;
      });
    },
    /** Keeps them, once the change itself is saved. */
    keepSettings(own = this.ownChanges()) {
      if (companyId === undefined) return;
      if (own) {
        changeSettings(config, companyId, now => ({ ...now, conversations: { ...now.conversations, ...own.conversations }, knowledgeFolders: { ...now.knowledgeFolders, ...own.knowledgeFolders } }));
        Object.assign(conversations, own.conversations);
        Object.assign(knowledgeFolders, own.knowledgeFolders);
        // They may be of a change that an earlier command sent, and that the company in memory has only from Early.
        keepInMemory(() => { putPlaces(store(root)); putConversations(store(root)); });
      }
      const { name } = store(root).load(['company.json']);
      if (name !== local.name) renameSettings(config, companyId, name);
    },
    /** The Early account of each person who has one. */
    accounts: () => new Map((received?.lists.get('people') ?? []).filter(({ account }) => account).map(({ person, account }) => [person, account])),
    /** What Early tells the company's owner of every meeting, or null for anyone else; undefined when it was not asked for. */
    ownerMeetings: () => received?.ownerMeetings,
    /** Early's list of what was loaded, as it last sent it. */
    rows: () => loaded.rows,
    /** Something is being saved in Early, so what was loaded before may be older than what it has. */
    saving() { fresh = false; older = true; },
    /** Loads the company again when something changed in Early since it was loaded. Right after a load there is nothing to ask. */
    async refresh(post) {
      if (fresh) { fresh = false; return { status: 'current', updated: 0, differs: loaded.differs }; }
      if (await isCurrent(post)) return { status: 'current', updated: 0, differs: loaded.differs };
      received = undefined;
      await load(post);
      fresh = false;
      return { status: 'refreshed', updated: 0, differs: loaded.differs };
    },
    /** Loads what the command turned out to need as well; false when it may not, or when that would not help. */
    async more(post, needed) {
      if (wanted || !needed.length) return false;
      rounds += 1;
      const added = rounds > ROUNDS.most || needed.some(({ kind }) => kind === 'everything') ? [...EVERYTHING, ...needed.filter(({ kind }) => kind === 'meeting')]
        : rounds > ROUNDS.some ? needed.map(part => LISTED_APART.includes(part.kind) ? part : { kind: part.kind }) : needed;
      const next = [...parts, ...added].filter((part, at, all) => all.findIndex(other => samePart(part, other)) === at);
      if (next.length === parts.length) return false;
      parts = next;
      if (older) received = undefined;
      older = false;
      await load(post);
      return true;
    }
  };
}

/**
 * Runs `callback` on the company in memory. When it stopped, or went on, without a record that was not loaded, that is loaded
 * and `callback` runs again: so it must not have changed anything yet. An error it made of a missing record is not told.
 */
export async function runLoading(company, post, callback) {
  for (;;) {
    let result, failed;
    try { result = await callback(); } catch (error) { failed = error; }
    // One that was thrown after Early heard of the change is told as it is.
    if (failed?.afterSaving) throw failed;
    try { requireLoaded(); } catch (error) {
      if (await company.more(post, stillWanted())) continue;
      throw error;
    }
    if (failed) throw failed;
    return result;
  }
}

// ---- What a save may change ----

const KEPT_FILES = {
  work: parts => parts.length === 3 && ['task.json', 'brief.md', 'early.json'].includes(parts[2]),
  outputs: parts => parts.length === 5 && ['output.json', 'early.json', 'outcome-visibility.json'].includes(parts[4]),
  knowledge: parts => { const [first, ...more] = parts[1] === 'teams' ? parts.slice(3) : parts.slice(1);
    return first === 'categories' || (!more.length && ['context.md', 'brief.md', 'context.metadata.json', 'brief.metadata.json', 'index.json', 'outcome-storage.json'].includes(first)); },
  meetings: parts => parts.length === 2 && parts[1] === 'config.json'
};
/**
 * Stops a save before Early hears of it when it would change something in the company that only its memory has: it would be gone after this command.
 * `withoutFolder` says that where a department keeps its knowledge is kept apart; see keepSettings.
 */
export function requirePlace(root, writes, withoutFolder = false) {
  for (const { file, content, before } of writes) {
    if (content === null || !inMemory(file)) continue;
    const parts = path.relative(root, file).split(path.sep), keeps = KEPT_FILES[parts[0]];
    if (!keeps || keeps(parts) || (withoutFolder && sameValue(parts, ['meetings', 'records.json'])) || (withoutFolder && parts.length === 4 && sameValue(parts, knowledgeFolder(parts[2])))) continue;
    requireThat(parts[0] !== 'outputs', 'The files of this outcome have no place on this computer: choose a folder for the outcomes first. Nothing was saved');
    requireThat(before !== null && store(root).read(parts) === String(content), '"' + parts.join('/') + '" is not kept in Early, so this was stopped. Nothing was saved');
  }
}
