// Moving a company from its local folder to Early. The preview says what would move, what stays on
// this computer and what Early would refuse, each by name, so nothing is left behind silently. It only
// reads: nothing is written here or sent to Early.
import { disk as fs, textsHere } from './memory.mjs';
import path from 'node:path';
import { BRIEF_MAX_BYTES, briefCategoriesProblem, employeeChangeProblem } from './early-limits.mjs';
import { hireChanges, removedGuidance } from './employee-history.mjs';
import { readKnowledgeIndex } from './knowledge-documents.mjs';
import { readMeetings } from './meetings.mjs';
import { readOutput, storedExternally } from './output-sync.mjs';
import { VISIBILITY_FILE } from './outcome-visibility.mjs';
import { blockedFolder, heldIn } from './store.mjs';
import { LOCAL_TASK_FIELDS, readTask } from './task-sync.mjs';

/** What a company folder holds at its top; anything else there is not a TeamEarly record. */
const COMPANY_ENTRIES = new Set(['company.json', 'dashboard', 'knowledge', 'meetings', 'organization', 'outputs', 'work']);
const ORGANIZATION_ENTRIES = new Set(['organization.json', 'people', 'teams']);
const TASK_FILES = new Set(['task.json', 'brief.md', 'early.json']);
const OUTPUT_FILES = new Set(['output.json', 'early.json', VISIBILITY_FILE]);
/** The page that an outcome's text is shown as. It is made again from the text whenever it is needed. */
const isPreview = ([folder, name, file]) => folder === 'revisions' && name === 'previews' && /-[a-f0-9]{64}-r\d+\.html$/.test(file ?? '');
const BRIEF_FILES = new Set(['index.json', 'context.metadata.json', 'brief.metadata.json', 'storage.json', 'outcome-storage.json']);
const CATEGORY_VERSION = /^categories\/([a-f0-9]{64})\/([a-f0-9]{64})\.md$/;
const PERSON_FILE = /^(?:(?:role|onboarding|guidance)\.md|persona-config\.json|(?:playbooks|guidance)\/[A-Za-z0-9][A-Za-z0-9_-]{0,119}\.md|catalog\/.+)$/;
const MEETING_FILE = /^(?:records\.json|config\.json|action-index\.json|action-index\/[^/]+)$/;
/** The dashboard is generated, and so is a copy of it that a sync service renamed. */
const DASHBOARD_FILE = /^(?:index|activity-preview)[^/]*\.html$/;
const OUTCOME_ID = /^out_[a-f0-9-]{36}/;
const NOT_READ = '(could not be read)';
const UNREADABLE = 'its saved file could not be read';
const NO_PERMISSION = 'this session has no permission to read ';
const WRONG_FOLDER = 'the name of its folder is not its ID, as in a copied folder';

/**
 * The entries of a folder, without hidden ones; none when it is missing. Links are listed, never followed.
 * Hidden folders are named separately (hiddenFolders). Changes still held in memory count as saved.
 */
function entriesOf(folder) {
  const held = new Map(heldIn(folder));
  const added = [...held].filter(([, kind]) => kind).map(([name, kind]) => ({ name, isDirectory: () => kind === 'folder', isFile: () => kind === 'file', isSymbolicLink: () => false }));
  let saved = [];
  try { saved = fs.readdirSync(folder, { withFileTypes: true }); }
  catch (error) { if (error.code !== 'ENOENT' || !added.length) return notListed(error, folder); }
  return [...saved.filter(entry => !held.has(entry.name)), ...added].filter(entry => !entry.name.startsWith('.'))
    .sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
}

function notListed(error, folder) {
  if (error.code === 'ENOENT') return [];
  if (error.code === 'ENOTDIR') throw new Error('"' + path.basename(folder) + '" in the company folder is a file, and it should be a folder');
  throw error;
}

/**
 * Every file under a folder, as its path parts from there. A folder inside it that this session may not
 * read is listed as one file that says so; when the folder itself is (no `parts`), this throws.
 */
