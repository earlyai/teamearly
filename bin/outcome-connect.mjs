// Connecting the team's shared outcomes folders on this computer, and where a new outcome is saved. Early keeps where a
// folder is below the drive; where that drive is on this computer stays in the user's own config.json and is never sent.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {withCompanyConfigLock} from './company-registry.mjs';
import {companyDefault,companyLocations,configFile,driveAbove,folderProblem,isNoted,isShared,isWhereTheTeamHasIt,outcomeStorageLocations,outcomeStorageSettings,outputContentStore,storagePlace,withConnected} from './outcome-storage.mjs';
import {driveName,findDrives,locateShared,realFolder,sharedAt,takesFiles} from './shared-drives.mjs';
import {json,readConfig,replaceFile,requireThat} from './store.mjs';

const real=folder=>{try {return fs.realpathSync(folder);} catch {return undefined;}};
/** The same for what a user typed: macOS finds a folder with other capitals too, and only its own name is remembered. */
const typed=folder=>{try {return realFolder(folder);} catch {return undefined;}};
const departments=data=>data.dirs(['knowledge','teams']);
/**
 * What this computer remembers for the company: `folders` by place, null for one the user disconnected; `drives` [{drive,
 * root}]; and `at`, by place, what Early had when that folder was connected; see isWhereTheTeamHasIt.
 */
const remembered=(company,settings=readConfig(configFile()))=>({settings,folders:settings.outcomeStorage?.[company.id] ?? {},drives:settings.sharedDrives?.[company.id] ?? [],at:settings.sharedPaths?.[company.id] ?? {}});
/** Whether a folder is this place's own, which only its ID file proves. */
const isItsOwn=(data,company,place,folder)=>{
  try {return typeof folder==='string' && !folderProblem(data,company,place,folder);} catch {return false;}
};
/** Whether a folder has nothing to do with the private company folder: neither in it nor around it. */
export const isApart=(data,root)=>root!==data.root && !root.startsWith(data.root+path.sep) && !data.root.startsWith(root+path.sep);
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
 * - a folder that was connected (`bound`) is looked for only when the team moved it since, and it was at its shared path
 *   then (`at.driveRoot`): in that same drive, unless the team moved it to another kind of drive. In any other case what
 *   is there is a copy, however long the folder is away;
 * - for any other, every drive it can be in has to be there, only one of them may have it, and no folder around that one.
 */
function findKnown(data,company,place,drives,bound,at) {
  if(!place.path) return undefined;
  const same=drives.filter(({drive})=>drive===place.drive).map(({root})=>root);
  let roots=same;
  if(bound) {
    if(at?.root!==bound || !at.driveRoot || isNoted(at,place,bound)) return undefined;
    if(at.drive===place.drive) roots=[at.driveRoot];
  }
  if(!roots.every(root=>real(root))) return undefined;
  const found=roots.flatMap(root=>{const folder=exactlyIn(data,company,place,root);return folder ? [{root:folder,driveRoot:root}] : [];});
  const [one]=found;
  if(!one || new Set(found.map(({root})=>root)).size>1 || !isApart(data,one.root)) return undefined;
  for(let up=path.dirname(one.driveRoot);up!==path.dirname(up);up=path.dirname(up)) if(exactlyIn(data,company,place,up)) return undefined;
  return one;
}
/**
 * How a place is connected on this computer. `state` is 'connected' (with `root`), 'needs-folder' (never connected here),
 * 'disconnected' (by the user), 'folder-missing' (it was connected, or its drive is known, and the folder isn't there) or
 * 'folder-moved' (`folder` is connected, but the team has another place for it now, so nothing more is saved there).
 * All but the first come with what the user needs to answer: its name, its shared path and the drives found here.
 */
