import {earlyWorkflowFields, workflowContent, workflowFieldContent, workflowSource, workflowSourceContent} from './workflow-types.mjs';
// AI employee documents as Early keeps them: each employee's role text, onboarding, playbooks and
// guidance, the latest version only. The plugin uploads their content itself with a single-use token
// from Early, so the content never passes through the conversation.
import { authorshipOf } from './record-metadata.mjs';
import { digest } from './store.mjs';
import { companyRefusal } from './task-sync.mjs';

/** The kinds, as Early names them. Role and onboarding have no key. */
export const DOCUMENT_KINDS = ['role', 'onboarding', 'playbook', 'guidance'];
/** Early's limits for one document's content and for one upload. */
export const DOCUMENT_CONTENT_MAX_LENGTH = 65536;
export const DOCUMENT_BATCH_MAX = 500;
export const DOCUMENT_BATCH_MAX_BYTES = 4 * 1024 * 1024;
/** The upload endpoint on the same API as the MCP server; never a URL from a tool result. */
export const UPLOAD_PATH = '/early-teams/employee-documents';
const UPLOAD_TIMEOUT_MS = 60_000;

const earlyText = value => typeof value === 'string' ? value.trim() : '';
const optional = value => earlyText(value) || null;

/** The shared Assistant default a workflow replaces, exactly as saved (no trimming); null when none. */
const replacedDefault = value => value === undefined || value === null || value === '' ? null : value;

/** A workflow type or onboarding task ID as Early keeps it: exact; null when absent or "". */
const exactOrNull = value => value === undefined || value === null || value === '' ? null : value;

/**
 * What Early compares for a document: SHA-256 of the JSON array [title or "", category or "", archived,
 * content], with the workflow description (trimmed) appended when there is one, and the shared default
 * it replaces appended after that when there is one (the description then goes as null when there is
 * none). A document with neither, or with only a description, keeps the digest it always had. A
 * workflow with a type, onboarding true or an onboarding task as their own fields appends all five:
 * [description, replacesDefault, workflowType, onboarding, onboardingTaskId], nulls included.
 * A document with a source (talent-pool, assistant, generated or company) then appends one element,
 * the array [source, sourceVersion]; one without keeps the digest it had.
 */
export const documentDigest = ({ title, category, archived, content, summary, replacesDefault, workflowType, onboarding, onboardingTaskId, source, sourceVersion }) => {
  const description = optional(summary);
  const replaced = replacedDefault(replacesDefault);
  const type = exactOrNull(workflowType);
  const task = exactOrNull(onboardingTaskId);
  const origin = exactOrNull(source);
  const tail = type !== null || onboarding === true || task !== null
    ? [description, replaced, type, onboarding === true, task]
    : [...(description === null && replaced === null ? [] : [description]), ...(replaced === null ? [] : [replaced])];
  return digest(JSON.stringify([title ?? '', category ?? '', archived, content, ...tail,
    ...(origin === null ? [] : [[origin, exactOrNull(sourceVersion)]])]));
};

/** The key a document's Early link is stored under on its hire. */
export const documentLinkKey = (kind, key) => kind + ':' + key;

/** The latest revision's approver for a target, else the hire's approver, else null. */
function approverOf(view, hire, matches) {
  return view.state.revisions.findLast(entry => matches(entry))?.approverId ?? hire.approvedBy ?? null;
}

/**
 * Who made a document and its latest version, and when, as Early keeps them outside the digest.
 * `created` is the record metadata of its creation (the hire's for role text and onboarding).
 * The creator is the approver of the revision that added it, else whoever hired the employee; the
 * latest change is the latest revision of that document, else its creation. An estimated creation
 * time is never sent.
 */
function documentAuthorship(view, hire, matches, created, approvedBy) {
  const revisions = view.state.revisions.filter(entry => matches(entry));
  const createdAt = authorshipOf(created).createdAt;
  const adding = revisions[0]?.before == null ? revisions[0] : undefined;
  return { createdAt,
    createdBy: adding?.approverId ?? hire.recordMetadata?.createdBy ?? hire.approvedBy ?? null,
    updatedBy: approvedBy,
    changedAt: authorshipOf({ updatedAt: revisions.at(-1)?.savedAt }).changedAt ?? createdAt };
}

/**
 * A workflow's text with its description in a leading comment, as an Early without the summary
 * field keeps it (and as earlier versions sent it to every Early).
 */