function filesUnder(folder, parts = []) {
  const entries = parts.length ? readable(() => entriesOf(path.join(folder, ...parts))) : entriesOf(folder);
  if (!entries) return [[...parts, NOT_READ]];
  return entries.flatMap(entry => entry.isDirectory()
    ? filesUnder(folder, [...parts, entry.name]) : [[...parts, entry.name]]);
}

/** Hidden folders that hold files, inside the folders a company keeps its records in. */
function hiddenFolders(root) {
  const inside = parts => fs.readdirSync(path.join(root, ...parts), { withFileTypes: true }).filter(entry => entry.isDirectory()).flatMap(entry => {
    const at = [...parts, entry.name];
    if (entry.name.startsWith('.')) return readable(() => fs.readdirSync(path.join(root, ...at)).length, 1) ? [at.join('/')] : [];
    // An outcome's own files stay as they are, whatever they are.
    return parts.length || COMPANY_ENTRIES.has(entry.name) ? at[0] === 'outputs' && at.length > 4 ? [] : readable(() => inside(at), []) : [];
  });
  return inside([]);
}

/** The department a folder in knowledge/teams belongs to, also when only its spelling differs and the disk ignores that. */
function folderDepartment(root, name, keys) {
  if (keys.includes(name)) return name;
  const at = folder => fs.statSync(path.join(root, 'knowledge', 'teams', folder), { throwIfNoEntry: false })?.ino;
  return keys.find(key => key.toLowerCase() === name.toLowerCase() && at(key) === at(name));
}

/** What `read` returns, or `otherwise` when this session may not read that file or folder. */
function readable(read, otherwise) {
  try { return read(); } catch (error) { if (blockedFolder(error)) return otherwise; throw error; }
}

/**
 * What this session may not read of the AI employees' own files and of the tasks as a whole: {employees (ID to
 * the file or folder), work}. Without this, one such file would stop everything that reads all of them.
 */
export function lockedRecords(data, hires) {
  const lockedFile = at => {
    try {
      const info = fs.statSync(at, { throwIfNoEntry: false });
      if (!info) return undefined;
      if (!info.isDirectory()) { fs.closeSync(fs.openSync(at, 'r')); return undefined; }
      for (const name of fs.readdirSync(at)) {
        const found = name.startsWith('.') ? undefined : lockedFile(path.join(at, name));
        if (found) return found;
      }
      return undefined;
    } catch (error) { if (blockedFolder(error)) return error.path; throw error; }
  };
  const employees = new Map();
  for (const { id } of hires) {
    const own = path.join(data.root, ...data.peoplePath, id);
    const locked = readable(() => { entriesOf(own); return false; }, true) ? own
      : ['role.md', 'onboarding.md', 'guidance.md', 'persona-config.json', 'playbooks', 'guidance'].map(name => lockedFile(path.join(own, name))).find(Boolean);
    if (locked) employees.set(id, path.relative(data.root, locked).split(path.sep).join('/'));
  }
  return { employees, work: readable(() => { entriesOf(path.join(data.root, 'work')); return false; }, true) };
}

/** The company's files as if the locked ones were not there. */
export function withoutLocked(data, { employees, work }) {
  if (!employees.size && !work) return data;
  const hidden = parts => (work && parts[0] === 'work') || (parts.length > data.peoplePath.length &&
    data.peoplePath.every((part, index) => parts[index] === part) && employees.has(parts[data.peoplePath.length]));
  return { ...data, read: (parts, ...rest) => hidden(parts) ? undefined : data.read(parts, ...rest),
    dirs: parts => hidden(parts) ? [] : data.dirs(parts), markdownIds: parts => hidden(parts) ? [] : data.markdownIds(parts) };
}

/** Why a record in a folder named `name` could not be read. */
function unreadable(file, name) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')).id !== name ? WRONG_FOLDER : UNREADABLE; } catch { return UNREADABLE; }
}

