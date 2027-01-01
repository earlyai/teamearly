// Moving a company from its local folder to Early: which records to send, sending them, and checking
// that they arrived. The folder is only read. What this computer has to remember (the access key, the
// Early company and the version of each record both sides had) is kept in the plugin's own settings, so a
// move that stopped halfway continues when it is run again.
import { randomBytes, randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { recordedAuthorship, uploadRecord } from './employee-documents.mjs';
import { changeDigest, REMOVED_GUIDANCE_DIGEST } from './employee-history.mjs';
import { authorshipOf } from './record-metadata.mjs';
import { digest, readConfig, replaceFile, requireThat } from './store.mjs';
import { packTaskBatch, TOO_BIG } from './task-sync.mjs';

export const RECORDS_PATH = '/early-teams/records';
/** The key that makes this computer's access token usable; it goes only in this header. */
export const KEY_HEADER = 'x-early-teams-key';
/** Early saves the records of a request one after another, so each request stays well within its time limit. */
const RECORDS_PER_REQUEST = 200;

/** Every kind of record, in the order Early needs them, with the name the preview uses for it. */
const KINDS = { 'company-brief': 'brief', department: 'department', 'department-head': 'head', 'department-brief': 'brief', person: 'person',
  employee: 'employee', 'employee-photo': 'photo', 'employee-change': 'version', 'employee-document': 'document', 'employee-document-event': 'change', seat: 'seat',
  'meeting-settings': 'meetingSettings', task: 'task', output: 'outcome' };
/** Never changed once Early has them: a photo there may be newer, and a change is history. */
const KEPT_KINDS = new Set(['employee-photo', 'employee-change', 'employee-document-event']);
/** Everything Early keeps of these is part of their digest, so an equal one has nothing to add. */
const WHOLE_KINDS = new Set(['task', 'output']);

export const idOf = ({ kind, key }) => kind + ' ' + (key ?? '');

/** Early's digest of a seat: absent values as "". */
export const seatDigest = seat => digest(JSON.stringify([...['title', 'kind', 'department', 'role', 'holder', 'reportsTo', 'approvedBy']
  .map(field => (seat[field] ?? '').trim()), seat.removed === true]));

/** What a seat is called: its title, or whose it is. `holder` and `department` are names here. */
export const seatName = ({ title, holder, department }) => title ?? (holder ? holder + '\'s seat' : 'Open seat' + (department ? ' in ' + department : ''));

// ---- What this computer remembers of a move ----

/** The file for this folder's move, beside the plugin's own settings; never in the company folder. */
export const migrationFile = (config, workspace, companyId) =>
  path.join(path.dirname(config), 'migrations', digest(JSON.stringify([workspace, companyId])).slice(0, 32) + '.json');

export const readMigration = file => readConfig(file);

export function saveMigration(file, state) {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  replaceFile(file, JSON.stringify(state, null, 2) + '\n'); // readable by its owner only
}

/**
 * Prepares a move, and names the start_migration call that begins or continues it. `asNew` moves the
 * folder as a company of its own, not as the one it is linked to or was copied from: it gets a new source
 * ID, saved before Early hears of it, so running this again never makes a second company. `approved` keeps
 * the user's yes with the Early account that gave it, so a stop before Early's answer never asks again.
 * A folder an earlier sign-in connected to a company in Early is refused, never added to that company, except when
 * that company was already `moved` by a teammate: then this folder only follows it. An `archived` one plays no part:
 * the folder moves as a company of its own, also when an earlier run of this move made the archived one.
 * `refused` is the source ID of a call Early refused because its company is archived. Only while it is still this
 * move's own does it get a new one, so neither a plain rerun nor the same refusal twice makes a second company.
 * `separate` makes it one more company of an Early admin, also from a folder connected to one they have; `name` is
 * what to call it when they have one with the folder's name.
 */
export function startMigration({ file, state, company, workspace, createdAt, timeZone, pluginVersion, asNew = false, separate = false, account, approved = false, moved = false, archived = false, refused, name }) {
  const approver = account && digest(account.trim().toLowerCase());
  const next = { version: 1, workspace, companyId: company.id, key: randomBytes(32).toString('hex'), sourceCompanyId: company.id, asNew: false, known: {}, ...state };
  const ownCompany = asNew || archived || (separate && company.earlyCompanyId !== undefined);
  if ((ownCompany && !next.asNew) || (archived && next.earlyCompanyId !== undefined) || refused === next.sourceCompanyId) Object.assign(next, { asNew: true, sourceCompanyId: 'company_' + randomUUID(), earlyCompanyId: undefined, approvedBy: undefined, name: undefined, known: {} });
  requireThat(moved || next.asNew || next.earlyCompanyId !== undefined || company.earlyCompanyId === undefined,
    company.name + ' already has a company in Early, so this folder can\'t be moved. Its owner can archive that company first; then move this folder with archived. Nothing was changed');
  if (approved) next.approvedBy = approver;
  if (name !== undefined) next.name = name;
  saveMigration(file, next);
  const linked = next.earlyCompanyId ?? (next.asNew ? undefined : company.earlyCompanyId);
  const startedHere = next.earlyCompanyId !== undefined || (approver !== undefined && next.approvedBy === approver);
  return {
    // First, as it is about what to say before the call: that company may be archived since, and then this is a new move.
    ...(startedHere && !approved ? { say: 'Before you make this call, tell the user only "Checking with Early…". Not that a move was approved or started before, or that it continues: only the answer resumed says so' } : {}),
    company: { id: company.id, name: company.name },
    startedHere,
    // The folder's link may have come with a copy of it, so a person confirms which company is meant.
    confirmCompany: next.earlyCompanyId === undefined && linked !== undefined,
    call: { tool: 'start_migration', arguments: { sourceCompanyId: next.sourceCompanyId, ...(linked ? { companyId: linked } : {}),
      name: next.name ?? company.name, ...(timeZone ? { timeZone } : {}), ...(createdAt ? { createdAt } : {}), ...(separate ? { separate: true } : {}),
      keyHash: digest(next.key), pluginVersion } }
  };
}

// ---- The records ----

/**
 * The company's records as Early takes them, in the order it needs them: {kind, key, name, sha256, link,
 * data} and, for some, `extra` (what is left out when Early already has this version) and `ifMissing`
 * (settings sent only while Early has none, since it keeps the last ones sent whatever their age), or `addsFields`
 * (it differs from `link` only by fields Early did not keep then).
 * With `onlyIfInEarly`, a record Early never had is left out: there is nothing to remove.
 * `link` is the version this folder last had in common with Early; `linkedHere` says it still has it.
 */
export function companyRecords({ read, org, hires, documentsOf }) {
  const records = [];
  const add = (kind, key, name, local, data, more = {}) => records.push({ kind, key, name, sha256: local.sha256 ?? null, changedAt: local.changedAt ?? null,
    link: local.early?.sha256, linkedHere: Boolean(local.early) && [local.sha256, local.legacySha256].includes(local.early.sha256), data, ...more });
  const saved = local => recordedAuthorship(local);
  const pick = (record, ...fields) => Object.fromEntries(fields.map(field => [field, record[field]]));
  const given = values => Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined));
  const departmentName = new Map(read.departments.map(item => [item.functionKey, item.name]));

  const brief = ({ functionKey, name, brief, topics }) => add(functionKey ? 'department-brief' : 'company-brief', functionKey ?? null, name, brief,
    { ...(functionKey ? { department: functionKey } : {}), content: brief.content, ...saved(brief), sha256: brief.sha256 }, topics ? { extra: { categories: topics } } : {});
  read.briefs.filter(item => !item.functionKey).forEach(brief);
  for (const item of read.departments) add('department', item.functionKey, item.name, item, { department: item.functionKey, name: item.name, purpose: item.purpose ?? '', ...saved(item) },
    { ifMissing: given(pick(item, 'knowledgeStorage', 'outcomeStorage')) });
  for (const item of read.heads) add('department-head', item.functionKey, departmentName.get(item.functionKey), item,
    { department: item.functionKey, ...pick(item, 'title', 'holder', 'holderKey'), ...saved(item) });
  read.briefs.filter(item => item.functionKey).forEach(brief);
  for (const item of read.people) add('person', item.person, item.name, item, { ...pick(item, 'person', 'name', 'title', 'department'), ...saved(item) });

  const hireOf = new Map(hires.map(hire => [hire.id, hire]));
  for (const item of read.employees) {
    const hire = hireOf.get(item.employee);
    add('employee', item.employee, item.name, item, { ...pick(item, 'employee', 'name', 'department', 'role', 'responsibilities', 'title', 'schedules', 'manager',
      'pairedPerson', 'virtualMePlaybook', 'newHire', 'workflowCount', 'retiredAt'), ...saved(item),
    ...given({ approvedBy: hire.approvedBy, talentPoolRelease: hire.talentPoolRelease,
      ...(hire.retiredAt ? { formerSeat: hire.formerPositionId, formerPerson: hire.formerLinkedHuman?.id } : {}) }) }, { addsFields: item.legacySha256 !== undefined });
  }
  for (const { profile, hireId } of read.views.map((view, index) => ({ profile: view.profile, hireId: read.moving[index] }))) {
    if (profile.avatar) add('employee-photo', hireId, read.nameOf.get(hireId), {}, { employee: hireId, photo: pick(profile.avatar, 'mediaType', 'base64') });
  }
  // Before the documents: Early clears the text of removed guidance, so its history has to be there first.
  for (const change of read.versions) {
    add('employee-change', change.change, read.nameOf.get(change.employee) + ': ' + change.action + ' ' + (change.key ?? change.kind), { sha256: changeDigest(change) }, change);
  }
  const contents = new Map(documentsOf().map(item => [JSON.stringify([item.employee, item.kind, item.key]), item]));
  for (const item of read.documents) {
    const { baseRevision: _none, ...data } = uploadRecord(contents.get(JSON.stringify([item.employee, item.kind, item.key])), 0);
    add('employee-document', [item.employee, item.kind, item.key].filter(Boolean).join('/'), read.nameOf.get(item.employee) + ': ' + (item.title || item.kind), item, data,
      { starter: item.starter === true });
  }
  for (const { employee, key, approvedBy, early, ...by } of read.removed) {
    add('employee-document', [employee, 'guidance', key].join('/'), read.nameOf.get(employee) + ': removed guidance', { sha256: REMOVED_GUIDANCE_DIGEST, early, changedAt: by.changedAt },
      { employee, kind: 'guidance', key, removed: true, ...(approvedBy ? { approvedBy } : {}), ...saved(by) }, { onlyIfInEarly: true });
  }
  for (const event of read.changes) {
    add('employee-document-event', event.event, read.nameOf.get(event.employee) + ': ' + event.action + ' ' + event.key, {}, event);
  }

  const personName = new Map(org.humans.map(human => [human.id, human.name]));
  const departmentOf = new Map(org.teams.map(team => [team.id, team.functionKey]));
  for (const position of org.positions) {
    const text = value => typeof value === 'string' && value.trim() ? value.trim() : null;
    const seat = { seat: position.id, title: text(position.title), kind: text(position.kind), department: departmentOf.get(position.teamId) ?? null, role: text(position.roleId),
      holder: position.hireId ?? position.humanId ?? null, reportsTo: position.reportsToPositionId ?? null, approvedBy: position.approvedBy ?? null, removed: false };
    const by = authorshipOf(position.recordMetadata);
    add('seat', position.id, seatName({ title: seat.title, holder: hireOf.get(position.hireId)?.name ?? personName.get(position.humanId), department: departmentName.get(seat.department) }), { sha256: seatDigest(seat), changedAt: by.changedAt }, { ...seat, ...saved(by) });
  }
  for (const item of read.meetingSettings) add('meeting-settings', null, 'Meeting settings', item, { ...pick(item, 'mode', 'categories'), ...saved(item) });
  for (const { id, name, saved: task } of read.tasks) add('task', id, name, { ...task, changedAt: authorshipOf(task.task.recordMetadata).changedAt }, { task: id, record: task.record, brief: task.brief });
  for (const { id, name, saved: output } of read.outcomes) add('output', id, name, { ...output, changedAt: authorshipOf(output.record.recordMetadata).changedAt }, { output: id, record: output.text, content: null });
  return records;
}

