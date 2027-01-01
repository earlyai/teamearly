// Saving a change in a company whose records are kept in Early. The copy here is refreshed, the operation runs with
// its changes held in memory, and only the records it changed are sent, all or nothing. The files here are written
// once Early has accepted them, so this computer never shows something as saved that Early does not have.
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { knowledgePlace } from './department-knowledge.mjs';
import { idOf } from './migrate-upload.mjs';
import { inMemory } from './memory.mjs';
import { recordVisible } from './outcome-visibility.mjs';
import { digest, replaceFile, requireThat, stage, withRecoverableLock, writeGuarded, writeStaged, writeUntouched } from './store.mjs';

const MOST_RECORDS = 100;
const MOST_BYTES = 4 * 1024 * 1024;
/** These have no revision: Early never changes one, or it is checked by its etag. */
const WITHOUT_REVISION = new Set(['employee-photo', 'employee-change', 'employee-document-event']);
const ADDED_ONCE = new Set(['employee-change', 'employee-document-event']);
const TRIES = 4;
/** A held file is written just before the change it belongs to is noted, so only an older one can be left over. */
const LEFT_OVER_MS = 60 * 60 * 1000;
/** How long a change that something else finished answers for its own command, so that running it again does not make it twice. */
const FINISHED_MS = 24 * 60 * 60 * 1000;

/** These add something or can't be undone, so the same command always means the change that was made already. */
const ONCE = new Set(['add-person', 'hire', 'start-team', 'retire-employee', 'department-create', 'department-join', 'start-task', 'complete-step', 'close-task', 'task-feedback',
  'save-output', 'save-update-outcome', 'repair-meeting', 'save-meeting', 'delete-meeting', 'save-workflow-cleanup', 'save-workflow-migration', 'backfill-outcome-summaries']);

/** The operations saved this way so far, by the name they run under. */
export const DIRECT_OPERATIONS = new Set(['add-person', 'rename-company', 'save-workspace-timezone', 'department-create', 'department-update', 'department-assign-head',
  'department-storage', 'department-outcome-storage', 'department-join', 'hire', 'start-team', 'retire-employee', 'playbook', 'persona-profile', 'schedule',
  'save-context', 'save-workflow-cleanup', 'save-workflow-migration', 'start-task', 'complete-step', 'close-task', 'task-feedback', 'save-output', 'approve-output',
  'save-outcome-summary', 'company-outcomes-folder', 'save-update-outcome', 'backfill-outcome-summaries', 'set-outcome-visibility', 'configure-meeting-workflow', 'repair-meeting', 'save-meeting', 'share-meeting', 'delete-meeting', 'save-automatic-summary']);

/** The folder of an outcome that was placed, saved in its task by the command that placed it. Nobody asked for it, so a later command that finishes it tells nothing of it. */
export const OUTCOME_FOLDER = 'outcome-folder';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The records an operation changed, as Early takes them. `before` and `after` are what the folder holds:
 * {company, records, refused}. `rows` is Early's list by record, which the copy was just brought in step with.
 * `departments` is where Early says each one keeps its files, and `chosen` the {functionKey, root} the user
 * approved for one department's knowledge: nothing else may replace a place a teammate chose. `brief` is the
 * department whose brief is saved: it belongs where Early says, even when none of the records shows a difference.
 * `place` is the shared path just chosen for a department's outcomes, {functionKey, storageId, path, drive, address?}: the records
 * never have one, so that nothing else sends a path that a teammate changed since.
 */
