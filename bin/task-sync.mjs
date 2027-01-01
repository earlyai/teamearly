// Tasks as Early keeps them: each task's record (task.json) and brief, the latest version only. The
// plugin uploads them itself with a single-use token from Early, so they never pass through the
// conversation. Each task's Early link ({revision, sha256}) is kept beside it in early.json, so
// recording a match never changes the task itself.
import { digest, json, key, requireThat } from './store.mjs';

/** Early's limits for one task and for one upload. */
export const TASK_RECORD_MAX_LENGTH = 262_144;
export const TASK_BRIEF_MAX_LENGTH = 65_536;
export const TASK_TITLE_MAX_LENGTH = 300;
export const TASK_STATUS_MAX_LENGTH = 40;
export const TASK_BATCH_MAX = 500;
export const TASK_BATCH_MAX_BYTES = 4 * 1024 * 1024;
/** The upload endpoint on the same API as the MCP server; never a URL from a tool result. */
export const TASKS_UPLOAD_PATH = '/early-teams/tasks';
const UPLOAD_TIMEOUT_MS = 60_000;

const taskFile = (taskId, file) => ['work', key(taskId, 'task ID'), file];

/**
 * Fields that stay on this device: the chat sessions that worked on a task carry the host's chat IDs
 * and the person's local folders, so they are never sent to Early.
 */
export const LOCAL_TASK_FIELDS = Object.freeze(['sessions', 'originSession']);
const withoutLocalFields = task => Object.fromEntries(Object.entries(task).filter(([name]) => !LOCAL_TASK_FIELDS.includes(name)));

/** The text Early keeps for a task: its record as compact JSON, without the fields that stay here. */
export const taskRecordText = task => JSON.stringify(withoutLocalFields(task));

/**
 * The task to write when Early's version replaces or adds the local one: Early's fields, with this
 * device's own session details kept. Session details in an older Early record are not brought in.
 */
export function withLocalFields(incoming, current) {
  const local = Object.fromEntries(LOCAL_TASK_FIELDS.filter(name => current?.[name] !== undefined).map(name => [name, current[name]]));
  return { ...withoutLocalFields(incoming), ...local };
}

/** What Early compares for a task: SHA-256 of the JSON array [record, brief]. */
export const taskDigest = (record, brief) => digest(JSON.stringify([record, brief]));

/** Early's rule for a task title or status: one line of 1 to `max` characters once trimmed. */
export const oneLine = (value, max) => typeof value === 'string' && value.trim() !== '' &&
  value.trim().length <= max && !/[\n\r]/.test(value.trim());

/** A new task's title, as Early will accept it: one line of up to 300 characters. */
export function taskTitle(value) {
  requireThat(oneLine(value, TASK_TITLE_MAX_LENGTH),
    'Task title must be one line of 1 to ' + TASK_TITLE_MAX_LENGTH + ' characters');
  return value;
}

/** Why Early would refuse this task, or null when it would take it. */
function unsendable(task, record, brief) {
  if (!oneLine(task.title, TASK_TITLE_MAX_LENGTH)) {
    return 'its title is not one line of up to ' + TASK_TITLE_MAX_LENGTH + ' characters';
  }
  if (!oneLine(task.status, TASK_STATUS_MAX_LENGTH)) return 'its status is not one line of up to 40 characters';
  if (record.length > TASK_RECORD_MAX_LENGTH) return 'its record is longer than ' + TASK_RECORD_MAX_LENGTH + ' characters';
  if (brief.length > TASK_BRIEF_MAX_LENGTH) return 'its brief is longer than ' + TASK_BRIEF_MAX_LENGTH + ' characters';
  return null;
}

/** The Early revision a task last matched: {revision, sha256}, or null. */
function earlyLink(data, taskId) {
  let early;
  try { early = JSON.parse(data.read(taskFile(taskId, 'early.json'), true) ?? 'null'); } catch { return null; }
  return early && Number.isSafeInteger(early.revision) && early.revision > 0 &&
    typeof early.sha256 === 'string' && /^[a-f0-9]{64}$/.test(early.sha256)
    ? { revision: early.revision, sha256: early.sha256 } : null;
}

