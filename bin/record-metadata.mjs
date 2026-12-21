import { isDeepStrictEqual } from 'node:util';

// Legacy records may have no reliable creation date or revision count. The
// first tracked edit starts its counter without inventing a creation date.
// `by` is the person or AI employee (workspace ID) the change is made by, as the command names
// them: the creator keeps createdBy, and each change records updatedBy, or none when no one is named.
export function nextRecordMetadata(previous, at = new Date().toISOString(), evidence = {}, by) {
  const author = typeof by === 'string' && by ? by : undefined;
  if (!previous) return {createdAt:at, updatedAt:at, revision:1, ...(author ? {createdBy:author, updatedBy:author} : {})};
  const {createdAt = evidence.createdAt ?? null, revision = evidence.revision ?? 0, dateSources, createdBy} = previous.recordMetadata ?? {};
  const count = Number.isSafeInteger(revision) && revision > 0 ? revision : 0;
  return {createdAt, updatedAt:at, revision:count + 1,
    ...(dateSources?.createdAt ? {dateSources:{createdAt:dateSources.createdAt}} : {}),
    ...(createdBy ? {createdBy} : {}), ...(author ? {updatedBy:author} : {})};
}

export function stampRecord(record, previous, at, evidence, by) {
  record.recordMetadata = nextRecordMetadata(previous, at, evidence, by);
  return record;
}

/** A record without its record metadata and the fields `ignore` names, for telling a change apart. */
const withoutBookkeeping = (record, ignore) => Object.fromEntries(Object.entries(record)
  .filter(([field]) => field !== 'recordMetadata' && !ignore.includes(field)));

/**
 * Stamps each record that changed. Fields in `ignore` (such as a link to the Early revision a
 * record last matched) are bookkeeping, not a change to the record: a difference only there keeps
 * its metadata as it is.
 */
export function stampChangedRecords(records, previous, identify, at, by, ignore = []) {
  const byId = new Map(previous.map(record=>[identify(record),record]));
  for (const record of records) {
    const prior = byId.get(identify(record));
    if (!prior) { stampRecord(record,prior,at,undefined,by); continue; }
    if (isDeepStrictEqual(record,prior)) continue;
    if (ignore.length && isDeepStrictEqual(withoutBookkeeping(record,ignore),withoutBookkeeping(prior,ignore))) continue;
    stampRecord(record,prior,at,undefined,by);
  }
}

/** A full ISO 8601 date and time with a zone, as Early accepts it (backend early-teams-time.ts). */
const ISO_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(?:Z|[+-](\d{2}):(\d{2}))$/;

/**
 * A time as canonical ISO 8601 UTC, or null unless it is a real date and time with a zone: never a
 * bare date, a time without a zone, or a day or hour Date would roll over (2026-02-30, T24:00).
 */
export function isoTime(value) {
  const match = typeof value === 'string' ? ISO_TIME.exec(value) : null;
  if (!match) return null;
  const [year, month, day, hour, minute, second = '0', offsetHours = '0', offsetMinutes = '0'] = match.slice(1);
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) return null;
  if (Number(hour) > 23 || Number(minute) > 59 || Number(second) > 59 || Number(offsetHours) > 23 || Number(offsetMinutes) > 59) return null;
  const time = new Date(value);
  return Number.isNaN(time.getTime()) ? null : time.toISOString();
}

/**
 * Who made a record and its latest change, and when, from its record metadata, as Early keeps them
 * apart from who uploaded it; each null when not recorded. createdAt is the record's creation time
 * in this workspace, null when it is an estimate (`dateSources.createdAt` is set, for example from
 * file times): Early is never sent an estimate. Not part of any digest.
 */
export const authorshipOf = metadata => ({
  createdAt:metadata?.dateSources?.createdAt ? null : isoTime(metadata?.createdAt),
  createdBy:metadata?.createdBy ?? null,updatedBy:metadata?.updatedBy ?? null,
  changedAt:isoTime(metadata?.updatedAt)});