export function legacyPlaybookContent(playbook) {
  if (!playbook.summary) return workflowContent(playbook);
  // The Early document API stores exact Markdown. Encode the description in a
  // comment so that it travels with the instructions and participates in the digest.
  return workflowContent({...playbook,content:'<!-- early-teams-workflow-summary: ' + JSON.stringify(playbook.summary).replaceAll('-', '\\u002d') + ' -->\n' + playbook.content});
}

/**
 * Whether Early keeps a workflow's description as its own field: its list_employee_documents
 * entries carry `summary` (null or not). An Early with no documents yet, or an older one, does not
 * say so, and gets the description in the text, as before.
 */
export const earlyKeepsSummaries = earlyDocuments => Array.isArray(earlyDocuments) &&
  earlyDocuments.some(item => item && typeof item === 'object' && Object.hasOwn(item, 'summary'));

/**
 * Whether Early keeps the shared Assistant default a workflow replaces: its list_employee_documents
 * entries carry `replacesDefault` (null or not). An Early without it drops the field and digests
 * without it, so the plugin sends it only to an Early that shows it.
 */
export const earlyKeepsReplacedDefaults = earlyDocuments => Array.isArray(earlyDocuments) &&
  earlyDocuments.some(item => item && typeof item === 'object' && Object.hasOwn(item, 'replacesDefault'));

/**
 * Whether Early keeps a workflow's type, onboarding flag and onboarding task as their own fields: its
 * list_employee_documents entries carry `workflowType` (null or not). An Early without them drops
 * them, so the plugin sends them only to an Early that shows them; the header stays in the text otherwise.
 */
export const earlyKeepsWorkflowFields = earlyDocuments => Array.isArray(earlyDocuments) &&
  earlyDocuments.some(item => item && typeof item === 'object' && Object.hasOwn(item, 'workflowType'));

/**
 * Whether Early keeps where a workflow came from (`source` and `sourceVersion`): its
 * list_employee_documents entries carry `source` (null or not). An Early without them drops them,
 * so the plugin sends them only to an Early that shows them; provenance stays in the text otherwise.
 */
export const earlyKeepsWorkflowSource = earlyDocuments => Array.isArray(earlyDocuments) &&
  earlyDocuments.some(item => item && typeof item === 'object' && Object.hasOwn(item, 'source'));

/**
 * A workflow version's digested fields as Early keeps them: title and category trimmed (null when
 * blank). With `summaryField`, its description goes as its own field (trimmed; null when none);
 * without it, in a leading comment in the text, exactly as before that field. With
 * `replacesDefaultField`, the shared Assistant default it replaces goes too (null when none); an
 * Early without that field never gets it. With `workflowFields` (an Early that keeps them, and so
 * the description and replaced default too), its type, onboarding flag and onboarding task go as
 * their own fields, and the text keeps a header only for its provenance or legacyUntyped. With
 * `sourceContext` ({roleId, workflowId}: an Early that also keeps where a workflow came from), its
 * source and sourceVersion go too, and the header keeps only the provenance they and the context do
 * not say; `talentPoolSource` names a Talent pool workflow's source ("catalog" before the rename).
 */
export const playbookDocument = (playbook, summaryField = false, replacesDefaultField = false, workflowFields = false, sourceContext = null,
  talentPoolSource = 'talent-pool') => {
  const fields = { title: optional(playbook.title), category: optional(playbook.category), archived: playbook.archived === true };
  if (sourceContext) {
    return { ...fields, content: workflowSourceContent(playbook, sourceContext), summary: optional(playbook.summary),
      replacesDefault: replacedDefault(playbook.replacesDefault), ...earlyWorkflowFields(playbook), ...workflowSource(playbook, talentPoolSource) };
  }
  if (workflowFields) {
    return { ...fields, content: workflowFieldContent(playbook), summary: optional(playbook.summary),
      replacesDefault: replacedDefault(playbook.replacesDefault), ...earlyWorkflowFields(playbook) };
  }
  const replaced = replacesDefaultField ? { replacesDefault: replacedDefault(playbook.replacesDefault) } : {};
  return summaryField ? { ...fields, content: workflowContent(playbook), summary: optional(playbook.summary), ...replaced }
    : { ...fields, content: legacyPlaybookContent(playbook), ...replaced };
};

