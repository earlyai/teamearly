// Outputs as Early keeps them: each output's record (output.json), the latest version only. Early
// keeps no deliverable or working text: every output is sent as its record only, with content null,
// so its digest is that of [record, null]. Its text and supporting files stay in the workspace or in
// department outcome storage, and a revision may name a link to where the output lives. A finished
// task's outcome summary, kept with the task, says what it achieved. Early copies saved before this
// may still carry the latest revision's text; bringing one in accepts that text when it matches.
// The plugin uploads outputs itself with a single-use token, and downloads tasks and outputs the same way, so records
// never pass through the conversation. Each output's Early link ({revision, sha256}) is kept beside
// it in early.json, so recording a match never changes the output itself.
import { addOutcomeStorageLocations, outcomeStorageSettings, outputContentStore } from './outcome-storage.mjs';
import { keptInEarly } from './backend.mjs';
import { digest, json, key, requireThat } from './store.mjs';
import { normalizedName } from './early-limits.mjs';
import { choiceTime, recordVisible, writtenAt, updateTaskListings, VISIBILITY_FILE, visibilityFile, withCarriedVisibility } from './outcome-visibility.mjs';
import { isoTime, stampRecord } from './record-metadata.mjs';
import { earlyTask, linkTask, oneLine, packTaskBatch, readTask, taskSummary, TOO_BIG, withLocalFields } from './task-sync.mjs';

/** Early's limits for one output. Uploads share the task limits (500 items, 4 MiB of JSON). */
export const OUTPUT_RECORD_MAX_LENGTH = 262_144;
export const OUTPUT_CONTENT_MAX_LENGTH = 524_288;
export const OUTPUT_TITLE_MAX_LENGTH = 300;
export const OUTPUT_REVISIONS_MAX = 1_000;
export const OUTPUT_LINK_MAX_LENGTH = 2_048;
/** At most this many task and output IDs each in one download. */
export const DOWNLOAD_MAX = 500;
/** The upload and download endpoints on the same API as the MCP server; never a URL from a tool result. */
export const OUTPUTS_UPLOAD_PATH = '/early-teams/outputs';
export const DOWNLOAD_PATH = '/early-teams/download';

const SHA256 = /^[a-f0-9]{64}$/;

/** The text Early keeps for an output: its record as compact JSON. */
export const outputRecordText = record => JSON.stringify(record);

/** What Early compares for an output: SHA-256 of the JSON array [record, content], content null without text. */
export const outputDigest = (record, content) => digest(JSON.stringify([record, content]));

/** Early's rule for a link: an https address of up to 2,048 characters without a user name or password. */
export function validLink(value) {
  if (typeof value !== 'string' || value.length > OUTPUT_LINK_MAX_LENGTH) return false;
  let url;
  try { url = new URL(value); } catch { return false; }
  return url.protocol === 'https:' && url.username === '' && url.password === '';
}

/** A link for a new revision, as Early will accept it. */
export function outputLink(value) {
  requireThat(validLink(value), 'The link must be an https address of up to ' + OUTPUT_LINK_MAX_LENGTH +
    ' characters, without a user name or password');
  return value;
}

/** A new output's title, as Early will accept it: one line of up to 300 characters. */
export function outputTitle(value) {
  requireThat(oneLine(value, OUTPUT_TITLE_MAX_LENGTH),
    'Output title must be one line of 1 to ' + OUTPUT_TITLE_MAX_LENGTH + ' characters');
  return value;
}

/** Every output in the workspace: {dir, record}, by its folder; with `only`, those in a folder of that ID. */
export function outputEntries(data, only) {
  const entries = [];
  for (const fn of data.dirs(['outputs'])) {
    for (const category of data.dirs(['outputs', fn])) {
      for (const outputId of data.dirs(['outputs', fn, category])) {
        if (only !== undefined && outputId !== only) continue;
        const dir = ['outputs', fn, category, outputId];
        const raw = data.read([...dir, 'output.json'], true);
        if (raw !== undefined) entries.push({ dir, record: JSON.parse(raw) });
      }
    }
  }
  return entries;
}