/** Every task: {id, title, summary, chats} when Early would take it, or a refusal. */
function tasks(data) {
  const other = [];
  const entries = readable(() => entriesOf(path.join(data.root, 'work')));
  if (!entries) return { list: [{ id: 'work', name: 'work', reason: NO_PERMISSION + 'this folder' }], other };
  const list = entries.flatMap(entry => {
    if (!entry.isDirectory()) { other.push('work/' + entry.name); return []; }
    const files = readable(() => filesUnder(path.join(data.root, 'work', entry.name)));
    if (!files) return [{ id: entry.name, name: entry.name, reason: UNREADABLE }];
    other.push(...files.filter(parts => parts.length > 1 || !TASK_FILES.has(parts[0])).map(parts => ['work', entry.name, ...parts].join('/')));
    if (!files.some(parts => parts.length === 1 && parts[0] === 'task.json')) {
      other.push(...files.filter(parts => parts.length === 1 && TASK_FILES.has(parts[0])).map(parts => ['work', entry.name, ...parts].join('/')));
      return [];
    }
    let saved;
    try { saved = readTask(data, entry.name); } catch {
      return [{ id: entry.name, name: entry.name, reason: unreadable(path.join(data.root, 'work', entry.name, 'task.json'), entry.name) }];
    }
    const { task, unsendable } = saved;
    return [{ id: task.id, name: typeof task.title === 'string' ? task.title : task.id, reason: unsendable,
      saved,
      summary: Boolean(task.outcome?.approvedAt && task.outcome.summary),
      hasBrief: files.some(parts => parts.length === 1 && parts[0] === 'brief.md'),
      chats: LOCAL_TASK_FIELDS.some(name => task[name] !== undefined) }];
  });
  return { list, other };
}

/** Every outcome record, and how many files (its text and supporting files) are kept beside them. */
function outcomes(data) {
  const list = [], other = [];
  let files = 0;
  const seen = new Map();
  /** One outcome's folder, outputs/<department>/<category>/<ID>. */
  const outcome = dir => {
    const id = dir.at(-1), folder = path.join(data.root, ...dir);
    const inside = readable(() => filesUnder(folder));
    if (!inside) { list.push({ id, name: id, reason: UNREADABLE }); return; }
    if (!inside.length) return;
    // Saved one folder too deep, its record would otherwise count as a file of another outcome.
    for (const parts of inside) if (parts.length > 1 && parts.at(-1) === 'output.json' && OUTCOME_ID.test(parts.at(-2))) {
      list.push({ id: parts.at(-2), name: parts.at(-2), reason: 'it is saved in the wrong folder: ' + [...dir, ...parts.slice(0, -1)].join('/') });
    }
    const hasRecord = inside.some(parts => parts.length === 1 && parts[0] === 'output.json');
    if (!hasRecord && !OUTCOME_ID.test(id)) { other.push(...inside.map(parts => [...dir, ...parts].join('/'))); return; }
    files += inside.filter(parts => (parts.length > 1 || !OUTPUT_FILES.has(parts[0])) && !isPreview(parts)).length;
    if (!hasRecord) { list.push({ id, name: id, reason: 'its record, output.json, is missing' }); return; }
    let item;
    try {
      const saved = readOutput(data, { dir, record: data.load([...dir, 'output.json']) }), { record, unsendable } = saved;
      item = { id: record.id, saved, name: typeof record.title === 'string' ? record.title : record.id, reason: unsendable, elsewhere: storedExternally(record) };
    } catch { item = { id, name: id, reason: unreadable(path.join(folder, 'output.json'), id) }; }
    const twin = seen.get(item.id);
    if (twin) {
      // A copy that already has its own reason keeps it.
      for (const copy of [twin, item]) copy.reason ??= 'it is saved in more than one place in this folder';
    } else seen.set(item.id, item);
    list.push(item);
  };
  const visit = parts => {
    const entries = readable(() => entriesOf(path.join(data.root, ...parts)));
    if (!entries) list.push({ id: parts.join('/'), name: parts.join('/'), reason: NO_PERMISSION + 'this folder' });
    for (const entry of entries ?? []) {
      const at = [...parts, entry.name];
      if (!entry.isDirectory()) other.push(at.join('/'));
      else if (at.length === 4) outcome(at);
      else visit(at);
    }
  };
  visit(['outputs']);
  return { list, files, other };
}

