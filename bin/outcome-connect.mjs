// Connecting the team's shared outcomes folders on this computer, and where a new outcome is saved. Early keeps where a
// folder is below the drive; where that drive is on this computer stays in the user's own config.json and is never sent.
import { disk as fs } from './memory.mjs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {withCompanyConfigLock} from './company-registry.mjs';
import {companyDefault,companyLocations,configFile,drivesOfKind,folderProblem,hasMoved,isNoted,isShared,isWhereTheTeamHasIt,isWithoutFolder,outcomeStorageLocations,outcomeStorageSettings,outputContentStore,placeIdOf,startOfDrive,storagePlace,THIS_COMPUTER,withConnected} from './outcome-storage.mjs';
import {requireDepartmentHead} from './department-knowledge.mjs';
import {chosenAddress,hasAddresses,keepsAddresses} from './drive-links.mjs';
import {driveName,findDrives,locateShared,OWN_FOLDER,realFolder,sharedAt,takesFiles,teamFolder} from './shared-drives.mjs';
import {below} from './shared-path.mjs';
import {json,readConfig,replaceFile,requireThat} from './store.mjs';
import {connectLocal,suggestLocal} from './this-computer.mjs';
import {isMovedPlace,isOldRecord,isPrevious} from './moved-folder.mjs';

const real=folder=>{try {return fs.realpathSync(folder);} catch {return undefined;}};
/** The same for what a user typed: macOS finds a folder with other capitals too, and only its own name is remembered. */
const typed=folder=>{try {return realFolder(folder);} catch {return undefined;}};
const departments=data=>data.dirs(['knowledge','teams']);
/**
 * What this computer remembers for the company: `folders` by place, null for one the user disconnected; `drives` [{drive,
 * root}]; and `at`, by place, what Early had when that folder was connected; see isWhereTheTeamHasIt.
 */
const remembered=(company,settings=readConfig(configFile()))=>({settings,folders:settings.outcomeStorage?.[company.id] ?? {},drives:settings.driveStarts?.[company.id] ?? [],at:settings.sharedPlaces?.[company.id] ?? {}});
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
 * Where the drive starts that is certainly the team's, for a place in this kind of drive, or undefined: `from`, or else the
 * one that the user showed. With another drive of that kind here, the team's folder can as well be in that one, or on its
 * way there. Only the user's own area doesn't count beside a drive that is found and shared.
 */
function certainStart(company,place,settings,from) {
  const {shown,here}=drivesOfKind(place.drive,company,settings),start=from ?? shown[0]?.root;
  const isTeams=here.some(({root,personal})=>root===start && !personal);
  return [...shown,...here].some(({root,personal})=>root!==start && !(isTeams && personal)) ? undefined : start;
}
/** Whether a folder around this start of a drive has the place's folder at the shared path too: then the drive can start there. */
function isAroundToo(data,company,place,driveRoot) {
  for(let up=path.dirname(driveRoot);up!==path.dirname(up);up=path.dirname(up)) if(exactlyIn(data,company,place,up)) return true;
  return false;
}
/**
 * The place's folder, where it can be connected without a question, or undefined. An ID file is copied with its folder, so
 * a backup or a drive that no longer syncs has one too. So only the shared path itself counts, in the drive that is
 * certainly the team's, and no folder around that drive may have it too. A folder that was connected (`bound`) is looked
 * for only when the team moved it since, and it was at its shared path then (`at.driveRoot`): in that same drive, unless
 * the team moved it to another kind of drive. In any other case what is there is a copy, however long the folder is away.
 */
function findKnown(data,company,place,settings,bound,at) {
  if(!place.path || (bound && (!at?.driveRoot || !hasMoved(at,place,bound)))) return undefined;
  const driveRoot=certainStart(company,place,settings,bound && at.drive===place.drive ? at.driveRoot : undefined),root=driveRoot && exactlyIn(data,company,place,driveRoot);
  return root && isApart(data,root) && !isAroundToo(data,company,place,driveRoot) ? {root,driveRoot} : undefined;
}
/**
 * How a place is connected on this computer. `state` is 'connected' (with `root`), 'needs-folder' (never connected here),
 * 'disconnected' (by the user), 'folder-missing' (it was connected, or its drive is certain, and the folder isn't there),
 * 'folder-moved' (`folder` is connected, but the team has another place for it now) or 'confirm-folder' (`folder` is
 * connected, but nothing here says whether it is the team's or an old copy). Nothing more is saved there in the last two.
 * All but the first come with what the user needs to answer: its name, its shared path and the drives found here.
 */