/** The output with this ID, or null when the workspace has none; an ID in two places is refused. */
export function localOutput(data, outputId) {
  key(outputId, 'output ID');
  const matches = outputEntries(data, outputId);
  requireThat(matches.length <= 1 && matches.every(entry => entry.record.id === outputId), 'Unknown or ambiguous output: ' + outputId);
  return matches[0] ?? null;
}

/** The Early revision an output last matched: {revision, sha256}, or null. */
function earlyLink(data, dir) {
  let early;
  try { early = JSON.parse(data.read([...dir, 'early.json'], true) ?? 'null'); } catch { return null; }
  return early && Number.isSafeInteger(early.revision) && early.revision > 0 &&
    typeof early.sha256 === 'string' && SHA256.test(early.sha256) ? { revision: early.revision, sha256: early.sha256 } : null;
}

function linkOutput(data, dir, early) {
  const current = earlyLink(data, dir);
  if (current?.revision === early.revision && current.sha256 === early.sha256) return false;
  data.write([...dir, 'early.json'], json(early));
  return true;
}

/** Whether this output is kept in department outcome storage: its record names a storageId. */
export const storedExternally = record => typeof record?.storageId === 'string';

// Fields Early refuses in the record of an output kept in department storage, in any case and at any
// depth: none may carry its text, a file's contents or a folder.
const PRIVATE_FIELDS = new Set(['content', 'text', 'body', 'base64', 'bytes', 'root', 'path', 'folder']);

/** The first refused field name anywhere in this value, as written, or undefined. */
function privateField(value) {
  if (!value || typeof value !== 'object') return undefined;
  for (const [name, inner] of Object.entries(value)) {
    if (!Array.isArray(value) && PRIVATE_FIELDS.has(name.toLowerCase())) return name;
    const found = privateField(inner);
    if (found) return found;
  }
  return undefined;
}

/** Early's rule for a supporting file's name in such a record: one file name, never a path or link. */
export const singleFileName = name => typeof name === 'string' && name.length >= 1 && name.length <= 160 &&
  !/[/\\]/.test(name) && !name.includes('..') && !name.startsWith('~') && !/^[a-z][a-z0-9+.-]*:/i.test(name) &&
  !/[\u0000-\u001f\u007f-\u009f]/.test(name);

/** Why Early would refuse the record of an output kept in department storage, or null. */
function externalRecordProblem(record) {
  if (!/^[\dA-Za-z][\w-]{0,119}$/.test(record.storageId)) return 'its storage ID is not one Early accepts';
  const field = privateField(record);
  if (field) return 'its record carries ' + field;
  for (const revision of Array.isArray(record.revisions) ? record.revisions : []) {
    for (const file of Array.isArray(revision?.files) ? revision.files : []) {
      if (!file || typeof file !== 'object' || Object.keys(file).some(name => !['name', 'sha256'].includes(name))) {
        return 'a supporting file in its record has more than a name and a digest';
      }
      if (!singleFileName(file.name)) return 'a supporting file in its record is not a single file name';
    }
  }
  return null;
}

/** One output as the upload sends it. */
const uploadOutputRecord = (output, record, content, baseRevision) => ({ output, record, content, baseRevision });

/** Why Early would refuse this record, or null; the same rules Early checks. */
function recordProblem(record, text) {
  if (!oneLine(record.title, OUTPUT_TITLE_MAX_LENGTH)) return 'its title is not one line of up to ' + OUTPUT_TITLE_MAX_LENGTH + ' characters';
  if (text.length > OUTPUT_RECORD_MAX_LENGTH) return 'its record is longer than ' + OUTPUT_RECORD_MAX_LENGTH + ' characters';
  if (!Array.isArray(record.revisions)) return 'it has no revision list';
  if (record.revisions.length > OUTPUT_REVISIONS_MAX) return 'it has more than ' + OUTPUT_REVISIONS_MAX + ' revisions';
  if (record.revisions.some(revision => revision?.link !== undefined && !validLink(revision.link))) {
    return 'a revision\'s link is not an https address of up to ' + OUTPUT_LINK_MAX_LENGTH + ' characters without a user name or password';
  }
  return null;
}

