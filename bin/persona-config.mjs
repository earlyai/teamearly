import {readWorkflowContent} from './workflow-types.mjs';
import { onlyLoaded } from './memory.mjs';
import { assistantSettings } from './assistant-setup.mjs';
import { nextRecordMetadata } from './record-metadata.mjs';
import { assistantProfile, assistantPlaybook, assistantPlaybooks, unknownWorkflowMessage } from './personal-assistant.mjs';
import { digest, json, key, parseRecord } from './store.mjs';
import { DOCUMENT_CONTENT_MAX_LENGTH, DOCUMENT_TITLE_MAX_LENGTH, WORKFLOW_SUMMARY_MAX_LENGTH, EMPLOYEE_NAME_MAX_LENGTH, EMPLOYEE_TITLE_MAX_LENGTH,
  EMPLOYEE_RESPONSIBILITIES_MAX_LENGTH, lineProblem, refuse, textProblem, topicLineProblem } from './early-limits.mjs';

const earlyLimit = problem => refuse(problem, message => new PersonaConfigError('early-limit', message));
const contentTooLong = (content, what) => content.length > DOCUMENT_CONTENT_MAX_LENGTH &&
  what + ' is longer than ' + DOCUMENT_CONTENT_MAX_LENGTH.toLocaleString('en-US') + ' characters';

/** Refuses a workflow Early would not accept: its title and description (when set here) and its text. */
function checkPlaybookLimits(playbook, titleChanged, summaryChanged = titleChanged) {
  if (titleChanged) earlyLimit(lineProblem(playbook.title, 'The workflow title', DOCUMENT_TITLE_MAX_LENGTH));
  if (summaryChanged) earlyLimit(topicLineProblem(playbook.summary ?? '', 'The workflow description', WORKFLOW_SUMMARY_MAX_LENGTH, true));
  earlyLimit(contentTooLong(playbook.content, 'The workflow'));
  return playbook;
}

export class PersonaConfigError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function check(condition, code, message) {
  if (!condition) throw new PersonaConfigError(code, message);
}

function fields(value, allowed) {
  check(value && typeof value === 'object' && !Array.isArray(value) &&
    Object.keys(value).every(name => allowed.includes(name)), 'invalid-input', 'Unexpected or invalid configuration fields');
}

function identifier(value, label) {
  try { return key(value, label); }
  catch (error) { throw new PersonaConfigError('invalid-id', error.message); }
}

function requiredText(value, label) {
  check(typeof value === 'string' && value.trim(), 'invalid-input', label + ' is required');
  return value;
}

// AI employee names are unique across the company: compared trimmed, with whitespace collapsed
// and case ignored. Only active AI employees (org.hires, with effective names) take a name, so a
// human's own name never clashes and a retired employee's name is free.
export function aiNameKey(name) {
  return String(name).trim().replace(/\s+/g, ' ').toLowerCase();
}

/** The message refusing a name another active AI employee holds, or null when the name is free. */
export function aiNameClash(org, name, exceptHireId) {
  const wanted = aiNameKey(name);
  const other = org.hires.find(hire => hire.id !== exceptHireId && aiNameKey(hire.name) === wanted);
  if (!other) return null;
  const team = org.teams?.find(item => item.id === other.teamId);
  return other.name + ' is already the name of an AI employee' + (team ? ' on the ' + team.name + ' team' : '') +
    '. AI employee names must be unique across the company; choose another name.';
}

export function workflowSummary(value) {
  const summary = requiredText(value, 'Business workflow description').trim();
  check(!/[\r\n\u2028\u2029\u0085]/.test(summary), 'invalid-input', 'Keep the description to one line');
  return summary;
}

const avatarFormats = {
  'image/png': bytes => bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')),
  'image/jpeg': bytes => bytes.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex')),
  'image/webp': bytes => bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
};

function avatar(value) {
  if (value === null) return null;
  fields(value, ['mediaType', 'base64']);
  const { mediaType, base64 } = value;
  check(Object.hasOwn(avatarFormats, mediaType) && typeof base64 === 'string' &&
    base64.length <= 350000 && /^[A-Za-z0-9+/]+={0,2}$/.test(base64),
  'invalid-avatar', 'Supply a base64 PNG, JPEG or WebP image up to 256 KiB');
  const bytes = Buffer.from(base64, 'base64');
  check(bytes.length <= 256 * 1024 && bytes.toString('base64') === base64 && avatarFormats[mediaType](bytes),
    'invalid-avatar', 'Avatar bytes do not match the declared image format or size limit');
  return { mediaType, base64 };
}

export function avatarUrl(value) {
  if (!value) return undefined;
  const { mediaType, base64 } = avatar(value);
  return 'data:' + mediaType + ';base64,' + base64;
}