export function changedRecords({ before, after, rows, departments = {}, chosen, brief, place, hidden }) {
  const was = new Map(before.records.map(record => [idOf(record), record])), named = new Set(before.refused.map(item => JSON.stringify(item)));
  const [refused] = after.refused.filter(item => !named.has(JSON.stringify(item)));
  requireThat(!refused, 'Early can\'t save ' + refused?.name + ': ' + refused?.reason + '. Nothing was saved');

  const changes = [], add = (record, data, more = {}) => changes.push({ id: idOf(record), name: record.name, body: { kind: record.kind, data, ...more } });
  const fields = Object.fromEntries(['name', 'timeZone', 'outcomeStorage'].filter(field => !same(before.company[field], after.company[field])).map(field => [field, after.company[field]]));
  if (Object.keys(fields).length) add({ kind: 'company', name: after.company.name }, fields, { baseEtag: rows.get(idOf({ kind: 'company' }))?.etag });

  for (const record of after.records) {
    const old = was.get(idOf(record)), row = rows.get(idOf(record));
    // Storage and a brief's topics change without a new revision, so Early compares the etag for them.
    const settings = same(old?.ifMissing, record.ifMissing) ? {}
      : Object.fromEntries(Object.keys({ ...old?.ifMissing, ...record.ifMissing }).map(field => [field, record.ifMissing?.[field] ?? null]));
    if (record.kind === 'department' && place?.path && place.functionKey === record.key) {
      settings.outcomeStorage = record.ifMissing.outcomeStorage.map(item => item.id === place.storageId ? { ...item, path: place.path, drive: place.drive, ...(place.address === undefined ? {} : { address: place.address }) } : item);
    }
    const inEarly = record.kind === 'department' ? departments[record.key]?.knowledgeStorage : undefined, mine = record.ifMissing?.knowledgeStorage;
    if (inEarly !== undefined && mine !== undefined && knowledgePlace(mine) !== knowledgePlace(inEarly)) {
      // Chosen again as it already was here, while Early has another place.
      if (chosen?.functionKey === record.key) { if (chosen.root !== undefined) settings.knowledgeStorage = mine; }
      else requireThat(brief !== record.key && !Object.hasOwn(settings, 'knowledgeStorage'), 'In Early, ' + record.name + ' keeps its knowledge in ' + (inEarly ? '"' + inEarly.label + '"' : 'the company') +
        ', not where this computer keeps it, so nothing was saved. Choose the department\'s storage first');
    }
    const extra = same(old?.extra, record.extra) ? {} : record.extra ?? {};
    const unseen = Object.keys(settings).length > 0 || Object.keys(extra).length > 0;
    if (old && same(old.data, record.data) && !unseen) continue;
    if ((ADDED_ONCE.has(record.kind) && row) || (record.onlyIfInEarly && !row)) continue;
    const byEtag = ['employee-photo', 'meeting'].includes(record.kind) || unseen;
    add(record, { ...record.data, ...settings, ...extra, ...(WITHOUT_REVISION.has(record.kind) ? {} : { baseRevision: row?.revision ?? 0 }) },
      byEtag ? { baseEtag: row?.etag ?? null } : {});
  }
  const here = new Set(after.records.map(idOf));
  for (const record of before.records) {
    if (here.has(idOf(record)) || !rows.has(idOf(record))) continue;
    if (record.kind === 'employee-photo') { add(record, { employee: record.key, photo: null }, { baseEtag: rows.get(idOf(record)).etag }); continue; }
    if (record.kind === 'meeting') { add(record, { meeting: record.key, deleted: true }, { baseEtag: rows.get(idOf(record)).etag }); continue; }
    requireThat(record.kind === 'seat', record.name + ' can\'t be removed from Early, so nothing was saved');
    add(record, { seat: record.key, removed: true, baseRevision: rows.get(idOf(record)).revision });
  }
  // One that its user can't open is not among the records.
  if (hidden) add({ kind: 'meeting', key: hidden.meeting, name: 'the meeting' }, { meeting: hidden.meeting, deleted: true }, { baseEtag: hidden.etag });
  return changes;
}

/** What the user hears when files of a saved change wait; `waits` is what addFiles returned. */
const waitingFiles = waits => waits ? { filesWaiting: true, ...(waits.reason ? { reason: waits.reason } : {}) } : {};
/** The files that go in a shared folder, noted before the first is written, so that a later run finishes them if this one is stopped. */
const noteWaiting = (waiting, requestId, command, writes) => writes.some(({ guard }) => guard) ? { ...waiting, [requestId]: { command } } : waiting;