/**
 * The digests a workflow may have had in Early before the field form, newest form first: with
 * `sourceContext`, a Talent pool workflow's source named "catalog" (before the rename), and the
 * field form without its source; then the full header with its description as a
 * field (with and without the default it replaces), then with its description in the text; any equal
 * to the current form's digest is left out. An untyped workflow with a description still has item
 * 13's description-in-text digest; one with neither type, onboarding, provenance nor description has none.
 */
export function legacyWorkflowDigests(playbook, sourceContext = null) {
  const moved = documentDigest(playbookDocument(playbook, true, true, true, sourceContext));
  return [...new Set([...(sourceContext ? [playbookDocument(playbook, true, true, true, sourceContext, 'catalog'),
    playbookDocument(playbook, true, true, true)] : []),
    playbookDocument(playbook, true, true), playbookDocument(playbook, true, false),
    playbookDocument(playbook, false)].map(documentDigest))].filter(sha256 => sha256 !== moved);
}

/**
 * A workflow's digest with its description in the text, as an Early without the summary field kept
 * it (and so without the default it replaces); null when the workflow has no description.
 */
export function legacyPlaybookDigest(playbook) {
  return playbook.summary ? documentDigest(playbookDocument(playbook, false)) : null;
}

/**
 * Every document of one hire as Early keeps it, with its content: the role text, onboarding, each
 * workspace playbook (archived ones too), each bundled personal-assistant playbook a paired hire
 * inherits, and guidance for all work or for one playbook. A bundled playbook goes exactly as
 * getPlaybook returns it, keyed by its bundled ID; one this workspace replaced (a playbook file or
 * revision with that ID) goes as that workspace playbook instead. Reads only.
 */
export function hireDocuments(view, hire, onboarding, summaryField = false, replacesDefaultField = false, workflowFields = false, sourceField = false) {
  const documents = [];
  const add = (kind, key, content, matches, created, playbook = {}, legacySha256 = null, legacyWorkflow = []) => {
    if (typeof content !== 'string') return;
    const approvedBy = kind === 'onboarding' ? hire.approvedBy ?? null : approverOf(view, hire, matches);
    documents.push({ employee: hire.id, kind, key, title: playbook.title ?? null, category: playbook.category ?? null,
      archived: playbook.archived ?? false, content, ...(summaryField ? { summary: playbook.summary ?? null } : {}),
      ...(replacesDefaultField || workflowFields ? { replacesDefault: playbook.replacesDefault ?? null } : {}),
      ...(workflowFields ? { workflowType: playbook.workflowType ?? null, onboarding: playbook.onboarding ?? false,
        onboardingTaskId: playbook.onboardingTaskId ?? null } : {}),
      ...(sourceField ? { source: playbook.source ?? null, sourceVersion: playbook.sourceVersion ?? null } : {}), approvedBy,
      ...documentAuthorship(view, hire, matches, created, approvedBy), ...(legacySha256 ? { legacySha256 } : {}),
      ...(legacyWorkflow.length ? { legacyWorkflow } : {}) });
  };
  add('role', '', view.profile.role, entry =>
    entry.target.kind === 'profile' && entry.before?.role !== entry.after?.role, view.recordMetadata({ kind: 'profile' }));
  // Onboarding is written once, when the employee is hired.
  add('onboarding', '', onboarding, () => false, hire.recordMetadata);
  // Bundled playbooks are product content with no revision adding them: they have no creation time
  // (never estimated), and the hire's creator and approver stand for who brought them in.
  const bundled = new Set(view.inherited.map(book => book.id));
  const playbookIds = [...view.ids, ...bundled];
  for (const playbookId of playbookIds) {
    const playbook = view.getPlaybook(playbookId);
    if (!playbook) continue;
    const sourceContext = sourceField ? { roleId: hire.roleId, workflowId: playbookId } : null;
    const { content, ...fields } = playbookDocument(playbook, summaryField, replacesDefaultField, workflowFields || sourceField, sourceContext);
    add('playbook', playbookId, content, entry =>
      entry.target.kind === 'playbook' && entry.target.playbookId === playbookId,
    bundled.has(playbookId) ? undefined : view.recordMetadata({ kind: 'playbook', playbookId }), fields,
    summaryField || workflowFields || sourceField ? legacyPlaybookDigest(playbook) : null,
    workflowFields || sourceField ? legacyWorkflowDigests(playbook, sourceContext) : []);
  }
  add('guidance', 'all', view.guidance(), entry =>
    entry.target.kind === 'guidance' && entry.target.scope === 'all', view.recordMetadata({ kind: 'guidance', scope: 'all' }));
  for (const playbookId of playbookIds) {
    // A playbook named "all" would share the key of guidance for all work; that one stays local.
    if (playbookId === 'all') continue;
    add('guidance', playbookId, view.guidance(playbookId), entry =>
      entry.target.kind === 'guidance' && entry.target.playbookId === playbookId,
    view.recordMetadata({ kind: 'guidance', scope: 'playbook', playbookId }));
  }
  return documents;
}

