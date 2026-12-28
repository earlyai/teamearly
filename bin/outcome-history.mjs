// What a finished task's outcome said before it was updated. A completed task keeps its status, completion
// time and completer; when its approved summary is replaced, the earlier one goes to the task's outcomeHistory,
// oldest first. Early keeps the task record as it is sent, up to a length, so the oldest entries give way:
// first to their one-line TL;DR with who drafted and approved it and when, and only then altogether.
import { TASK_RECORD_MAX_LENGTH, taskRecordText } from './task-sync.mjs';

/** Older entries are shortened above this length, which leaves a finished task room for later small changes. */
export const RECORD_WITH_HISTORY_MAX_LENGTH = TASK_RECORD_MAX_LENGTH - 16_384;

const present = fields => Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));

/** The approved summary the task has now, as its history keeps it, or null when it has none. */
export function earlierOutcome(task, replacedAt, replacedBy) {
  const outcome = task.outcome;
  if (!outcome?.approvedAt) return null;
  const { tldr, summary, files = [], categoryKey, outputId, revisionId, draftedBy, approvedBy, approvedAt } = outcome;
  return present({ tldr, summary, urls: task.outcomeUrls ?? [], files, categoryKey, outputId, revisionId, draftedBy, approvedBy, approvedAt, replacedAt, replacedBy });
}

/** Whether the task's outcome says what `entry` says, so that saving it again replaced nothing. */
export function sameOutcome(entry, task) {
  const content = ({ tldr, summary, urls, files, categoryKey }) => JSON.stringify([tldr, summary, urls ?? [], files ?? [], categoryKey ?? null]);
  return content(entry) === content({ ...task.outcome, urls: task.outcomeUrls });
}

const shortened = ({ tldr, outputId, revisionId, draftedBy, approvedBy, approvedAt, replacedAt, replacedBy }) =>
  present({ tldr, outputId, revisionId, draftedBy, approvedBy, approvedAt, replacedAt, replacedBy, shortened: true });

/**
 * The task (already holding its new outcome) with `entry` added to its history, within Early's limit. A record
 * that is too long even without its history keeps all of it: dropping it would not help, and Early says why.
 */
export function withOutcomeHistory(task, entry) {
  if (!entry) return task;
  const history = [...(Array.isArray(task.outcomeHistory) ? task.outcomeHistory : []), entry];
  const length = (entries = history) => taskRecordText({ ...task, outcomeHistory: entries }).length;
  if (length([]) <= TASK_RECORD_MAX_LENGTH) {
    for (let i = 0; i < history.length && length() > RECORD_WITH_HISTORY_MAX_LENGTH; i += 1) history[i] = shortened(history[i]);
    while (history.length && length() > TASK_RECORD_MAX_LENGTH) history.shift();
  }
  return { ...task, outcomeHistory: history };
}

const SHOWN = 3;
/** A task as resuming it shows it: with the latest of its earlier outcomes, and how many more its record has. */
export function recentHistory(task) {
  const more = (task.outcomeHistory?.length ?? 0) - SHOWN;
  return more > 0 ? { task: { ...task, outcomeHistory: task.outcomeHistory.slice(-SHOWN) }, earlierOutcomes: more } : { task };
}