/** Sending a change to Early, and finishing one whose answer got lost; see saveDirectly for what is passed. */
function sending({ file, refresh, post, state, remember, pluginVersion, rootOf = () => undefined, refused, onSaved = () => {}, own = () => undefined, inShort = result => result, wait = pause }) {
  const locked = callback => withRecoverableLock(file + '.lock', callback);
  removeLeftHeld(file, { ...state().pending, ...state().waiting });
  /** `item` is a change that was finished without its own command, which still has to hear that it is saved; `inShort` says what of its result is kept until then. */
  const forget = (requestId, item) => {
    locked(() => {
      const now = state(), { [requestId]: _done, ...pending } = now.pending ?? {};
      const finished = Object.fromEntries(Object.entries({ ...now.finished, ...(item ? { [item.operation]: { result: inShort(item.result), etags: item.etags, at: Date.now() } } : {}) })
        .filter(([, { at }]) => Date.now() - at < FINISHED_MS));
      remember({ ...now, pending, finished });
    });
    if (!state().waiting?.[requestId]) fs.rmSync(heldFile(file, requestId), { force: true });
  };
  /**
   * Writes the files of a saved change that go in a shared folder, and returns whether some have to wait until it is there
   * again. They stay in the held file; `command` says whose they are. Runs while the copy is locked. `rootOf(storageId)` is
   * where a shared folder is connected now, which can be another path than when they were saved. `refused(write)` checks
   * whose folder it is, as a save does: that can have changed while the files waited or Early answered.
   */
  const addFiles = (requestId, command, writes) => {
    const left = writeGuarded(writes.map(write => movedTo(rootOf(write.storageId), write)), refused), now = state(), { [requestId]: before, ...others } = now.waiting ?? {};
    if (left.length) hold(file, requestId, left);
    if (left.length || before) remember({ ...now, waiting: left.length ? { ...others, [requestId]: { command } } : others });
    if (!left.length && before) fs.rmSync(heldFile(file, requestId), { force: true });
    return left.length > 0 && { reason: left.find(({ reason }) => reason)?.reason };
  };
  /**
   * Tries the files that wait for their folder again: [{operation, status, reason?}], `files-added`, `files-waiting`, or
   * `files-lost` when what was held is gone from this computer.
   */
  const addWaiting = async () => {
    if (Object.keys(state().waiting ?? {}).length === 0) return [];
    // First where the team has each folder now: one that was moved by copying it is still there too.
    await refresh();
    return locked(() => Object.entries(state().waiting ?? {}).map(([requestId, { command }]) => {
      const held = readHeld(file, requestId), waits = addFiles(requestId, command, held);
      return { operation: command, status: waits ? 'files-waiting' : held.length ? 'files-added' : 'files-lost', ...(waits.reason ? { reason: waits.reason } : {}) };
    }));
  };
  /** What else this computer does about a saved change. It is saved whatever happens here. */
  const told = (command, result, mine) => { try { onSaved(command, result, mine); } catch { /* The next command that needs it says what is missing. */ } };
  /** Early has the records of this change. What it does not keep, such as an outcome's files, is written from what was held. */
  const bringIn = async (requestId, command, writes, item) => {
    const { result, own: mine } = state().pending?.[requestId] ?? {};
    told(command, result, mine);
    await refresh();
    const waits = locked(() => { writeUntouched(writes); return addFiles(requestId, command, writes); });
    forget(requestId, item);
    return waits;
  };
  /** A change finished without its own command, with its records as this save left them. */
  const left = (item, reply) => ({ ...item, etags: Object.fromEntries(reply.results.map(result => [idOf(result), result.etag])) });
  /** `lost` says that an earlier answer to this request never arrived, so it may be saved already. */
  const send = async (requestId, records, lost = false) => {
    for (let tries = 1; ; tries += 1) {
      try {
        const reply = await post('records', { mode: 'all', requestId, pluginVersion, records }, 'save the change');
        requireThat(['saved', 'refused'].includes(reply?.status) && Array.isArray(reply.results) && reply.results.length === records.length, 'Early returned an unexpected result');
        return reply;
      } catch (error) {
        const unanswered = !error.status || error.status >= 500, busy = error.status === 503;
        lost ||= unanswered && !busy;
        // After a full minute without an answer the user hears that, rather than waiting through more of them.
        if (unanswered && !error.timedOut && tries < TRIES) { await wait(tries); continue; }
        // Known not to be saved: it is never sent again without the user.
        if (!lost || error.status === 400) forget(requestId);
        if (!unanswered) throw error;
        if (!lost) throw new Error('Others are saving to this company right now, so nothing was saved; try again in a moment');
        throw Object.assign(new Error('Early did not answer, so it is not known whether this was saved. Run the same command again: it finishes this change and never makes it twice'), { unknown: true });
      }
    }
  };
  return { locked, forget, addFiles, addWaiting, bringIn, told, left, send, own };
}