/**
 * One output as Early would keep it: its record text, content null (Early keeps no output text), their
 * digest, its Early link and any reason Early would refuse it. A listing choice saved only beside
 * the record (outcome-visibility.json) is part of it: `carried` says the record on disk does not
 * have it yet, so a write can carry it in.
 */
export function readOutput(data, entry) {
  const { dir } = entry;
  requireThat(entry.record.id === dir[3], 'Output ID does not match its folder');
  const file = visibilityFile(data, dir);
  // In a company kept in Early the record is what Early has: a choice made beside it is still to be saved.
  const record = file && keptInEarly(data.load(['company.json'])) ? entry.record : withCarriedVisibility(entry.record, file);
  const text = outputRecordText(record);
  let unsendable = recordProblem(record, text);
  const external = storedExternally(record);
  if (external) unsendable ??= externalRecordProblem(record);
  return { outputId: record.id, dir, record, text, content: null,
    sha256: outputDigest(text, null), early: earlyLink(data, dir), unsendable, carried: record !== entry.record };
}

/**
 * Writes a listing choice readOutput carried in, so the record on disk has it too; returns the
 * output for updateTaskListings, or null when there was nothing to carry.
 */
function saveCarried(data, output) {
  if (!output.carried) return null;
  data.write([...output.dir, 'output.json'], json(output.record));
  return { dir: output.dir, record: output.record };
}

/**
 * After Early's record is saved here: when it has a listing choice, the file beside it follows, so
 * earlier plugin versions and the dashboard's buttons see the same choice. No file is added.
 */
function followEarlyVisibility(data, dir, record) {
  const visible = recordVisible(record);
  const file = visibilityFile(data, dir);
  if (visible === undefined || file === undefined || file.visible === visible) return;
  // The dashboard's buttons give no time: that choice is newer than this computer's last refresh, and is saved after it.
  if (!file.invalid && !file.changedAt && keptInEarly(data.load(['company.json']))) return;
  const changedAt = isoTime(record.visibility.changedAt) ?? undefined;
  data.write([...dir, VISIBILITY_FILE], json(stampRecord({ visible }, file.invalid ? null : file.saved, changedAt)));
}

/**
 * The listing choices made with the dashboard's buttons that Early does not have yet, in a company kept there:
 * {outputId, revisionId, visible, name}. The buttons write only the file beside the output, without a time. One
 * that says what the record says is removed, so that it never hides a teammate's later choice. So is one that is
 * older than the choice in the record, listed with `replaced`. `unfinished` holds the choices ({outputId: visible})
 * Early may or may not have, as its answer got lost: until that is known, a different one here is kept.
 */
export function dashboardChoices(data, unfinished = new Map()) {
  return outputEntries(data).flatMap(({ dir, record }) => {
    const file = visibilityFile(data, dir);
    if (!file || file.invalid || file.changedAt) return [];
    const choice = { outputId: record.id, revisionId: record.currentApprovedRevisionId, visible: file.visible, name: record.title };
    if (unfinished.has(record.id)) return unfinished.get(record.id) === file.visible ? [] : [choice];
    const same = file.visible === (recordVisible(record) ?? true), at = choiceTime(data, dir).getTime();
    // A teammate's clock may be ahead of this one: a choice made while theirs was already shown here is the later one.
    const replaced = !same && Date.parse(record.visibility?.changedAt) > at && writtenAt(data, [...dir, 'output.json']) >= at;
    if (same || replaced) data.remove([...dir, VISIBILITY_FILE]);
    return same ? [] : replaced ? [{ ...choice, replaced }] : record.currentApprovedRevisionId ? [choice] : [];
  });
}