/**
 * What to do with each record, given Early's list of what it has (`rows`):
 * - Early lacks it, or still has the version this folder started from: send it.
 * - Early has this version: send it once without `extra`, which only fills in what Early lacks.
 * - Only Early's changed: keep Early's.
 * - Both changed: a person chooses (`keep`), once for all of them; until then they are only listed.
 */
export function planRecords({ records, rows, known = {}, keep, early = {} }) {
  const inEarly = new Map(rows.map(row => [idOf(row), row]));
  const plan = { send: [], same: [], kept: [], differs: [] };
  for (const record of records) {
    const row = inEarly.get(idOf(record));
    const send = (withExtra, base) => plan.send.push({ record, data: { ...record.data, ...(withExtra ? record.extra : {}),
      // Early keeps the last settings sent, so only those it has none of are sent.
      ...Object.fromEntries(Object.entries(record.ifMissing ?? {}).filter(([field]) => (early[record.key]?.[field] ?? null) === null)),
      ...(base === undefined ? {} : { baseRevision: base }) } });
    if (KEPT_KINDS.has(record.kind)) { if (row) plan.same.push(record); else send(true); continue; }
    if (!row) { if (!record.onlyIfInEarly) send(true, 0); continue; }
    const last = known[idOf(record)];
    if (row.sha256 === record.sha256) {
      plan.same.push(record);
      if (WHOLE_KINDS.has(record.kind)) known[idOf(record)] = record.sha256;
      else if (last !== record.sha256) send(false, row.revision);
      continue;
    }
    // Early has the version this folder last sent, but without what Early did not keep then: that is sent.
    const adds = record.addsFields && last === undefined && row.sha256 === record.link;
    const unchangedHere = !adds && (record.starter || (last === undefined ? record.linkedHere : last === record.sha256));
    if (unchangedHere) plan.kept.push(record);
    else if ((last ?? record.link) === row.sha256 || keep === 'folder') send(true, row.revision);
    else if (keep === 'early') { plan.kept.push(record); known[idOf(record)] = record.sha256; }
    else plan.differs.push(record);
  }
  return plan;
}

