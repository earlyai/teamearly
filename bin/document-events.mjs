// Approved workflow (playbook) and guidance changes as events Early keeps: who approved and made
// each change, when, why, and the digest of the document after it. Never the old or new text.
// Read from each hire's persona configuration revisions; Early keeps them append-only by key.
import { documentDigest, playbookDocument } from './employee-documents.mjs';
import { withPlaybookCategory } from './persona-config.mjs';
import { isoTime } from './record-metadata.mjs';
import { digest } from './store.mjs';

/** The kinds and actions an event has, as Early names them. */
export const EVENT_KINDS = ['playbook', 'guidance'];
export const EVENT_ACTIONS = ['add', 'edit', 'archive', 'restore', 'remove'];
/** A revision's action as an event's: removing a workflow archives it (it stays, archived). */
const PLAYBOOK_ACTIONS = { add: 'add', edit: 'edit', remove: 'archive', archive: 'archive', restore: 'restore' };
/** Guidance is added or edited; a change that leaves no guidance removes it. */
const GUIDANCE_ACTIONS = { add: 'add', edit: 'edit', remove: 'remove' };

/**
 * The event's action for a revision. Older versions named some changes otherwise ("replace",
 * "import-guidance"): one that changed a text into another is an edit.
 */
function actionOf(kind, entry) {
  if (kind === 'guidance' && typeof entry.after !== 'string') return 'remove';
  return (kind === 'playbook' ? PLAYBOOK_ACTIONS : GUIDANCE_ACTIONS)[entry.action] ??
    (entry.before == null ? 'add' : entry.after == null ? String(entry.action) : 'edit');
}

const RECORD_KEY = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/;

/** The key of the event that added a workflow saved with the hire (it has no revision of its own). */
export const initialPlaybookEventKey = (hireId, playbookId) =>
  digest(JSON.stringify(['early-teams-initial-playbook', hireId, playbookId]));

/**
 * The key of a revision's event: its own ID when Early can keep it as a key, else the SHA-256 of
 * ["early-teams-revision", hireId, the revision as saved]. Revisions are append-only, so it is stable.
 */
export const revisionEventKey = (hireId, entry) => typeof entry.id === 'string' && RECORD_KEY.test(entry.id) ? entry.id
  : digest(JSON.stringify(['early-teams-revision', hireId, entry]));

/** The document key an event belongs to, or null when it stays local (guidance for a workflow named "all"). */
function documentKeyOf(target) {
  if (target?.kind === 'playbook') return target.playbookId ?? null;
  if (target?.kind !== 'guidance') return null;
  if (target.scope === 'all') return 'all';
  return target.playbookId && target.playbookId !== 'all' ? target.playbookId : null;
}

/**
 * SHA-256 of the document after the change, exactly as its document digest (with the description and
 * the shared default it replaces, and a workflow's type and onboarding, as their own fields when Early
 * keeps them so, and its source with sourceField); null when there is none.
 * Guidance saved as empty text is still a document (an edit to ""); only no text at all removes it.
 */
function afterDigest(hire, kind, key, after, summaryField, replacesDefaultField, workflowFields, sourceField) {
  if (kind === 'guidance') {
    return typeof after === 'string' ? documentDigest({ title: null, category: null, archived: false, content: after }) : null;
  }
  return after && typeof after === 'object' && typeof after.content === 'string'
    ? documentDigest(playbookDocument(withPlaybookCategory(hire, key, after), summaryField, replacesDefaultField, workflowFields || sourceField,
      sourceField ? { roleId: hire.roleId, workflowId: key } : null)) : null;
}

const reasonOf = value => typeof value === 'string' && value.trim() ? value.trim() : null;

/**
 * Every approved workflow and guidance change of one hire, oldest first, in the shape Early keeps:
 * {event, employee, kind, key, action, changedAt, approvedBy, createdBy, reason, sha256}. A workflow
 * saved with the hire (its file, with no revision adding it) is an "add" event dated by its creation
 * time, never by an estimate. An unedited bundled personal-assistant workflow has no event; one edited
 * in place has that add, from its bundled version, and its edits. A version brought in from Early
 * (`broughtIn`) is Early's already: it has no event here, and neither has the workflow it added. Reads only.
 */
