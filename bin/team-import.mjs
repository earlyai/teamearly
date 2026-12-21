// Bringing the company's team in from Early: its departments, head seats, people, AI employees and
// their documents, when Early has them and the workspace does not, or only Early changed them.
// These helpers read Early's records exactly as its list tools and download return them; the
// commands that use them (team-from-early, import-team, download) live in teams.mjs.
import { readEarlyWorkflow } from './workflow-types.mjs';
import { isoTime, nextRecordMetadata } from './record-metadata.mjs';
import { digest, json } from './store.mjs';

/** The reason every version brought in from Early records. */
export const BROUGHT_IN = 'Brought in from Early';

const SHA256 = /^[a-f0-9]{64}$/;
const RECORD_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/;

/** A workspace ID Early returned (a person or AI employee), or undefined. */
export const earlyId = value => typeof value === 'string' && RECORD_ID.test(value) ? value : undefined;

/** Whether an Early list item names a saved revision with a digest. */
export const savedInEarly = item => Number.isSafeInteger(item?.revision) && item.revision > 0 &&
  typeof item.sha256 === 'string' && SHA256.test(item.sha256);

/**
 * What to do with one record Early has: 'new' when the workspace lacks it, 'update' when only Early
 * changed it (the local one still has the digest of the Early revision it last matched, and Early's
 * revision is another), otherwise null: the same values, a local change, or both changed, which the
 * existing sign-in rules handle. `local` is the record as its sync-state lists it ({sha256, early}).
 */
export function earlyChange(local, item) {
  if (!savedInEarly(item)) return null;
  if (!local) return 'new';
  if (local.sha256 === item.sha256) return null;
  const link = local.early;
  if (!link || local.sha256 !== link.sha256) return null;
  // Only a newer revision is Early's change: an older one is a list read before this one was saved.
  return item.revision > link.revision ? 'update' : null;
}

/**
 * The record metadata a record brought in from Early takes: who created it and made its latest
 * change, and when, as Early keeps them (`createdAt`, `createdBy`, `updatedBy`, `changedAt`, else
 * `savedAt`). Its revision count goes on from `prior`. A creation time Early does not know is not
 * invented: the change time stands in for it, marked as an estimate, so it is never sent back.
 */
export function earlyMetadata(item, prior) {
  const at = isoTime(item?.changedAt) ?? isoTime(item?.savedAt) ?? new Date().toISOString();
  const metadata = nextRecordMetadata(prior ? {recordMetadata:prior} : null, at, {}, earlyId(item?.updatedBy));
  const createdAt = isoTime(item?.createdAt);
  if (!prior) {
    if (createdAt) metadata.createdAt = createdAt;
    else metadata.dateSources = {createdAt:'early-change-time'};
    delete metadata.createdBy;
  }
  const createdBy = earlyId(item?.createdBy);
  if (createdBy) metadata.createdBy = createdBy;
  return metadata;
}

/**
 * A version brought in from Early as a persona configuration revision: its target, the version
 * before it here (null when none) and Early's. It records Early's approver and change time and is
 * never sent back as a change (document-events skips `broughtIn`).
 */
export function broughtInRevision(hireId, target, before, after, item, priorMetadata) {
  const savedAt = isoTime(item?.changedAt) ?? isoTime(item?.savedAt) ?? new Date().toISOString();
  const action = target.kind === 'schedule' ? (after === null ? 'clear' : 'set')
    : target.kind === 'profile' ? 'edit' : before == null ? 'add' : 'edit';
  return { id:digest(json(['early-teams-brought-in', hireId, target, item?.revision ?? null, item?.sha256 ?? null, after])),
    target, action, previousRevision:null, before:before ?? null, after,
    approverId:earlyId(item?.approvedBy) ?? earlyId(item?.updatedBy) ?? null, reason:BROUGHT_IN, savedAt,
    broughtIn:true, recordMetadata:earlyMetadata(item, priorMetadata) };
}

const SUMMARY_COMMENT = '<!-- early-teams-workflow-summary: ';

/**
 * The local workflow version an Early workflow document stands for, as a revision's `after`: its
 * title, category, description, replaced default, type, onboarding, onboarding task, provenance and
 * text, from Early's fields where Early keeps them and from the header and description comment its
 * text carries otherwise (an Early without those fields). Its provenance comes from Early's source
 * and sourceVersion where Early keeps them, with `context` ({roleId: its AI employee's role ID,
 * workflowId: the document key}). Saved here, it digests as Early's did.
 */
export function earlyWorkflowVersion(document, context = {}) {
  const decoded = readEarlyWorkflow({content:document.content, workflowType:document.workflowType ?? null,
    onboarding:document.onboarding === true, onboardingTaskId:document.onboardingTaskId ?? null,
    source:document.source ?? null, sourceVersion:document.sourceVersion ?? null}, context);
  let {content, ...fields} = decoded;
  let summary = Object.hasOwn(document, 'summary') ? document.summary : null;
  if (!Object.hasOwn(document, 'summary') && content.startsWith(SUMMARY_COMMENT)) {
    const end = content.indexOf(' -->\n');
    // A malformed comment stays in the text, with no summary: the digest check then decides.
    let parsed;
    try { parsed = end > SUMMARY_COMMENT.length ? JSON.parse(content.slice(SUMMARY_COMMENT.length, end)) : undefined; }
    catch { parsed = undefined; }
    if (typeof parsed === 'string') {
      summary = parsed;
      content = content.slice(end + 5);
    }
  }
  const text = value => typeof value === 'string' && value.trim() ? value : null;
  return { title:text(document.title) ?? '', content, archived:document.archived === true, source:'workspace',
    ...(text(summary) ? {summary:summary.trim()} : {}),
    ...(text(document.category) ? {category:document.category.trim()} : {}),
    ...(text(document.replacesDefault) ? {replacesDefault:document.replacesDefault} : {}),
    ...fields };
}

/** The document fields Early's own digest covers, as its download or list returned them. */
export const earlyDocumentFields = document => ({title:document.title ?? null, category:document.category ?? null,
  archived:document.archived === true, content:document.content,
  ...['summary','replacesDefault','workflowType','onboarding','onboardingTaskId','source','sourceVersion']
    .filter(name => Object.hasOwn(document, name)).reduce((fields, name) => ({...fields, [name]:document[name]}), {})});

/** Which form Early keeps a document in, from the fields its list or download carries. */
export const earlyDocumentForm = documents => ({
  summaryField:documents.some(item => Object.hasOwn(item, 'summary')),
  replacesDefaultField:documents.some(item => Object.hasOwn(item, 'replacesDefault')),
  ...(documents.length ? {workflowFieldsField:documents.some(item => Object.hasOwn(item, 'workflowType')),
    sourceField:documents.some(item => Object.hasOwn(item, 'source'))} : {})
});