/** Text cut in the middle of a character, such as half an emoji: Early can't save it, and would refuse everything sent with it. */
const cut = value => typeof value === 'string' ? /\p{Surrogate}/u.test(value)
  : value !== null && typeof value === 'object' && Object.entries(value).some(([name, item]) => cut(name) || cut(item));
/** Splits the records into those Early can take and, by name, those with such text. */
export function withoutCutText(records) {
  const refused = records.filter(record => cut(record.data) || cut(record.extra) || cut(record.ifMissing));
  return { records: records.filter(record => !refused.includes(record)),
    refused: refused.map(record => shown(record, { reason: 'its text has half of an emoji or another character; correct that text first' })) };
}

const shown = ({ kind, key, name }, more) => ({ kind: KINDS[kind], name, id: key ?? KINDS[kind], ...more });

/** Early's own lists, by name. A list it does not send yet is refused by Early before anything is saved. */
export async function downloadLists(post, names) {
  const lists = new Map(), wanted = [...names];
  while (wanted.length) {
    const body = await post('download', { tasks: [], outputs: [], lists: wanted }, 'send its list of records');
    const sent = body?.lists;
    requireThat(Array.isArray(sent) && sent.length > 0 && sent.every((item, index) => item?.list === wanted[index]), 'Early returned an unexpected list of records');
    for (const { list, result } of sent) { lists.set(list, result); wanted.shift(); }
  }
  return lists;
}

