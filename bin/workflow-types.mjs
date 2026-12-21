import {requireThat, digest, json} from './store.mjs';

const prefix = '<!-- early-teams-workflow: ';
export function workflowFields(value) {
  requireThat(value && ['starter','company'].includes(value.workflowType), 'Workflow type must be starter or company');
  if (value.provenance !== undefined) {
    const p = value.provenance;
    requireThat(p && ['catalog','assistant','generated'].includes(p.kind) &&
      ['roleId','workflowId','version'].every(key => typeof p[key] === 'string' && p[key].length > 0),
    'Workflow provenance needs kind, roleId, workflowId and version');
  }
  if (value.onboardingTaskId !== undefined) requireThat(typeof value.onboardingTaskId === 'string' && /^task_[a-zA-Z0-9_-]+$/.test(value.onboardingTaskId), 'Invalid onboarding task ID');
  return {workflowType:value.workflowType,
    ...(value.onboarding === true ? {onboarding:true} : {}),
    ...(value.onboardingTaskId ? {onboardingTaskId:value.onboardingTaskId} : {}),...(value.provenance ? {provenance:value.provenance} : {}),
    ...(value.legacyUntyped === true ? {legacyUntyped:true} : {})};
}

// Keep typed metadata inside the existing opaque document content, as summaries already do.
// No backend column or digest contract change; importing the content restores the same fields.
export function workflowContent(book) {
  if (!book.workflowType) return book.content;
  const fields = JSON.stringify(workflowFields(book)).replaceAll('-', '\\u002d');
  return prefix + fields + ' -->\n' + book.content;
}
const headerOf = content => {
  const end = content.indexOf(' -->\n');
  requireThat(end >= prefix.length, 'Invalid workflow metadata header');
  return {fields:JSON.parse(content.slice(prefix.length,end)),content:content.slice(end+5)};
};
export function readWorkflowContent(content) {
  if (!content?.startsWith(prefix)) return {content};
  const {fields,content:rest} = headerOf(content);
  return {...workflowFields(fields),content:rest};
}

/** Early's onboarding task ID rule (exact): `task_` then 1 to 115 letters, digits, `_` or `-`. */
export const EARLY_TASK_ID = /^task_[A-Za-z0-9_-]{1,115}$/;

/**
 * A workflow's type, onboarding flag and onboarding task as Early keeps them as their own fields:
 * the type "company" or "starter" (null when none), onboarding true or false, and the task ID
 * (null when none). Provenance and legacyUntyped are not among them; they stay in the text.
 */
export function earlyWorkflowFields(book) {
  return {workflowType:['starter','company'].includes(book.workflowType) ? book.workflowType : null,
    onboarding:book.onboarding === true,
    onboardingTaskId:typeof book.onboardingTaskId === 'string' && book.onboardingTaskId ? book.onboardingTaskId : null};
}

/**
 * A workflow's text for an Early that keeps its type and onboarding as fields: the header carries
 * only what Early does not keep (provenance, legacyUntyped), and there is none without them.
 */
export function workflowFieldContent(book) {
  // Validates provenance only (throws when invalid), as workflowContent does; the type here is a placeholder.
  if (book.provenance !== undefined) workflowFields({workflowType:'company',provenance:book.provenance});
  const rest = {...(book.provenance ? {provenance:book.provenance} : {}),...(book.legacyUntyped === true ? {legacyUntyped:true} : {})};
  if (!Object.keys(rest).length) return book.content;
  return prefix + JSON.stringify(rest).replaceAll('-', '\\u002d') + ' -->\n' + book.content;
}

/** Where a workflow came from, as Early keeps it in its `source` field. */
export const WORKFLOW_SOURCES = ['talent-pool','assistant','generated','company'];
/**
 * A Talent pool workflow's provenance kind here (workspace records and the text Early keeps) is
 * still "catalog"; Early's source field names it "talent-pool". Early's digests made before the
 * rename name it "catalog": legacyWorkflowDigests lists that form, so such a document is sent once.
 */
const PROVENANCE_SOURCE = {catalog:'talent-pool',assistant:'assistant',generated:'generated'};
const SOURCE_PROVENANCE = {'talent-pool':'catalog',assistant:'assistant',generated:'generated'};
const SOURCE_VERSION_MAX_LENGTH = 50;
const ASSISTANT_ROLE_ID = 'personal-assistant';

/**
 * A workflow's source and sourceVersion as Early keeps them: its provenance's kind and version
 * (talent-pool, from provenance kind catalog: the role version; assistant: the bundled assistant
 * profile version; generated), or company with no version for one the company wrote or adopted as
 * its own (typed company), unless generated. `talentPoolSource` names a Talent pool workflow's
 * source (Early's digests before the rename used "catalog").
 */
export function workflowSource(book, talentPoolSource = 'talent-pool') {
  const p = book.provenance;
  if (p && Object.hasOwn(PROVENANCE_SOURCE, p.kind) && (p.kind === 'generated' || book.workflowType !== 'company') &&
    typeof p.version === 'string' && p.version.length <= SOURCE_VERSION_MAX_LENGTH) {
    return {source:p.kind === 'catalog' ? talentPoolSource : PROVENANCE_SOURCE[p.kind],sourceVersion:p.version};
  }
  return {source:'company',sourceVersion:null};
}

/**
 * The provenance Early's source fields stand for in a workflow: the hire's role (the shared
 * assistant profile for an assistant workflow) and the workflow's own key. `context` is
 * {roleId (the AI employee's role ID), workflowId (the document key)}.
 */
const sourceProvenance = ({source,sourceVersion},{roleId,workflowId}) =>
  ({kind:SOURCE_PROVENANCE[source] ?? source,roleId:source === 'assistant' ? ASSISTANT_ROLE_ID : roleId,workflowId,version:sourceVersion});