const outputState = output => ({ outputId: output.outputId, title: output.record.title,
  functionKey: output.dir[1], categoryKey: output.dir[2], sha256: output.sha256, early: output.early,
  ...(output.unsendable ? { unsendable: output.unsendable } : {}) });

function earlyRevisionOf(value) {
  requireThat(Number.isSafeInteger(value) && value > 0, 'earlyRevision must be a positive whole number');
  return value;
}

function existingOutput(data, outputId) {
  const entry = localOutput(data, outputId);
  requireThat(entry, 'Missing or unsafe workspace file: output ' + outputId);
  return readOutput(data, entry);
}

/**
 * Checks Early's output before it replaces or adds the local one: the record must be the compact JSON
 * this plugin sends, name this output, digest with its content to Early's sha256, and carry the text
 * of its latest revision exactly when that revision has some.
 */
function earlyOutput(view) {
  const outputId = key(view.output, 'output ID');
  requireThat(typeof view.record === 'string' && (view.content === null || typeof view.content === 'string'),
    'Early\'s output has no record');
  requireThat(typeof view.sha256 === 'string' && SHA256.test(view.sha256) && outputDigest(view.record, view.content) === view.sha256,
    'Early\'s record and text do not match its digest');
  let record;
  try { record = JSON.parse(view.record); } catch { record = null; }
  requireThat(record && typeof record === 'object' && !Array.isArray(record) && outputRecordText(record) === view.record,
    'Early\'s record is not an output this plugin can bring in');
  requireThat(record.id === outputId, 'Early\'s record is for another output');
  key(record.functionKey, 'function key');
  key(record.categoryKey, 'category key');
  requireThat(!recordProblem(record, view.record) && record.revisions.every(revision => revision && typeof revision === 'object' &&
    key(revision.id, 'revision ID') && revision.producedBy && typeof revision.producedBy === 'object'),
  'Early\'s record is not an output this plugin can bring in');
  const latest = record.revisions.at(-1);
  if (storedExternally(record)) {
    // Its text stays in department storage; Early has its record only.
    key(record.storageId, 'storage ID');
    requireThat(view.content === null, 'Early\'s output has text for an output kept in department storage');
  } else if (latest?.sha256 === undefined) requireThat(view.content === null, 'Early\'s output has text its latest revision does not name');
  // Early keeps no output text now; a copy saved before then may still carry the latest revision's.
  else requireThat(view.content === null || digest(view.content) === latest.sha256, 'Early\'s text is not its latest revision\'s');
  return { outputId, record, content: view.content, dir: ['outputs', record.functionKey, record.categoryKey, outputId] };
}

/** The local digest of a task or output, or null when it isn't here (or its text can't be read). */
const localTaskSha = (data, taskId) => data.isFile(['work', taskId, 'task.json']) ? readTask(data, taskId).sha256 : null;
const localOutputSha = (data, outputId) => {
  const entry = localOutput(data, outputId);
  return entry ? readOutput(data, entry).sha256 : null;
};

/** Refuses to bring in what changed here after sign-in compared it: the user agreed to that version only. */
export function unchangedSince(expected, current) {
  requireThat(expected === current, 'It changed here after sign-in compared it, so it stays as it is; sign in again to compare it');
}

/**
 * Brings in Early's output: the latest revision's text first, then the record, then its Early link.
 * Every revision's task must already be here and list that revision, so the dashboard and resume can
 * follow its links (Early may hold an output newer than its task when the task's upload failed).
 * Local text that differs from Early's under the same revision ID is kept beside it, never lost.
 */
