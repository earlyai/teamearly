// Updating a finished task's outcome in place, once its owner approved exactly what will be saved. The preview says
// what is there now and what replaces it, and its review token stands for both: when a teammate changed the outcome
// since, or something else is saved than was shown, nothing is saved. outcome-history.mjs keeps what is replaced.
import { outcomeSummaryFields } from './outcome-summary.mjs';
import { isWorkingOutput } from './output-kind.mjs';
import { digest, requireThat } from './store.mjs';

const FIELDS = ['taskId', 'draftedBy', 'approvedBy', 'tldr', 'summary', 'urls', 'files', 'categoryKey', 'version', 'reviewToken'];
const VERSION_FIELDS = ['outputId', 'content', 'link', 'files', 'contributorId', 'approvedUse'];

export function updateOutcomeArgs(args) {
  requireThat(Object.keys(args).every(name => FIELDS.includes(name)), 'Update outcome takes ' + FIELDS.join(', '));
  const { version } = args;
  if (version === undefined) return args;
  requireThat(version && typeof version === 'object' && !Array.isArray(version) && Object.keys(version).every(name => VERSION_FIELDS.includes(name)) &&
    typeof version.outputId === 'string', 'version is {' + VERSION_FIELDS.join(', ') + '}, with the outputId of a result this task made');
  requireThat(version.content !== undefined || version.link !== undefined, 'Give the new version\'s content, a link to where it lives, or both');
  requireThat(version.content !== undefined || version.files === undefined, 'Supporting files need the version\'s content');
  return args;
}

/** Refuses a task that is not finished, and anyone but its owner. `nameOf(id)` is a person's name or undefined. */
export function checkUpdatable(task, approvedBy, nameOf) {
  requireThat(task.status === 'completed', '"' + task.title + '" is not finished yet: continue it with resume-task instead of updating its outcome');
  requireThat(task.steps.every(step => step.status === 'done'), '"' + task.title + '" has a step that is not done, so its outcome can\'t be updated');
  requireThat(task.ownerId, '"' + task.title + '" has no owner on record who can approve an update. Start a new task instead');
  requireThat(approvedBy === task.ownerId, 'Only ' + (nameOf(task.ownerId) ?? 'its owner') + ', who owns "' + task.title + '", can approve an update to it. Ask them, or start a new task instead');
}

/**
 * The step a new version of `entry` belongs to: the one that made the task's own latest version. Refused when the
 * result is another task's by now, or when the new version needs what a new task has: a person's review.
 */
export function versionStep(task, entry, { dependsOnStep, nameOf }) {
  const title = '"' + entry.record.title + '"', latest = entry.record.revisions.at(-1);
  const step = task.steps.find(item => item.produced?.some(ref => ref.outputId === entry.record.id));
  requireThat(step, title + ' is not a result of this task');
  requireThat(latest.producedBy.taskId === task.id, 'A later task made the newest version of ' + title + ' (' + latest.producedBy.taskId + '). Update that task, or start a new one');
  requireThat(!latest.meetingRef, title + ' is the analysis of a meeting: start a new task to correct it');
  const producing = task.steps.find(item => item.id === latest.producedBy.stepId) ?? step;
  const review = task.steps.find(item => item.kind === 'review' && item.contributorId !== task.ownerId && dependsOnStep(task, item, producing.id));
  requireThat(!review, title + ' was planned with a review by ' + (nameOf(review?.contributorId) ?? 'another person') + ', so a new version needs a new task with that review');
  return producing;
}

/** The summary as it will be saved: what the update leaves out stays as it is. */
export function updatedSummary(task, args) {
  const now = task.outcome ?? {}, categoryKey = args.categoryKey ?? now.categoryKey;
  const fields = outcomeSummaryFields({ tldr: args.tldr ?? now.tldr, summary: args.summary ?? now.summary, urls: args.urls ?? task.outcomeUrls ?? [], files: args.files ?? now.files ?? [] });
  return { ...fields, ...(categoryKey ? { categoryKey } : {}) };
}

/** The same data in any order of its names gives the same text. */
const inOrder = value => JSON.stringify(value, (_, item) => item && typeof item === 'object' && !Array.isArray(item) ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1))) : item);

const shown = (task, nameOf) => task.outcome?.approvedAt ? { tldr: task.outcome.tldr, summary: task.outcome.summary, urls: task.outcomeUrls ?? [], files: task.outcome.files ?? [],
  ...(task.outcome.categoryKey ? { categoryKey: task.outcome.categoryKey } : {}), approvedBy: nameOf(task.outcome.approvedBy) ?? null, approvedAt: task.outcome.approvedAt } : null;

/** What the owner is asked to approve, with the token that saves exactly this. `entry` is the result that gets a new version, if any. */
export function outcomeUpdatePreview({ task, args, entry, nameOf }) {
  const { reviewToken: _token, ...request } = args, before = shown(task, nameOf), after = updatedSummary(task, args), latest = entry?.record.revisions.at(-1).id;
  const content = value => value && JSON.stringify([value.tldr, value.summary, value.urls, value.files, value.categoryKey ?? null]);
  requireThat(entry || content(before) !== content(after), 'The outcome of "' + task.title + '" already says this, so there is nothing to update');
  // Where the files are is no part of what the owner approves, and it can be saved in between.
  const { folder: _folder, driveFolder: _driveFolder, ...outcome } = task.outcome ?? {};
  const state = digest(JSON.stringify([task.id, task.outcome ? outcome : null, task.outcomeUrls ?? null, latest ?? null, entry?.record.currentApprovedRevisionId ?? null]));
  return { status: 'preview', taskId: task.id, title: task.title, completedAt: task.completedAt ?? null, before, after,
    ...(entry ? { version: { outputId: entry.record.id, title: entry.record.title, replaces: latest, revisionId: 'v' + (entry.record.revisions.length + 1),
      approval: !isWorkingOutput(entry.record, entry.dir[2]) } } : {}),
    reviewToken: state + '.' + digest(inOrder(request)) };
}

/** Refuses to save anything but the reviewed preview, and shows what a teammate saved meanwhile. */
export function checkReviewed(preview, given) {
  requireThat(typeof given === 'string' && /^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(given), 'Preview the update first, show it to the task\'s owner, and pass its reviewToken');
  const [state, request] = preview.reviewToken.split('.'), [stateShown, requestShown] = given.split('.'), { before } = preview;
  requireThat(state === stateShown, 'The outcome of "' + preview.title + '" changed since it was shown, so nothing was saved. Now: ' +
    (before ? '"' + before.tldr + '"' + (before.approvedBy ? ', approved by ' + before.approvedBy : '') : 'none') + '. Show it, then preview the update again');
  requireThat(request === requestShown, 'This is not the update that was shown, so nothing was saved; preview it again');
}