export function connection(data,company,place) {
  const {settings,folders,at}=remembered(company),bound=folders[place.id],isOwn=isItsOwn(data,company,place,bound);
  if(isOwn && isWhereTheTeamHasIt(company,place,bound,settings)) return {state:'connected',storageId:place.id,name:place.name,root:bound};
  if(place.kind==='local') return {state:bound===null ? 'disconnected' : bound ? 'folder-missing' : 'needs-folder',storageId:place.id,name:place.name,onlyHere:true,
    ...(bound ? {folder:bound} : {}),suggested:suggestLocal(company.name,[company.earlyCompanyId])};
  return {...(isOwn ? {folder:bound} : {}),state:isOwn ? hasMoved(at[place.id],place,bound) ? 'folder-moved' : 'confirm-folder' : bound===null ? 'disconnected' : bound || (place.path && certainStart(company,place,settings)) ? 'folder-missing' : 'needs-folder',storageId:place.id,name:place.name,
    ...(place.path ? {path:place.path,drive:place.drive,driveName:driveName(place.drive),
      suggestions:findDrives().filter(({drive})=>drive===place.drive).map(({root,personal})=>({root,personal}))} : {suggestions:[]})};
}

/** Every place of the company and its departments. */
const allPlaces=(data,company)=>[...(isWithoutFolder(company) ? [storagePlace(data,company,undefined,THIS_COMPUTER)] : []),...(companyLocations(company) ?? []).map(({id})=>storagePlace(data,company,undefined,id)),
  ...departments(data).flatMap(fn=>{
    try {return outcomeStorageSettings(data,fn).locations.map(({id})=>storagePlace(data,company,fn,id));} catch {return [];}
  })];

/**
 * Connects, without a question, each place whose folder is in a drive that the user showed before: a second department's,
 * or one that the team renamed or moved in the drive. Never one the user disconnected. Returns the names of those it connected.
 * It also notes what Early has for a folder that is just where the team has it, when that isn't noted yet, and that the
 * team moved one that can't be followed: that stays until the user answers or it can be followed, whatever Early has later.
 */
export function connectKnown(data,company) {
  const {settings,folders,at}=remembered(company);
  const found=allPlaces(data,company).flatMap(place=>{
    const bound=folders[place.id];
    if(bound===null || !place.path) return [];
    if(bound && !isNoted(at[place.id],place,bound) && isItsOwn(data,company,place,bound) && isWhereTheTeamHasIt(company,place,bound,settings)) {
      return [{place,bound,root:bound,driveRoot:startOfDrive(bound,place)}];
    }
    const known=findKnown(data,company,place,settings,bound,at[place.id]);
    if(known) return [{place,bound,...known,isNew:true}];
    const was=at[place.id];
    return bound && hasMoved(was,place,bound) && !was.moved ? [{place:{id:place.id,path:was.path,drive:was.drive},bound,root:bound,driveRoot:was.driveRoot,moved:true}] : [];
  });
  if(!found.length) return [];
  return withCompanyConfigLock(configFile(),()=>{
    // What the user answered meanwhile stays, also a yes for the same folder: that changes only its note.
    const now=remembered(company),mine=found.filter(({place:{id},bound})=>now.folders[id]===bound && json(now.at[id] ?? null)===json(at[id] ?? null));
    if(mine.length) remember(company,now,mine.map(({place,root,driveRoot,moved})=>({id:place.id,root,place,driveRoot,moved})));
    return mine.filter(({isNew})=>isNew).map(({place})=>place.name);
  });
}
/** Saves `connected` (see withConnected), and the drive that the user showed. */
function remember(company,{settings,drives},connected,drive) {
  const known=drive && !drives.some(item=>item.drive===drive.drive && item.root===drive.root) ? [...drives,drive] : drives;
  replaceFile(configFile(),json({...withConnected(settings,company,connected),...(known.length ? {driveStarts:{...settings.driveStarts,[company.id]:known}} : {})}));
}