function titleOf(content, id) {
  return content.match(/^#\s+([^\r\n]+)$/m)?.[1].trim() || id;
}

const configFile = (data, id) => [...data.peoplePath, id, 'persona-config.json'];
const sameTarget = (first, second) => json(first) === json(second);

// The file adapter publishes the revision and its audit entry together with one atomic rename.
export function personaRepository(data) {
  return {
    assistantSetup(humanId, id) {
      return data.root ? assistantSettings(data.root,humanId,id)?.read() ?? null : null;
    },
    initialRole(id) { return data.read([...data.peoplePath, id, 'role.md'], true); },
    initialPlaybookIds(id) { return data.markdownIds([...data.peoplePath, id, 'playbooks']); },
    initialPlaybook(id, playbookId) {
      return data.read([...data.peoplePath, id, 'playbooks', playbookId + '.md']);
    },
    initialGuidance(id, playbookId) {
      const scope = playbookId === undefined ? ['guidance.md'] : ['guidance', playbookId + '.md'];
      return data.read([...data.peoplePath, id, ...scope], true) ?? null;
    },
    load(id) {
      const raw = data.read(configFile(data, id), true);
      if (raw === undefined) return { version: 1, revisions: [] };
      const state = parseRecord(raw, configFile(data, id));
      check(state.version === 1 && Array.isArray(state.revisions), 'invalid-storage',
        'Unsupported persona configuration record: ' + configFile(data, id).join('/'));
      return state;
    },
    save(id, state) { data.write(configFile(data, id), json(state)); }
  };
}

/**
 * A workflow version with its category as the hire shows it: a human-linked hire's missing legacy
 * category is explicit (from the hire, else the bundled workflow), not inferred from names or file origin.
 */
export function withPlaybookCategory(hire, playbookId, value) {
  return hire.humanId ? {...value, category:value.category ??
    hire.initialPlaybookCategories?.[playbookId] ??
    assistantPlaybooks.find(book => book.id === playbookId.toLowerCase())?.category ?? null} : value;
}

/** A department head's own team method, and the bundled default it stands in for once a person is paired. */
export const TEAM_METHOD_ID = 'build-hire-train-team';
export const TEAM_DEFAULT_ID = 'assistant-team';

export function personaView(repository, hire, state = repository.load(hire.id)) {
  const legacyIds = repository.initialPlaybookIds(hire.id);
  const latest = target => state.revisions.findLast(record => sameTarget(record.target, target));
  const recordMetadata = target => {
    const fromHire = target.kind === 'profile' && hire.recordMetadata?.createdAt;
    const createdAtSource = hire.recordMetadata?.dateSources?.createdAt;
    const guidanceKey = target.scope === 'all' ? 'all' : 'playbook/'+target.playbookId;
    let metadata = target.kind === 'playbook' ? hire.initialPlaybookMetadata?.[target.playbookId] :
      target.kind === 'guidance' ? state.initialGuidanceMetadata?.[guidanceKey] :
      fromHire ? {...nextRecordMetadata(null,fromHire),...(createdAtSource ? {
        dateSources:{createdAt:createdAtSource,updatedAt:createdAtSource}
      } : {})} : undefined;
    for (const entry of state.revisions) {
      // A bookkeeping record (workflow-cleanup) leaves the record's version and latest change as they were.
      if (!sameTarget(entry.target,target) || entry.bookkeeping) continue;
      metadata = entry.recordMetadata ?? nextRecordMetadata(metadata || entry.before != null ? {
        recordMetadata:metadata
      } : null,entry.savedAt);
    }
    return metadata;
  };
  const profileChange = latest({ kind: 'profile' });
  const savedProfile = profileChange?.after ?? {
    name: hire.name, role: repository.initialRole(hire.id), responsibilities: hire.responsibilities, avatar: null
  };
  const profile = {...savedProfile,title:savedProfile.title ?? hire.roleTitle ?? null};
  const getPlaybook = id => {
    const change = latest({ kind: 'playbook', playbookId: id });
    const category = value => {
      const decoded = readWorkflowContent(value.content);
      return withPlaybookCategory(hire,id,{...value,...decoded,
        ...(value.workflowType || decoded.workflowType ? {} : hire.workflowTypes?.[id] ?? {})});
    };
    // Archiving an adopted company method exposes its original starter, when still available.
    // The archive revision stays in history; company-authored methods remain archived.
    const starterAvailable = hire.workflowTypes?.[id]?.workflowType === 'starter' ||
      (hire.humanId && !legacyIds.includes(id) && assistantPlaybooks.some(book=>book.id===id));
    if (change && !(change.after.archived && change.after.workflowType==='company' && starterAvailable))
      return category(change.after);
    const saved = legacyIds.includes(id);
    const bundled = hire.humanId && !legacyIds.some(mode => mode.toLowerCase() === id.toLowerCase())
      ? assistantPlaybooks.find(book => book.id === id) : undefined;
    const content = saved ? repository.initialPlaybook(hire.id, id) : bundled && assistantPlaybook(id);
    return content ? category({ title: bundled?.title ?? titleOf(content, id), content, archived: false,
      source: saved ? 'workspace' : 'personal-assistant',
      ...(!saved ? {workflowType:'starter',provenance:{kind:'assistant',roleId:'personal-assistant',workflowId:id,version:assistantProfile.version}} : {}),
      ...(saved ? (hire.initialPlaybookSummaries?.[id] ? {summary:hire.initialPlaybookSummaries[id]} : {})
        : {summary:bundled.summary}) }) : null;
  };
  const ids = [...new Set([...legacyIds, ...state.revisions.filter(item => item.target.kind === 'playbook').map(item => item.target.playbookId)])];
  // An assistant workflow this plugin can't read yet (teamearly before the Talent pool comes from Early) isn't listed.
  const inherited = hire.humanId ? assistantPlaybooks.filter(book => !ids.some(id => id.toLowerCase() === book.id) &&
    assistantPlaybook(book.id) !== undefined) : [];
  const guidance = playbookId => {
    const target = playbookId === undefined ? { kind: 'guidance', scope: 'all' } : { kind: 'guidance', scope: 'playbook', playbookId };
    const change = latest(target);
    if (change) return change.after;
    return repository.initialGuidance(hire.id, playbookId);
  };
  // A schedule is a dashboard label for a recurring job run outside TeamEarly; it does not run anything.
  const schedule = playbookId => latest({ kind: 'schedule', playbookId })?.after ?? null;
  // The persona's own workflows are listed by title, numbers compared as numbers ("2." before "10."),
  // so an owner can set the order by numbering titles; without numbers the list is alphabetical. The
  // ID breaks ties, and bundled assistant workflows keep their order.
  const byTitle = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });
    const bundledOrder = id => assistantPlaybooks.findIndex(book => book.id === id.toLowerCase());
  const activeIds = [...ids.filter(id => {
    const book = getPlaybook(id);
    return book && !book.archived;
  }), ...inherited.map(book => book.id)].sort((a, b) =>
    ((bundledOrder(a) >= 0 && bundledOrder(b) >= 0) ? bundledOrder(a) - bundledOrder(b) :
      (bundledOrder(a) >= 0) - (bundledOrder(b) >= 0)) ||
    byTitle.compare(getPlaybook(a).title, getPlaybook(b).title) || (a < b ? -1 : a > b ? 1 : 0));
  const replacedDefaults = new Set(activeIds.map(id => getPlaybook(id).replacesDefault).filter(Boolean));
  // A head hired as AI already has its team method; once a person is paired, the bundled
  // "Build and lead my team" would repeat it. That method records `replacesDefault` once a person
  // approves it (pendingWorkflowRecords). Until then, hide the untouched default here as well.
  const impliedReplacement = activeIds.includes(TEAM_METHOD_ID) && inherited.some(book => book.id === TEAM_DEFAULT_ID) &&
    !replacedDefaults.has(TEAM_DEFAULT_ID) && !guidance(TEAM_DEFAULT_ID)?.trim() && !schedule(TEAM_DEFAULT_ID)
    ? {playbookId:TEAM_METHOD_ID, replacesDefault:TEAM_DEFAULT_ID} : null;
  if (impliedReplacement) replacedDefaults.add(TEAM_DEFAULT_ID);
  const defaultId = activeIds.find(id => id.toLowerCase() === 'default');
  const defaultBook = defaultId && getPlaybook(defaultId);
  let roleOnlyPlaybookId;
  if (defaultBook && /^(default work mode|assistant)$/i.test(defaultBook.title)) {
    const originalResponsibilities = state.revisions.find(entry => entry.target.kind === 'profile')?.before?.responsibilities;
    const normalize = value => value.trim().replace(/\r\n/g, '\n');
    const remits = [hire.responsibilities, originalResponsibilities].filter(Boolean).map(normalize);
    const scaffolds = remits.flatMap(remit => [
      '# Default work mode\n\n' + remit,
      '# Assistant\n\nSupport assigned work within this remit:\n\n' + remit
    ]);
    // A bare scaffold belongs to the role. Instructions or scoped settings
    // on a legacy workflow keep their original scope and its ID remains selectable.
    if (scaffolds.includes(normalize(defaultBook.content)) && !defaultBook.summary &&
        !guidance(defaultId)?.trim() && !schedule(defaultId)) {
      roleOnlyPlaybookId = defaultId;
    }
  }
  const savedPerspective = hire.virtualMePlaybookId ?? 'virtual-me';
  const hiddenPerspective = hire.humanId && /^virtual me$/i.test(getPlaybook(savedPerspective)?.title ?? '')
    ? savedPerspective : null;
  return {
    state, profile, latest, recordMetadata, getPlaybook, guidance, schedule, inherited, ids, hireId:hire.id, linkedToHuman:Boolean(hire.humanId), impliedReplacement,
    assistantSetup: id => hire.humanId ? repository.assistantSetup?.(hire.humanId,id) ?? null : null,
    activeIds, workflowIds:activeIds.filter(id => id !== roleOnlyPlaybookId && id !== hiddenPerspective && !replacedDefaults.has(id)), roleOnlyPlaybookId
  };
}

