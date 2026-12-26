// Early's limits for the company records it keeps, so a change Early would refuse is caught when it
// is saved here and named at sign-in instead of being sent again each time. Lengths count as Early
// counts them (JavaScript string length, after trimming); briefs count UTF-8 bytes.

import { EARLY_TASK_ID } from './workflow-types.mjs';

export const DEPARTMENT_NAME_MAX_LENGTH = 120;
export const DEPARTMENT_PURPOSE_MAX_LENGTH = 4000;
export const HEAD_TITLE_MAX_LENGTH = 120;
export const HEAD_HOLDER_NAME_MAX_LENGTH = 120;
export const PERSON_NAME_MAX_LENGTH = 120;
export const PERSON_TITLE_MAX_LENGTH = 120;
export const EMPLOYEE_NAME_MAX_LENGTH = 120;
export const EMPLOYEE_ROLE_MAX_LENGTH = 200;
export const EMPLOYEE_RESPONSIBILITIES_MAX_LENGTH = 4000;
export const EMPLOYEE_TITLE_MAX_LENGTH = 120;
export const SCHEDULE_LABEL_MAX_LENGTH = 80;
export const EMPLOYEE_SCHEDULES_MAX = 100;
export const DOCUMENT_TITLE_MAX_LENGTH = 200;
export const DOCUMENT_CATEGORY_MAX_LENGTH = 120;
export const DOCUMENT_CONTENT_MAX_LENGTH = 65536;
/** A workflow's one-line description, sent as its own field. */
export const WORKFLOW_SUMMARY_MAX_LENGTH = 300;
export const BRIEF_MAX_BYTES = 100_000;
/** A brief's category index (its topics), sent beside its text: how many entries, and each one's fields. */
export const BRIEF_CATEGORIES_MAX = 200;
export const BRIEF_CATEGORY_TITLE_MAX_LENGTH = 200;
export const BRIEF_CATEGORY_SUMMARY_MAX_LENGTH = 200;
export const BRIEF_CATEGORY_STATUS_MAX_LENGTH = 60;
export const BRIEF_CATEGORY_GROUP_MAX_LENGTH = 40;
/** The name of the place a department's knowledge is kept when it is kept outside the workspace. */
export const KNOWLEDGE_STORAGE_LABEL_MAX_LENGTH = 120;
/** A department's outcome storage locations as Early keeps them: how many, and each one's name. */
export const OUTCOME_STORAGE_LOCATIONS_MAX = 20;
export const OUTCOME_STORAGE_LABEL_MAX_LENGTH = 120;
/** A workflow or guidance change event: its reason, and how many go in one save. */
export const DOCUMENT_EVENT_REASON_MAX_LENGTH = 2000;
export const DOCUMENT_EVENT_BATCH_MAX = 100;

const trimmed = value => typeof value === 'string' ? value.trim() : '';

/** Why Early would refuse this one-line value (`what` names it, as "its name"), or null. */
export function lineProblem(value, what, max, optional = false) {
  const text = trimmed(value);
  if (optional && text === '') return null;
  if (text === '' || text.length > max || /[\n\r]/.test(text)) return what + ' is not one line of 1 to ' + max + ' characters';
  return null;
}

/**
 * Like lineProblem, for the fields of a brief's topic list and a separately stored department's
 * name and topics: Early also refuses the Unicode line and paragraph separators (U+2028, U+2029)
 * and next-line (U+0085) as line breaks.
 */
export function topicLineProblem(value, what, max, optional = false) {
  return lineProblem(value, what, max, optional) ??
    (typeof value === 'string' && /[\u2028\u2029\u0085]/.test(value.trim()) ? what + ' is not one line of 1 to ' + max + ' characters' : null);
}