/**
 * A workflow's text for an Early that also keeps its source: the header carries only what neither
 * the fields nor `context` say: a provenance role or workflow ID that differs from the employee's
 * role and the workflow's key (all of it for a company workflow that keeps one), and legacyUntyped.
 */
export function workflowSourceContent(book, context) {
  // Validates provenance only (throws when invalid); the type here is a placeholder.
  if (book.provenance !== undefined) workflowFields({workflowType:'company',provenance:book.provenance});
  const origin = workflowSource(book);
  let provenance = book.provenance;
  if (provenance && origin.source !== 'company') {
    const derived = sourceProvenance(origin,context);
    const rest = Object.fromEntries(['roleId','workflowId'].filter(name=>provenance[name] !== derived[name]).map(name=>[name,provenance[name]]));
    provenance = Object.keys(rest).length ? rest : undefined;
  }
  const rest = {...(provenance ? {provenance} : {}),...(book.legacyUntyped === true ? {legacyUntyped:true} : {})};
  if (!Object.keys(rest).length) return book.content;
  return prefix + JSON.stringify(rest).replaceAll('-', '\\u002d') + ' -->\n' + book.content;
}

/**
 * The local workflow an Early document stands for: its fields (workflowType, onboarding,
 * onboardingTaskId; absent ones are none) plus whatever header its text still carries, as
 * readWorkflowContent returns it. A field Early keeps wins over the same one in an older full header.
 * With a `source` other than company, its provenance is rebuilt from source, sourceVersion and
 * `context` ({roleId, workflowId}), with any role or workflow ID the header still names.
 */
export function readEarlyWorkflow({content, workflowType = null, onboarding = false, onboardingTaskId = null, source = null, sourceVersion = null}, context = {}) {
  const header = content?.startsWith(prefix) ? headerOf(content) : {fields:{},content};
  const fromSource = Object.hasOwn(SOURCE_PROVENANCE, source ?? '') && typeof sourceVersion === 'string'
    ? {...sourceProvenance({source,sourceVersion},context),...header.fields.provenance,kind:SOURCE_PROVENANCE[source],version:sourceVersion} : undefined;
  const fields = {...header.fields,
    ...(workflowType ? {workflowType} : {}),...(onboarding === true ? {onboarding:true} : {}),
    ...(onboardingTaskId ? {onboardingTaskId} : {}),...(fromSource ? {provenance:fromSource} : {})};
  if (fields.workflowType !== undefined) return {...workflowFields(fields),content:header.content};
  // No type: keep the rest as they are, checked the same way.
  if (fields.provenance !== undefined) workflowFields({workflowType:'company',provenance:fields.provenance});
  if (fields.onboardingTaskId !== undefined) workflowFields({workflowType:'company',onboardingTaskId:fields.onboardingTaskId});
  return {...(fields.onboarding === true ? {onboarding:true} : {}),
    ...(fields.onboardingTaskId ? {onboardingTaskId:fields.onboardingTaskId} : {}),
    ...(fields.provenance ? {provenance:fields.provenance} : {}),
    ...(fields.legacyUntyped === true ? {legacyUntyped:true} : {}),content:header.content};
}

export function migrateWorkflowTypes(data, company, org, repository, viewOf, args, save = false) {
  const hires = [...org.hires,...(org.retiredHires ?? [])];
  const rows = hires.flatMap(hire => {
    const view = viewOf(repository,hire);
    return [...new Set([...view.ids,...view.inherited.map(book=>book.id)])]
      .filter(id=>id!==view.roleOnlyPlaybookId && id!==hire.virtualMePlaybookId)
      .map(id=>({hireId:hire.id,playbookId:id,title:view.getPlaybook(id).title,
        current:view.getPlaybook(id).workflowType ?? null,
        evidence:digest(json([view.getPlaybook(id),view.state]))}));
  });
  if (!args.classifications) return {status:'needs-review',rows};
  requireThat(Array.isArray(args.classifications) && args.classifications.length===rows.length,
    'Classify every listed workflow once');
  const keys = new Set();
  const classifications = args.classifications.map(entry=>{
    const row = rows.find(row=>row.hireId===entry.hireId && row.playbookId===entry.playbookId);
    const key = entry.hireId+'/'+entry.playbookId;
    requireThat(row && !keys.has(key),'Unknown or duplicate workflow classification');
    keys.add(key);
    const hire = hires.find(hire=>hire.id===entry.hireId);
    const book = viewOf(repository,hire).getPlaybook(entry.playbookId);
    requireThat(!row.current || row.current===entry.workflowType,'Preserve already typed workflows; use reviewed adoption to change them');
    // Preserve provenance unless the reviewed proposal supplies evidence for an older entry.
    return {hireId:entry.hireId,playbookId:entry.playbookId,
      ...workflowFields({...book,...entry,legacyUntyped:book.legacyUntyped===true || !row.current})};
  });
  const reviewToken = digest(json([company,org,rows,classifications]));
  if (!save) return {status:'preview',rows,classifications,reviewToken};
  requireThat(args.reviewToken===reviewToken,'Migration changed; preview and approve again');
  requireThat(org.humans.some(h=>h.id===args.approverId),'Record the human approving migration');
  const updated = structuredClone(org);
  const updatedHires = [...updated.hires,...(updated.retiredHires ?? [])];
  for (const entry of classifications) {
    const hire = updatedHires.find(hire=>hire.id===entry.hireId);
    (hire.workflowTypes ??= {})[entry.playbookId] = workflowFields(entry);
  }
  // The store replaces this single file atomically. Company schema and workflow files stay untouched.
  data.write(data.orgPath,json(updated));
  return {status:'saved',classified:classifications.length};
}