export function hireDocumentEvents(view, hire, summaryField = false, replacesDefaultField = false, workflowFields = false, sourceField = false) {
  const events = [];
  const revisions = view.state.revisions;
  for (const playbookId of view.ids) {
    const entries = revisions.filter(entry => entry.target?.kind === 'playbook' && entry.target.playbookId === playbookId);
    if (entries.some(entry => entry.before == null)) continue;
    // Brought in from Early, a shared assistant workflow's version replaces its bundled one: Early
    // already has that workflow, so it has no add event here, only the edits made here afterwards.
    if (entries.some(entry => entry.broughtIn)) continue;
    // Here the workflow has no adding revision, so it is a workflow file saved with the hire, or a
    // bundled personal-assistant workflow edited in place, added once from its first version. An
    // unedited bundled workflow is not in view.ids, so it has no event at all.
    let initial = entries[0]?.before ?? view.getPlaybook(playbookId);
    // Migration classifies an existing method; it must not rewrite its original add-event digest.
    if (initial?.legacyUntyped) {
      const {workflowType,provenance,legacyUntyped,...historical} = initial;
      initial = historical;
    }
    if (!initial) continue;
    const metadata = hire.initialPlaybookMetadata?.[playbookId];
    events.push({ event: initialPlaybookEventKey(hire.id, playbookId), employee: hire.id, kind: 'playbook', key: playbookId,
      action: 'add', changedAt: metadata?.dateSources?.createdAt ? null : isoTime(metadata?.createdAt),
      approvedBy: hire.approvedBy ?? null, createdBy: metadata?.createdBy ?? hire.recordMetadata?.createdBy ?? hire.approvedBy ?? null,
      reason: null, sha256: afterDigest(hire, 'playbook', playbookId, initial, summaryField, replacesDefaultField, workflowFields, sourceField) });
  }
  for (const entry of revisions) {
    const kind = entry.target?.kind;
    if (!EVENT_KINDS.includes(kind) || entry.broughtIn) continue;
    const key = documentKeyOf(entry.target);
    if (key === null) continue;
    events.push({ event: revisionEventKey(hire.id, entry), employee: hire.id, kind, key,
      action: actionOf(kind, entry),
      changedAt: isoTime(entry.savedAt), approvedBy: entry.approverId ?? null,
      createdBy: entry.recordMetadata?.updatedBy ?? entry.approverId ?? null,
      reason: reasonOf(entry.reason), sha256: afterDigest(hire, kind, key, entry.after, summaryField, replacesDefaultField, workflowFields, sourceField) });
  }
  return events;
}


/**
 * The event keys Early has: list_employee_document_event_keys's {keys}, or events or keys as an
 * array or list_employee_document_events's {events}.
 */
export function earlyEventKeys(list) {
  const items = Array.isArray(list) ? list : Array.isArray(list?.events) ? list.events : Array.isArray(list?.keys) ? list.keys : null;
  if (!items) throw new Error('Pass Early\'s keys exactly as list_employee_document_event_keys returned them');
  return new Set(items.map(item => typeof item === 'string' ? item : item?.event).filter(item => typeof item === 'string'));
}

/**
 * One employee's events as Early digests them: their count and the SHA-256 of their keys sorted
 * ascending (plain string order) and joined by "\n", with no trailing newline.
 */
export function eventKeysDigest(keys) {
  const sorted = [...keys].sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  return { count: sorted.length, sha256: digest(sorted.join('\n')) };
}

/** Early's digests by employee, from list_employee_document_event_digests exactly as returned. */
export function earlyEventDigests(result) {
  if (!Array.isArray(result?.employees)) {
    throw new Error('Pass Early\'s digests exactly as list_employee_document_event_digests returned them');
  }
  return new Map(result.employees.filter(item => typeof item?.employee === 'string')
    .map(({ employee, count, sha256 }) => [employee, { count, sha256 }]));
}

/** Whether Early has exactly these events of one employee; Early lists no employee it has none for. */
export function sameEvents(local, early) {
  if (!early) return local.count === 0;
  return early.count === local.count && early.sha256 === local.sha256;
}

/** Splits events, in order, into saves of at most `max`. */
export function eventBatches(events, max) {
  const batches = [];
  for (let start = 0; start < events.length; start += max) batches.push(events.slice(start, start + max));
  return batches;
}