/** The bookkeeping fields Early keeps beside a record, outside its digest. */
export const AUTHORSHIP_FIELDS = ['createdAt', 'createdBy', 'updatedBy', 'changedAt'];

/** A record's creation time and authors as an upload sends them, outside the digest; one not recorded is left out. */
export const recordedAuthorship = record => Object.fromEntries(AUTHORSHIP_FIELDS
  .filter(field => record[field] != null).map(field => [field, record[field]]));

/**
 * A document as Early's upload takes it: only a playbook carries title, category, archived and, for an
 * Early that keeps them, its description, the shared default it replaces, its type, onboarding
 * flag and onboarding task, and its source and sourceVersion.
 */
export function uploadRecord(document, baseRevision) {
  const { employee, kind, key, title, category, archived, content, summary, replacesDefault, approvedBy } = document;
  const own = name => Object.hasOwn(document, name) ? { [name]: document[name] } : {};
  return { employee, kind, key, ...(kind === 'playbook' ? { title, category, ...(Object.hasOwn(document, 'summary') ? { summary } : {}),
    ...(Object.hasOwn(document, 'replacesDefault') ? { replacesDefault } : {}),
    ...own('workflowType'), ...own('onboarding'), ...own('onboardingTaskId'), ...own('source'), ...own('sourceVersion'), archived } : {}), content,
    ...(approvedBy ? { approvedBy } : {}), ...recordedAuthorship(document), baseRevision };
}

const jsonBytes = value => Buffer.byteLength(JSON.stringify(value), 'utf8');

/**
 * Splits upload records, in order, into what fits in one upload (at most DOCUMENT_BATCH_MAX and
 * DOCUMENT_BATCH_MAX_BYTES of JSON) and what must wait for another token. A record over the content
 * limit is never sent; Early would refuse it.
 */
export function packBatch(records) {
  const batch = [];
  const remaining = [];
  const tooLong = [];
  let bytes = 2; // []
  for (const record of records) {
    if (record.content.length > DOCUMENT_CONTENT_MAX_LENGTH) { tooLong.push(record); continue; }
    const size = jsonBytes(record) + (batch.length ? 1 : 0);
    if (remaining.length || batch.length >= DOCUMENT_BATCH_MAX || bytes + size > DOCUMENT_BATCH_MAX_BYTES) {
      remaining.push(record);
      continue;
    }
    batch.push(record);
    bytes += size;
  }
  return { batch, remaining, tooLong };
}

/** The upload URL on the same host as the plugin's Early MCP server. */
export function uploadUrl(mcpUrl) {
  const url = new URL(mcpUrl);
  return url.origin + UPLOAD_PATH;
}

/**
 * Sends one upload with the single-use token and returns Early's per-document results. The token is
 * never included in an error.
 */
export async function postDocuments(url, token, documents, fetchImpl = globalThis.fetch) {
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: { authorization: 'Bearer ' + token, 'content-type': 'application/json' },
      body: JSON.stringify({ documents }),
      signal: AbortSignal.timeout(UPLOAD_TIMEOUT_MS)
    });
  } catch (error) {
    throw new Error('Early could not be reached to save the documents (' + (error.name === 'TimeoutError' ? 'timed out' : error.message) + ')');
  }
  let body;
  try { body = await response.json(); } catch { body = null; }
  const message = typeof body?.message === 'string' ? body.message : Array.isArray(body?.message) ? body.message.join('; ') : null;
  if (!response.ok) {
    const refused = companyRefusal(response.status, body);
    if (refused) throw Object.assign(new Error(refused.message), { code: refused.code });
    throw new Error('Early did not save the documents (' + response.status + (message ? ': ' + message : '') + ')');
  }
  if (!Array.isArray(body?.results) || body.results.length !== documents.length) {
    throw new Error('Early returned an unexpected upload result');
  }
  return body.results;
}
