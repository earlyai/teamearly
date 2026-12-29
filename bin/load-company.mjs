// Loads a company from Early into memory, for one command. It is built by the same steps that open a company from Early
// in a folder, so every command finds in it what it finds in that folder. Early keeps the records; this computer's own
// settings, such as where a department's files are, come from the working copy.
import path from 'node:path';
import { holdInMemory, inMemory, sealMemory } from './memory.mjs';
import { bringInBriefs, bringInLocations, bringInMeetingSettings, bringInTeam, bringInWork, companyFields, compare, downloadCompany } from './migrate-open.mjs';
import { downloadLists, idOf, saveMigration } from './migrate-upload.mjs';
import { localOutput } from './output-sync.mjs';
import { copyFile, TEAM_KINDS } from './refresh.mjs';
import { json, readConfig, requireThat, store } from './store.mjs';

/** Where a department keeps its files on this computer. */
const DEPARTMENT_SETTINGS = ['storage.json', 'outcome-storage.json'];
/** The kinds of records that a command can do without, by the field of `wanted` that names them. */
const FIELDS = { task: 'tasks', output: 'outputs', 'department-brief': 'departmentBriefs', 'company-brief': 'companyBrief', 'meeting-settings': 'meetingSettings' };
const TRIES = 5;

const EVERYTHING = { tasks: 'all', outputs: 'all', departmentBriefs: 'all', companyBrief: true, meetingSettings: true };
/** What a load was asked for: with nothing named, everything; otherwise only what is named, and always the team. */
function askedFor(wanted) {
  if (wanted === undefined) return EVERYTHING;
  requireThat(Object.keys(wanted).every(name => Object.hasOwn(EVERYTHING, name)), 'Unknown part of a company to load');
  const ids = value => value === 'all' ? 'all' : new Set(value ?? []);
  return { tasks: ids(wanted.tasks), outputs: ids(wanted.outputs), departmentBriefs: ids(wanted.departmentBriefs), companyBrief: wanted.companyBrief === true, meetingSettings: wanted.meetingSettings === true };
}
const isAsked = (asked, { kind, key }) => {
  const of = Object.hasOwn(FIELDS, kind) ? asked[FIELDS[kind]] : true;
  return of === true || of === 'all' || (of !== false && of.has(key));
};

/**
 * Keeps the company of the working copy at `root` in memory, in its place; the copy is only read, for this computer's own
 * settings. `wanted` names what to load, and without it everything is; see sealMemory for how a command is stopped that
 * needs more. `runIn(folder, companyId)` runs the utility's own operations there.
 */