/**
 * Finishes the changes whose answer from Early got lost, so that a refresh brings in what Early does not keep too,
 * such as an outcome's files. One that Early still does not answer waits, and never stops the refresh.
 */
export async function finishSaves(options) {
  const { forget, addWaiting, bringIn, left, send } = sending(options), { file, state } = options, earlier = await addWaiting();
  for (const [requestId, item] of Object.entries(state().pending ?? {})) {
    let status, reply, filesWaiting = false;
    try {
      reply = await send(requestId, item.records, true);
      status = reply.status === 'saved' ? 'saved' : 'not-saved';
    } catch (error) {
      if (error.status === 401) throw error;
      status = state().pending?.[requestId] ? 'unknown' : 'not-saved';
    }
    if (status === 'saved') filesWaiting = await bringIn(requestId, item.command, readHeld(file, requestId), left(item, reply)); else if (status === 'not-saved') forget(requestId);
    if (item.command !== OUTCOME_FOLDER) earlier.push({ operation: item.command, status, ...waitingFiles(filesWaiting) });
  }
  return earlier;
}

/**
 * Saves one operation. `attempt()` runs it and returns its result, `read()` returns the records the folder holds,
 * `refresh()` brings the copy in step with Early and `rowsNow()` asks for Early's list. `state()` and
 * `remember(state)` keep what this computer knows of the copy, in `file`. `operation` names what the user approved,
 * so that an operation whose answer was lost is finished when it is run again, and never done twice.
 * `chosen` is what the user approved for a department's knowledge, and `brief` the department whose brief this
 * saves; see changedRecords. `replaced()` tells what the operation replaces as a whole without a review:
 * {name, value, now}. It is only replaced as this computer had it. `prepare(command, result, writes)` does what has to be there
 * before Early hears of the change, `hidden()` is a meeting to delete that this user can't open: {meeting, etag}, and `onSaved(command, result, own)` what follows once Early has it. `own()` tells what of the change
 * only this computer keeps, so that it is not lost with Early's answer.
 */