const placeOf=(data,company,storageId)=>{
  const place=allPlaces(data,company).find(({id})=>id===storageId);
  requireThat(place,'No outcomes folder of this company has this ID');
  return place;
};
/** Connects a place at the folder the user named: `driveRoot`, where their drive starts, or `folder`, the shared folder itself. */
function connect(data,company,{storageId,driveRoot,folder,create}) {
  if(storageId===THIS_COMPUTER && isWithoutFolder(company)) {
    requireThat(driveRoot===undefined,'Pass folder, the folder for outcomes on this computer');
    return {status:'connected',storageId,name:storagePlace(data,company,undefined,storageId).name,root:connectLocal(company,{root:folder,create})};
  }
  requireThat(create===undefined,'create is only for the folder for outcomes on this computer');
  requireThat((driveRoot===undefined)!==(folder===undefined),'Pass driveRoot or folder: where the drive starts on this computer, or the shared folder itself');
  const given=driveRoot ?? folder;
  requireThat(typeof given==='string' && path.isAbsolute(given),'Pass an existing absolute folder');
  const place=placeOf(data,company,storageId),there=typed(given);
  requireThat(there && fs.statSync(there).isDirectory(),'There is no folder at '+given+'. Nothing was changed');
  let root=there;
  if(driveRoot!==undefined) {
    requireThat(place.path,'Early doesn\'t have where '+place.name+' is in the drive. Pick the folder itself');
    root=exactlyIn(data,company,place,there);
    // The same when the drive can start elsewhere: this is inside a drive that is found here, or a folder around it has the path too.
    const starts=findDrives().map(({drive,root:found})=>({drive,root:typed(found)})),canBeWrong=()=>!starts.some(found=>found.drive===place.drive && found.root===there) &&
      (starts.some(found=>found.root && below(there,found.root)!==undefined) || isAroundToo(data,company,place,there));
    const near=root ? canBeWrong() ? root : undefined : nearIn(data,company,place,there);
    if(near) return {status:'found-elsewhere',storageId:place.id,name:place.name,folder:near};
    requireThat(root,'I can\'t find "'+place.path+'" there. Check that '+driveName(place.drive)+' is running and that you have access to the folder, or pick the folder itself. Nothing was changed');
  }
  requireThat(isApart(data,root),'Outcome storage must be outside the company folder and its ancestors');
  const why=folderProblem(data,company,place,root);
  requireThat(!why,why+' Nothing was changed');
  // The folder itself shows where the drive starts only when that is a drive that is found here: an old copy's path can end the same.
  const start=driveRoot ? there : place.path && drivesOfKind(place.drive,company,{}).here.map(found=>found.root).find(found=>found===startOfDrive(root,place));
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
  // Without a working copy, a working file goes with its task.
  if(outputKind==='working' && isWithoutFolder(company)) return {kind:'private'};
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
  const storageId=placeIdOf(company,entry);
  if(!storageId) return;
  const place=storagePlace(data,company,entry.dir[1],storageId);
  try {
    const source=outputContentStore(data,entry);
    if(source.older) source.create();
  } catch(error) {
    if(error.code!=='OUTCOME_STORAGE_UNAVAILABLE') throw error;
    if(place?.kind==='local') {
      const {folder,suggested}=connection(data,company,place);
      throw Object.assign(new Error('Nothing was saved: '+(folder ? 'the folder for outcomes on this computer, '+folder+', isn\'t there now. Connect it where it is, or choose a folder on this computer' : 'choose a folder on this computer for this outcome first')+
        ', for example '+suggested.root),{code:error.code});
    }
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
    const {kind,shared,storageId}=destination(data,company,functionKey,'deliverable');
    if(shared) add(functionKey,storageId); else if(kind==='private' && isWithoutFolder(company)) add(functionKey,THIS_COMPUTER);
  }
  for(const {storageId,functionKey} of outputs) {
    const place=storageId && storagePlace(data,company,functionKey,storageId);
    if(place && isShared(company,place)) add(functionKey,storageId);
  }
  const owner=org.humans.find(({id})=>id===org.ownerId)?.name;
  return [...found.values()].map(folder=>folder.state==='connected' || folder.onlyHere || !owner ? folder : {...folder,owner});
}
/** What a task needs an answer about, as {outcomeFolders}; {} when nothing. It never stops the task. */
export function foldersToConnect(data,company,org,contributorIds,outputs) {
  try {
    const waiting=foldersFor(data,company,org,contributorIds.length ? departmentsOf(org,contributorIds) : [],outputs).filter(({state})=>state!=='connected');
    return waiting.length ? {outcomeFolders:waiting} : {};
  } catch {return {};}
}

/** Whether this is the folder that the company was in before it moved to Early. */
const isMoved=(company,place,root)=>isMovedPlace(place.id) || isPrevious(root,company,configFile());
/**
 * A brand or other knowledge file in the company folder, by its path there: the one the team shares, or else the one on this
 * computer. Only a file that is really in it, and none of TeamEarly's own.
 */
