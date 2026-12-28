// Connecting the team's shared outcomes folders on this computer, and where a new outcome is saved. Early keeps where a
// folder is below the drive; where that drive is on this computer stays in the user's own config.json and is never sent.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {withCompanyConfigLock} from './company-registry.mjs';
import {companyDefault,companyLocations,configFile,folderProblem,isShared,outcomeStorageLocations,outcomeStorageSettings,outputContentStore,storagePlace} from './outcome-storage.mjs';
import {driveName,driveOf,findDrives,locateShared,sharedAt} from './shared-drives.mjs';
import {json,readConfig,replaceFile,requireThat} from './store.mjs';

const real=folder=>{try {return fs.realpathSync(folder);} catch {return undefined;}};
const departments=data=>data.dirs(['knowledge','teams']);
/**
 * What this computer remembers for the company: `folders` by place, null for one the user disconnected; `drives` [{drive,
 * root}]; and `at`, by place, {root, path}: the shared path that folder was connected at, unless the user picked it elsewhere.
 */
const remembered=(company,settings=readConfig(configFile()))=>({settings,folders:settings.outcomeStorage?.[company.id] ?? {},drives:settings.sharedDrives?.[company.id] ?? [],at:settings.sharedPaths?.[company.id] ?? {}});
/** Whether a folder is this place's own, which only its ID file proves. */
const isItsOwn=(data,company,place,folder)=>{
  try {return typeof folder==='string' && !folderProblem(data,company,place,folder);} catch {return false;}
};
/** Whether a folder has nothing to do with the private company folder: neither in it nor around it. */
const isApart=(data,root)=>root!==data.root && !root.startsWith(data.root+path.sep) && !data.root.startsWith(root+path.sep);
/** The place's folder in this drive at its shared path, or undefined. A drive app may show a shared folder as a link, so the real one counts. */
function exactlyIn(data,company,place,root) {
  const at=sharedAt(root,place.path),found=at && real(at);
  return found && isItsOwn(data,company,place,found) ? found : undefined;
}
/** The same folder can have another path for this person: one like it near the start of the drive, for the user to confirm. */
function nearIn(data,company,place,root) {
  const at=locateShared({root,path:place.path,matches:folder=>isItsOwn(data,company,place,real(folder))});
  return at ? real(at) : undefined;
}
/**
 * The place's folder, where it can be connected without a question, or undefined. An ID file is copied with its folder, so
 * a backup or a drive that no longer syncs has one too. So only the shared path itself counts, and:
 * - a folder that was connected (`bound`) is looked for only in its own drive, and only when its shared path changed in Early
 *   since (see hasMoved): in any other case what is there is a copy, however long the folder is away;
 * - for one that never was, every drive it can be in has to be there, and only one of them may have it.
 */
function findKnown(data,company,place,drives,bound) {
  if(!place.path) return undefined;
  const same=drives.filter(({drive})=>drive===place.drive),roots=(bound ? [driveOf(bound,same)] : same).filter(Boolean).map(({root})=>root);
  if(!roots.every(root=>real(root))) return undefined;
  const found=[...new Set(roots.map(root=>exactlyIn(data,company,place,root)).filter(Boolean))];
  return found.length===1 && isApart(data,found[0]) ? found[0] : undefined;
}
/** Whether the team gave this place another shared path since its folder was connected here. Unknown for one picked elsewhere, so no. */
const hasMoved=(place,bound,at)=>Boolean(place.path && at && at.root===bound && at.path!==place.path);
/** Whether files can be added in a folder, or where it will be made. On Windows this doesn't see every permission. */
function takesFiles(folder) {
  while(!fs.existsSync(folder) && path.dirname(folder)!==folder) folder=path.dirname(folder);
  try {fs.accessSync(folder,fs.constants.W_OK);return true;} catch {return false;}
}

/**
 * How a place is connected on this computer. `state` is 'connected' (with `root`), 'needs-folder' (never connected here),
 * 'disconnected' (by the user) or 'folder-missing' (it was connected, or its drive is known, and the folder isn't there).
 * All but the first come with what the user needs to answer: its name, its shared path and the drives found here.
 */
export function connection(data,company,place) {
  const {folders,drives}=remembered(company),bound=folders[place.id];
  if(isItsOwn(data,company,place,bound)) return {state:'connected',storageId:place.id,name:place.name,root:bound};
  return {state:bound===null ? 'disconnected' : bound || drives.some(({drive})=>drive===place.drive) ? 'folder-missing' : 'needs-folder',storageId:place.id,name:place.name,
    ...(place.path ? {path:place.path,drive:place.drive,driveName:driveName(place.drive),
      suggestions:findDrives().filter(({drive})=>drive===place.drive).map(({root,personal})=>({root,personal}))} : {suggestions:[]})};
}

/** Every place of the company and its departments. */
const allPlaces=(data,company)=>[...(companyLocations(company) ?? []).map(({id})=>storagePlace(data,company,undefined,id)),
  ...departments(data).flatMap(fn=>{
    try {return outcomeStorageSettings(data,fn).locations.map(({id})=>storagePlace(data,company,fn,id));} catch {return [];}
  })];