export function connection(data,company,place) {
  const {settings,folders,drives}=remembered(company),bound=folders[place.id],isOwn=isItsOwn(data,company,place,bound);
  if(isOwn && isWhereTheTeamHasIt(company,place,bound,settings)) return {state:'connected',storageId:place.id,name:place.name,root:bound};
  return {...(isOwn ? {folder:bound} : {}),state:isOwn ? 'folder-moved' : bound===null ? 'disconnected' : bound || drives.some(({drive})=>drive===place.drive) ? 'folder-missing' : 'needs-folder',storageId:place.id,name:place.name,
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
 * It also notes what Early has for a folder that is just where the team has it, when that isn't noted yet.
 */
export function connectKnown(data,company) {
  const {settings,folders,drives,at}=remembered(company);
  const found=allPlaces(data,company).flatMap(place=>{
    const bound=folders[place.id];
    if(bound===null || !place.path) return [];
    if(bound && !isNoted(at[place.id],place,bound) && isItsOwn(data,company,place,bound) && isWhereTheTeamHasIt(company,place,bound,settings)) {
      return [{place,bound,root:bound,driveRoot:driveAbove(bound,place.path)}];
    }
    const known=findKnown(data,company,place,drives,bound,at[place.id]);
    return known ? [{place,bound,...known,isNew:true}] : [];
  });
  if(!found.length) return [];
  return withCompanyConfigLock(configFile(),()=>{
    const now=remembered(company),mine=found.filter(({place,bound})=>now.folders[place.id]===bound);
    if(mine.length) remember(company,now,mine.map(({place,root,driveRoot})=>({id:place.id,root,place,driveRoot})));
    return mine.filter(({isNew})=>isNew).map(({place})=>place.name);
  });
}
/** Saves `connected` (see withConnected), and the drive that the user showed. */
function remember(company,{settings,drives},connected,drive) {
  const known=drive && !drives.some(item=>item.drive===drive.drive && item.root===drive.root) ? [...drives,drive] : drives;
  replaceFile(configFile(),json({...withConnected(settings,company,connected),...(known.length ? {sharedDrives:{...settings.sharedDrives,[company.id]:known}} : {})}));
}

const placeOf=(data,company,storageId)=>{
  const place=allPlaces(data,company).find(({id})=>id===storageId);
  requireThat(place,'No outcomes folder of this company has this ID');
  return place;
};
/** Connects a place at the folder the user named: `driveRoot`, where their drive starts, or `folder`, the shared folder itself. */
function connect(data,company,{storageId,driveRoot,folder}) {
  requireThat((driveRoot===undefined)!==(folder===undefined),'Pass driveRoot or folder: where the drive starts on this computer, or the shared folder itself');
  const given=driveRoot ?? folder;
  requireThat(typeof given==='string' && path.isAbsolute(given),'Pass an existing absolute folder');
  const place=placeOf(data,company,storageId),there=typed(given);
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
  const start=driveRoot!==undefined ? there : driveAbove(root,place.path);
  withCompanyConfigLock(configFile(),()=>remember(company,remembered(company),[{id:place.id,root,place,driveRoot:start}],start && {drive:place.drive,root:start}));
  return {status:'connected',storageId:place.id,name:place.name,root,...(takesFiles(root) ? {} : {readOnly:true}),alsoConnected:connectKnown(data,company)};
}
/** Connects a folder that this user just chose for the team: `chosen` is {id, root, driveRoot?, place}. */
export function connectChosen(company,chosen) {
  withCompanyConfigLock(configFile(),()=>remember(company,remembered(company),[chosen],chosen.driveRoot && {drive:chosen.place.drive,root:chosen.driveRoot}));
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
const notConnectedHere=(place,canKeep)=>notSaved(place,' isn\'t connected on this computer. Connect it',canKeep);
/** Refuses a folder that the team moved away from: what is saved there, no teammate would find. */
function requireCurrent(company,place,root,canKeep) {
  if(place && isShared(company,place) && !isWhereTheTeamHasIt(company,place,root)) throw notConnectedHere(place,canKeep);
}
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
    throw notConnectedHere(place,canKeep);
  }
  requireEditable(data,company,entry,canKeep);
}
/** Refuses when an output's shared folder is one that this user may only read. An older company's storage gets no files, so it doesn't count. */
export function requireEditable(data,company,entry,canKeep=false) {
  const place=entry.record.storageId && storagePlace(data,company,entry.dir[1],entry.record.storageId);
  if(!place || !isShared(company,place)) return;
  const source=outputContentStore(data,entry);
  if(!source.older) requireCurrent(company,place,source.root,canKeep);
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