export async function saveDirectly({ operation, attempt, read, rowsNow, chosen, brief, replaced = () => undefined, prepare = () => {}, hidden = () => undefined, ...options }) {
  const { file, refresh, state, remember } = options, { locked, forget, addFiles, addWaiting, bringIn, told, left, send, own } = sending(options);
  const seen = replaced();

  // What an earlier run could not finish comes first: Early answers the same request as it did then.
  const earlier = (await addWaiting()).filter(({ status }) => status !== 'files-waiting');
  for (const [requestId, item] of Object.entries(state().pending ?? {})) {
    const reply = await send(requestId, item.records, true), mine = item.operation === operation;
    let filesWaiting = false;
    if (reply.status === 'saved') filesWaiting = await bringIn(requestId, item.command, readHeld(file, requestId), mine ? undefined : left(item, reply)); else forget(requestId);
    const waits = waitingFiles(filesWaiting);
    if (!mine && item.command !== OUTCOME_FOLDER) earlier.push({ operation: item.command, status: reply.status === 'saved' ? 'saved' : 'not-saved', ...waits });
    else if (mine && reply.status === 'saved') return { ...item.result, ...waits, ...(earlier.length ? { earlier } : {}) };
  }
  // A refresh or another command finished this one meanwhile. It says so once; after that the same command is a new change.
  // It is a new change too when its records were changed since, such as when the user goes back to an earlier value.
  if (state().finished?.[operation]) await refresh();
  const finished = locked(() => {
    const now = state(), { [operation]: item, ...others } = now.finished ?? {};
    if (item) remember({ ...now, finished: others });
    const asLeft = ONCE.has(operation.split(' ')[0]) || Object.entries(item?.etags ?? {}).every(([id, etag]) => now.etags?.[id] === etag);
    return item && asLeft && Date.now() - item.at < FINISHED_MS ? item : undefined;
  });
  if (finished) return { ...finished.result, ...(earlier.length ? { earlier } : {}) };

  for (let tries = 1; ; tries += 1) {
    // A record this copy could not take over as Early has it, which a change here must not replace.
    const differs = new Set(((await refresh()).differs ?? []).map(item => idOf({ kind: item.kind, key: item.id === item.kind ? null : item.id })));
    const rows = await rowsNow(), known = state().etags ?? {}, listed = new Set(rows.map(idOf));
    // Changed since the refresh a moment ago: the copy has to be brought in step again first.
    const current = rows.every(row => known[idOf(row)] === row.etag || (differs.has(idOf(row)) && !known[idOf(row)])) && Object.keys(known).every(id => listed.has(id));
    if (current) {
      const found = replaced();
      // The user approved this without seeing what is there now. It is here from now on, so a second run is on purpose.
      requireThat(same(seen?.value, found?.value), found?.name + ' changed in Early since this computer last had it, so nothing was saved. Now: ' +
        found?.now + '. Look at it first; running the same command again replaces it');
      const before = read();
      const { result: { result, after, mine }, writes } = stage(() => { const result = attempt(); return { result, after: read(), mine: own() }; });
      const changes = changedRecords({ before, after, rows: new Map(rows.map(row => [idOf(row), row])), departments: state().departments, chosen, brief, place: result, hidden: hidden() });
      const unlike = changes.find(change => differs.has(change.id));
      requireThat(!unlike, unlike?.name + ' is not here as Early has it, so it can\'t be changed from this computer. Nothing was saved');
      const done = { ...result, ...(earlier.length ? { earlier } : {}) }, command = operation.split(' ')[0];
      prepare(command, result, writes);
      if (!changes.length) {
        const requestId = randomUUID();
        const waits = locked(() => {
          requireThat(writeStaged(writes), 'The company changed on this computer meanwhile; try again');
          const now = state(), waiting = noteWaiting(now.waiting, requestId, command, writes);
          if (waiting !== now.waiting) { hold(file, requestId, writes); remember({ ...now, waiting }); }
          return addFiles(requestId, command, writes);
        });
        told(command, result, mine);
        return { ...done, ...waitingFiles(waits) };
      }
      const records = changes.map(change => change.body), requestId = randomUUID();
      requireThat(records.length <= MOST_RECORDS && Buffer.byteLength(JSON.stringify(records)) <= MOST_BYTES,
        'This changes ' + records.length + ' records, more than Early saves at once, so nothing was saved; make the change in smaller parts');
      // First what the change needs to be finished later, then that there is something to finish.
      hold(file, requestId, writes);
      locked(() => remember({ ...state(), pending: { ...state().pending, [requestId]: { operation, command, records, result, ...(mine ? { own: mine } : {}) } } }));
      const reply = await send(requestId, records);
      if (reply.status === 'saved') {
        const written = locked(() => {
          const now = state();
          // Another conversation refreshed or saved meanwhile: its files are newer, so this change comes in from Early.
          if (!same(now.etags, known) || !writeStaged(writes)) return false;
          const etags = { ...now.etags };
          for (const item of reply.results) if (item.etag) etags[idOf(item)] = item.etag; else delete etags[idOf(item)];
          const { [requestId]: _done, ...pending } = now.pending ?? {};
          const waiting = noteWaiting(now.waiting, requestId, command, writes);
          remember({ ...now, etags, pending, ...(waiting ? { waiting } : {}), departments: withStorage(now.departments, records) });
          return { waits: addFiles(requestId, command, writes) };
        });
        const waits = written ? written.waits : await bringIn(requestId, command, writes);
        if (written) told(command, result, mine);
        if (written && !waits) fs.rmSync(heldFile(file, requestId), { force: true });
        return { ...done, ...waitingFiles(waits) };
      }
      forget(requestId);
      const wrong = reply.results.findIndex(item => item.status === 'invalid');
      if (!reply.results.some(item => item.status === 'conflict')) {
        throw Object.assign(new Error('Early did not accept ' + (changes[wrong]?.name ?? 'the change') + (reply.results[wrong]?.message ? ': ' + reply.results[wrong].message.replace(/\.+$/, '') : '') + '. Nothing was saved'), reply.results[wrong]?.code ? { code: reply.results[wrong].code } : {});
      }
    }
    requireThat(tries < TRIES, 'Teammates keep changing the same records, so nothing was saved; try again in a moment');
  }
}