/** The files beside the organization, meetings and dashboard records that are none of theirs. */
function otherRecords(data, hires) {
  const strangers = (parts, known) => filesUnder(data.root, parts).filter(file => file.at(-1) === NOT_READ || !known(file.slice(parts.length))).map(file => file.join('/'));
  const employees = new Set(hires.map(hire => hire.id));
  const people = entriesOf(path.join(data.root, ...data.peoplePath)).flatMap(entry => {
    const at = [...data.peoplePath, entry.name];
    // A folder of someone the organization does not list is named once, not file by file.
    if (!entry.isDirectory() || !employees.has(entry.name)) return [at.join('/')];
    return strangers(at, file => PERSON_FILE.test(file.join('/')));
  });
  return [...people,
    ...strangers(['organization', 'teams'], file => file.length === 2 && file[1] === 'README.md'),
    ...strangers(['meetings'], file => MEETING_FILE.test(file.join('/'))),
    ...strangers(['dashboard'], file => file.length === 1 && DASHBOARD_FILE.test(file[0]))];
}

/**
 * The files under knowledge/ that are not a brief's latest version: earlier versions of its topics,
 * and other knowledge files. Neither has a place in Early. The topics of a brief in `unread` (a department
 * key, or undefined for the company's) are not called earlier: which are its latest is not known.
 */
function knowledgeFiles(data, unread, departmentKeys) {
  let earlierTopics = 0, files = 0;
  const other = [];
  const current = new Map();
  const isCurrent = (department, id, sha256) => {
    if (!current.has(department)) {
      let documents = null;
      try { documents = readKnowledgeIndex(data, department)?.documents ?? []; } catch { /* named with its brief */ }
      current.set(department, documents);
    }
    return current.get(department)?.some(document => document.id === id && document.sha256 === sha256) ?? true;
  };
  for (const [, ...parts] of filesUnder(data.root, ['knowledge'])) {
    if (parts.at(-1) === NOT_READ) { other.push(['knowledge', ...parts].join('/')); continue; }
    const department = parts[0] === 'teams' && parts.length > 2 ? folderDepartment(data.root, parts[1], departmentKeys) ?? parts[1] : undefined;
    const inside = department ? parts.slice(2) : parts;
    const version = CATEGORY_VERSION.exec(inside.join('/'));
    if (version) earlierTopics += unread.has(department) || isCurrent(department, version[1], version[2]) ? 0 : 1;
    else if (inside.length > 1 || (!BRIEF_FILES.has(inside[0]) && inside[0] !== (department ? 'brief.md' : 'context.md'))) files += 1;
  }
  return { earlierTopics, files, other };
}

/**
 * Every record Early would take, those it would refuse (each with its name and reason), and what stays.
 * `run` reads through the utility's own operations, so each record is judged by the rules its save uses;
 * `viewOf` gives an AI employee's saved versions, and `inEarly` is Early's AI employee list, when there is one.
 * What belongs to a refused department or AI employee stays with it, and is not listed as moving.
 */
