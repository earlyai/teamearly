// One-time backfill of task outcome summaries from approved deliverables (preview-outcome-backfill,
// backfill-outcome-summaries). Early's Activity and Outcomes read each task's approved outcome
// summary, and tasks finished before summaries existed have none. For each completed task with an
// approved deliverable and no summary, it copies what the records already hold, inventing nothing:
// the TL;DR is the title of the most recently approved deliverable, the summary a fixed backfill line,
// the deliverables' titles and the approvers' approved-use notes, the URLs and files those revisions
// name. It keeps the original attribution: the approver and approval time of that approval, and the AI
// employee whose step produced it as the drafter.
import { outcomeSummaryFields, OUTCOME_FILES_MAX, OUTCOME_SUMMARY_MAX_LENGTH, OUTCOME_TLDR_MAX_LENGTH,
  OUTCOME_URLS_MAX } from './outcome-summary.mjs';
import { isWorkingOutput } from './output-kind.mjs';
import { withListing, withQuietChange } from './outcome-visibility.mjs';

export const BACKFILL_LINE = 'Backfilled from the approved outcome of';

const oneLine = value => String(value).replace(/\s+/g, ' ').trim();

/**
 * The backfilled outcome of one task, or {skip: reason}. findOutput(outputId) returns the output's
 * {record, dir} or null; isHuman and isHire tell recorded people and AI employees (retired too) apart;
 * listing(outputId) returns how Early's web Outcomes lists that output ({group, visible}) or null.
 * A task whose outcome points at a deliverable here also gets that listing when it has none or an
 * outdated one ({listingOnly: true, listing} when that is all it needs).
 */
export function backfillOutcome(task, { findOutput, isHuman, isHire, listing: listingOf = () => null }) {
  const listedId = listedOutputId(task, findOutput);
  const listing = listedId ? listingOf(listedId) : null;
  const listingOnly = listing && task.outcome && withListing(task.outcome, listing) !== task.outcome ? { listingOnly: true, listing } : null;
  const plan = backfillSummary(task, { findOutput, isHuman, isHire });
  if (plan.skip) return listingOnly ?? plan;
  return listing ? { ...plan, listing } : plan;
}

/**
 * The deliverable a task's outcome is listed by: the one its outcome points at, or, for a task saved
 * before outcomes pointed at one, its most recently approved deliverable here.
 */
function listedOutputId(task, findOutput) {
  if (task.outcome?.outputId) return task.outcome.outputId;
  let latest = null;
  for (const approval of task.approvals ?? []) {
    if (approval.decision !== 'approved' || Number.isNaN(Date.parse(approval.decidedAt))) continue;
    const entry = findOutput(approval.outputId);
    if (!entry || isWorkingOutput(entry.record, entry.dir[2])) continue;
    if (!latest || Date.parse(approval.decidedAt) >= Date.parse(latest.decidedAt)) latest = approval;
  }
  return latest?.outputId ?? null;
}