export function readCompanyFile(data,parts) {
  const company=data.load(['company.json']),shared=companyDefault(company),place=storagePlace(data,company,undefined,shared?.id ?? THIS_COMPUTER);
  requireThat(place,'This company has no company folder');
  const {state,root}=connection(data,company,place);
  requireThat(state==='connected',(place.kind==='local' ? 'The company folder' : 'The company folder, '+place.name+',')+' isn\'t connected on this computer');
  const name=parts.join('/'),isOwn=item=>item.toLowerCase()===OWN_FOLDER,isOld=at=>isMoved(company,place,root) && isOldRecord(at);
  requireThat(parts.length && parts.every(part=>part && !part.startsWith('.') && !/[\\:]/.test(part)) && !isOwn(parts[0]) && !isOld(parts),'Name a file in the company folder by its path there');
  const file=path.join(root,...parts),found=real(file),inside=found && below(found,root);
  requireThat(inside && fs.lstatSync(file).isFile() && !isOwn(inside.split(path.sep)[0]) && !isOld(inside.split(path.sep)),'There is no file "'+name+'" in the company folder');
  return fs.readFileSync(found,'utf8');
}

/** Whether `by` may change where these outcomes go: the owner for the company's folder, and its head or the CEO for a department's. */
function mayChange(org,place,by) {
  if(place.kind==='company') return by===org.ownerId;
  try {requireDepartmentHead(org,place.functionKey,by);return true;} catch {return false;}
}
/**
 * The same folders, with `addLink` for one that has no address on the web although it can: who may change it is asked, but
 * never while Google Drive is still syncing the folder. It only reads, since a check doesn't show that the user saw the
 * question: a saved address ends it, or skipLink. Nothing that goes wrong here stops a check.
 */
function withAddLink(data,company,org,folders,by) {
  if(!by || !keepsAddresses(company)) return folders;
  try {
    // Not `outcomeLinksAsked`, which an earlier build wrote before the user had answered.
    const skipped=readConfig(configFile()).outcomeLinksSkipped?.[company.id] ?? [];
    const canAdd=({state,storageId,root,functionKeys})=>{
      const place=state==='connected' && !skipped.includes(storageId) && storagePlace(data,company,functionKeys[0],storageId);
      if(!place || !place.path || place.address || !hasAddresses(place.drive) || !mayChange(org,place,by)) return false;
      try {
        // Chosen again it has to be the same place for everyone, also when this user has the folder elsewhere in the drive.
        const here=teamFolder({root}),{tries,askAddress}=chosenAddress(company,here,undefined,place);
        return here.path===place.path && here.drive===place.drive && Boolean(tries[0] || askAddress);
      } catch {return false;}
    };
    return folders.map(folder=>canAdd(folder) ? {...folder,addLink:true} : folder);
  } catch {return folders;}
}
/** Remembers on this computer that the user wants no address for this folder, so that `addLink` doesn't come again. */
function skipLink(data,company,{storageId}) {
  const {id}=placeOf(data,company,storageId);
  withCompanyConfigLock(configFile(),()=>{
    const settings=readConfig(configFile()),all=settings.outcomeLinksSkipped,skipped=Array.isArray(all?.[company.id]) ? all[company.id] : [];
    if(!skipped.includes(id)) replaceFile(configFile(),json({...settings,outcomeLinksSkipped:{...all,[company.id]:[...skipped,id]}}));
  });
  return {status:'skipped',storageId:id};
}

/** outcomes-folder: `check`, `connect`, `disconnect` and `skip-link`, all on this computer only. */
export function outcomesFolder(data,company,org,action,args,by) {
  const takes={check:['contributorIds','functionKey'],connect:['storageId','driveRoot','folder','create'],disconnect:['storageId'],'skip-link':['storageId']}[action];
  requireThat(Object.keys(args).every(field=>takes.includes(field)),'outcomes-folder '+action+' takes only '+takes.join(', '));
  if(action!=='check') return {connect,disconnect,'skip-link':skipLink}[action](data,company,args);
  const {contributorIds,functionKey}=args;
  requireThat(contributorIds===undefined || (Array.isArray(contributorIds) && functionKey===undefined),'Pass contributorIds, a list, or functionKey');
  requireThat(functionKey===undefined || org.teams.some(team=>team.functionKey===functionKey),'Department does not exist: '+functionKey);
  return {folders:withAddLink(data,company,org,foldersFor(data,company,org,contributorIds ? departmentsOf(org,contributorIds) : [functionKey]),by)};
}