/** One task as Early would keep it, with its digest, Early link and any reason Early would refuse it. */
export function readTask(data, taskId) {
  const task = data.load(taskFile(taskId, 'task.json'));
  requireThat(task.id === taskId, 'Task ID does not match its folder');
  const brief = data.read(taskFile(taskId, 'brief.md'), true) ?? '';
  const record = taskRecordText(task);
  const hasLocal = LOCAL_TASK_FIELDS.some(name => task[name] !== undefined);
  return { taskId, task, record, brief, sha256: taskDigest(record, brief), early: earlyLink(data, taskId),
    // The digest earlier versions sent, with session details in the record.
    ...(hasLocal ? { legacySha256: taskDigest(JSON.stringify(task), brief) } : {}),
    unsendable: unsendable(task, record, brief) };
}

const taskIds = data => data.dirs(['work']).filter(taskId => data.isFile(taskFile(taskId, 'task.json')));

function earlyRevisionOf(value) {
  requireThat(Number.isSafeInteger(value) && value > 0, 'earlyRevision must be a positive whole number');
  return value;
}

/** Records that a task matches an Early revision; returns whether that changed anything. */
export function linkTask(data, taskId, early) {
  const current = earlyLink(data, taskId);
  if (current?.revision === early.revision && current.sha256 === early.sha256) return false;
  data.write(taskFile(taskId, 'early.json'), json(early));
  return true;
}

const jsonBytes = value => Buffer.byteLength(JSON.stringify(value), 'utf8');

/** Whether one record alone is more JSON than an upload holds, so no upload could ever take it. */
export const overUploadLimit = record => jsonBytes([record]) > TASK_BATCH_MAX_BYTES;

/**
 * Splits upload records, in order, into what fits in one upload (at most `max` and
 * TASK_BATCH_MAX_BYTES of JSON), what must wait for another token, and `tooBig`: a record no
 * upload could take, which is never returned as remaining (it would be asked for forever).
 */
export function packTaskBatch(records, max = TASK_BATCH_MAX) {
  const batch = [];
  const remaining = [];
  const tooBig = [];
  let bytes = 2; // []
  for (const record of records) {
    if (overUploadLimit(record)) { tooBig.push(record); continue; }
    const size = jsonBytes(record) + (batch.length ? 1 : 0);
    if (remaining.length || batch.length >= max || bytes + size > TASK_BATCH_MAX_BYTES) {
      remaining.push(record);
      continue;
    }
    batch.push(record);
    bytes += size;
  }
  return { batch, remaining, tooBig };
}

/** The message for an upload record too big for any upload. */
export const TOO_BIG = 'its upload would be over ' + TASK_BATCH_MAX_BYTES / 1024 / 1024 + ' MiB of JSON, more than Early takes in one upload';

/**
 * Checks Early's task before it replaces or adds the local one: the record must be compact JSON as this
 * plugin sends it, name this task, and digest to Early's sha256. Older records may still carry
 * session details; the caller drops them with withLocalFields.
 */
export function earlyTask(args) {
  const taskId = key(args.taskId, 'task ID');
  requireThat(typeof args.record === 'string' && typeof args.brief === 'string', 'Pass Early\'s record and brief');
  requireThat(typeof args.sha256 === 'string' && /^[a-f0-9]{64}$/.test(args.sha256), 'Pass Early\'s sha256');
  requireThat(taskDigest(args.record, args.brief) === args.sha256,
    'The record and brief are not Early\'s; read the task from Early again and pass them exactly');
  let task;
  try { task = JSON.parse(args.record); } catch { task = null; }
  requireThat(task && typeof task === 'object' && !Array.isArray(task) && JSON.stringify(task) === args.record,
    'Early\'s record is not a task this plugin can bring in');
  requireThat(task.id === taskId, 'Early\'s record is for another task');
  requireThat(Array.isArray(task.steps) && oneLine(task.title, TASK_TITLE_MAX_LENGTH) &&
    oneLine(task.status, TASK_STATUS_MAX_LENGTH), 'Early\'s record is not a task this plugin can bring in');
  return { taskId, task, brief: args.brief };
}