export function checkWorkflowType(value) {
  check(['starter','company'].includes(value), 'invalid-workflow-type', 'Choose starter or company');
  return value;
}

export function companyWorkflows(view) {
  return view.workflowIds.filter(id => view.getPlaybook(id).workflowType !== 'starter');
}

const onboardingIdsOf = view => {
  const playbookRevisions = view.state.revisions.filter(entry=>entry.target.kind==='playbook');
  const books = view.ids.map(id=>[id,view.getPlaybook(id)]).filter(([,book])=>book);
  return new Set([...books.filter(([,book])=>book.onboarding === true).map(([id])=>id),
    ...playbookRevisions.filter(entry=>entry.after?.onboarding === true).map(entry=>entry.target.playbookId)]);
};

/**
 * Onboarding not yet recorded as completed; the onboarding save checks this.
 * - With an onboarding workflow: until a completed first task is recorded. Editing or renaming the
 *   workflow does not end onboarding.
 * - Without one (hired before onboarding existed): while no company workflow was ever saved for it.
 *   A person's own assistant is not a new hire.
 * Once taught, archiving a workflow never makes the employee new again.
 */
export function pendingOnboarding(view) {
  const playbookRevisions = view.state.revisions.filter(entry=>entry.target.kind==='playbook');
  if (playbookRevisions.some(entry=>entry.after?.onboardingTaskId)) return false;
  if (onboardingIdsOf(view).size) return true;
  if (view.linkedToHuman) return false;
  return !companyWorkflows(view).length && !playbookRevisions.some(entry=>entry.after && entry.after.workflowType !== 'starter');
}