export function companyInMemory({ root, config, wanted, runIn }) {
  const asked = askedFor(wanted), copy = store(root), local = copy.load(['company.json']), { ownerId } = copy.load(['organization', 'organization.json']);
  const places = copy.dirs(['knowledge', 'teams']).flatMap(department => DEPARTMENT_SETTINGS.map(name => ['knowledge', 'teams', department, name]))
    .map(parts => [parts, copy.read(parts, true)]).filter(([, saved]) => saved !== undefined);
  // What has to outlast this command: the key of its access, and a save that Early has not confirmed yet. Never a record.
  const file = copyFile(config, root, local.id).replace(/copy-([^/\\]+)$/, 'memory-$1');
  let loaded;

  const load = async post => {
    const { lists, texts } = await downloadCompany(post, row => isAsked(asked, row));
    const early = lists.get('company');
    requireThat(early?.id === local.earlyCompanyId, 'This access is for another company; ask for access again');
    const rows = lists.get('manifest');
    lists.set('manifest', rows.filter(row => isAsked(asked, row)));
    holdInMemory(root);
    const data = store(root), run = runIn(root, local.id), problems = new Map();
    const given = { run, lists, texts, note: (kind, key, message) => problems.set(idOf({ kind, key }), message) };
    data.create(['company.json'], json({ ...local, ...companyFields(early, local.earlyCompanyId) }));
    data.create(['organization', 'organization.json'], json({ ownerId, humans: [], teams: [], positions: [], hires: [] }));
    bringInTeam(given);
    const org = data.load(['organization', 'organization.json']);
    requireThat(org.humans.some(person => person.id === ownerId), 'The company\'s owner could not be read from Early, so this was stopped. Nothing was changed');
    for (const [parts, saved] of places) if (org.teams.some(team => team.functionKey === parts[2])) data.write(parts, saved);
    for (const bringIn of [bringInWork, bringInBriefs, bringInMeetingSettings, bringInLocations]) bringIn(given);

    const differs = compare({ lists, problems, records: run('migrate-records', { employees: lists.get('employees') }).records });
    const behind = new Set(differs.map(({ kind, id }) => idOf({ kind, key: id === kind ? null : id })));
    // Every command reads the team, so it has to be whole. Any other record stops only the commands that need it.
    const refused = differs.find(({ kind, id }) => TEAM_KINDS.has(kind) && problems.has(idOf({ kind, key: id })));
    requireThat(!refused, refused?.name + ' could not be read from Early, so this was stopped. Nothing was changed: ' + refused?.reason);
    const isHere = { task: id => data.isFile(['work', id, 'task.json']), output: id => localOutput(data, id) !== null,
      'department-brief': id => run('read-context', { scope: 'department', functionKey: id }).exists === true,
      'company-brief': () => run('read-context', { scope: 'company' }).exists === true, 'meeting-settings': () => data.isFile(['meetings', 'config.json']) };
    sealMemory({ ...asked, unavailable: differs.filter(({ kind, id }) => isHere[kind] && !isHere[kind](id)).map(({ kind, id, reason }) => ({ kind, id: id === kind ? undefined : id, reason })) });
    const etags = kept => Object.fromEntries(rows.filter(row => kept === behind.has(idOf(row))).map(row => [idOf(row), row.etag]));
    loaded = { etags: etags(false), behind: etags(true), differs, places: early.outcomeStorage, sharedFolders: Array.isArray(early.outcomeStorage),
      departments: Object.fromEntries(lists.get('departments').map(({ department, knowledgeStorage, outcomeStorage }) => [department, { knowledgeStorage, outcomeStorage }])) };
  };

  /** Whether Early still has exactly what was loaded. */
  const isCurrent = async post => {
    if (!loaded) return false;
    const lists = await downloadLists(post, ['manifest', 'company']), rows = lists.get('manifest');
    const known = { ...loaded.behind, ...loaded.etags };
    return rows.length === Object.keys(known).length && rows.every(row => known[idOf(row)] === row.etag) &&
      JSON.stringify(lists.get('company').outcomeStorage) === JSON.stringify(loaded.places);
  };

  return {
    file,
    state: () => ({ ...readConfig(file), ...(loaded ? { etags: loaded.etags, departments: loaded.departments, sharedFolders: loaded.sharedFolders } : {}) }),
    remember({ etags, departments, sharedFolders: _shared, texts: _texts, ...kept }) {
      if (loaded) loaded = { ...loaded, etags: etags ?? loaded.etags, departments: departments ?? loaded.departments };
      saveMigration(file, kept);
    },
    /** Loads the company, or loads it again when something changed in Early since. */
    async refresh(post) {
      if (await isCurrent(post)) return { status: 'current', updated: 0, differs: loaded.differs };
      for (let tries = 1; ; tries += 1) {
        await load(post);
        // One that is not as Early listed it may have changed while it was sent; when Early's list is the same now, it did not.
        if (!loaded.differs.length || await isCurrent(post)) return { status: 'refreshed', updated: 0, differs: loaded.differs };
        requireThat(tries < TRIES, local.name + ' keeps changing in Early, so this was stopped; try again in a moment');
      }
    }
  };
}

// ---- What a save may change ----

const KEPT_FILES = {
  work: parts => parts.length === 3 && ['task.json', 'brief.md', 'early.json'].includes(parts[2]),
  outputs: parts => parts.length === 5 && ['output.json', 'early.json', 'outcome-visibility.json'].includes(parts[4]),
  knowledge: parts => { const [first, ...more] = parts[1] === 'teams' ? parts.slice(3) : parts.slice(1);
    return first === 'categories' || (!more.length && ['context.md', 'brief.md', 'context.metadata.json', 'brief.metadata.json', 'index.json', 'outcome-storage.json'].includes(first)); },
  meetings: parts => parts.length === 2 && parts[1] === 'config.json'
};
/** Stops a save before Early hears of it when it would change something in the company that only its memory has: it would be gone after this command. */
export function requirePlace(root, writes) {
  for (const { file, content, before } of writes) {
    if (content === null || !inMemory(file)) continue;
    const parts = path.relative(root, file).split(path.sep), keeps = KEPT_FILES[parts[0]];
    if (!keeps || keeps(parts)) continue;
    requireThat(parts[0] !== 'outputs', 'The files of this outcome have no place on this computer: choose a folder for the outcomes first. Nothing was saved');
    requireThat(before !== null && store(root).read(parts) === String(content), '"' + parts.join('/') + '" is not kept in Early, so this was stopped. Nothing was saved');
  }
}