/**
 * Connects, without a question, each place whose folder is in a drive that the user showed before: a second department's,
 * or one that the team renamed or moved in the drive. Never one the user disconnected. Returns the names of those it connected.
 */
export function connectKnown(data,company) {
  const {folders,drives,at}=remembered(company);
  if(!drives.length) return [];
  const found=allPlaces(data,company).flatMap(place=>{
    const bound=folders[place.id];
    if(bound===null || (bound!==undefined && !hasMoved(place,bound,at[place.id]))) return [];
    const root=findKnown(data,company,place,drives,bound);
    return root ? [{place,bound,root}] : [];
  });
  if(!found.length) return [];
  return withCompanyConfigLock(configFile(),()=>{
    const now=remembered(company),mine=found.filter(({place,bound})=>now.folders[place.id]===bound);
    if(mine.length) remember(company,now,mine.map(({place,root})=>({id:place.id,root,path:place.path})));
    return mine.map(({place})=>place.name);
  });
}
/** Saves `connected` [{id, root, path?}], root null for a disconnected one, and the drive the user showed. */
function remember(company,{settings,folders,drives,at},connected,drive) {
  const known=drive && !drives.some(item=>item.drive===drive.drive && item.root===drive.root) ? [...drives,drive] : drives;
  replaceFile(configFile(),json({...settings,outcomeStorage:{...settings.outcomeStorage,[company.id]:{...folders,...Object.fromEntries(connected.map(({id,root})=>[id,root]))}},
    sharedPaths:{...settings.sharedPaths,[company.id]:{...at,...Object.fromEntries(connected.map(({id,root,path:shared})=>[id,shared && {root,path:shared}]))}},
    ...(known.length ? {sharedDrives:{...settings.sharedDrives,[company.id]:known}} : {})}));
}

const placeOf=(data,company,storageId)=>{
  const place=allPlaces(data,company).find(({id})=>id===storageId);
  requireThat(place,'No outcomes folder of this company has this ID');
  return place;
};
/** Where the drive starts, when the shared path is the end of this folder's own path. */
function driveAbove(folder,place) {
  const names=place.path?.split('/') ?? [],at=folder.split(path.sep);
  return names.length && names.length<at.length && at.slice(-names.length).join('/').normalize('NFC')===place.path ? at.slice(0,-names.length).join(path.sep) || path.sep : undefined;
}
/** Connects a place at the folder the user named: `driveRoot`, where their drive starts, or `folder`, the shared folder itself. */
function connect(data,company,{storageId,driveRoot,folder}) {
  requireThat((driveRoot===undefined)!==(folder===undefined),'Pass driveRoot or folder: where the drive starts on this computer, or the shared folder itself');
  const given=driveRoot ?? folder;
  requireThat(typeof given==='string' && path.isAbsolute(given),'Pass an existing absolute folder');
  const place=placeOf(data,company,storageId),there=real(given);
  requireThat(there && fs.statSync(there).isDirectory(),'There is no folder at '+given+'. Nothing was changed');
  let root=there;
  if(driveRoot!==undefined) {
    requireThat(place.path,'Early doesn\'t have where '+place.name+' is in the drive. Pick the folder itself');
    root=exactlyIn(data,company,place,there);
    const near=root ? undefined : nearIn(data,company,place,there);
    if(near) return {status:'found-elsewhere',storageId:place.id,name:place.name,folder:near};
    requireThat(root,'I can\'t find "'+place.path+'" there. Check that '+driveName(place.drive)+' is running and that you have access to the folder, or pick the folder itself. Nothing was changed');
  }
  requireThat(isApart(data,root),'Outcome storage must be outside the company folder and its ancestors');
  const why=folderProblem(data,company,place,root);
  requireThat(!why,why+' Nothing was changed');
  const start=driveRoot!==undefined ? there : driveAbove(root,place);
  withCompanyConfigLock(configFile(),()=>remember(company,remembered(company),[{id:place.id,root,path:start && place.path}],start && {drive:place.drive,root:start}));
  return {status:'connected',storageId:place.id,name:place.name,root,...(takesFiles(root) ? {} : {readOnly:true}),alsoConnected:connectKnown(data,company)};
}
function disconnect(data,company,{storageId}) {
  const {id,name}=placeOf(data,company,storageId);
  withCompanyConfigLock(configFile(),()=>remember(company,remembered(company),[{id,root:null}]));
  return {status:'disconnected',storageId:id,name};
}

/**
 * Where a new output of a department is saved: {kind: 'department' | 'company' | 'private', storageId?}. An outcome goes to
 * the folder that the whole team uses, the department's before the company's (`shared: true`). A working file, and an outcome
 * of a team without such a folder, goes where this computer saves the department's outputs.
 */