/**
 * New hire: pending onboarding, except that an AI employee (not a paired person) is not new once it
 * has its own active company workflow besides onboarding, or a completed task it performed on a
 * workflow other than onboarding (pass the company's tasks). A Talent pool role's own first job is
 * ready to run, so a completed task on it counts too. A task with no workflow counts only once the
 * employee has an onboarding workflow: hired before onboarding existed, that task is the first task
 * whose method is still to be saved.
 */
export function showsNewHire(view, tasks = []) {
  if (!pendingOnboarding(view)) return false;
  if (view.linkedToHuman) return true;
  const onboardingIds = onboardingIdsOf(view);
  // Taught a company workflow besides onboarding, even one archived since: archiving never makes it new again.
  if (companyWorkflows(view).some(id=>view.ids.includes(id) && !onboardingIds.has(id)) ||
    view.state.revisions.some(entry=>entry.target.kind === 'playbook' && entry.after && entry.after.workflowType !== 'starter' &&
      !onboardingIds.has(entry.target.playbookId))) return false;
  return !tasks.some(task=>task.status === 'completed' && task.steps?.some(step=>step.status === 'done' && step.kind !== 'review' &&
    step.actualContributorIds?.includes(view.hireId) &&
    (!onboardingIds.has(step.playbookId) || view.getPlaybook(step.playbookId)?.provenance?.kind === 'catalog') &&
    (step.playbookId != null || onboardingIds.size > 0)));
}

/**
 * A leader hired with "Build your team": an AI employee (no paired person) in the CEO or a department
 * head seat whose team method is a company workflow, not onboarding. It opens with real work, before and
 * after its first task. A leader hired before this, or a paired one, has that method as onboarding.
 */
export function leaderOpening(view, org) {
  if (view.linkedToHuman || !org.positions.some(p => ['ceo','function-lead'].includes(p.kind) && p.hireId === view.hireId)) return false;
  return view.workflowIds.includes(TEAM_METHOD_ID) && !view.getPlaybook(TEAM_METHOD_ID).onboarding;
}

/** Onboard: the badge of a leaderOpening leader until its first completed task (a non-review step it performed)
 * or its first hire reporting to it (other leaders reporting to the CEO from the start do not count). */
export function showsOnboard(view, tasks = [], org) {
  const leaders = new Set(org.positions.filter(p => ['ceo','function-lead'].includes(p.kind)).map(p => p.hireId));
  return leaderOpening(view, org) && !(org.hires ?? []).some(h => h.managerId === view.hireId && !leaders.has(h.id)) &&
    !tasks.some(task => task.status === 'completed' && task.steps?.some(step =>
    step.status === 'done' && step.kind !== 'review' && step.actualContributorIds?.includes(view.hireId)));
}

const FIRST_TASK_METHOD = 'Learn the company inputs, working conventions, expected result and quality checks for the first repeatable task. Retain reusable company instructions as the method develops.';
const TEAM_METHOD = 'Use company and department goals, responsibilities, knowledge and existing team coverage to identify role gaps and priorities. Recommend talent-pool roles first; propose a custom role when none fits. Build and maintain a team hiring and training plan as the department learns.';
const ONBOARDING_SUMMARIES = {lead:'Build and train the team around company and department goals.', first:'Learn through a first real task and save the company method.'};

/**
 * The onboarding workflow a new hire starts with, before anyone teaches it: a department head's (`lead`) or
 * anyone else's. When this wording changes, isOnboardingStarter must keep recognising the old one too.
 */
export const onboardingStarter = ({title, lead = false, roleTitle, responsibilities}) => ({
  content:'# ' + title + '\n\n' + (lead ? TEAM_METHOD : 'Role: ' + roleTitle + '\n\n' + responsibilities + '\n\n' + FIRST_TASK_METHOD) + '\n',
  summary:lead ? ONBOARDING_SUMMARIES.lead : ONBOARDING_SUMMARIES.first
});

/** Whether a workflow still has the text of onboardingStarter: its role and responsibilities may have changed since. */
function isOnboardingStarter({title, summary, content}) {
  if (summary && !Object.values(ONBOARDING_SUMMARIES).includes(summary)) return false;
  const heading = '# ' + title + '\n\n';
  if (!content.startsWith(heading)) return false;
  const method = content.slice(heading.length).trimEnd();
  return method === TEAM_METHOD || (method.startsWith('Role: ') && method.endsWith('\n\n' + FIRST_TASK_METHOD));
}

/**
 * Whether an onboarding workflow that came in from Early was edited on another computer. An edit can keep
 * the starter's first and last lines, so a change after it was created tells too, unless that change only
 * archived it. Without both times (an older record), only its text tells. `entry` is the version brought in.
 */
function editedElsewhere(entry, book) {
  if (!isOnboardingStarter(book)) return true;
  const {createdAt, updatedAt} = entry.recordMetadata ?? {};
  return !book.archived && Date.parse(updatedAt) > Date.parse(createdAt);
}

/**
 * Onboarding placeholders left over once an AI employee is no longer new: never completed or customized. A person
 * approves archiving each one (pendingWorkflowRecords); until then the dashboard and workflow lists hide it.
 */