function saveEarlyOutput(data, incoming, revision, sha256) {
  const current = localOutput(data, incoming.outputId);
  requireThat(!current || current.dir.join('/') === incoming.dir.join('/'),
    'The output moved to another department or category; it stays as it is here');
  for (const { id, producedBy } of incoming.record.revisions) {
    const taskId = key(producedBy.taskId, 'task ID');
    requireThat(data.isFile(['work', taskId, 'task.json']), 'Its task ' + taskId + ' is not in this workspace; bring the task in first');
    const task = data.load(['work', taskId, 'task.json']);
    requireThat(task.steps?.find(step => step.id === producedBy.stepId)?.produced
      ?.some(ref => ref.outputId === incoming.outputId && ref.revisionId === id),
    'Its task ' + taskId + ' does not list revision ' + id + ' yet; it comes in once Early has that task\'s newer version');
  }
  const local = current && readOutput(data, current);
  if (local?.sha256 === sha256) {
    const carried = saveCarried(data, local);
    if (carried) updateTaskListings(data, carried);
    linkOutput(data, incoming.dir, { revision, sha256 });
    return { status: 'unchanged' };
  }
  let keptLocal;
  const latest = incoming.record.revisions.at(-1);
  if (incoming.content !== null) {
    let source;
    try { source = outputContentStore(data, { dir: incoming.dir, record: incoming.record }); } catch (error) {
      throw new Error('Its text is kept in department storage that is not available here (' + error.message + ')');
    }
    const parts = [...incoming.dir, 'revisions', latest.id + '.md'];
    let previous;
    try { previous = source.read(parts, true); } catch (error) {
      throw new Error('Its text is kept in department storage that is not available here (' + error.message + ')');
    }
    if (previous !== incoming.content) {
      if (previous !== undefined) {
        // Another workspace saved a different text under this revision ID; keep this one beside it.
        const kept = [...incoming.dir, 'revisions', latest.id + '.local-' + digest(previous).slice(0, 12) + '.md'];
        if (source.read(kept, true) === undefined) source.create(kept, previous);
        source.remove(parts);
        keptLocal = kept.slice(4).join('/');
      }
      source.create(parts, incoming.content);
    }
  }
  // The Outcomes folder chosen here stays when Early's copy does not carry it yet, unless Early holds the only real copy.
  if (current && !keptInEarly(data.load(['company.json'])) && incoming.record.location === undefined) {
    try {
      const here = data.load([...current.dir, 'output.json']);
      if (here.location !== undefined) incoming.record.location = here.location;
    } catch { /* No readable local record: Early's copy is taken as it is. */ }
  }
  data.write([...incoming.dir, 'output.json'], json(incoming.record));
  followEarlyVisibility(data, incoming.dir, incoming.record);
  linkOutput(data, incoming.dir, { revision, sha256 });
  return { status: 'saved', ...(keptLocal ? { keptLocal } : {}) };
}

/**
 * For an output kept in department storage: makes sure this workspace knows its location, adding it
 * from Early's list for that department ({id, label}, no folder; each user binds their own) when the
 * department is here and Early lists it. Returns where the output is, in words, for the result. Never
 * stops the download: an unknown location only means the output is "stored elsewhere".
 */
function knownLocation(data, record, earlyLocations, localDepartments) {
  const functionKey = record.functionKey;
  const fromEarly = Array.isArray(earlyLocations?.[functionKey]) ? earlyLocations[functionKey].find(entry => entry?.id === record.storageId) : undefined;
  let label;
  try { label = outcomeStorageSettings(data, functionKey).locations.find(entry => entry.id === record.storageId)?.label; }
  catch { return { storedElsewhere: true }; } // unreadable settings here: never fail the download
  if (!label && fromEarly && localDepartments.includes(functionKey)) {
    // The name just added is the one to show; only a failed add leaves the output stored elsewhere.
    try { if (addOutcomeStorageLocations(data, functionKey, [fromEarly]).length) label = normalizedName(fromEarly.label); }
    catch { return { storedElsewhere: true }; }
  }
  return label ? { storedAt: label } : { storedElsewhere: true };
}

