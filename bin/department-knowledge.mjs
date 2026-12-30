import { disk as fs } from './memory.mjs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { digest, json, key, requireThat, store } from './store.mjs';
import { departmentBriefPath } from './organization.mjs';
import { nextRecordMetadata } from './record-metadata.mjs';
import { departmentTopicGroup, departmentTopicRequired } from './department-topics.mjs';
import { knowledgeStorageLabelProblem, normalizedName } from './early-limits.mjs';

export function requireDepartmentHead(org, functionKey, actorId) {
  key(functionKey, 'department key');
  key(actorId, 'department head or CEO actor ID');
  const teamIds = new Set(org.teams.filter(team => team.functionKey === functionKey).map(team => team.id));
  const active = org.humans?.some(person => person.id === actorId) || org.hires?.some(person => person.id === actorId && !person.retiredAt);
  requireThat(active && org.positions?.some(seat =>
    (seat.kind === 'ceo' || (seat.kind === 'function-lead' && teamIds.has(seat.teamId))) &&
    (seat.humanId === actorId || seat.hireId === actorId || org.hires?.some(hire =>
      hire.id === seat.hireId && !hire.retiredAt && hire.humanId === actorId))),
  'Only this department head or the CEO can configure its storage or onboard context');
}

const storagePath = functionKey => [...departmentBriefPath(functionKey).slice(0,-1), 'storage.json'];

export function departmentStorage(data, companyId, functionKey) {
  const saved = data.read(storagePath(functionKey), true);
  let config;
  const invalid = 'Invalid department storage metadata: '+storagePath(functionKey).join('/');
  if (saved !== undefined) {
    try { config = JSON.parse(saved); }
    catch { throw new Error(invalid); }
    const validRoot = root => root === null || (typeof root === 'string' && path.isAbsolute(root));
    requireThat(config?.format === 'early-teams-department-storage' && config.companyId === companyId &&
      config.functionKey === functionKey && validRoot(config.root) && validRoot(config.briefRoot) &&
      (config.folder === undefined || key(config.folder)) && (config.label === undefined || typeof config.label === 'string') &&
      (config.catalog === undefined || (Array.isArray(config.catalog) && config.catalog.every(topic=>
        typeof topic?.title === 'string' && ['Empty','Ready','Needs confirmation'].includes(topic.status)))), invalid);
  }
  const root = config?.briefRoot ?? null;
  // `folder` names the company's part of a place that was chosen before the company moved to Early, with the ID it had then.
  const parts = root ? ['early-teams', key(config.folder ?? companyId), key(functionKey), 'index.json'] : [...departmentBriefPath(functionKey).slice(0,-1),'index.json'];
  const base = root ?? data.root;
  return { config, defaultRoot:config?.root ?? null, root, parts,
    location:base ? path.join(base, ...parts) : parts.join('/'),
    url:base ? pathToFileURL(path.join(base, ...parts)).href : undefined };
}

/** Where a department keeps its knowledge, as Early names it: null for the company itself. */
export const knowledgePlace = storage => storage ? storage.label : null;