export function leftoverOnboardingIds(view, tasks = [], {noLongerNew = false} = {}) {
  if (view.linkedToHuman || (!noLongerNew && showsNewHire(view, tasks))) return new Set();
  const completed = new Set(view.state.revisions.filter(entry=>entry.target.kind==='playbook' && entry.after?.onboardingTaskId)
    .map(entry=>entry.target.playbookId));
  // An approved edit makes the placeholder a company method, even without a completed first task.
  const customized = new Set(view.state.revisions.filter(entry=>entry.target.kind === 'playbook' &&
    entry.action === 'edit' && !entry.bookkeeping && entry.before && entry.after &&
    ['title','content','summary'].some(field=>entry.before[field] !== entry.after[field]))
    .map(entry=>entry.target.playbookId));
  // An edit made on another computer comes in from Early as the workflow itself, with no edit here.
  for (const entry of view.state.revisions) {
    const {target,broughtIn} = entry;
    const book = broughtIn && target.kind === 'playbook' && view.getPlaybook(target.playbookId);
    if (book && editedElsewhere(entry,book)) customized.add(target.playbookId);
  }
  // A Talent pool role's own first job also stays when another first task ended onboarding.
  return new Set([...onboardingIdsOf(view)].filter(id=>!completed.has(id) && !customized.has(id) &&
    view.getPlaybook(id)?.provenance?.kind !== 'catalog'));
}

/**
 * The workflow changes that turn what TeamEarly hides only when it lists workflows into saved data
 * Early keeps, each a normal `playbook` change for a person to approve:
 * - a paired head's own team method records that it replaces the bundled "Build and lead my team";
 * - an active onboarding workflow left over once an AI employee is no longer new is archived.
 * Pass the company's tasks. Empty once the data says the same as the lists show. `openTasks()` returns the open ones, where
 * `tasks` may not have them all.
 */
export function pendingWorkflowRecords(view, tasks = [], openTasks = () => tasks) {
  const implied = view.impliedReplacement;
  // Only a replacement the playbook check accepts: the default of the method's own category.
  const replaces = implied && view.getPlaybook(implied.playbookId)?.category &&
    view.getPlaybook(implied.playbookId).category === view.getPlaybook(implied.replacesDefault)?.category;
  const replace = replaces ? [{playbookId:view.impliedReplacement.playbookId, action:'edit',
    change:{replacesDefault:view.impliedReplacement.replacesDefault},
    reason:'Records that this team workflow replaces the shared "Build and lead my team" workflow.'}] : [];
  // Never while its learning may still be saved into it: a completed task the employee performed on no
  // workflow or on onboarding can still become its onboarding task (first-task saves the method under
  // that ID, and an archived workflow cannot be edited). Nor while a step on it is open.
  const performed = (task, step) => step.status === 'done' && step.kind !== 'review' && step.actualContributorIds?.includes(view.hireId);
  const onboardingIds = onboardingIdsOf(view);
  const learningPending = pendingOnboarding(view) && tasks.some(task => task.status === 'completed' &&
    task.steps?.some(step => performed(task, step) && (step.playbookId == null || onboardingIds.has(step.playbookId))));
  const openStep = id => openTasks().some(task => task.status !== 'completed' && task.steps?.some(step =>
    step.contributorId === view.hireId && step.status !== 'done' && step.playbookId === id));
  const archive = learningPending ? [] : [...leftoverOnboardingIds(view, tasks)].filter(id => view.activeIds.includes(id) && !openStep(id))
    .map(playbookId => ({playbookId, action:'remove',
      reason:'Archives an onboarding workflow left over after onboarding ended.'}));
  return [...replace, ...archive];
}

export function currentPersona(repository, hire) {
  // Its texts may not be loaded; what came with Early's list of employees has the name it goes by now.
  const { revisions } = onlyLoaded(() => repository.load(hire.id));
  const change = revisions.findLast(entry => entry.target.kind === 'profile');
  // Profile edits and schedule labels change the AI employee as Early keeps it.
  const profileEdits = revisions.filter(entry=>['profile','schedule'].includes(entry.target.kind));
  const latestEdit = profileEdits.at(-1);
  let hireMetadata = hire.recordMetadata;
  if (profileEdits.length) {
    const rosterWasUpdatedLater = hireMetadata?.updatedAt && Date.parse(hireMetadata.updatedAt) > Date.parse(latestEdit.savedAt);
    const {createdAt,updatedAt} = hireMetadata?.dateSources ?? {};
    const dateSources = {
      ...(createdAt ? {createdAt} : {}),
      ...(rosterWasUpdatedLater && updatedAt ? {updatedAt} : {})
    };
    // The latest change is the roster's or the profile edit's, whichever came later, and so is its author.
    const updatedBy = rosterWasUpdatedLater ? hireMetadata.updatedBy : latestEdit.approverId;
    hireMetadata = {
      createdAt:hireMetadata?.createdAt ?? null,
      updatedAt:rosterWasUpdatedLater ? hireMetadata.updatedAt : latestEdit.savedAt,
      revision:(hireMetadata?.revision ?? 0) + profileEdits.length,
      ...(Object.keys(dateSources).length ? {dateSources} : {}),
      ...(hireMetadata?.createdBy ? {createdBy:hireMetadata.createdBy} : {}),
      ...(updatedBy ? {updatedBy} : {})
    };
  }
  return {
    ...hire,
    ...(hireMetadata ? {recordMetadata:hireMetadata} : {}),
    ...(change ? { name:change.after.name, responsibilities:change.after.responsibilities } : {})
  };
}