export function readCompany({ data, company, hires, run, viewOf, inEarly, locked }) {
  const refused = [], partly = [];
  /** Counts the records Early would take, and names the others. */
  const taken = (kind, records, nameOf, idOf) => records.filter(record => {
    const reason = record.unsendable ?? record.reason;
    if (reason) refused.push({ kind, name: nameOf(record), id: idOf(record), reason });
    return !reason;
  });

  const { departments } = run('department-sync-state');
  const departmentName = new Map(departments.map(item => [item.functionKey, item.name]));
  const movedDepartments = taken('department', departments, item => item.name, item => item.functionKey);
  for (const item of movedDepartments) {
    if (item.knowledgeStorageUnsendable) partly.push({ kind: 'department', name: item.name, without: 'where its knowledge is kept', reason: item.knowledgeStorageUnsendable });
    if (item.outcomeStorageUnsendable) partly.push({ kind: 'department', name: item.name, without: 'where its outcomes are kept', reason: item.outcomeStorageUnsendable });
  }
  for (const { functionKey, name } of movedDepartments) {
    const teams = data.load(data.orgPath).teams.filter(team => team.functionKey === functionKey).map(team => team.name);
    if (teams.length > 1) partly.push({ kind: 'department', name, without: 'its separate teams ' + teams.slice(0, -1).join(', ') + ' and ' + teams.at(-1), reason: 'Early keeps no teams inside a department; everyone in them stays in the department' });
  }
  const refusedDepartments = new Set(departments.filter(item => !movedDepartments.includes(item)).map(item => item.functionKey));
  const WITHOUT_DEPARTMENT = 'its department would not move';
  const heads = taken('head', run('department-head-sync-state').heads.map(item => refusedDepartments.has(item.functionKey) ? { ...item, reason: WITHOUT_DEPARTMENT } : item), item => departmentName.get(item.functionKey) ?? item.functionKey, item => item.functionKey);
  const people = taken('person', run('people-sync-state').people, item => item.name, item => item.person);

  const state = run('employee-sync-state', { statusField: true, ...(inEarly ? { employees: inEarly } : {}) });
  // One whose texts were not loaded can't be told as Early has it.
  const [heldBack, listed] = [state.heldBack ?? [], state.employees].map(items => items.filter(item => textsHere(item.employee)));
  const employees = listed.map(item => locked?.employees.has(item.employee)
    ? { ...item, unsendable: NO_PERMISSION + locked.employees.get(item.employee) } : item);
  const movedEmployees = taken('employee', employees, item => item.name, item => item.employee);
  for (const { employee, name } of heldBack) {
    refused.push({ kind: 'employee', name, id: employee, reason: 'it is not complete on this computer yet: part of it is still only in Early' });
  }
  const nameOf = new Map([...employees, ...heldBack].map(item => [item.employee, item.name]));
  const moving = new Set(movedEmployees.map(item => item.employee));
  const allDocuments = run('employee-document-sync-state', { summaryField: true, replacesDefaultField: true, workflowFieldsField: true, sourceField: true }).documents;
  const documents = taken('document', allDocuments.filter(item => moving.has(item.employee)),
    item => (nameOf.get(item.employee) ?? item.employee) + ': ' + (item.title || item.kind), item => [item.employee, item.kind, item.key].filter(Boolean).join('/'));
  const changes = taken('change', run('employee-document-event-sync-state', { summaryField: true, replacesDefaultField: true, workflowFieldsField: true, sourceField: true }).events
    // Wrapped, since a change has a `reason` of its own: why it was made.
    .filter(item => moving.has(item.employee)).map(({ unsendable, ...event }) => ({ event, unsendable })), ({ event }) => nameOf.get(event.employee) + ': ' + event.action + ' ' + event.key, ({ event }) => event.event).map(({ event }) => event);
  for (const { employee, name } of movedEmployees) for (const [kind, without] of [['role', 'its role text'], ['onboarding', 'its onboarding text']]) {
    if (!allDocuments.some(item => item.employee === employee && item.kind === kind)) partly.push({ kind: 'employee', name, without, reason: kind + '.md is missing' });
  }
  const movingHires = hires.filter(hire => moving.has(hire.id)), views = movingHires.map(viewOf);
  // Without its text a workflow is not one of the documents, so it is named here.
  views.forEach((view, index) => view.ids.filter(id => !view.getPlaybook(id)).forEach(id => partly.push({ kind: 'employee',
    name: nameOf.get(movingHires[index].id), without: 'its workflow ' + id, reason: 'playbooks/' + id + '.md is empty' })));
  // A change refused with its event is named once.
  const named = new Set(refused.filter(item => item.kind === 'change').map(item => item.id));
  const history = movingHires.flatMap((hire, index) => hireChanges(views[index], hire)).map(change => ({ change, reason: employeeChangeProblem(change) ?? undefined }));
  const versions = taken('version', history.filter(item => !(item.reason && named.has(item.change.change))), ({ change }) => nameOf.get(change.employee) + ': ' + change.action + ' ' + (change.key ?? change.kind), ({ change }) => change.change).map(({ change }) => change);
  const removed = movingHires.flatMap((hire, index) => removedGuidance(views[index], hire));

  // A brief kept in a department's own storage outside this folder is never read or sent.
  const briefs = [], briefsElsewhere = [], unread = new Set();
  const departmentKeys = departments.map(item => item.functionKey);
  // A folder that can't be read is named with the other files.
  const knowledgeEntries = (...parts) => readable(() => entriesOf(path.join(data.root, 'knowledge', ...parts)), []);
  const hasTopics = ref => knowledgeEntries(...(ref.functionKey ? ['teams', ref.functionKey] : []), 'categories').length > 0;
  for (const ref of [{ scope: 'company' }, ...departments.map(item => ({ scope: 'department', functionKey: item.functionKey }))]) {
    const name = ref.functionKey ? departmentName.get(ref.functionKey) : company.name;
    let brief;
    try {
      if (ref.functionKey && run('department-storage-read', { functionKey: ref.functionKey }).root) { briefsElsewhere.push(name); continue; }
      brief = run('read-context', { ...ref, full: true, categories: true });
    } catch (error) { unread.add(ref.functionKey); briefs.push({ ...ref, name, reason: blockedFolder(error) ? NO_PERMISSION + 'it' : 'it could not be read: ' + error.message }); continue; }
    if (!brief.exists) {
      if (hasTopics(ref)) { unread.add(ref.functionKey); briefs.push({ ...ref, name, reason: 'its list of topics, index.json, is missing' }); }
      continue;
    }
    const bytes = Buffer.byteLength(brief.content, 'utf8');
    const reason = refusedDepartments.has(ref.functionKey) ? WITHOUT_DEPARTMENT : !brief.content.trim() ? 'it is empty'
      : bytes > BRIEF_MAX_BYTES ? 'it is longer than ' + BRIEF_MAX_BYTES.toLocaleString('en-US') + ' bytes' : undefined;
    const problem = !reason && (brief.categories ? briefCategoriesProblem(brief.categories) : 'it has no topic list yet');
    if (problem) partly.push({ kind: 'brief', name, without: 'its topic list', reason: problem });
    briefs.push({ ...ref, name, reason, brief, topics: problem ? undefined : brief.categories });
  }
  for (const { name } of knowledgeEntries('teams').filter(entry => entry.isDirectory() && !folderDepartment(data.root, entry.name, departmentKeys))) {
    if (!hasTopics({ functionKey: name }) && !fs.existsSync(path.join(data.root, 'knowledge', 'teams', name, 'brief.md'))) continue;
    unread.add(name);
    briefs.push({ scope: 'department', functionKey: name, name, reason: 'its department is not in this company' });
  }
  const movedBriefs = taken('brief', briefs, item => item.name, item => item.functionKey ?? 'company');

  // Meetings stay here, so a damaged file only leaves their number unknown (null) and names the file.
  const unreadableMeetings = [];
  let meetings = null, settings;
  if (readable(() => fs.statSync(path.join(data.root, 'meetings', 'records.json'), { throwIfNoEntry: false })?.size, 1) === 0) unreadableMeetings.push('meetings/records.json (empty)');
  try { meetings = readMeetings(data).length; } catch { unreadableMeetings.push('meetings/records.json ' + NOT_READ); }
  try { settings = run('meeting-workflow'); }
  catch (error) { settings = { configured: fs.existsSync(path.join(data.root, 'meetings', 'config.json')), reason: 'the meeting files could not be read: ' + error.message }; }
  const meetingSettings = settings.configured ? taken('meetingSettings', [settings], () => 'Meeting settings', () => 'meetings') : [];
  const work = tasks(data), results = outcomes(data);
  const movedTasks = taken('task', work.list, item => item.name, item => item.id);
  for (const { name } of movedTasks.filter(item => !item.hasBrief)) partly.push({ kind: 'task', name, without: 'its brief', reason: 'brief.md is missing' });
  const movedOutcomes = taken('outcome', results.list, item => item.name, item => item.id);
  const knowledge = knowledgeFiles(data, unread, departmentKeys);

  return {
    departments: movedDepartments, heads, people, employees: movedEmployees, documents, changes, briefs: movedBriefs, meetingSettings,
    tasks: movedTasks, outcomes: movedOutcomes, views, nameOf, moving: movingHires.map(hire => hire.id), versions, removed,
    refused, partly,
    stays: {
      folder: data.root, outcomeFiles: results.files, outcomesKeptElsewhere: results.list.filter(item => item.elsewhere).length,
      meetings, knowledgeFiles: knowledge.files, earlierBriefTopics: knowledge.earlierTopics, briefsElsewhere,
      tasksWithChats: work.list.filter(item => item.chats).length,
      otherFiles: [...entriesOf(data.root).filter(entry => !COMPANY_ENTRIES.has(entry.name) &&
          // A company saved before the organization folder keeps these at the top.
          !(company.schemaVersion < 2 && ORGANIZATION_ENTRIES.has(entry.name))).map(entry => entry.name),
        ...entriesOf(path.join(data.root, 'organization')).filter(entry => !ORGANIZATION_ENTRIES.has(entry.name)).map(entry => 'organization/' + entry.name),
        ...otherRecords(data, hires), ...unreadableMeetings, ...knowledge.other, ...work.other, ...results.other, ...hiddenFolders(data.root)]
    }
  };
}