/**
 * Sends what Early lacks and checks the result. `read(employees)` reads the folder, `post(endpoint, body, what)`
 * sends one request with this computer's access, and `remember(state)` saves the progress after every request.
 * Nothing is sent while records differ on both sides and nobody chose which to keep. `adjust(plan, lists)` may
 * change what is sent, with the lists named in `also`.
 */
export async function uploadCompany({ state, companyId, keep, read, post, remember, pluginVersion, also = [], adjust = () => {} }) {
  const download = names => downloadLists(post, names);
  const rowsOf = lists => {
    const rows = lists.get('manifest');
    requireThat(Array.isArray(rows) && rows.every(row => typeof row?.kind === 'string'), 'Early returned an unexpected list of records');
    return rows;
  };

  const before = await download(['company', 'manifest', 'departments', 'employees', ...also]);
  requireThat(before.get('company')?.id === companyId, 'This access is for another company; start the move again');
  if (state.earlyCompanyId !== companyId) Object.assign(state, { earlyCompanyId: companyId, known: {} });
  state.known ??= {};
  remember(state);

  const { records, refused, partly, stays, linkedTo } = read(before.get('employees'));
  // The folder's own links say what both sides last had, but only for the company it is linked to.
  if (state.asNew || linkedTo !== companyId) for (const record of records) Object.assign(record, { link: undefined, linkedHere: false });
  const rows = rowsOf(before);
  // A seat this folder had when it was last sent, and no longer has, is marked as removed.
  const here = new Set(records.map(idOf));
  for (const row of rows) {
    if (row.kind !== 'seat' || here.has(idOf(row)) || state.known[idOf(row)] !== row.sha256) continue;
    const seat = { seat: row.key, removed: true };
    records.push({ kind: 'seat', key: row.key, name: 'Removed seat', sha256: seatDigest(seat), link: row.sha256, data: seat });
  }
  const early = Object.fromEntries((before.get('departments') ?? []).map(item => [item.department, item]));
  const plan = planRecords({ records, rows, known: state.known, keep, early });
  adjust(plan, before);
  const report = { company: { id: companyId, name: before.get('company').name }, refused, partly, stays };
  if (plan.differs.length) return { status: 'choose', differs: plan.differs.map(record => shown(record, { changedHere: record.changedAt })), ...report };

  const failed = new Map(), saved = new Set();
  /** Sends these in order, in as many requests as they need; returns those Early refused. */
  const sendAll = async items => {
    const bodies = new Map(items.map(item => [{ kind: item.record.kind, data: item.data }, item]));
    const retry = [];
    let left = [...bodies.keys()];
    while (left.length) {
      const packed = packTaskBatch(left, RECORDS_PER_REQUEST);
      for (const body of packed.tooBig) failed.set(idOf(bodies.get(body).record), { status: 'invalid', message: TOO_BIG });
      left = packed.remaining;
      if (!packed.batch.length) continue;
      const reply = await post('records', { mode: 'each', pluginVersion, records: packed.batch }, 'save the records');
      requireThat(Array.isArray(reply?.results) && reply.results.length === packed.batch.length, 'Early returned an unexpected result');
      packed.batch.forEach((body, index) => {
        const item = bodies.get(body), result = reply.results[index], id = idOf(item.record);
        if (['saved', 'unchanged'].includes(result?.status)) {
          failed.delete(id);
          if (result.status === 'saved') saved.add(id); // the others were in Early already
          if (result.sha256 && result.sha256 === item.record.sha256) state.known[id] = result.sha256;
        } else {
          failed.set(id, { status: result?.status ?? 'invalid', message: typeof result?.message === 'string' ? result.message : 'Early did not say why' });
          if (result?.status === 'invalid') retry.push(item);
        }
      });
      remember(state);
    }
    return retry;
  };
  // Once more for those refused: two AI employees that swapped names, for example, fit once both are in.
  const again = await sendAll(plan.send);
  if (again.length) await sendAll(again);

  const after = new Map(rowsOf(await download(['manifest'])).map(row => [idOf(row), row]));
  const missing = [];
  for (const record of [...plan.send.map(item => item.record), ...plan.same.filter(record => !plan.send.some(item => item.record === record))]) {
    const problem = failed.get(idOf(record)), row = after.get(idOf(record));
    if (problem?.status === 'invalid') refused.push(shown(record, { reason: problem.message }));
    // History is never rewritten, so sending it again would not change this.
    else if (record.kind === 'employee-change' && row && row.sha256 !== record.sha256) refused.push(shown(record, { reason: 'Early already has another text for this change' }));
    else if (!row) missing.push(shown(record, { reason: 'it is not in Early' }));
    else if (problem || (!KEPT_KINDS.has(record.kind) && row.sha256 !== record.sha256)) missing.push(shown(record, { reason: 'Early has another version of it' }));
  }
  if (!missing.length) state.finishedAt = new Date().toISOString();
  remember(state);
  return {
    status: missing.length ? 'incomplete' : refused.length ? 'finished-except' : 'finished', ...report, missing,
    sent: saved.size, alreadyInEarly: records.filter(record => after.has(idOf(record)) && !saved.has(idOf(record)) && !failed.has(idOf(record))).length - plan.kept.length, keptEarlys: plan.kept.map(record => shown(record)),
    ...(missing.length ? {} : { call: { tool: 'finish_migration', arguments: { companyId } } })
  };
}