/**
 * The company business workflows an employee's dashboard card counts, in workflow order: active
 * listed workflows (a never-completed onboarding workflow left over once it is no longer new is
 * hidden) of the company type, without a paired assistant's Leadership or Assistant ones, and
 * including its saved onboarding workflow while it is a new hire.
 * The dashboard and what Early receives (workflowCount) both use this. Pass the company's tasks.
 * `pairedPerson` is whether the hire's paired person is on record: as the card always did, a
 * Leadership or Assistant workflow is left out only then. A paired ID whose person is missing still
 * makes it new (and onboarding leftovers) by `linkedToHuman`, as showsNewHire and the badge decide it;
 * only the category rule follows the card, so the count is unchanged from before it was shared.
 */
export function dashboardWorkflowIds(view, tasks = [], isNew = showsNewHire(view, tasks), pairedPerson = view.linkedToHuman) {
  const index = workflowIndex(view);
  const listed = new Set(index.map(workflow => workflow.playbookId));
  // A workflow still to set up never counts.
  const toSetUp = new Set(index.filter(workflow => workflow.needsSetup).map(workflow => workflow.playbookId));
  const leftover = leftoverOnboardingIds(view, tasks);
  const shown = view.activeIds.filter(id => view.getPlaybook(id) && listed.has(id) && !leftover.has(id));
  return shown.filter(id => {
    const book = view.getPlaybook(id);
    return (book.workflowType ?? 'company') === 'company' && !(pairedPerson && book.category) && !toSetUp.has(id);
  });
}

export function workflowIndex(view) {
  return view.workflowIds.map(playbookId => {
    const {title, summary, source, category, workflowType, provenance, onboarding} = view.getPlaybook(playbookId);
    const needsSetup = category === 'assistant' &&
      assistantPlaybooks.some(book => book.id === playbookId && book.requiresSetup);
    const setup = needsSetup ? view.assistantSetup(playbookId) : null;
    const unconfigured = needsSetup && !setup;
    // Needs set up: a Talent pool guide not yet adopted for the company, or an assistant workflow without its private setup.
    // A role's own first job is a Business Workflow from the hire and stays one.
    const toSetUp = unconfigured || (provenance?.kind === 'catalog' && workflowType === 'starter');
    return {playbookId, title:setup?.title ?? title, summary:summary ?? null, source, workflowType, provenance, ...(onboarding ? {onboarding:true} : {}),
      ...(category === undefined ? {} : {category}),
      ...(unconfigured ? {unconfigured:true} : {}), ...(toSetUp ? {needsSetup:true} : {})};
  });
}

export function personaBaseline(view, playbookId) {
  const book = playbookId === null ? null : view.getPlaybook(playbookId);
  const {summary: _summary, ...instructions} = book ?? {};
  return Object.fromEntries(Object.entries({
    profile: { name: view.profile.name, role: view.profile.role, responsibilities: view.profile.responsibilities },
    playbook: book && instructions,
    employeeGuidance: view.guidance(),
    playbookGuidance: playbookId === null ? null : view.guidance(playbookId)
  }).map(([name, value]) => [name, digest(json(value))]));
}

function targetFor(kind, args) {
  if (kind === 'profile' || args.action === 'list') return { kind };
  return { kind, playbookId: identifier(args.playbookId, 'workflow ID') };
}

function playbookCategory(change, hire, required = false) {
  if (change.category === undefined) {
    check(!required, 'category-required', 'Is this an assistant workflow or a leadership workflow?');
    return {};
  }
  check(Boolean(hire.humanId), 'invalid-category', 'Categories apply only to human-linked personas');
  check(['leadership', 'assistant'].includes(change.category), 'invalid-category', 'Choose leadership or assistant');
  return {category:change.category};
}

function playbookChange(before, view, action, change, target, hire, assignments) {
  const { playbookId } = target;
  if (action === 'add') {
    fields(change, ['title', 'content', 'category', 'summary', 'workflowType']);
    const reserved = playbookId.toLowerCase();
    check(reserved !== 'default' && !assistantPlaybooks.some(book => book.id === reserved),
      'reserved-id', 'Choose a named workflow ID outside the reserved set');
    check(!view.ids.some(id => id.toLowerCase() === reserved), 'duplicate-playbook', 'Workflow already exists or is archived: ' + playbookId);
    const content = requiredText(change.content, 'Workflow content').trimEnd() + '\n';
    return checkPlaybookLimits({ title: change.title === undefined ? titleOf(content, playbookId) :
      requiredText(change.title, 'Business workflow title').trim(), content, summary:workflowSummary(change.summary), archived: false, source: 'workspace', workflowType:checkWorkflowType(change.workflowType ?? 'company'), ...playbookCategory(change, hire, Boolean(hire.humanId)) }, true);
  }
  check(before && !before.archived, 'unknown-playbook', 'Choose an existing active workflow');
  const inheritedAssistant = before.source === 'personal-assistant';
  check(before.source === 'workspace' ||
    (inheritedAssistant && action === 'edit' && (change.category === undefined || change.category === before.category)),
    'inherited-playbook', 'Edit an assistant default in place to customize it');
  check(!inheritedAssistant || view.workflowIds.includes(playbookId), 'replaced-default',
    'Another workflow replaces this Assistant default; edit that workflow instead');
  if (action === 'remove') {
    fields(change, []);
    check(playbookId !== hire.virtualMePlaybookId,
      'required-playbook', 'Keep the paired virtual-me workflow available');
    check(!assignments.length, 'open-assignments', 'Complete or explicitly replan pending steps before removing this workflow: ' +
      assignments.map(entry => entry.taskId + '/' + entry.stepId).join(', '));
    return { ...before, archived: true };
  }
  fields(change, ['title', 'content', 'category', 'summary', 'replacesDefault', 'workflowType']);
  const replacement = change.replacesDefault === undefined ? before.replacesDefault : change.replacesDefault;
  if (replacement !== undefined && replacement !== null) {
    // A workflow replaces an inherited default of its own category: Assistant, or Leadership (a head's team method).
    const category = change.category ?? before.category;
    check(typeof replacement === 'string' && before.source === 'workspace' && ['assistant','leadership'].includes(category) &&
      view.getPlaybook(replacement)?.source === 'personal-assistant' &&
      view.getPlaybook(replacement)?.category === category &&
      !view.activeIds.some(id => id !== playbookId && view.getPlaybook(id)?.replacesDefault === replacement),
      'invalid-replacement', 'Choose an inherited default of the same category that has no other replacement');
  }
  const content = change.content === undefined ? before.content : requiredText(change.content, 'Workflow content').trimEnd() + '\n';
  const title = change.title === undefined ? before.title : requiredText(change.title, 'Workflow title').trim();
  const {replacesDefault: _previousReplacement, ...existing} = before;
  return checkPlaybookLimits({ ...existing, title, content, source: 'workspace',
    workflowType:checkWorkflowType(change.workflowType ?? before.workflowType ?? 'company'),
    ...(replacement ? {replacesDefault:replacement} : {}),
    ...(change.summary === undefined ? {} : {summary:workflowSummary(change.summary)}),
    ...playbookCategory(change, hire) }, change.title !== undefined, change.summary !== undefined);
}