export const taskSummary = ({ task }) => ({ title: task.title, status: task.status, steps: task.steps?.length ?? 0 });

/** The task sync operations; writes are done by the caller's lock. */
export function taskSyncOperation(command, args, data) {
  switch (command) {
    case 'task-sync-state': {
      requireThat(Object.keys(args).every(name => name === 'taskId'), 'Task sync state takes only taskId');
      const ids = args.taskId === undefined ? taskIds(data) : [key(args.taskId, 'task ID')];
      return { tasks: ids.map(taskId => {
        const { task, sha256, legacySha256, early, unsendable: reason } = readTask(data, taskId);
        return { taskId, title: task.title, status: task.status, sha256,
          ...(legacySha256 && legacySha256 === early?.sha256 ? { legacySha256 } : {}), early,
          ...(reason ? { unsendable: reason } : {}) };
      }) };
    }
    case 'mark-task-synced': {
      requireThat(Object.keys(args).every(name => ['taskId', 'earlyRevision', 'sha256', 'earlySha256'].includes(name)),
        'Mark task synced takes taskId, earlyRevision, sha256 and earlySha256');
      const revision = earlyRevisionOf(args.earlyRevision);
      const current = readTask(data, key(args.taskId, 'task ID'));
      requireThat(args.sha256 === current.sha256, 'The task changed since it was compared; read it and compare again');
      requireThat(args.earlySha256 === args.sha256, 'Early\'s revision is not the same task; compare again');
      const early = { revision, sha256: args.sha256 };
      return { taskId: current.taskId, early, changed: linkTask(data, current.taskId, early) };
    }
    case 'task-upload-plan': {
      // Internal to upload-tasks: what to send in this upload, with the records and briefs.
      requireThat(Array.isArray(args.tasks) && args.tasks.length, 'Name the tasks to upload');
      const refused = [];
      const records = [];
      const sha256 = {};
      for (const item of args.tasks) {
        requireThat(item && Number.isSafeInteger(item.baseRevision) && item.baseRevision >= 0, 'baseRevision must be 0 or more');
        const current = readTask(data, key(item.taskId, 'task ID'));
        if (current.unsendable) { refused.push({ taskId: current.taskId, message: 'Early can\'t keep this task: ' + current.unsendable + '.' }); continue; }
        records.push({ task: current.taskId, record: current.record, brief: current.brief, baseRevision: item.baseRevision });
        sha256[current.taskId] = current.sha256;
      }
      const { batch, remaining, tooBig } = packTaskBatch(records);
      for (const record of tooBig) refused.push({ taskId: record.task, message: 'Early can\'t keep this task: ' + TOO_BIG + '.' });
      return { batch, remaining, refused, sha256 };
    }
    case 'mark-tasks-uploaded': {
      // Internal to upload-tasks: links each task Early saved, if it is still that version.
      let changed = false;
      for (const { taskId, revision, sha256 } of args.uploaded) {
        let current;
        try { current = readTask(data, taskId); } catch { continue; }
        if (current.sha256 !== sha256 || !Number.isSafeInteger(revision) || revision < 1) continue;
        changed = linkTask(data, taskId, { revision, sha256 }) || changed;
      }
      return { changed };
    }
    case 'import-task':
    case 'save-import-task': {
      requireThat(Object.keys(args).every(name => ['taskId', 'record', 'brief', 'earlyRevision', 'sha256', 'reviewToken'].includes(name)),
        'Import task takes taskId, record, brief, earlyRevision, sha256 and reviewToken');
      const revision = earlyRevisionOf(args.earlyRevision);
      const incoming = earlyTask(args);
      const exists = data.isFile(taskFile(incoming.taskId, 'task.json'));
      const current = exists ? readTask(data, incoming.taskId) : null;
      const before = current && taskSummary(current);
      const after = taskSummary(incoming);
      const reviewToken = digest(json(['import-task', incoming.taskId, current?.sha256 ?? null, args.sha256, revision]));
      if (command === 'import-task') {
        return { status: current?.sha256 === args.sha256 ? 'unchanged' : 'preview', taskId: incoming.taskId, before, after, reviewToken };
      }
      requireThat(args.reviewToken === reviewToken, 'The task changed; preview and approve again');
      if (current?.sha256 !== args.sha256) {
        // The brief first: a task folder is only listed once its task.json exists.
        data.write(taskFile(incoming.taskId, 'brief.md'), incoming.brief);
        data.write(taskFile(incoming.taskId, 'task.json'), json(withLocalFields(incoming.task, current?.task)));
      }
      linkTask(data, incoming.taskId, { revision, sha256: args.sha256 });
      return { status: 'saved', taskId: incoming.taskId, before, after, early: { revision, sha256: args.sha256 } };
    }
  }
  throw new Error('Unknown task sync operation ' + command);
}

