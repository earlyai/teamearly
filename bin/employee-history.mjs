// Every approved change to an AI employee (its profile, workflows, guidance and schedules) with the text
// it left, as Early keeps them: append-only, and refused when the same change comes again with another
// text. So each one is built only from what was saved, always in the same way.
import { revisionEventKey } from './document-events.mjs';
import { documentLinkKey } from './employee-documents.mjs';
import { isoTime } from './record-metadata.mjs';
import { digest } from './store.mjs';

/** The digest Early gives removed guidance: unlike guidance that is there and empty. */
export const REMOVED_GUIDANCE_DIGEST = digest(JSON.stringify(['', '', false, '', { removed: true }]));

/** A saved text as Early keeps it, without the picture; undefined when the change left none. */
function textOf(kind, value) {
  if (value === null || value === undefined) return undefined;
  if (kind !== 'profile') return JSON.stringify(value);
  const { avatar: _picture, ...profile } = value;
  return JSON.stringify(profile);
}

const itemKey = target => target.kind === 'profile' ? null : target.kind === 'guidance' && target.scope === 'all' ? 'all' : target.playbookId;

/** SHA-256 of a change as Early works it out: its fields in this order, absent ones null. */
export const changeDigest = change => digest(JSON.stringify(['employee', 'kind', 'key', 'action', 'changedAt', 'approvedBy', 'createdBy', 'reason',
  'previousChange', 'beforeChange', 'after'].map(field => change[field] ?? null)));

/**
 * One AI employee's changes, oldest first. A text that was there before the first change of an item, or
 * that changed without one, comes just before that change as an `earlier-text`: nobody recorded who wrote it
 * or when. A version brought in from Early (`broughtIn`) is Early's already and is left out.
 */
export function hireChanges(view, hire) {
  const changes = [], last = new Map(), keys = new Map();
  const given = fields => Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== null && value !== undefined));
  for (const entry of view.state.revisions) {
    if (entry.broughtIn) continue;
    const { target } = entry, kind = target.kind, change = revisionEventKey(hire.id, entry);
    const item = { employee: hire.id, kind, ...given({ key: itemKey(target) }) };
    const id = JSON.stringify(target), before = textOf(kind, entry.before), after = textOf(kind, entry.after);
    if (before !== undefined && before !== last.get(id)) {
      changes.push({ change: change + '-before', ...item, action: 'earlier-text', beforeChange: change, after: before });
    }
    changes.push({ change, ...item, action: entry.action, ...given({ changedAt: isoTime(entry.savedAt), approvedBy: entry.approverId,
      createdBy: entry.recordMetadata?.updatedBy ?? entry.approverId, reason: entry.reason, previousChange: keys.get(entry.previousRevision), after }) });
    last.set(id, after);
    keys.set(entry.id, change);
  }
  return changes;
}

/**
 * One AI employee's saved changes from Early's history, oldest first, as this folder keeps them. They are
 * whole again but for replaced pictures; Early never had those.
 */
export function savedChanges(changes) {
  const earlier = new Map(changes.filter(change => change.beforeChange).map(change => [change.beforeChange, change.after]));
  const time = change => Date.parse(change.changedAt ?? '') || 0;
  // By time, and each after the change it follows: several can be saved in the same instant.
  const own = changes.filter(change => !change.beforeChange).sort((a, b) => time(a) - time(b));
  const byId = new Map(own.map(change => [change.change, change])), placed = new Set(), ordered = [];
  for (const change of own) {
    const chain = [];
    for (let at = change; at && !placed.has(at.change); at = byId.get(at.previousChange)) { placed.add(at.change); chain.push(at); }
    ordered.push(...chain.reverse());
  }
  const last = new Map();
  return ordered.map(change => {
    const { kind, key } = change, item = JSON.stringify([kind, key]);
    const value = text => text === null || text === undefined ? null : kind === 'profile' ? { ...JSON.parse(text), avatar: null } : JSON.parse(text);
    const target = kind === 'profile' ? { kind } : kind === 'guidance' ? (key === 'all' ? { kind, scope: 'all' } : { kind, scope: 'playbook', playbookId: key }) : { kind, playbookId: key };
    const before = earlier.has(change.change) ? value(earlier.get(change.change)) : last.get(item) ?? null, after = value(change.after);
    last.set(item, after);
    return { id: change.change, target, action: change.action, previousRevision: change.previousChange ?? null, before, after, approverId: change.approvedBy ?? null,
      reason: change.reason ?? null, savedAt: change.changedAt, ...(change.createdBy && change.createdBy !== change.approvedBy ? { recordMetadata: { updatedBy: change.createdBy } } : {}) };
  });
}

/** Guidance this folder removed, with who removed it and when, and the version it last had in common with Early. */
export function removedGuidance(view, hire) {
  const latest = new Map(view.state.revisions.filter(entry => entry.target.kind === 'guidance').map(entry => [itemKey(entry.target), entry]));
  return [...latest].filter(([, entry]) => typeof entry.after !== 'string' && !entry.broughtIn).map(([key, entry]) => ({
    employee: hire.id, key, approvedBy: entry.approverId ?? null, updatedBy: entry.approverId ?? null, changedAt: isoTime(entry.savedAt),
    early: hire.earlyDocuments?.[documentLinkKey('guidance', key)]
  }));
}