const scheduledTaskId = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;

function scheduleChange(before, view, action, change, target) {
  check(view.workflowIds.includes(target.playbookId), 'unknown-playbook', 'Choose an existing business workflow');
  if (action === 'clear') {
    fields(change, []);
    check(before, 'no-schedule', 'This workflow has no saved schedule');
    return null;
  }
  fields(change, ['label', 'scheduledTaskId']);
  const label = requiredText(change.label, 'Schedule label').trim().replace(/\s+/g, ' ');
  check(label.length <= 80, 'invalid-input', 'Keep the schedule label to 80 characters, for example "Sun–Thu 11:00"');
  check(change.scheduledTaskId === undefined || (typeof change.scheduledTaskId === 'string' && scheduledTaskId.test(change.scheduledTaskId)),
    'invalid-input', 'Scheduled task ID must be up to 100 letters, digits, dots, hyphens or underscores, such as daily-pr-check');
  return { label, ...(change.scheduledTaskId === undefined ? {} : { scheduledTaskId: change.scheduledTaskId }) };
}

// org.hires carries each hire's effective name: callers pass the hires with saved profile renames applied.
function profileChange(before, change, hire, org) {
  fields(change, ['name', 'title', 'role', 'responsibilities', 'avatar']);
  const after = { ...before };
  if (change.name !== undefined) {
    const name = requiredText(change.name, 'Hire name').trim();
    const clash = aiNameClash(org, name, hire.id);
    if (clash) throw new PersonaConfigError('duplicate-name', clash);
    earlyLimit(lineProblem(name, 'The AI employee name', EMPLOYEE_NAME_MAX_LENGTH));
    after.name = name;
  }
  if (change.title !== undefined) {
    after.title = requiredText(change.title, 'Display title').trim().replace(/\s+/g, ' ');
    earlyLimit(lineProblem(after.title, 'The display title', EMPLOYEE_TITLE_MAX_LENGTH));
  }
  if (change.role !== undefined) {
    const header = before.role.match(/^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/)?.[0];
    const body = requiredText(change.role, 'Role description').trim();
    check(!/^---(?:\r?\n|$)/.test(body), 'immutable-role-metadata', 'Supply the role body without Talent pool metadata');
    after.role = (header ? header.trimEnd() + '\n\n' : '') + body + '\n';
    earlyLimit(contentTooLong(after.role, 'The role description'));
  }
  if (change.responsibilities !== undefined) {
    after.responsibilities = requiredText(change.responsibilities, 'Responsibilities').trim();
    earlyLimit(textProblem(after.responsibilities, 'The responsibilities', EMPLOYEE_RESPONSIBILITIES_MAX_LENGTH));
  }
  if (change.avatar !== undefined) after.avatar = avatar(change.avatar);
  return after;
}

const actions = {
  playbook: ['list', 'view', 'add', 'edit', 'remove'],
  schedule: ['view', 'set', 'clear'],
  profile: ['view', 'edit']
};

/**
 * `bookkeeping` (workflow-cleanup only) marks the saved revision as recording what the lists already
 * showed: it is synced to Early as usual but is not training, so it keeps the record's version.
 */