/** `inEarly` is what Early has for a company kept there ({label, categories} or null), so a teammate's choice is seen and reviewed. */
export function configureDepartmentStorage(data, company, org, args, inEarly) {
  requireThat(Object.keys(args).every(field => ['functionKey','root','label','actorId','reviewToken'].includes(field)), 'Unknown department storage field');
  const functionKey = key(args.functionKey, 'department key');
  requireThat(org.teams.some(team => team.functionKey === functionKey), 'Department does not exist');
  const current = departmentStorage(data, company.id, functionKey);
  const early = inEarly === undefined ? {} : {inEarly:inEarly && {label:inEarly.label}};
  if (args.root === undefined && args.label === undefined) return {...current,...early};
  // A teammate's newer topic statuses for the same place are not replaced by the ones last seen here.
  const samePlace = inEarly?.categories && current.config?.catalog && knowledgePlace(departmentKnowledgeStorage(data, company.id, functionKey)) === inEarly.label;
  if (samePlace) current.config = {...current.config,catalog:inEarly.categories.map(({title,status})=>({title,status}))};
  requireDepartmentHead(org, functionKey, args.actorId);
  // The location's name is what Early shows for it, so it is a name the user gave, never a path or
  // link. null removes it, so Early shows "Separate storage" again.
  if (args.label !== undefined && args.label !== null) {
    const problem = knowledgeStorageLabelProblem(args.label);
    requireThat(!problem, 'Name the storage location in one short line, not a path or link: '+problem);
  }
  const label = args.label === undefined ? current.config?.label : args.label === null ? undefined : normalizedName(args.label);
  const withoutLabel = ({label:_label, ...config}) => config;
  if (args.root === undefined) {
    // A name alone renames the separate storage the department already has; it never moves anything.
    requireThat(current.root || current.config?.root,
      'This department\'s knowledge is kept in the company folder, so there is no separate storage to name; choose its folder with root first');
    const after = {...withoutLabel(current.config), ...(label !== undefined ? {label} : {})};
    delete after.recordMetadata;
    return saveStorage(data, company, functionKey, current, after, args, early);
  }
  let root = null;
  if (args.root !== null) {
    requireThat(typeof args.root === 'string' && path.isAbsolute(args.root), 'Choose an existing absolute storage folder or null for company storage');
    root = fs.realpathSync(args.root);
    requireThat(root !== data.root && !root.startsWith(data.root + path.sep) && !data.root.startsWith(root + path.sep),
      'Separate storage must be outside the company folder and its ancestors');
    store(root); // Validate the folder using the same boundary rules as other storage.
    fs.accessSync(root, fs.constants.R_OK | fs.constants.W_OK);
  }
  // Changing the default never moves an existing brief or replaces its pointer.
  let briefExists = data.isFile(departmentBriefPath(functionKey)) || data.isFile([...departmentBriefPath(functionKey).slice(0,-1),'index.json']);
  if (current.root) {
    // A disconnected folder is not evidence that its documents can be relocated.
    try {
      const source = departmentContextStore(data,company.id,functionKey);
      briefExists = source.read([...departmentBriefPath(functionKey).slice(0,-1),'index.json'],true) !== undefined ||
        source.read(departmentBriefPath(functionKey),true) !== undefined;
    }
    catch { briefExists = true; }
  }
  // In a company kept in Early this names the place for the whole team, so it can't name one where the brief is not.
  const stays = briefExists && current.root !== root;
  // Its name is the one of the folder chosen last, which an older version let differ from where the knowledge is.
  const place = current.root === null ? 'the company' : current.config.root === current.root ? '"' + (current.config.label ?? DEFAULT_KNOWLEDGE_STORAGE_LABEL) + '"' : 'the folder ' + current.root;
  const other = inEarly !== undefined && (current.root === null ? inEarly : knowledgePlace(inEarly) !== (current.config.label ?? DEFAULT_KNOWLEDGE_STORAGE_LABEL));
  requireThat(inEarly === undefined || !stays, 'This department already has knowledge, and it stays in ' + place + ': choosing another place never moves it. Nothing was changed' +
    (other ? '. In Early the place is ' + (inEarly ? '"' + inEarly.label + '"' : 'the company') + '; choose ' + (current.root === null ? 'the company (root: null)' : place + ' again (root: ' + current.root + ')') + ' to go on with the knowledge that is here' : ''));
  // The place Early names has knowledge this computer doesn't have, so the user hears what this leaves behind before saying yes.
  if (!briefExists && inEarly?.categories?.some(topic=>topic.status !== 'Empty') && knowledgePlace(inEarly) !== (root === null ? null : label ?? DEFAULT_KNOWLEDGE_STORAGE_LABEL)) {
    early.leaves = 'The knowledge this department has in "' + inEarly.label + '" stays there: it is not on this computer, and choosing another place never moves it';
  }
  const after = {format:'early-teams-department-storage', companyId:company.id, functionKey,
    root, briefRoot:briefExists ? current.root : root, ...(briefExists && current.config?.folder ? {folder:current.config.folder} : {}), ...(label !== undefined ? {label} : {}),
    ...(current.config?.catalog ? {catalog:current.config.catalog} : {})};
  return saveStorage(data, company, functionKey, current, after, args, early);
}