/** The upload URL on the same host as the plugin's Early MCP server. */
export function tasksUploadUrl(mcpUrl) {
  return new URL(mcpUrl).origin + TASKS_UPLOAD_PATH;
}

/** How a call fails where there is no network, such as in Codex's sandbox. Once a call of this run was answered, it isn't that. */
const NO_NETWORK = new Set(['EPERM', 'EACCES', 'ENOTFOUND', 'EAI_AGAIN', 'ENETUNREACH']);
let answered = false;

/**
 * POSTs `body` to `url` with a single-use token and returns Early's parsed reply. `what` names the
 * action in errors ("save the tasks"); the token is never part of an error.
 */
export async function postWithToken(url, token, body, what, fetchImpl = globalThis.fetch, headers = {}) {
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS)
    });
  } catch (error) {
    const timedOut = error.name === 'TimeoutError';
    throw Object.assign(new Error('Early could not be reached to ' + what + ' (' + (timedOut ? 'timed out' : error.message) + ')'), { unreachable: true, ...(timedOut ? { timedOut } : {}), ...(!answered && NO_NETWORK.has(error.cause?.code) ? { noNetwork: true } : {}) });
  }
  answered = true;
  let reply;
  try { reply = await response.json(); } catch { reply = null; }
  const message = typeof reply?.message === 'string' ? reply.message : Array.isArray(reply?.message) ? reply.message.join('; ') : null;
  if (!response.ok) {
    const refused = companyRefusal(response.status, reply);
    const error = new Error(refused ? refused.message
      : 'Early did not ' + what + ' (' + response.status + (message ? ': ' + message : '') + ')');
    error.status = response.status;
    if (refused) error.code = refused.code;
    else if (reply?.error === 'owner_required') error.code = reply.error;
    throw error;
  }
  return reply;
}

/** What an upload says when the team has no company in Early yet: create it first (create-company). */
export const NO_COMPANY_MESSAGE = 'The company is not set up yet: create it first, then save again';
/** What an upload or download says when its token was issued for a company the team no longer works in. */
export const COMPANY_CHANGED_MESSAGE = 'The team works in another company now, so nothing was sent or read: read the company again first';
/** Early answers 409 with one of these errors when the team has no company, or another one than the token's. */
export function companyRefusal(status, reply) {
  if (status !== 409) return null;
  if (reply?.error === 'no_company') return { code: 'no_company', message: NO_COMPANY_MESSAGE };
  if (reply?.error === 'company_changed') return { code: 'company_changed', message: COMPANY_CHANGED_MESSAGE };
  return null;
}

/** Sends one upload with the single-use token and returns Early's per-task results; never includes the token. */
export async function postTasks(url, token, tasks, fetchImpl = globalThis.fetch) {
  const body = await postWithToken(url, token, { tasks }, 'save the tasks', fetchImpl);
  if (!Array.isArray(body?.results) || body.results.length !== tasks.length) {
    throw new Error('Early returned an unexpected upload result');
  }
  return body.results;
}