/**
 * Brings in Early's task, as save-import-task does after its preview. Output revisions saved here for
 * this task must stay listed in it, so resume can still follow them.
 */
function saveEarlyTask(data, incoming, revision, sha256) {
  const path = file => ['work', incoming.taskId, file];
  const current = data.isFile(path('task.json')) ? readTask(data, incoming.taskId) : null;
  let status = 'unchanged';
  if (current?.sha256 !== sha256) {
    for (const { record } of outputEntries(data)) {
      for (const saved of record.revisions ?? []) {
        if (saved?.producedBy?.taskId !== incoming.taskId) continue;
        requireThat(incoming.task.steps.find(step => step.id === saved.producedBy.stepId)?.produced
          ?.some(ref => ref.outputId === record.id && ref.revisionId === saved.id),
        'Output ' + record.id + ' revision ' + saved.id + ' saved here is not listed in Early\'s version of this task, so the task stays as it is here');
      }
    }
    // The brief first: a task folder is only listed once its task.json exists.
    data.write(path('brief.md'), incoming.brief);
    data.write(path('task.json'), json(withLocalFields(incoming.task, current?.task)));
    status = 'saved';
  }
  linkTask(data, incoming.taskId, { revision, sha256 });
  return { status, ...(current ? { before: taskSummary(current) } : {}), after: taskSummary(incoming) };
}

/** A refusal as a result, never stopping the rest. */
export function attempt(id, save) {
  try { return save(); } catch (error) { return { ...id, status: 'refused', message: error.message }; }
}

/** The output sync operations; writes are done by the caller's lock. */
export function outputSyncOperation(command, args, data) {
  switch (command) {
    case 'output-sync-state': {
      requireThat(Object.keys(args).every(name => name === 'outputId'), 'Output sync state takes only outputId');
      const entries = args.outputId === undefined ? outputEntries(data) : [localOutput(data, args.outputId)];
      requireThat(entries.every(Boolean), 'Unknown or ambiguous output: ' + args.outputId);
      return { outputs: entries.map(entry => outputState(readOutput(data, entry))) };
    }
    case 'mark-output-synced': {
      requireThat(Object.keys(args).every(name => ['outputId', 'earlyRevision', 'sha256', 'earlySha256'].includes(name)),
        'Mark output synced takes outputId, earlyRevision, sha256 and earlySha256');
      const revision = earlyRevisionOf(args.earlyRevision);
      const current = existingOutput(data, args.outputId);
      requireThat(current.sha256 !== null && args.sha256 === current.sha256, 'The output changed since it was compared; read it and compare again');
      requireThat(args.earlySha256 === args.sha256, 'Early\'s revision is not the same output; compare again');
      const early = { revision, sha256: args.sha256 };
      const carried = saveCarried(data, current);
      if (carried) updateTaskListings(data, carried);
      return { outputId: current.outputId, early, changed: linkOutput(data, current.dir, early) || current.carried };
    }
    case 'output-upload-plan': {
      // Internal to upload-outputs: what to send in this upload, with the records and text.
      requireThat(Array.isArray(args.outputs) && args.outputs.length, 'Name the outputs to upload');
      const refused = [];
      const records = [];
      const sha256 = {};
      for (const item of args.outputs) {
        requireThat(item && Number.isSafeInteger(item.baseRevision) && item.baseRevision >= 0, 'baseRevision must be 0 or more');
        const current = existingOutput(data, item.outputId);
        if (current.unsendable) { refused.push({ outputId: current.outputId, message: 'Early can\'t keep this output: ' + current.unsendable + '.' }); continue; }
        records.push(uploadOutputRecord(current.outputId, current.text, current.content, item.baseRevision));
        sha256[current.outputId] = current.sha256;
      }
      const { batch, remaining, tooBig } = packTaskBatch(records);
      for (const record of tooBig) refused.push({ outputId: record.output, message: 'Early can\'t keep this output: ' + TOO_BIG + '.' });
      return { batch, remaining, refused, sha256 };
    }
    case 'mark-outputs-uploaded': {
      // Internal to upload-outputs: links each output Early saved, if it is still that version.
      let changed = false;
      const carried = [];
      for (const { outputId, revision, sha256 } of args.uploaded) {
        let current;
        try { current = existingOutput(data, outputId); } catch { continue; }
        if (current.sha256 !== sha256 || !Number.isSafeInteger(revision) || revision < 1) continue;
        const saved = saveCarried(data, current);
        if (saved) carried.push(saved);
        changed = linkOutput(data, current.dir, { revision, sha256 }) || current.carried || changed;
      }
      if (carried.length) updateTaskListings(data, ...carried);
      return { changed };
    }
    case 'save-download': {
      // Internal to download: brings in Early's tasks, then its outputs, which may name those tasks.
      const tasks = args.tasks.map(view => attempt({ taskId: view?.task }, () => {
        const taskId = key(view.task, 'task ID');
        if (view.revision === 0) return { taskId, status: 'missing' };
        unchangedSince(args.expected.tasks[taskId], localTaskSha(data, taskId));
        const revision = earlyRevisionOf(view.revision);
        const incoming = earlyTask({ taskId, record: view.record, brief: view.brief, sha256: view.sha256 });
        return { taskId, revision, ...saveEarlyTask(data, incoming, revision, view.sha256) };
      }));
      const outputs = args.outputs.map(view => attempt({ outputId: view?.output }, () => {
        const outputId = key(view.output, 'output ID');
        if (view.revision === 0) return { outputId, status: 'missing' };
        unchangedSince(args.expected.outputs[outputId], localOutputSha(data, outputId));
        const revision = earlyRevisionOf(view.revision);
        const incoming = earlyOutput(view);
        // The location first, so the output is never here without the name of where its text is.
        const where = storedExternally(incoming.record) ? knownLocation(data, incoming.record, args.locations, args.departments ?? []) : {};
        return { outputId, revision, title: incoming.record.title, ...saveEarlyOutput(data, incoming, revision, view.sha256), ...where };
      }));
      return { tasks, outputs };
    }
  }
  throw new Error('Unknown output sync operation ' + command);
}