function backfillSummary(task, { findOutput, isHuman, isHire }) {
  if (task.status !== 'completed') return { skip: 'not completed' };
  const summarized = task.outcome?.tldr !== undefined || task.outcome?.approvedAt !== undefined;
  // A summary this backfill wrote before outcomes had a category gets only its category; any other
  // summary, and any category already set, stays as it is.
  const categoryOnly = summarized && !task.outcome.categoryKey && String(task.outcome.summary ?? '').startsWith(BACKFILL_LINE + ' ');
  if (summarized && !categoryOnly) return { skip: 'already has an outcome summary' };
  // The latest approved revision of each deliverable this task approved.
  const latest = new Map();
  for (const approval of task.approvals ?? []) {
    if (approval.decision !== 'approved') continue;
    const entry = findOutput(approval.outputId);
    if (!entry || isWorkingOutput(entry.record, entry.dir[2])) continue;
    const index = entry.record.revisions.findIndex(revision => revision.id === approval.revisionId);
    if (index < 0) continue;
    const known = latest.get(approval.outputId);
    if (!known || index > known.index) latest.set(approval.outputId, { approval, index, record: entry.record, entry,
      revision: entry.record.revisions[index] });
  }
  if (latest.size === 0) return { skip: 'no approved deliverable' };
  // Every approval needs a real time: they are ordered by it, and the latest one is the attribution.
  if ([...latest.values()].some(item => typeof item.approval.decidedAt !== 'string' || Number.isNaN(Date.parse(item.approval.decidedAt)))) {
    return { skip: 'the approval has no time' };
  }
  const items = [...latest.values()].sort((a, b) => Date.parse(a.approval.decidedAt) - Date.parse(b.approval.decidedAt));
  const last = items.at(-1);
  // The outcome's category: the most recently approved deliverable's, as its TL;DR and attribution are.
  const categoryKey = last.record.categoryKey ?? last.entry.dir[2];
  if (categoryOnly) return { categoryOnly: true, categoryKey };
  const approvedBy = last.approval.approverId;
  const approvedAt = last.approval.decidedAt;
  if (!isHuman(approvedBy)) return { skip: 'the approver is not a recorded person' };
  const step = task.steps.find(candidate => candidate.id === last.revision.producedBy?.stepId);
  const draftedBy = step?.contributorId;
  if (!draftedBy || !isHire(draftedBy)) return { skip: 'no AI employee produced the approved deliverable' };

  const tldr = oneLine(last.record.title);
  if (tldr.length > OUTCOME_TLDR_MAX_LENGTH) return { skip: 'the deliverable title is too long for a TL;DR' };
  const deliverables = items.map(item => '- ' + oneLine(item.record.title) + ' (' + item.revision.id + ')');
  const uses = [...new Set(items.map(item => item.approval.approvedUse).filter(use => typeof use === 'string' && use.trim())
    .map(use => '- ' + oneLine(use)))];
  const summary = [BACKFILL_LINE + ' ' + approvedAt.slice(0, 10) + '.', '', '**Deliverables**', ...deliverables,
    ...(uses.length ? ['', '**Approved use**', ...uses] : [])].join('\n');
  if (summary.length > OUTCOME_SUMMARY_MAX_LENGTH) return { skip: 'the copied text is longer than a summary may be' };

  const urls = [];
  const files = [];
  for (const item of items) {
    if (item.revision.link && !urls.some(url => url.url === item.revision.link)) {
      urls.push({ label: oneLine(item.record.title).slice(0, 200), url: item.revision.link });
    }
    for (const file of item.revision.files ?? []) if (!files.some(known => known.name === file.name)) files.push({ name: file.name });
  }
  if (urls.length > OUTCOME_URLS_MAX) return { skip: 'more than ' + OUTCOME_URLS_MAX + ' outcome URLs' };
  if (files.length > OUTCOME_FILES_MAX) return { skip: 'more than ' + OUTCOME_FILES_MAX + ' outcome files' };

  let fields;
  try { fields = outcomeSummaryFields({ tldr, summary, urls, files }); } catch (error) { return { skip: error.message }; }
  const { urls: outcomeUrls, ...saved } = fields;
  const pointer = task.outcome?.outputId ? { outputId: task.outcome.outputId, revisionId: task.outcome.revisionId } : {};
  return { outcome: { ...pointer, ...saved, categoryKey, draftedBy, approvedBy, approvedAt }, outcomeUrls,
    outputs: items.map(item => ({ outputId: item.record.id, revisionId: item.revision.id })) };
}

/**
 * The task with its backfilled outcome. Its record keeps its last-changed time and author, so
 * Early's Activity keeps the task where its work happened: only the revision count moves on.
 */
export function withBackfilledOutcome(task, plan) {
  // A listing-only plan keeps the outcome as it is; the listing is added below like every plan's.
  const changes = plan.listingOnly ? { outcome: task.outcome }
    : plan.categoryOnly ? { outcome: { ...task.outcome, categoryKey: plan.categoryKey } }
      : { outcome: plan.outcome, outcomeUrls: plan.outcomeUrls };
  return withQuietChange(task, { ...changes, outcome: withListing(changes.outcome, plan.listing) });
}