export function destination(data,company,functionKey,outputKind) {
  const settings=functionKey===undefined ? {defaultStorageId:null} : outcomeStorageSettings(data,functionKey);
  if(outputKind==='deliverable') {
    const ofCompany=companyDefault(company),id=functionKey===undefined ? undefined : outcomeStorageLocations(data,functionKey).find(v=>v.default)?.id;
    if(id && isShared(company,storagePlace(data,company,functionKey,id))) return {kind:'department',storageId:id,shared:true};
    if(ofCompany) return {kind:'company',storageId:ofCompany.id,shared:true};
  }
  return settings.defaultStorageId ? {kind:'department',storageId:settings.defaultStorageId} : {kind:'private'};
}

const notSaved=(place,why,canKeep)=>Object.assign(new Error('Nothing was saved: '+place.name+why+(canKeep ? ', or keep this outcome on this computer.' : '.')),{code:'OUTCOME_STORAGE_UNAVAILABLE'});
/**
 * Refuses, before anything is sent or shown for approval, to save files of an output whose folder can't be used here, or a
 * shared one that this user may only read.
 * `canKeep` is for a new output, which the user may keep on this computer instead.
 */
export function requireFolder(data,company,entry,canKeep=false) {
  if(!entry.record.storageId) return;
  const place=storagePlace(data,company,entry.dir[1],entry.record.storageId);
  try {
    const source=outputContentStore(data,entry);
    if(source.older) source.create();
  } catch(error) {
    if(error.code!=='OUTCOME_STORAGE_UNAVAILABLE') throw error;
    if(error.refused || !place || !isShared(company,place)) throw Object.assign(new Error('Nothing was saved. '+error.message),{code:error.code});
    throw notSaved(place,' isn\'t connected on this computer. Connect it',canKeep);
  }
  requireEditable(data,company,entry,canKeep);
}
/** Refuses when an output's shared folder is one that this user may only read. An older company's storage gets no files, so it doesn't count. */
export function requireEditable(data,company,entry,canKeep=false) {
  const place=entry.record.storageId && storagePlace(data,company,entry.dir[1],entry.record.storageId);
  if(!place || !isShared(company,place)) return;
  const source=outputContentStore(data,entry);
  if(!source.older && !takesFiles(fileURLToPath(source.location([...entry.dir,'revisions'])))) throw notSaved(place,' takes no files from this computer. Ask for permission to edit it',canKeep);
}

/** The departments of these AI employees; [undefined] when none has one, so that the company's own folder still counts. */
function departmentsOf(org,contributorIds) {
  const teams=contributorIds.map(id=>org.teams.find(team=>team.id===org.hires.find(hire=>hire.id===id)?.teamId)?.functionKey);
  const known=[...new Set(teams.filter(Boolean))];
  return known.length ? known : [undefined];
}
/** The shared folders that outcomes of these departments, and `outputs` saved before, are in: each with its `connection`. */
function foldersFor(data,company,org,functionKeys,outputs=[]) {
  const found=new Map(),add=(functionKey,storageId)=>{
    const {functionKeys:keys=[],...known}=found.get(storageId) ?? connection(data,company,storagePlace(data,company,functionKey,storageId));
    found.set(storageId,{...known,functionKeys:[...new Set([...keys,...(functionKey ? [functionKey] : [])])]});
  };
  for(const functionKey of functionKeys) {
    const {shared,storageId}=destination(data,company,functionKey,'deliverable');
    if(shared) add(functionKey,storageId);
  }
  for(const {storageId,functionKey} of outputs) {
    const place=storageId && storagePlace(data,company,functionKey,storageId);
    if(place && isShared(company,place)) add(functionKey,storageId);
  }
  const owner=org.humans.find(({id})=>id===org.ownerId)?.name;
  return [...found.values()].map(folder=>folder.state==='connected' || !owner ? folder : {...folder,owner});
}
/** What a task needs an answer about, as {outcomeFolders}; {} when nothing. It never stops the task. */
export function foldersToConnect(data,company,org,contributorIds,outputs) {
  try {
    const waiting=foldersFor(data,company,org,contributorIds.length ? departmentsOf(org,contributorIds) : [],outputs).filter(({state})=>state!=='connected');
    return waiting.length ? {outcomeFolders:waiting} : {};
  } catch {return {};}
}

/** outcomes-folder: `check`, `connect` and `disconnect`, all on this computer only. */
export function outcomesFolder(data,company,org,action,args) {
  const takes={check:['contributorIds','functionKey'],connect:['storageId','driveRoot','folder'],disconnect:['storageId']}[action];
  requireThat(Object.keys(args).every(field=>takes.includes(field)),'outcomes-folder '+action+' takes only '+takes.join(', '));
  if(action!=='check') return (action==='connect' ? connect : disconnect)(data,company,args);
  const {contributorIds,functionKey}=args;
  requireThat(contributorIds===undefined || (Array.isArray(contributorIds) && functionKey===undefined),'Pass contributorIds, a list, or functionKey');
  requireThat(functionKey===undefined || org.teams.some(team=>team.functionKey===functionKey),'Department does not exist: '+functionKey);
  return {folders:foldersFor(data,company,org,contributorIds ? departmentsOf(org,contributorIds) : [functionKey])};
}
