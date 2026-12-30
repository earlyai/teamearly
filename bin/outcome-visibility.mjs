// Whether an approved outcome is listed. The output record carries it as `visibility: {visible,
// changedAt?}`, so output sync sends it to Early and the web app hides what is hidden here; a record
// without it (or with a non-boolean value) is listed. The file beside the output,
// outcome-visibility.json ({visible, recordMetadata}), is kept in step with the record: the local
// dashboard's buttons and earlier plugin versions write only that file, so when it disagrees with
// the record it is the newer local choice, and it is carried into the record on the next save or sync.
import { disk as fs, looksFor } from './memory.mjs';
import path from 'node:path';
import { isoTime } from './record-metadata.mjs';
import { json } from './store.mjs';
import { isWorkingOutput } from './output-kind.mjs';
import { withoutBadFolder } from './outcome-folder.mjs';
import { groupSegments } from './outcomes-folder.mjs';

export const VISIBILITY_FILE = 'outcome-visibility.json';

/** The record's own choice: true, false, or undefined when it has none. */
export const recordVisible = record => typeof record?.visibility?.visible === 'boolean' ? record.visibility.visible : undefined;

/** When a choice made with the dashboard's buttons was made, which its file does not say: when the file was written. */
export const choiceTime = (data, dir) => new Date(Math.min(writtenAt(data, [...dir, VISIBILITY_FILE]), Date.now()));
/** When a file of the company was last written, by this computer's clock. */
export const writtenAt = (data, parts) => Math.round(fs.statSync(path.join(data.root, ...parts)).mtimeMs);

/**
 * The visibility file beside an output: undefined when there is none, {invalid: true} when it can't
 * be read as a choice, else {visible, changedAt?, saved} (saved is the file as written).
 */
export function visibilityFile(data, dir) {
  const raw = data.read([...dir, VISIBILITY_FILE], true);
  if (raw === undefined) return undefined;
  let saved;
  try { saved = JSON.parse(raw); } catch { return { invalid: true }; }
  if (typeof saved?.visible !== 'boolean') return { invalid: true };
  const changedAt = isoTime(saved.recordMetadata?.updatedAt);
  return { visible: saved.visible, ...(changedAt ? { changedAt } : {}), saved };
}

/**
 * The record with the file's choice carried in when they disagree (a record without a choice is
 * listed), or the same record when there is nothing to carry. Never changes the record passed in.
 */
export function withCarriedVisibility(record, file) {
  if (!file || file.invalid || file.visible === (recordVisible(record) ?? true)) return record;
  return { ...record, visibility: { visible: file.visible, ...(file.changedAt ? { changedAt: file.changedAt } : {}) } };
}

/**
 * How Early's web Outcomes lists a task's outcome, from its deliverable output: the Outcomes folder
 * group (the output's location group; before it has one, its categoryKey, or else its category
 * folder, outputs/<function>/<category>/<id>, as new outputs default to) and whether it is listed
 * (as the dashboard shows it: an unreadable visibility file hides it).
 */
const validGroup = group => { try { groupSegments(group); return true; } catch { return false; } };

export function outcomeListing(data, entry) {
  const file = visibilityFile(data, entry.dir);
  const visible = file?.invalid ? false : file ? file.visible : recordVisible(entry.record) ?? true;
  // Early keeps a group of one or two folder segments only; any other saved value falls back too.
  const group = validGroup(entry.record.location?.group) ? entry.record.location.group : entry.record.categoryKey ?? entry.dir[2];
  return { group, visible };
}

/** The task outcome with `group` and `visible` from the listing, or the same outcome when they match. */
export function withListing(outcome, listing) {
  if (!listing || (outcome.group === listing.group && outcome.visible === listing.visible)) return outcome;
  return { ...outcome, group: listing.group, visible: listing.visible };
}

/**
 * A task record changed only in bookkeeping Early reads (its outcome's listing): it keeps its
 * last-changed time and author, so Activity does not show it as changed today; the revision moves on.
 */
export function withQuietChange(task, changes) {
  const metadata = task.recordMetadata;
  const revision = Number.isSafeInteger(metadata?.revision) && metadata.revision > 0 ? metadata.revision : 0;
  const outcome = withoutBadFolder(changes.outcome ?? task.outcome);
  return { ...task, ...changes, ...(outcome ? { outcome } : {}), ...(metadata ? { recordMetadata: { ...metadata, revision: revision + 1 } } : {}) };
}

/**
 * Brings the listing of every task whose outcome is one of these deliverables ({dir, record} each) up
 * to date, reading the tasks once; returns the task IDs written. A working output is no task's listed outcome.
 */
export function updateTaskListings(data, ...entries) {
  const listings = new Map(entries.filter(entry => !isWorkingOutput(entry.record, entry.dir[2]))
    .map(entry => [entry.record.id, outcomeListing(data, entry)]));
  const written = [];
  if (!listings.size) return written;
  const named = [...listings.keys()].map(output => ({ kind: 'task', where: { output } }));
  for (const taskId of looksFor(named, () => data.dirs(['work']))) {
    const parts = ['work', taskId, 'task.json'];
    if (!data.isFile(parts)) continue;
    let task;
    // An unreadable task stays as it is; it never stops the change or the other tasks.
    try { task = data.load(parts); } catch { continue; }
    const listing = listings.get(task.outcome?.outputId);
    if (!listing) continue;
    const outcome = withListing(task.outcome, listing);
    if (outcome === task.outcome) continue;
    data.write(parts, json(withQuietChange(task, { outcome })));
    written.push(taskId);
  }
  return written;
}