/** An endpoint on the same host as the plugin's Early MCP server. */
export const earlyUrl = (mcpUrl, endpoint) => new URL(mcpUrl).origin + endpoint;

/** The kinds of AI employee document Early keeps; role and onboarding have the key "". */
const DOCUMENT_KINDS = ['role', 'onboarding', 'playbook', 'guidance'];
/** How a download names one document: employee, kind and key. */
export const documentItemKey = ({ employee, kind, key: docKey }) => employee + '/' + kind + ':' + docKey;

/**
 * What one download asks for: task and output IDs and employee documents ({employee, kind, key}),
 * without repeats, at most 500 each, at least one; and, for each, the local sha256 sign-in compared
 * (null when it wasn't here), so nothing changed since is replaced.
 */
export function downloadRequest(args) {
  const items = (value, label, idName) => {
    requireThat(value === undefined || (Array.isArray(value) && value.length <= DOWNLOAD_MAX),
      label + ' must be a list of at most ' + DOWNLOAD_MAX);
    const expected = {};
    for (const item of value ?? []) {
      requireThat(item && typeof item === 'object' && Object.keys(item).every(name => [idName, 'localSha256'].includes(name)) &&
        (item.localSha256 === null || (typeof item.localSha256 === 'string' && SHA256.test(item.localSha256))),
      'Name each of the ' + label + ' as {' + idName + ', localSha256} (the sha256 sign-in compared, or null when it was not here)');
      const id = key(item[idName], idName);
      requireThat(!Object.hasOwn(expected, id) || expected[id] === item.localSha256, 'Name each of the ' + label + ' once');
      expected[id] = item.localSha256;
    }
    return expected;
  };
  requireThat(args.documents === undefined || (Array.isArray(args.documents) && args.documents.length <= DOWNLOAD_MAX),
    'documents must be a list of at most ' + DOWNLOAD_MAX);
  const documents = new Map();
  for (const item of args.documents ?? []) {
    requireThat(item && typeof item === 'object' && Object.keys(item).every(name => ['employee', 'kind', 'key', 'localSha256'].includes(name)) &&
      DOCUMENT_KINDS.includes(item.kind) && (item.localSha256 === null || (typeof item.localSha256 === 'string' && SHA256.test(item.localSha256))),
    'Name each of the documents as {employee, kind, key, localSha256} (the sha256 sign-in compared, or null when it was not here)');
    const keyless = ['role', 'onboarding'].includes(item.kind);
    // Role and onboarding have the key "" (left out means the same), as Early returns them.
    requireThat(keyless ? (item.key ?? '') === '' : typeof item.key === 'string', 'A ' + item.kind + ' document has ' + (keyless ? 'the key ""' : 'a key'));
    const id = { employee: key(item.employee, 'employee'), kind: item.kind, key: keyless ? '' : key(item.key, 'document key') };
    const existing = documents.get(documentItemKey(id));
    requireThat(!existing || existing.localSha256 === item.localSha256, 'Name each of the documents once');
    documents.set(documentItemKey(id), { ...id, localSha256: item.localSha256 });
  }
  const expected = { tasks: items(args.tasks, 'tasks', 'taskId'), outputs: items(args.outputs, 'outputs', 'outputId'),
    documents: Object.fromEntries([...documents].map(([name, item]) => [name, item.localSha256])) };
  const request = { tasks: Object.keys(expected.tasks), outputs: Object.keys(expected.outputs),
    ...(documents.size ? { documents: [...documents.values()].map(({ employee, kind, key: docKey }) => ({ employee, kind, key: docKey })) } : {}) };
  requireThat(request.tasks.length + request.outputs.length + documents.size > 0, 'Name the tasks, outputs or documents to download');
  return { request, expected };
}