/** What moving this company to Early would do, in numbers and names. It only reads. */
export function migratePreview(context, read = readCompany(context)) {
  const { company, org } = context;
  const { departments, heads, people, employees, documents, briefs, meetingSettings, tasks: movedTasks, outcomes: movedOutcomes, views, versions, refused, partly, stays } = read;
  const documentsOf = kind => documents.filter(item => item.kind === kind).length;
  return {
    company: { id: company.id, name: company.name, connected: Boolean(company.earlyCompanyId), ...(company.openedFromEarly ? { alreadyInEarly: true } : {}) },
    moves: {
      departments: departments.length, heads: heads.length, people: people.length,
      aiEmployees: { active: employees.filter(item => item.retiredAt === null).length, retired: employees.filter(item => item.retiredAt !== null).length },
      photos: views.filter(view => view.profile.avatar).length,
      seats: { total: org.positions.length, open: org.positions.filter(seat => !seat.hireId && !seat.humanId).length },
      roleTexts: documentsOf('role'), onboardingTexts: documentsOf('onboarding'), workflows: documentsOf('playbook'), guidance: documentsOf('guidance'),
      earlierVersions: versions.filter(item => item.beforeChange === undefined).length,
      companyBrief: briefs.some(item => item.scope === 'company'), departmentBriefs: briefs.filter(item => item.scope === 'department').length,
      meetingSettings: meetingSettings.length === 1, tasks: movedTasks.length, outcomeSummaries: movedTasks.filter(item => item.summary).length, outcomes: movedOutcomes.length
    },
    refused, partly, stays
  };
}