/** Previews `after`, or saves it with the preview's review token. */
function saveStorage(data, company, functionKey, current, after, args, early) {
  const reviewToken = digest(json([company.id, current.config ?? null, after, args.actorId, ...(Object.hasOwn(early,'inEarly') ? [early.inEarly] : [])]));
  if (args.reviewToken === undefined) return {status:'preview',before:current.config ?? null,...early,after,reviewToken};
  requireThat(args.reviewToken === reviewToken, 'Storage changed; preview and approve again');
  const saved = {...after,recordMetadata:nextRecordMetadata(current.config)};
  data.write(storagePath(functionKey), json(saved));
  return {status:'saved',...departmentStorage(data,company.id,functionKey)};
}

export function recordDepartmentCatalog(data, companyId, functionKey, topics) {
  const current = departmentStorage(data,companyId,functionKey);
  const saved = {...(current.config ?? {format:'early-teams-department-storage',companyId,functionKey,root:null,briefRoot:null}),
    catalog:topics.map(({title,status})=>({title,status})),recordMetadata:nextRecordMetadata(current.config)};
  data.write(storagePath(functionKey),json(saved));
}

/** What Early shows for a separately stored department whose location has no name of its own. */
export const DEFAULT_KNOWLEDGE_STORAGE_LABEL = 'Separate storage';

/**
 * What Early keeps about a department whose knowledge is stored outside the workspace, or null when
 * it is in the workspace: the location's name and, from storage.json's catalog, each topic's title
 * and status ({key, title, status, group, required}; null when no catalog was recorded). It is built
 * from storage.json alone, never from the folder's documents, and carries no path, summary or text.
 * The catalog lists the topics department-roster's Complete rule reads, so each is required except
 * "Other", which is listed with its status but never required.
 */
export function departmentKnowledgeStorage(data, companyId, functionKey) {
  const storage = departmentStorage(data, companyId, functionKey);
  if (!storage.root) return null;
  const catalog = storage.config.catalog?.length ? storage.config.catalog : null;
  const keys = new Set();
  const categories = catalog && catalog.map(({title:saved,status}) => {
    const title = normalizedName(saved);
    // The same key items 9 and 10 give a topic with no document; a repeated title takes the next free key.
    let key = digest('category:'+title.toLowerCase());
    for (let n = 0; keys.has(key); n += 1) key = digest('topic:'+title.toLowerCase()+(n ? ':'+n : ''));
    keys.add(key);
    return {key,title,status:status.trim(),group:departmentTopicGroup(title,functionKey),required:departmentTopicRequired(title,functionKey)};
  });
  return {label:normalizedName(storage.config.label ?? DEFAULT_KNOWLEDGE_STORAGE_LABEL),categories};
}

/** Early's status rule for a topic list: Complete when every required topic is Ready, else Partial; null when none is required. */
export function knowledgeBriefStatus(categories) {
  const required = (categories ?? []).filter(entry => entry.required);
  return !required.length ? null : required.every(entry => entry.status === 'Ready') ? 'Complete' : 'Partial';
}

// Knowledge documents and their journals use department storage. Organization records stay local.
export function departmentContextStore(data, companyId, functionKey) {
  const location = departmentStorage(data, companyId, functionKey);
  if (!location.root) return data;
  let resolvedRoot;
  try { resolvedRoot=fs.realpathSync(location.root); }
  catch(error) {
    throw new Error('Department storage unavailable: '+location.root+' ('+(error.code ?? error.message)+')',{cause:error});
  }
  requireThat(resolvedRoot === location.root, 'Department storage path changed; review its location again');
  const target = store(location.root);
  const local = departmentBriefPath(functionKey).slice(0,-1).join('/') + '/';
  const remote = location.parts.slice(0,-1);
  const mapped = parts => {
    const relative = parts.join('/').slice(local.length);
    requireThat(parts.join('/').startsWith(local) &&
      (['brief.md','brief.metadata.json','index.json'].includes(relative) || /^categories\/[a-f0-9]{64}\/[a-f0-9]{64}\.md$/.test(relative)),
      'Department context operation must stay within its brief');
    return [...remote,...relative.split('/')];
  };
  return {root:target.root,
    isFile:parts=>target.isFile(mapped(parts)),
    read:(parts,...args)=>target.read(mapped(parts),...args),
    write:(parts,value)=>target.write(mapped(parts),value),
    create:(parts,value)=>target.create(mapped(parts),value),
    remove:parts=>target.remove(mapped(parts))};
}