/** Early's download reply, checked: one view per ID asked for and not left for later, in order. */
export function checkedDownload(request, body) {
  const asked = request.documents ?? [];
  // An Early that does not bring documents in yet still downloads tasks and outputs.
  requireThat(!asked.length || Array.isArray(body?.documents),
    'This Early does not bring AI employee documents in yet, so they stay as they are here; sign in again once it does');
  const remaining = { tasks: body?.remaining?.tasks, outputs: body?.remaining?.outputs,
    documents: asked.length ? body?.remaining?.documents ?? [] : [] };
  const documents = asked.length ? body?.documents : body?.documents ?? [];
  const same = (item, wanted) => item && wanted && item.employee === wanted.employee && item.kind === wanted.kind && (item.key ?? '') === wanted.key;
  const valid = Array.isArray(body?.tasks) && Array.isArray(body?.outputs) && Array.isArray(documents) &&
    Array.isArray(remaining.tasks) && Array.isArray(remaining.outputs) && Array.isArray(remaining.documents) &&
    body.tasks.length + remaining.tasks.length === request.tasks.length &&
    body.outputs.length + remaining.outputs.length === request.outputs.length &&
    documents.length + remaining.documents.length === asked.length &&
    body.tasks.every((view, index) => view?.task === request.tasks[index]) &&
    body.outputs.every((view, index) => view?.output === request.outputs[index]) &&
    documents.every((view, index) => same(view, asked[index])) &&
    remaining.tasks.every((taskId, index) => taskId === request.tasks[body.tasks.length + index]) &&
    remaining.outputs.every((outputId, index) => outputId === request.outputs[body.outputs.length + index]) &&
    remaining.documents.every((item, index) => same(item, asked[documents.length + index]));
  requireThat(valid, 'Early returned an unexpected download result');
  return { tasks: body.tasks, outputs: body.outputs, documents, remaining };
}