export function configurePersona({ repository, companyId, org, tasks }, kind, args, confirmed, { bookkeeping = false } = {}) {
  fields(args, ['hireId', 'action', 'playbookId', 'change', 'reason', 'reviewToken', 'approverId', 'onboardingTaskId']);
  const { action } = args;
  check(actions[kind].includes(action), 'invalid-action', 'Choose an action for ' + kind);
  const hireId = identifier(args.hireId, 'hire ID');
  const hire = org.hires.find(item => item.id === hireId);
  check(hire, (org.retiredHires ?? []).some(item => item.id === hireId) ? 'retired-hire' : 'unknown-hire',
    'Choose an active hire');
  const target = targetFor(kind, args);
  check((kind !== 'profile' && action !== 'list') || args.playbookId === undefined,
    'invalid-input', 'Do not specify a workflow ID for this action');
  const view = personaView(repository, hire);
  if (action === 'list' || action === 'view') {
    fields(args, ['hireId', 'action', ...(target.playbookId ? ['playbookId'] : [])]);
    if (action === 'list') return { companyId, hireId, playbooks: workflowIndex(view).map(workflow => {
      const {playbookId} = workflow;
      const recordMetadata = view.recordMetadata({kind:'playbook',playbookId});
      return { ...workflow, ...(recordMetadata ? {recordMetadata} : {}) };
    }) };
  }
  const change = view.latest(target);
  const before = kind === 'profile' ? view.profile : kind === 'schedule' ? view.schedule(target.playbookId) :
    view.getPlaybook(target.playbookId);
  const revision = change?.id ?? digest(json(before));
  const base = { companyId, hireId, target, revision };
  if (action === 'view') {
    check(kind !== 'playbook' || before, 'unknown-playbook', unknownWorkflowMessage(target.playbookId));
    check(kind !== 'schedule' || view.activeIds.includes(target.playbookId), 'unknown-playbook', 'Unknown workflow: ' + target.playbookId);
    const recordMetadata = view.recordMetadata(target);
    return { ...base, current: before, ...(recordMetadata ? {recordMetadata} : {}), source: change ? 'workspace-revision' : before?.source ?? 'workspace',
      ...(kind === 'profile' ? { roleSource: hire.roleSource ?? 'catalog', roleId: hire.roleId } : {}),
      history: view.state.revisions.filter(item => sameTarget(item.target, target))
        .map(({ requestHash, reviewToken, ...entry }) => entry) };
  }
  const approved = args.reviewToken !== undefined || args.approverId !== undefined;
  check(!approved || (confirmed && typeof args.reviewToken === 'string' && org.humans.some(h => h.id === args.approverId)),
    'approval-required', 'Provide the review token, confirmation and the recorded human who actually approved');
  check(args.reason === undefined || typeof args.reason === 'string', 'invalid-input', 'Reason must be text');
  const request = { companyId, hireId, target, action, change: args.change ?? {}, reason: args.reason ?? null, ...(args.onboardingTaskId ? {onboardingTaskId:args.onboardingTaskId} : {}) };
  const requestHash = digest(json(request));
  const prior = approved && view.state.revisions.find(entry => entry.reviewToken === args.reviewToken);
  if (prior) {
    check(prior.requestHash === requestHash && prior.approverId === args.approverId, 'stale-preview', 'This approval was used for a different request');
    return { companyId, hireId, target, revision: prior.id, ...(prior.recordMetadata ? {recordMetadata:prior.recordMetadata} : {}), status: 'already-saved', dashboardStatus: 'not-run' };
  }
  // The onboarding task may finish between preview and save; it is not an affected assignment.
  const assignments = tasks().flatMap(task => task.status === 'completed' || task.id === args.onboardingTaskId ? [] : task.steps
    .filter(step => step.contributorId === hireId && step.status !== 'done' &&
      (!target.playbookId || (step.playbookId === undefined ? 'default' : step.playbookId) === target.playbookId))
    .map(step => ({ taskId: task.id, stepId: step.id, title: task.title })));
  const after = kind === 'playbook' ? playbookChange(before, view, action, request.change, target, hire, assignments) :
    kind === 'schedule' ? scheduleChange(before, view, action, request.change, target) :
    profileChange(before, request.change, hire, org);
  if (args.onboardingTaskId !== undefined) {
    check(kind === 'playbook' && ['add','edit'].includes(action) && after.workflowType === 'company',
      'invalid-onboarding', 'Record onboarding on the approved company workflow save');
    const task = tasks().find(task=>task.id===args.onboardingTaskId);
    check(task, 'invalid-onboarding', 'Use a completed task performed by this employee');
    // The method can be proposed with the first result; only the approved save needs the completed task.
    check(!approved || (task.status === 'completed' && task.steps.some(step=>step.actualContributorIds?.includes(hireId) && step.status==='done')),
      'invalid-onboarding', 'Use a completed task performed by this employee');
    check(pendingOnboarding(view), 'invalid-onboarding', 'This employee has no pending new-hire onboarding');
    after.onboardingTaskId = task.id;
  }
  check(json(before) !== json(after), 'no-change', 'The configuration already matches this change');
  const review = { ...base, action, before, after, assignments, reason: request.reason };
  // Bind the review to the exact request and preview.
  const reviewToken = digest(json({ requestHash, review }));
  if (!approved) return { ...review, status: 'preview', reviewToken };
  check(reviewToken === args.reviewToken, 'stale-preview', 'The preview no longer matches. Review the current configuration again.');
  const entry = { id: digest(json({ reviewToken, approverId: args.approverId })), target, action,
    previousRevision: revision, before, after, approverId: args.approverId, reason: request.reason,
    savedAt: new Date().toISOString(), reviewToken, requestHash };
  const priorMetadata = view.recordMetadata(target);
  if (bookkeeping) entry.bookkeeping = true;
  else entry.recordMetadata = nextRecordMetadata(priorMetadata || before != null ? {recordMetadata:priorMetadata} : null,entry.savedAt);
  try {
    repository.save(hireId, { ...view.state, revisions: [...view.state.revisions, entry] });
  } catch (error) {
    throw new PersonaConfigError('save-failed', 'Persona configuration could not be saved: ' + error.message);
  }
  const recordMetadata = entry.recordMetadata ?? priorMetadata;
  return { companyId, hireId, target, revision: entry.id, ...(recordMetadata ? {recordMetadata} : {}), status: 'saved' };
}