// Characters that do not show: zero-width, word joiner, BOM, soft hyphen and bidi marks.
const INVISIBLE = /[\u200B-\u200D\u2060\uFEFF\u00AD\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

/**
 * A separately stored department's location name or topic title as Early keeps it: NFKC, without
 * invisible characters, trimmed. Non-strings are returned as they are.
 */
export const normalizedName = value => typeof value === 'string' ? value.normalize('NFKC').replace(INVISIBLE, '').trim() : value;

/**
 * Whether a name (after normalizedName) looks like a path or link, which Early refuses for a
 * location name or topic title: a scheme or drive prefix (not "Team: Marketing"), a path start, `://` or `\`, a domain
 * followed by `/`, or two or more `/` with at least one between non-spaces.
 */
export function looksLikeLocator(value) {
  const text = normalizedName(value);
  if (typeof text !== 'string') return false;
  return /^[a-z][a-z0-9+.-]*:(?!\s)/i.test(text) || /^(?:[/\\~$%]|\.\.?\/)/.test(text) || text.includes('://') ||
    text.includes('\\') || /(^|[\s(])[a-z0-9-]+(\.[a-z0-9-]+)+\//i.test(text) ||
    (/\S\/\S/.test(text) && (text.match(/\//g) ?? []).length >= 2);
}

/** Why Early would refuse this text (`what` names it), or null. */
export function textProblem(value, what, max) {
  return trimmed(value).length > max ? what + ' is longer than ' + max.toLocaleString('en-US') + ' characters' : null;
}

/** Why Early would refuse this brief text, or null. */
export function briefProblem(content) {
  return typeof content === 'string' && Buffer.byteLength(content, 'utf8') > BRIEF_MAX_BYTES
    ? 'it is over Early\'s ' + BRIEF_MAX_BYTES.toLocaleString('en-US') + '-byte limit' : null;
}

/** Why Early would refuse this brief's category index (as read-context lists it with categories), or null. */
export function briefCategoriesProblem(categories) {
  if (!Array.isArray(categories) || !categories.length || categories.length > BRIEF_CATEGORIES_MAX) {
    return 'its topic list does not have 1 to ' + BRIEF_CATEGORIES_MAX + ' entries';
  }
  const keys = new Set();
  for (const entry of categories) {
    const problem = first(
      keyProblem(entry?.key, 'a topic\'s key'),
      keys.has(entry?.key) ? 'two topics have the same key' : null,
      topicLineProblem(entry?.title, 'the topic title "' + String(entry?.title).slice(0, 40) + '"', BRIEF_CATEGORY_TITLE_MAX_LENGTH),
      topicLineProblem(entry?.summary ?? '', 'a topic summary', BRIEF_CATEGORY_SUMMARY_MAX_LENGTH, true),
      topicLineProblem(entry?.status, 'a topic status', BRIEF_CATEGORY_STATUS_MAX_LENGTH),
      entry?.group == null ? null : topicLineProblem(entry.group, 'a topic group', BRIEF_CATEGORY_GROUP_MAX_LENGTH));
    if (problem) return problem;
    keys.add(entry.key);
  }
  return null;
}

/**
 * Why Early would refuse this storage location name, or null: one line of 1 to 120 characters after
 * trimming that does not look like a path or link (Early keeps a name, never a locator).
 */
export function knowledgeStorageLabelProblem(label) {
  return topicLineProblem(normalizedName(label), 'the storage name', KNOWLEDGE_STORAGE_LABEL_MAX_LENGTH) ??
    (looksLikeLocator(label) ? 'the storage name looks like a path or link, not a name' : null);
}

/**
 * Why Early would refuse a separately stored department's topic list ({key, title, status, group,
 * required} entries, as department sync-state lists it), or null.
 */
export function knowledgeCategoriesProblem(categories) {
  if (!Array.isArray(categories) || !categories.length || categories.length > BRIEF_CATEGORIES_MAX) {
    return 'its topic list does not have 1 to ' + BRIEF_CATEGORIES_MAX + ' entries';
  }
  const keys = new Set();
  for (const entry of categories) {
    const problem = first(
      keyProblem(entry?.key, 'a topic\'s key'),
      keys.has(entry?.key) ? 'two topics have the same key' : null,
      // The title is not repeated here: one that is a path must not reach the message either.
      topicLineProblem(normalizedName(entry?.title), 'a topic title', BRIEF_CATEGORY_TITLE_MAX_LENGTH),
      looksLikeLocator(entry?.title) ? 'a topic title looks like a path or link, not a name' : null,
      topicLineProblem(entry?.status, 'a topic status', BRIEF_CATEGORY_STATUS_MAX_LENGTH),
      entry?.group == null ? null : topicLineProblem(entry.group, 'a topic group', BRIEF_CATEGORY_GROUP_MAX_LENGTH),
      typeof entry?.required === 'boolean' ? null : 'a topic is not marked required or not');
    if (problem) return problem;
    keys.add(entry.key);
  }
  return null;
}

/**
 * Why Early would refuse a department's outcome storage locations ([{id, label, default}], as
 * department sync-state lists them), or null: at most 20, each id a workspace ID listed once, each
 * name one line of 1 to 120 characters that is not a path or link, and at most one default.
 * Messages never repeat a name, which could be a path.
 */
export function outcomeStorageProblem(locations) {
  if (!Array.isArray(locations) || locations.length > OUTCOME_STORAGE_LOCATIONS_MAX) {
    return 'it has more than ' + OUTCOME_STORAGE_LOCATIONS_MAX + ' places for outputs';
  }
  const ids = new Set();
  for (const entry of locations) {
    const problem = first(
      entry && typeof entry === 'object' && Object.keys(entry).every(field => ['id', 'label', 'default'].includes(field))
        ? null : 'a place for outputs has more than an ID, a name and whether it is the default',
      keyProblem(entry?.id, 'the ID of a place for outputs'),
      ids.has(entry?.id) ? 'two places for outputs have the same ID' : null,
      topicLineProblem(normalizedName(entry?.label), 'the name of a place for outputs', OUTCOME_STORAGE_LABEL_MAX_LENGTH),
      looksLikeLocator(entry?.label) ? 'the name of a place for outputs looks like a path or link, not a name' : null,
      typeof entry?.default === 'boolean' ? null : 'a place for outputs is not marked default or not');
    if (problem) return problem;
    ids.add(entry.id);
  }
  return locations.filter(entry => entry.default).length > 1 ? 'more than one place for outputs is the default' : null;
}

const first = (...problems) => problems.find(Boolean) ?? null;

export const departmentProblem = ({ name, purpose }) => first(
  lineProblem(name, 'its name', DEPARTMENT_NAME_MAX_LENGTH),
  textProblem(purpose ?? '', 'its purpose', DEPARTMENT_PURPOSE_MAX_LENGTH));

export const headProblem = ({ title, holder }) => first(
  lineProblem(title, 'its title', HEAD_TITLE_MAX_LENGTH),
  holder?.kind === 'open' ? null : lineProblem(holder?.name, 'its holder\'s name', HEAD_HOLDER_NAME_MAX_LENGTH));

export const personProblem = ({ name, title }) => first(
  lineProblem(name, 'their name', PERSON_NAME_MAX_LENGTH),
  lineProblem(title ?? '', 'their title', PERSON_TITLE_MAX_LENGTH, true));

/** Early keeps an AI employee's business workflow count as a whole number up to this. */
export const EMPLOYEE_WORKFLOW_COUNT_MAX = 10000;

export const employeeProblem = ({ name, role, responsibilities, title, schedules = [], virtualMePlaybook = null, workflowCount = null }) => first(
  lineProblem(name, 'its name', EMPLOYEE_NAME_MAX_LENGTH),
  lineProblem(role?.id, 'its role ID', EMPLOYEE_ROLE_MAX_LENGTH),
  lineProblem(role?.version ?? '', 'its role version', EMPLOYEE_ROLE_MAX_LENGTH, true),
  lineProblem(role?.title ?? '', 'its role title', EMPLOYEE_ROLE_MAX_LENGTH, true),
  textProblem(responsibilities ?? '', 'its responsibilities', EMPLOYEE_RESPONSIBILITIES_MAX_LENGTH),
  lineProblem(title ?? '', 'its title', EMPLOYEE_TITLE_MAX_LENGTH, true),
  schedules.length > EMPLOYEE_SCHEDULES_MAX ? 'it has more than ' + EMPLOYEE_SCHEDULES_MAX + ' schedule labels' : null,
  ...schedules.map(({ workflow, label }) => lineProblem(label, 'the ' + workflow + ' schedule label', SCHEDULE_LABEL_MAX_LENGTH)),
  keyProblem(virtualMePlaybook, 'its virtual me workflow', true),
  workflowCount !== null && workflowCount > EMPLOYEE_WORKFLOW_COUNT_MAX
    ? 'it has more than ' + EMPLOYEE_WORKFLOW_COUNT_MAX.toLocaleString('en-US') + ' business workflows' : null);

export const documentProblem = ({ kind, key, title, category, summary, replacesDefault = null, onboardingTaskId = null, content }) => first(
  kind === 'playbook' ? lineProblem(title ?? '', 'its title', DOCUMENT_TITLE_MAX_LENGTH, true) : null,
  kind === 'playbook' ? lineProblem(category ?? '', 'its category', DOCUMENT_CATEGORY_MAX_LENGTH, true) : null,
  kind === 'playbook' ? topicLineProblem(summary ?? '', 'its description', WORKFLOW_SUMMARY_MAX_LENGTH, true) : null,
  // The shared default a workflow replaces: another workflow's ID, as Early checks it (exact, never trimmed).
  replacesDefault === null || replacesDefault === '' ? null : keyProblem(replacesDefault, 'the default it replaces'),
  replacesDefault !== null && replacesDefault !== '' && replacesDefault === key ? 'it replaces itself' : null,
  // Its onboarding task, when sent as its own field: a task ID as Early checks it (exact).
  onboardingTaskId === null || onboardingTaskId === '' || EARLY_TASK_ID.test(onboardingTaskId) ? null
    : 'its onboarding task ID is not one Early accepts',
  typeof content === 'string' && content.length > DOCUMENT_CONTENT_MAX_LENGTH
    ? 'its content is longer than ' + DOCUMENT_CONTENT_MAX_LENGTH.toLocaleString('en-US') + ' characters' : null);

/** A workspace record key as Early accepts one (backend validRecordKey). */
const RECORD_KEY = /^[\dA-Za-z][\w-]{0,119}$/;
const keyProblem = (value, what, optional = false) =>
  (optional && value == null) || (typeof value === 'string' && RECORD_KEY.test(value)) ? null
    : what + ' is not a workspace ID Early accepts';

/** Why Early would refuse this workflow or guidance change event, or null. */
export const documentEventProblem = ({ event, employee, key, approvedBy, createdBy, kind, action, reason }) => first(
  keyProblem(event, 'its key'), keyProblem(employee, 'its employee'), keyProblem(key, 'its document key'),
  keyProblem(approvedBy, 'its approver', true), keyProblem(createdBy, 'its author', true),
  (kind === 'playbook' ? ['add', 'edit', 'archive', 'restore'] : ['add', 'edit', 'remove']).includes(action)
    ? null : 'its action is not one Early keeps',
  textProblem(reason ?? '', 'its reason', DOCUMENT_EVENT_REASON_MAX_LENGTH));

/** The longest JSON text one change of an AI employee's history may leave, in UTF-8 bytes. */
const CHANGE_TEXT_MAX_BYTES = 1024 * 1024;

/** Why Early would refuse this change of an AI employee's history, or null. */
export const employeeChangeProblem = ({ change, kind, key, action, approvedBy, createdBy, reason, after }) => first(
  keyProblem(change, 'its key'), kind === 'profile' ? null : keyProblem(key, 'its workflow'),
  keyProblem(approvedBy, 'its approver', true), keyProblem(createdBy, 'its author', true),
  typeof action === 'string' && /^[a-z][a-z-]{0,39}$/.test(action) ? null : 'its action is not one Early keeps',
  textProblem(reason ?? '', 'its reason', DOCUMENT_EVENT_REASON_MAX_LENGTH),
  Buffer.byteLength(after ?? '', 'utf8') > CHANGE_TEXT_MAX_BYTES ? 'its text is longer than ' + CHANGE_TEXT_MAX_BYTES.toLocaleString('en-US') + ' bytes' : null);

/**
 * Throws when there is a problem, for a change being saved here. Name the value as the subject
 * ("The department name") when calling lineProblem or textProblem for it.
 */
export function refuse(problem, toError = message => new Error(message)) {
  if (problem) throw toError(problem + ', so Early would not accept it. Change it and try again.');
}

/** The generated head seat title, or null when it would be too long for Early. */
export const generatedHeadTitle = name => {
  const title = 'Head of ' + trimmed(name);
  return title.length <= HEAD_TITLE_MAX_LENGTH ? title : null;
};
