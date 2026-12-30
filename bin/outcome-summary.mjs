// A finished task's outcome summary: what the task achieved, as the web shows it. A one-line TL;DR, a
// short structured Markdown summary, the addresses where its deliverables were saved (outcome URLs)
// and the file names of deliverables kept only on someone's computer. Early keeps this summary with the
// task, never the deliverables themselves: the summary in the task's outcome (beside the approved
// deliverable it points to) and the outcome URLs in its own field, outcomeUrls. An AI employee on the
// task drafts it and the task owner approves it before it is saved.
import { requireThat } from './store.mjs';
import { singleFileName } from './output-sync.mjs';

export const OUTCOME_TLDR_MAX_LENGTH = 200;
export const OUTCOME_SUMMARY_MAX_LENGTH = 2_000;
export const OUTCOME_URLS_MAX = 10;
export const OUTCOME_URL_MAX_LENGTH = 2_048;
export const OUTCOME_URL_LABEL_MAX_LENGTH = 200;
export const OUTCOME_FILES_MAX = 20;

const oneLine = (value, max) => typeof value === 'string' && value.trim() !== '' &&
  value.trim().length <= max && !/[\n\r]/.test(value.trim());

/** An https address without a user name or password, as Early accepts an output link. */
function safeUrl(value) {
  if (typeof value !== 'string' || value.length > OUTCOME_URL_MAX_LENGTH) return false;
  let url;
  try { url = new URL(value); } catch { return false; }
  return url.protocol === 'https:' && url.username === '' && url.password === '';
}

/**
 * The outcome summary as it is saved: trimmed text, outcome URLs and file names, with no duplicates.
 * Refuses anything Early would not keep, with a message for the user.
 */
export function outcomeSummaryFields({ tldr, summary, urls = [], files = [] }) {
  requireThat(oneLine(tldr, OUTCOME_TLDR_MAX_LENGTH),
    'The TL;DR must be one line of 1 to ' + OUTCOME_TLDR_MAX_LENGTH + ' characters');
  requireThat(typeof summary === 'string' && summary.trim() !== '' && summary.trim().length <= OUTCOME_SUMMARY_MAX_LENGTH,
    'The outcome summary must be 1 to ' + OUTCOME_SUMMARY_MAX_LENGTH + ' characters of Markdown');
  requireThat(Array.isArray(urls) && urls.length <= OUTCOME_URLS_MAX,
    'Outcome URLs must be a list of at most ' + OUTCOME_URLS_MAX);
  const seenUrls = new Set();
  const outcomeUrls = urls.map(entry => {
    requireThat(entry && typeof entry === 'object' && !Array.isArray(entry) &&
      Object.keys(entry).every(name => name === 'label' || name === 'url'), 'Each outcome URL is {label, url}');
    requireThat(oneLine(entry.label, OUTCOME_URL_LABEL_MAX_LENGTH),
      'Each outcome URL label must be one line of 1 to ' + OUTCOME_URL_LABEL_MAX_LENGTH + ' characters');
    requireThat(safeUrl(entry.url), 'Each outcome URL must be an https address of up to ' + OUTCOME_URL_MAX_LENGTH +
      ' characters, without a user name or password. A file kept only on a computer goes in files, by its name');
    requireThat(!seenUrls.has(entry.url), 'Outcome URL listed twice: ' + entry.url);
    seenUrls.add(entry.url);
    return { label: entry.label.trim(), url: entry.url };
  });
  requireThat(Array.isArray(files) && files.length <= OUTCOME_FILES_MAX,
    'Outcome files must be a list of at most ' + OUTCOME_FILES_MAX);
  const seenFiles = new Set();
  const outcomeFiles = files.map(entry => {
    requireThat(entry && typeof entry === 'object' && !Array.isArray(entry) && Object.keys(entry).every(name => name === 'name'),
      'Each outcome file is {name}');
    requireThat(singleFileName(entry.name), 'Each outcome file must be a single file name of up to 160 characters, never a path or link');
    requireThat(!seenFiles.has(entry.name), 'Outcome file listed twice: ' + entry.name);
    seenFiles.add(entry.name);
    return { name: entry.name };
  });
  return { tldr: tldr.trim(), summary: summary.trim(), urls: outcomeUrls, files: outcomeFiles };
}

/**
 * The summary an AI employee writes by itself before the files of a task that was never finished are removed. It is a field of
 * its own on the task, so it never passes for the outcome summary that the owner approves, which takes its place.
 */
export function automaticSummary({ summary, draftedBy }, at) {
  requireThat(typeof summary === 'string' && summary.trim() !== '' && summary.trim().length <= OUTCOME_SUMMARY_MAX_LENGTH,
    'The automatic summary must be 1 to ' + OUTCOME_SUMMARY_MAX_LENGTH + ' characters of Markdown');
  return { summary: summary.trim(), draftedBy, savedAt: at };
}

/**
 * Whether a task still needs its outcome summary drafted and approved: once every step is done (a task
 * completes only with one), or an older task that completed without one.
 */
export const outcomeSummaryNeeded = task => !task.outcome?.approvedAt &&
  (task.status === 'completed' || (task.steps?.length > 0 && task.steps.every(step => step.status === 'done')));