/** A department's places for outcomes, after Early saved them: it keeps the shared path of one that was sent without it, and the address as long as the folder is the same. */
const withPaths = (known, sent) => Array.isArray(sent) ? sent.map(place => {
  const was = known?.find?.(({ id }) => id === place.id) ?? {}, { path: shared, drive } = 'path' in place ? place : was, { path: _path, drive: _drive, address: sent, ...rest } = place;
  const address = sent === undefined && was.path === shared && was.drive === drive ? was.address : sent;
  return shared ? { ...rest, path: shared, drive, ...(address ? { address } : {}) } : rest;
}) : sent;
/** Where Early keeps each department's files, after it saved these records. */
const withStorage = (departments, records) => records.filter(({ kind }) => kind === 'department').reduce((all, { data }) => {
  const known = all?.[data.department], { knowledgeStorage, outcomeStorage } = data;
  return { ...all, [data.department]: { ...known, ...(knowledgeStorage !== undefined ? { knowledgeStorage } : {}),
    ...(outcomeStorage !== undefined ? { outcomeStorage: withPaths(known?.outcomeStorage, outcomeStorage) } : {}) } };
}, departments);

/** The choices to list or hide an outcome among the changes whose answer from Early got lost: {outputId: visible}. */
export const unfinishedChoices = pending => new Map(Object.values(pending ?? {}).filter(item => item.command === 'set-outcome-visibility')
  .flatMap(item => item.records.filter(({ kind }) => kind === 'output').map(({ data }) => [data.output, recordVisible(JSON.parse(data.record)) ?? true])));

/** Where a change waits while it is not known whether Early saved it; beside what this computer knows of the copy. */
const heldFile = (file, requestId) => file.replace(/\.json$/, '') + '-' + requestId + '.held';
/** A held change in a shared folder, at the path where that folder is connected now. */
function movedTo(root, write) {
  if (!root || !write.guard || root === write.root) return write;
  const at = place => path.join(root, path.relative(write.root, place));
  return { ...write, root, file: at(write.file), guard: at(write.guard) };
}
const hold = (file, requestId, writes) => replaceFile(heldFile(file, requestId),
  // A company in memory has its records from Early again: only what is on this computer waits here.
  JSON.stringify(writes.filter(({ file: at }) => !inMemory(at)).map(({ content, ...write }) => ({ ...write, content: content === null ? null : Buffer.from(content).toString('base64') }))));
const readHeld = (file, requestId) => {
  const held = heldFile(file, requestId);
  return !fs.existsSync(held) ? [] : JSON.parse(fs.readFileSync(held, 'utf8')).map(write => ({ ...write, content: write.content === null ? null : Buffer.from(write.content, 'base64') }));
};
/** A program that was stopped just after a save leaves its held file, which nothing asks for any more. */
function removeLeftHeld(file, pending = {}) {
  const folder = path.dirname(file), start = path.basename(heldFile(file, '')).replace(/\.held$/, '');
  if (!fs.existsSync(folder)) return;
  for (const name of fs.readdirSync(folder)) {
    if (!name.startsWith(start) || !name.endsWith('.held') || Object.hasOwn(pending, name.slice(start.length, -'.held'.length))) continue;
    try {
      if (Date.now() - fs.statSync(path.join(folder, name)).mtimeMs > LEFT_OVER_MS) fs.rmSync(path.join(folder, name), { force: true });
    } catch { /* another command removed it, or it is tried again next time */ }
  }
}

const pause = tries => new Promise(resolve => setTimeout(resolve, 400 * 3 ** (tries - 1)));

/** A command's result without anything it tells of the company: only which records it made or changed. */
export const onlyIds = result => Object.fromEntries(Object.entries(result ?? {}).flatMap(([field, value]) => typeof value === 'string' ? (/^(?:id|status|.+Id)$/.test(field) ? [[field, value]] : [])
  : value && typeof value === 'object' && !Array.isArray(value) && typeof value.id === 'string' ? [[field, onlyIds(value)]] : []));

/** Names what the user approved, without keeping its text. */
export const operationName = (command, args) => command + ' ' + digest(JSON.stringify(args));
