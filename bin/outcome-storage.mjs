import {markdownPreview} from './markdown-preview.mjs';
import {withCompanyConfigLock} from './company-registry.mjs';
import { disk as fs } from './memory.mjs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {companySettings} from './company-settings.mjs';
import {isWorkingOutput} from './output-kind.mjs';
import {SAVED,taskFolder,useTaskFolder} from './task-files.mjs';
import {digest,guardFolder,id,json,key,readConfig,replaceFile,requireThat,store} from './store.mjs';
import {requireDepartmentHead} from './department-knowledge.mjs';
import {nextRecordMetadata} from './record-metadata.mjs';
import {knowledgeStorageLabelProblem,normalizedName} from './early-limits.mjs';
import {driveName,findDrives,realFolder,takesFiles,teamFolder} from './shared-drives.mjs';
import {keptInEarly} from './backend.mjs';
import {approvedOf,chosenAddress,isAddress} from './drive-links.mjs';
import {sharedPathProblem} from './shared-path.mjs';
import {isMovedPlace,isPrevious,movedGuard,movedPlaceId} from './moved-folder.mjs';

export const configFile=()=>process.env.EARLY_TEAMS_CONFIG || path.join(os.homedir(),'.config','early-teams','config.json');
const settingsPath=fn=>['knowledge','teams',key(fn),'outcome-storage.json'];
// `scope` is the company ID that names the company's folder in the storage, and that its ID file (storage.json) repeats.
const prefix=(scope,fn,storageId)=>['early-teams',key(scope),key(fn),'outcomes',key(storageId)];
const identity=(scope,fn,storageId)=>({companyId:scope,functionKey:fn,storageId});
/**
 * The ID a new location's folder is named with: a company opened from Early has a different ID of its own on each
 * computer, so there it is Early's, which all of them know.
 */
export const companyScope=company=>isFromEarly(company) ? company.earlyCompanyId : company.id;
const isFromEarly=company=>company.openedFromEarly===true && Boolean(company.earlyCompanyId);
/** The ID of its own that this company has or had on this computer, and that names the folders made with it: without a working copy, the one from before it moved. */
const ownId=company=>company.formerId ?? company.id;
/**
 * The company's own folder, for every department: named with Early's ID, and without the storage's, so that paths on
 * Windows stay short. Its ID file has the storage's. Copies of a company folder are different companies in Early, so
 * nothing else can prove whose it is, and nothing has to.
 */
const companyMarker=company=>['early-teams',key(company.earlyCompanyId),'storage.json'];
const isNamed=(root,company,storageId)=>{
  try {return fs.realpathSync(root)===root && json(store(root).load(companyMarker(company)))===json({companyId:company.earlyCompanyId,storageId});} catch {return false;}
};
/** Whether this folder is this place's. The one that the company was in before it moved to Early has no ID file until its first new outcome. */
const isCompanyFolder=(root,company,storageId)=>isNamed(root,company,storageId) || (isMovedPlace(storageId) && isUnnamed(root,companyMarker(company)) && movedPlaceId(root,company,configFile())===storageId);
const isUnnamed=(root,marker)=>{try {return fs.realpathSync(root)===root && store(root).read(marker,true)===undefined;} catch {return false;}};
/** The place of outcomes that are only on this computer, of a company without a working copy; see this-computer.mjs. No record ever names it. */
export const THIS_COMPUTER='this-computer';
const localMarker=company=>['early-teams',key(company.earlyCompanyId),'this-computer.json'];
const isNamedLocal=(root,company)=>{
  try {return fs.realpathSync(root)===root && json(store(root).load(localMarker(company)))===json({companyId:company.earlyCompanyId});} catch {return false;}
};
export const isLocalFolder=(root,company)=>isNamedLocal(root,company) || (isUnnamed(root,localMarker(company)) && isPrevious(root,company,configFile()));
/** Writes the ID file of such a folder. */
export function nameLocalFolder(root,company) {
  if(!isNamedLocal(root,company)) store(root).write(localMarker(company),json({companyId:company.earlyCompanyId}));
}
/** Whether this company has no folder here, so that its files need places of their own. */
export const isWithoutFolder=company=>companySettings(configFile(),company.id)!==undefined;
/** Where an output is: its storage, or this computer's own folder for a result that names none. Undefined for a file in the working copy or, without one, of a task. */
export const placeIdOf=(company,entry)=>entry.record.storageId ?? (isWithoutFolder(company) && !isWorkingOutput(entry.record,entry.dir[2]) ? movedPlaceOf(company,entry) ?? THIS_COMPUTER : undefined);
/**
 * The shared folder that an outcome without a storage was in before the company moved to Early, or undefined for one that was
 * only kept on a computer since. The folder itself tells; without it here, when the outcome was made.
 */
function movedPlaceOf(company,{dir,record}) {
  const place=companyLocations(company)?.find(({id:storageId})=>isMovedPlace(storageId));
  // One that is being saved for the first time isn't an older one.
  if(!place || !record.revisions?.length) return undefined;
  const settings=readConfig(configFile()),root=settings.outcomeStorage?.[company.id]?.[place.id] ?? settings.companies?.find(entry=>entry.id===company.id)?.previousWorkspace;
  if(root && fs.existsSync(root)) return store(root).isFile([...dir,'output.json']) ? place.id : undefined;
  return Date.parse(record.recordMetadata?.createdAt)>=Date.parse(company.movedAt) ? undefined : place.id;
}
const UNFINISHED='TeamEarly\'s file in this folder can\'t be read, so the folder probably hasn\'t finished syncing. Try again when it has. Nothing was changed';
/** The storage that the company's ID file in this folder names, or undefined when it has none. One that isn't whole is never replaced. */
export function companyFolderId(root,company) {
  const text=store(root).read(companyMarker(company),true);
  if(text===undefined) return movedPlaceId(root,company,configFile());
  let storageId;
  try {storageId=key(JSON.parse(text).storageId);} catch {/* As below. */}
  requireThat(storageId && isCompanyFolder(root,company,storageId),UNFINISHED);
  return storageId;
}
/** Writes the company's ID file in a folder that has none. */
export function nameCompanyFolder(root,company,storageId) {
  if(isUnnamed(root,companyMarker(company))) store(root).create(companyMarker(company),json({companyId:company.earlyCompanyId,storageId}));
  requireThat(companyFolderId(root,company)===storageId,'Someone else chose this folder at the same moment. Nothing was changed; preview and approve again');
}
/** The same for a department's new storage. */
export function nameDepartmentFolder(root,company,functionKey,storageId) {
  if(!storageScope(root,{company,functionKey,storageId})) store(root).create(markerOf(companyScope(company),functionKey,storageId),json(identity(companyScope(company),functionKey,storageId)));
}
/** Why a folder with this storage ID, or none, can't be the one at `folder`'s shared path, given the places in Early. */
export function folderIdProblem(list,folder,storageId) {
  const there=list.find(place=>place.path===folder.path && place.drive===folder.drive);
  return !there || there.id===storageId ? undefined : 'The team already uses "'+folder.path+'" in '+driveName(folder.drive)+
    ', but this folder isn\'t that one, or it hasn\'t finished syncing. Try again when it has, or choose another folder. Nothing was changed';
}
/** The departments that have this storage. */
export const departmentsWith=(data,storageId)=>data.dirs(['knowledge','teams']).filter(fn=>{try {return outcomeStorageSettings(data,fn).locations.some(v=>v.id===storageId);} catch {return false;}});
const isStorageHere=(root,data,company,functionKey,storageId)=>Boolean(storageScope(root,{company,functionKey,storageId,notScope:olderCompanyId(data,company)}));
/** The department's storage that is in this folder already: one it has, or one that Early didn't accept before. */
function departmentFolderId(root,data,company,functionKey,locations) {
  const known=locations.find(({id:storageId})=>isStorageHere(root,data,company,functionKey,storageId));
  if(known) return known.id;
  const scope=companyScope(company),folder=store(root);
  return folder.dirs(['early-teams',key(scope),key(functionKey),'outcomes']).find(storageId=>isStorage(folder,scope,functionKey,storageId));
}
/** Where a department's outputs are in a storage of this kind. */
const outputsBase=(kind,scope,fn,storageId)=>['company','local'].includes(kind) ? ['early-teams',key(scope),'company-outcomes',key(fn)] : prefix(scope,fn,storageId);
const markerOf=(scope,fn,storageId)=>[...prefix(scope,fn,storageId),'storage.json'];
const isStorage=(folder,scope,fn,storageId)=>{
  try {return json(folder.load(markerOf(scope,fn,storageId)))===json(identity(scope,fn,storageId));} catch {return false;}
};
/** Under Early's ID, the ID file that says which folder in `early-teams` holds this storage, when it is named with another ID. */
const pointer=(company,fn,storageId,scope)=>({...identity(companyScope(company),fn,storageId),folder:scope});
/**
 * Whether another company in Early says that this storage in the folder named `scope` is its own. Copies of one company
 * folder have the same ID, so when each moved to Early as a company of its own, both find a folder with "their" ID.
 */
const namedByAnother=(folder,company,fn,storageId,scope)=>folder.dirs(['early-teams']).some(other=>{
  if(other===scope || other===companyScope(company)) return false;
  try {return json(folder.load(markerOf(other,fn,storageId)))===json({...identity(other,fn,storageId),folder:scope});} catch {return false;}
});
/**
 * The ID that names this storage's folder in `root`, or null when nothing proves that it is this company's: a folder
 * named with Early's ID or this copy's own, or the one that the ID file under Early's ID names. A folder made before
 * companies opened from Early used Early's ID is named with the ID on the computer that made it. That it holds the same
 * storage is no proof: after a move as a new company it is the older company's. `notScope` is that company's ID, where known.
 * Nor is any ID but Early's when another company in Early names the same folder.
 */
export function storageScope(root,{company,functionKey,storageId,notScope}) {
  const folder=store(root),shared=companyScope(company);
  const matches=scope=>scope!==notScope && isStorage(folder,scope,functionKey,storageId) &&
    (scope===shared || !isFromEarly(company) || !namedByAnother(folder,company,functionKey,storageId,scope));
  const own=[shared,ownId(company)].find(matches);
  if(own) return own;
  if(!isFromEarly(company)) return null;
  try {
    const saved=folder.load(markerOf(shared,functionKey,storageId)),scope=key(saved.folder);
    return json(saved)===json(pointer(company,functionKey,storageId,scope)) && matches(scope) ? scope : null;
  } catch {return null;}
}
/** Whether an ID file is one that TeamEarly wrote whole. An empty or cut-off one says nothing, and would stop every other computer. */
function isWhole(folder,scope,fn,storageId) {
  const text=folder.read(markerOf(scope,fn,storageId));
  try {
    const saved=JSON.parse(text),own=identity(scope,fn,storageId);
    return json(saved)===json(own) || json(saved)===json({...own,folder:key(saved.folder)});
  } catch {return false;}
}
/**
 * Says under Early's ID which folder this storage is in, when that has this copy's own ID. Only this copy can know it.
 * A damaged ID file is written again; one that names another folder never is.
 */
function nameFolder(root,company,fn,storageId) {
  const shared=companyScope(company),own=ownId(company),folder=store(root),file=markerOf(shared,fn,storageId);
  if(shared===own || !isStorage(folder,own,fn,storageId) || namedByAnother(folder,company,fn,storageId,own)) return;
  if(folder.isFile(file) && isWhole(folder,shared,fn,storageId)) return;
  folder.write(file,json(pointer(company,fn,storageId,own)));
}
/** nameFolder for every location connected on this computer. One that can't be written now is tried at the next refresh. */
export function nameFolders(data,company) {
  if(companyScope(company)===ownId(company)) return;
  const connected=readConfig(configFile()).outcomeStorage?.[company.id] ?? {};
  for(const fn of data.dirs(['knowledge','teams'])) {
    let locations=[];
    try {({locations}=outcomeStorageSettings(data,fn));} catch {/* Said where this department is used. */}
    for(const {id:storageId} of locations) if(connected[storageId]) {
      try {nameFolder(connected[storageId],company,fn,storageId);} catch {/* The drive may be away, or only for reading. */}
    }
  }
}
export const OLDER_FOLDER='This folder belongs to the company as it was before it moved to Early as a new one, so nothing is added there. Choose a new outcomes folder for the department.';
const SHARED_BY_COPIES='Another company in Early uses this folder too: both started from copies of the same company folder. So that their files don\'t mix, nothing is read or saved there. Choose a new outcomes folder for the department.';
const NO_MATCH='Folder does not match this outcome storage';
/** Why a folder was refused, for the user. */
function refusal(root,{company,functionKey,storageId,notScope}) {
  const folder=store(root);
  let others=[];
  try {others=folder.dirs(['early-teams']).filter(scope=>isStorage(folder,scope,functionKey,storageId));} catch {/* Such as a link, which is never followed. */}
  if(notScope && others.includes(notScope)) return OLDER_FOLDER;
  if(isFromEarly(company) && others.some(scope=>namedByAnother(folder,company,functionKey,storageId,scope))) return SHARED_BY_COPIES;
  return others.length && isFromEarly(company) ? 'This folder isn\'t confirmed to be this company\'s. Ask the person who connected it first to update TeamEarly and refresh this company, then try again. If it is still refused, choose a new outcomes folder for the department.'
    : NO_MATCH;
}
/** The ID of the company this one was before it moved to Early as a new one, on the computer that has its older folder. */
function olderCompanyId(data,company) {
  const previous=previousWorkspaceOf(data.root,company.id);
  if(!previous) return undefined;
  try {const {id:older}=store(previous).load(['company.json']);return older===ownId(company) ? undefined : older;} catch {return undefined;}
}
/** The company's folder for this storage in `root`: {scope}, or {why} it was refused. */
function ownFolder(data,root,{company,functionKey,storageId}) {
  const ask={company,functionKey,storageId,notScope:olderCompanyId(data,company)};
  requireThat(fs.realpathSync(root)===root,'Outcome storage path changed');
  const scope=storageScope(root,ask);
  return scope ? {scope} : {why:refusal(root,ask)};
}
/**
 * Why a file that was held back may not be written in its shared folder now, or undefined when it may: the same check as
 * for a save. `guard` is that storage's ID file, or `root` itself while the folder is being chosen and has none yet.
 */
export function heldRefusal(data,company,{root,guard,storageId}) {
  if(readConfig(configFile()).outcomeStorage?.[company.id]?.[storageId]===null) return 'You disconnected this folder on this computer. Its files are kept here until you connect it again.';
  if(guard===root) return undefined;
  const at=path.relative(root,guard).split(path.sep),place=companyPlace(company,storageId),here=place ?? storagePlace(data,company,at[2],storageId);
  if(here && !isWhereTheTeamHasIt(company,here,root)) return 'The team\'s outcomes folder is now '+whereIs(here)+', which isn\'t connected on this computer. These files are kept on this computer until it is.';
  if(place?.kind==='local') return isLocalFolder(root,company) ? undefined : notItsFolder(place.name)+' These files are kept in TeamEarly\'s own folder until it is connected again.';
  // The company's own folder has its ID file right in it; a department's is in the department's part.
  const isOfCompany=guard===movedGuard(root) || (at.length===companyMarker(company).length && at[1]===company.earlyCompanyId);
  if(isOfCompany || at.length===companyMarker(company).length) return place && isOfCompany && isCompanyFolder(root,company,storageId) ? undefined
    : notItsFolder(place?.name ?? 'the company\'s outcomes folder')+' These files are kept on this computer.';
  const functionKey=at[2],{scope,why}=ownFolder(data,root,{company,functionKey,storageId});
  if(scope && path.join(root,...markerOf(scope,functionKey,storageId))===guard) return undefined;
  const reason=why ?? NO_MATCH;
  return reason.replace(/\.?$/,'.')+' These files are kept on this computer.'+
    ([SHARED_BY_COPIES,OLDER_FOLDER].includes(reason) ? ' Save the outcome again as a new one in the new folder.' : '');
}
export function outcomeStorageSettings(data,fn) {
  const raw=data.read(settingsPath(fn),true);
  if(raw===undefined) return {defaultStorageId:null,locations:[]};
  const saved=JSON.parse(raw);
  requireThat(saved.format==='early-teams-outcome-storage' && Array.isArray(saved.locations) &&
    saved.locations.every(v=>typeof v.label==='string' && key(v.id) && (v.addedFromEarly===undefined || v.addedFromEarly===true) &&
      (v.early===undefined || (typeof v.early?.label==='string' && typeof v.early.default==='boolean'))) &&
    (saved.defaultPending===undefined || typeof saved.defaultPending==='boolean') &&
    (saved.earlyDefaultStorageId===undefined || saved.earlyDefaultStorageId===null || typeof saved.earlyDefaultStorageId==='string') &&
    (saved.defaultStorageId===null || saved.locations.some(v=>v.id===saved.defaultStorageId)), 'Invalid outcome storage metadata');
  return saved;
}
/** Where a location is in the team's drive, {path, drive, address?}, when Early has that and it can be used here. */
const sharedPlace=({path:shared,drive,address}={})=>!sharedPathProblem(shared) && typeof drive==='string' && drive ? {path:shared,drive,...(isAddress(address,drive) ? {address} : {})} : {};
/**
 * The company's own shared folders for outcomes, [{id, path, drive, address?, default}], as Early last listed them; undefined when it
 * never did here. Early's list is kept whole in company.json, since it is sent back whole. A place whose path can't be used
 * here has none, and the user picks its folder.
 */
export function companyLocations({outcomeStorage:list,earlyCompanyId}) {
  if(!Array.isArray(list) || !earlyCompanyId) return undefined;
  return list.filter(v=>{try {return Boolean(key(v?.id));} catch {return false;}})
    .map(v=>({id:v.id,...sharedPlace(v),default:v.default===true}));
}
function companyPlace(company,storageId) {
  if(storageId===THIS_COMPUTER) return isWithoutFolder(company) ? {kind:'local',id:THIS_COMPUTER,name:'the folder for outcomes on this computer',label:'Only on this computer'} : undefined;
  const found=companyLocations(company)?.find(v=>v.id===storageId);
  if(!found) return undefined;
  const {id,path:shared,drive,address}=found;
  return {kind:'company',id,...(shared ? {path:shared,drive,...(address ? {address} : {}),name:'"'+shared+'" in '+driveName(drive),label:shared+' ('+driveName(drive)+')'}
    : {name:'the company\'s outcomes folder',label:'Company outcomes folder'})};
}
/**
 * A place for outcomes by its ID, the company's or this department's: {kind, id, label, name, path?, drive?, address?, functionKey?},
 * or undefined. `label` is for a list, and `name` for a sentence. Neither ever has a path of this computer.
 */
export function storagePlace(data,company,functionKey,storageId) {
  const ofCompany=companyPlace(company,storageId);
  if(ofCompany || functionKey===undefined) return ofCompany;
  const found=outcomeStorageSettings(data,functionKey).locations.find(v=>v.id===storageId);
  return found && {kind:'department',functionKey,id:found.id,label:found.label,name:'"'+found.label+'"',...sharedPlace(found)};
}
const whereIs=place=>'"'+place.path+'" in '+driveName(place.drive);
/** The names a folder's path ends with, when they are this shared path: where the drive starts then, or undefined. */
export function driveAbove(folder,shared,flavor=path) {
  const names=shared?.split('/') ?? [],at=folder.split(flavor.sep);
  if(!names.length || names.length>=at.length || at.slice(-names.length).join('/').normalize('NFC')!==shared) return undefined;
  const above=at.slice(0,-names.length).join(flavor.sep);
  return !above || /^[A-Za-z]:$/.test(above) ? above+flavor.sep : above;
}
/** Whether what was noted for a connected folder is what Early has now. One that the team moved since (`moved`) never counts again: Early can have the same words for another copy. It can still be followed, as any that moved. */
export const isNoted=(at,place,root)=>at?.root===root && !at.moved && at.path===place.path && at.drive===place.drive;
const byItsName=folder=>{try {return realFolder(folder);} catch {return folder;}};
/** Where the drive starts when a connected folder is exactly at this place's shared path, or undefined. */
export const startOfDrive=(root,place)=>driveAbove(byItsName(root),place.path);
/**
 * The drives of one kind on this computer, each with its own name: `shown` where the user said that one starts, `here`
 * those that are found, and `all`, how many there are together.
 */
export function drivesOfKind(kind,company,settings,find=findDrives) {
  const named=drives=>drives.filter(({drive})=>drive===kind).map(item=>({...item,root:byItsName(item.root)}));
  const shown=named(settings.driveStarts?.[company.id] ?? []),here=named(find());
  return {shown,here,all:new Set([...shown,...here].map(({root})=>root)).size};
}
/**
 * Whether a connected folder is certainly the one the team uses. A folder that was moved by copying it leaves the old one,
 * with the same ID file, and the old one's path can end like the new one's. So nothing in the folder itself can tell:
 * - what counts is the shared path and drive that Early had when the folder was connected here (`sharedPlaces`: {root,
 *   path, drive, driveRoot?, moved?}). When Early still has the same, it is the team's. TeamEarly before 0.3.77 kept this in
 *   `sharedPaths` and `sharedDrives`; 0.3.76 also wrote old copies there, so those are never read;
 * - otherwise it has to be exactly at the shared path, in the only drive of that kind on this computer: one that the user
 *   showed when Early has changed since, and when nothing was noted one that is found here and isn't the user's own area,
 *   where teammates can have another path.
 * In every other case the user is asked, and nothing is saved there until they say so.
 */
export function isWhereTheTeamHasIt(company,place,root,settings=readConfig(configFile()),find=findDrives) {
  if(!place.path) return true;
  const at=settings.sharedPlaces?.[company.id]?.[place.id];
  if(isNoted(at,place,root)) return true;
  const start=startOfDrive(root,place);
  if(start===undefined) return false;
  const {shown,here,all}=drivesOfKind(place.drive,company,settings,find),isStart=item=>item.root===start;
  return all===1 && (hasMoved(at,place,root) ? shown.some(isStart) : here.some(isStart) && here.every(({personal})=>!personal));
}
/** Whether Early has another place for a connected folder than when it was connected, as far as this computer noted that. */
export const hasMoved=(at,place,root)=>at?.root===root && !isNoted(at,place,root);
/**
 * Whether the folder being chosen can be another one at a path and drive that Early has already. Then nothing changes in
 * Early, so teammates who are connected to the old one aren't asked. Only the folder that is
 * connected here is certainly the same: one that is gone can be in a drive that is off, which teammates still have.
 */
export const isUnseenMove=(company,place,folder,settings=readConfig(configFile()))=>{
  const bound=settings.outcomeStorage?.[company.id]?.[place?.id];
  return Boolean(place?.path && place.path===folder.path && place.drive===folder.drive && bound!==folder.root);
};
/**
 * The settings with folders connected: `connected` is [{id, root, place?, driveRoot?}], root null for one the user turned
 * off. `driveRoot` is where the drive starts when the folder is at its shared path there; left out for one picked elsewhere.
 */
export function withConnected(settings,company,connected) {
  const of=(name,entries)=>({...settings[name],[company.id]:{...settings[name]?.[company.id],...Object.fromEntries(entries)}});
  return {...settings,outcomeStorage:of('outcomeStorage',connected.map(({id,root})=>[id,root])),
    sharedPlaces:of('sharedPlaces',connected.map(({id,root,place,driveRoot,moved})=>[id,root && place?.path ? {root,path:place.path,drive:place.drive,...(driveRoot ? {driveRoot} : {}),...(moved ? {moved} : {})} : undefined]))};
}
const notItsFolder=name=>'This folder isn\'t '+name+' of this company.';
/** Why `root` isn't this place's folder, or undefined when its ID file says that it is. Every connection asks this. */
export function folderProblem(data,company,place,root) {
  if(place.kind==='local') return isLocalFolder(root,company) ? undefined : notItsFolder(place.name);
  if(place.kind==='company') return isCompanyFolder(root,company,place.id) ? undefined : notItsFolder(place.name);
  const {why}=ownFolder(data,root,{company,functionKey:place.functionKey,storageId:place.id});
  return why===NO_MATCH ? notItsFolder(place.name) : why?.replace(/\.?$/,'.');
}
/**
 * A department's outcome storage locations as Early keeps them: [{id, label, default}] in the saved
 * order, each name normalized as Early stores it. `default` marks the department's shared default:
 * Early's, as last recorded here, unless this workspace's head chose one not yet in Early. Where this
 * workspace saves new outputs is `defaultStorageId`, which recording Early's list never changes.
 * Never a folder: roots live only in the user's own config. The shared paths are left out: Early keeps those it has.
 */
export const outcomeStorageLocations=(data,fn)=>locationsOf(outcomeStorageSettings(data,fn));
function locationsOf(settings) {
  const shared=sharedDefault(settings);
  return settings.locations.map(v=>({id:v.id,label:normalizedName(v.label),default:v.id===shared}));
}

/*
 * Keeping locations in step with Early. Early is the source of truth for the order, names and default
 * of every location this workspace did not change itself. Each location records `early`, the
 * {label, default} last agreed with Early. This workspace's own changes not yet in Early are: a
 * location it created that Early never agreed to, a name it changed since, and a default it chose
 * since (`defaultPending`, set when the head changes it; also a default never agreed at all). Only
 * those are ever sent; everything else is taken from Early here, so two workspaces settle. Early's
 * default is recorded as the department's shared default (`earlyDefaultStorageId`) and never changes
 * where this workspace saves new outputs (`defaultStorageId`).
 * Removing a location from Early is not supported: what Early lists stays listed.
 */

/** Early's locations ({id, label, default}) that this plugin can keep: valid IDs and names, normalized, first of each ID. */
function earlyLocations(list) {
  const seen=new Set();
  return (Array.isArray(list)?list:[]).flatMap(entry=>{
    if(!entry || typeof entry!=='object' || typeof entry.id!=='string' || typeof entry.label!=='string' || seen.has(entry.id)) return [];
    try {key(entry.id);} catch {return [];}
    if(knowledgeStorageLabelProblem(entry.label)) return [];
    seen.add(entry.id);
    return [{id:entry.id,label:normalizedName(entry.label),default:entry.default===true,...sharedPlace(entry)}];
  });
}

const own=v=>!v.addedFromEarly;
const renamed=v=>own(v) && v.early && normalizedName(v.label)!==v.early.label;
const defaultPending=settings=>settings.defaultPending===true ||
  (settings.defaultStorageId!==null && settings.earlyDefaultStorageId===undefined && !settings.locations.some(v=>v.early));
/** The department's shared default: this workspace's choice while it is not in Early yet, else Early's as recorded. */
const sharedDefault=settings=>defaultPending(settings) || settings.earlyDefaultStorageId===undefined
  ? settings.defaultStorageId : settings.earlyDefaultStorageId;

/**
 * The settings after taking Early's list, keeping this workspace's own changes not yet in Early. A shared path that is not
 * in the list is gone only when `sharedFolders` says that this Early lists them; otherwise the one known here stays.
 */
function agreedSettings(settings,list,sharedFolders=false) {
  const early=earlyLocations(list),local=new Map(settings.locations.map(v=>[v.id,v]));
  const locations=early.map(e=>{
    const v=local.get(e.id);
    const keepName=v && renamed(v) && normalizedName(v.label)!==e.label;
    return {id:e.id,label:keepName?v.label:e.label,...(v && own(v)?{}:{addedFromEarly:true}),early:{label:e.label,default:e.default},
      ...sharedPlace(e.path || sharedFolders ? e : v)};
  });
  // Locations Early does not list stay here as they are: this workspace's new ones, still to send.
  for(const v of settings.locations) if(!early.some(e=>e.id===v.id)) locations.push(v);
  // Early's default is recorded as the department's shared default only: where this workspace saves
  // new outputs (defaultStorageId) never changes here. A default its head chose stays pending until Early has it.
  const earlyDefault=early.find(e=>e.default)?.id ?? null;
  const stillPending=defaultPending(settings) && settings.defaultStorageId!==earlyDefault;
  const {recordMetadata:_metadata,defaultPending:_pending,earlyDefaultStorageId:_early,...rest}=settings;
  return {...rest,format:'early-teams-outcome-storage',defaultStorageId:settings.defaultStorageId,
    locations,earlyDefaultStorageId:earlyDefault,...(stillPending?{defaultPending:true}:{})};
}
/** Whether two settings keep the same locations, names, agreed values and default. */
const sameSettings=(a,b)=>{
  const plain=v=>json({defaultStorageId:v.defaultStorageId,defaultPending:v.defaultPending===true,earlyDefaultStorageId:v.earlyDefaultStorageId ?? null,
    locations:v.locations.map(x=>({id:x.id,label:x.label,addedFromEarly:x.addedFromEarly===true,early:x.early ? {label:x.early.label,default:x.early.default} : null,...sharedPlace(x)}))});
  return plain(a)===plain(b);
};

/**
 * What to do for a department's locations, given Early's list (null when Early does not have the
 * department): {send} with the list to send when this workspace has changes of its own not in Early;
 * {record: true} when only this workspace's copy needs Early's; or {} when they agree.
 */
export function outcomeLocationsPlan(data,fn,list,sharedFolders) {
  const settings=outcomeStorageSettings(data,fn);
  const early=earlyLocations(list).map(({id,label,default:isDefault})=>({id,label,default:isDefault}));
  const pending=settings.locations.some(v=>(own(v) && !v.early) || renamed(v)) || defaultPending(settings);
  const after=agreedSettings(settings,list,sharedFolders);
  if(pending) {
    const defaultId=defaultPending(settings) ? settings.defaultStorageId : early.find(e=>e.default)?.id ?? null;
    // Early's order and names, then this workspace's own locations Early does not list (never one it only learned).
    const send=[...early.map(e=>{const v=settings.locations.find(x=>x.id===e.id);return {id:e.id,label:v && renamed(v)?normalizedName(v.label):e.label};}),
      ...settings.locations.filter(v=>own(v) && !early.some(e=>e.id===v.id)).map(v=>({id:v.id,label:normalizedName(v.label)}))]
      .map(v=>({...v,default:v.id===defaultId}));
    if(json(send)!==json(early)) return {send};
  }
  // Early has no list for this department: there is nothing of Early's to record here.
  if(!Array.isArray(list)) return {};
  return sameSettings(settings,after) ? {} : {record:true};
}

/**
 * Records Early's list for a department (from list_departments, or save_department's result after
 * sending): Early's order, names and default for every location this workspace did not change itself,
 * each with what was agreed; adds the ones it lacks, with no folder. Writes only when something changes.
 */
export function recordOutcomeLocations(data,fn,list,sharedFolders) {
  const before=outcomeStorageSettings(data,fn);
  const after=agreedSettings(before,list,sharedFolders);
  if(sameSettings(before,after)) return {changed:false};
  data.write(settingsPath(fn),json({...after,recordMetadata:nextRecordMetadata(before.recordMetadata?before:undefined)}));
  return {changed:true};
}

/**
 * Adds locations Early knows that this workspace lacks ({id, label, default} from list_departments),
 * with no folder: each user binds their own later. Nothing else changes. Returns the added ids.
 */
export function addOutcomeStorageLocations(data,fn,entries) {
  const before=outcomeStorageSettings(data,fn);
  const added=earlyLocations(entries).filter(e=>!before.locations.some(v=>v.id===e.id))
    .map(e=>({id:e.id,label:e.label,addedFromEarly:true,early:{label:e.label,default:e.default}}));
  if(!added.length) return [];
  const {recordMetadata,...rest}=before;
  data.write(settingsPath(fn),json({...rest,format:'early-teams-outcome-storage',defaultStorageId:before.defaultStorageId,
    locations:[...before.locations,...added],recordMetadata:nextRecordMetadata(recordMetadata?before:undefined)}));
  return added.map(v=>v.id);
}
// Display only: read this user's binding without touching private content or requiring access.
export function outcomeStorageDisplayRoot(companyId,storageId) {
  if(!storageId) return null;
  try {
    const root=readConfig(configFile()).outcomeStorage?.[companyId]?.[storageId];
    return typeof root==='string' && root.trim() ? root : null;
  } catch {return null;} // A display failure must not block metadata-only dashboards.
}
/**
 * `inEarly` is Early's list for a company kept there: a teammate's locations are shown, reviewed and sent on, never dropped.
 * `shares` says that Early keeps shared paths: a chosen folder then has one, which the whole team can connect, and its ID
 * file and this computer's connection are written around the save (see company-folder.mjs). `driveRoot: null` leaves it out.
 */
export function configureOutcomeStorage(data,company,org,args,{inEarly,shares=false}={},locked=false) {
  requireThat(Object.keys(args).every(k=>['functionKey','root','driveRoot','address','label','storageId','actorId','reviewToken'].includes(k)), 'Unknown outcome storage field');
  const fn=key(args.functionKey);
  requireThat(org.teams.some(t=>t.functionKey===fn),'Department does not exist');
  const saved=outcomeStorageSettings(data,fn),binding=args.storageId!==undefined;
  const before=inEarly===undefined ? saved : {...agreedSettings(saved,inEarly),...(saved.recordMetadata?{recordMetadata:saved.recordMetadata}:{})};
  if(args.root===undefined) return before;
  if(!binding) requireDepartmentHead(org,fn,args.actorId);
  const local=readConfig(configFile()), companyBindings=local.outcomeStorage?.[company.id] ?? {};
  let root=null;
  if(args.root!==null) {
    requireThat(typeof args.root==='string' && path.isAbsolute(args.root),'Choose an existing absolute outcome folder');
    root=realFolder(args.root);
    requireThat(root!==data.root && !root.startsWith(data.root+path.sep) && !data.root.startsWith(root+path.sep),'Outcome storage must be outside the company folder and its ancestors');
    store(root);fs.accessSync(root,fs.constants.R_OK | (binding?0:fs.constants.W_OK));
  }
  // Early shows this name for the location, so it is a name the user gave, never a path or link.
  const team=root && !binding && shares && args.driveRoot!==null ? teamFolder({root:args.root,driveRoot:args.driveRoot}) : undefined;
  if(team?.status) return team;
  requireThat(team || args.driveRoot===undefined || args.driveRoot===null,'driveRoot is only for choosing a folder that the team shares');
  requireThat(team || args.address===undefined,'address is only for a folder that the team shares');
  requireThat(!team || takesFiles(root),'This folder takes no files from this computer. Choose one that you can edit. Nothing was changed');
  // Without a drive, only the folder that is connected now stays the same storage: a copy of it has the same ID file.
  const kept=root && !binding && shares && !team ? before.locations.find(v=>companyBindings[v.id]===root && isStorageHere(root,data,company,fn,v.id) && isWhereTheTeamHasIt(company,{id:v.id,...sharedPlace(v)},root,local)) : undefined;
  const already=team ? departmentFolderId(root,data,company,fn,before.locations) : kept?.id,problem=team && folderIdProblem(before.locations,team,already);
  requireThat(!problem,problem);
  const label=normalizedName(args.label ?? before.locations.find(v=>v.id===already)?.label ?? 'Department outcomes');
  requireThat(typeof label==='string' && label && label.length<=100 && !/[\\/\r\n]/.test(label) && !knowledgeStorageLabelProblem(label),'Use a short shareable storage label, not a path');
  const selected=binding ? before.locations.find(v=>v.id===args.storageId) : null;
  requireThat(!binding || (selected && root),'Choose an existing storage ID and accessible folder to bind');
  if(binding) {
    const ask={company,functionKey:fn,storageId:selected.id,notScope:olderCompanyId(data,company)};
    requireThat(storageScope(root,ask),refusal(root,ask));
  }
  if(args.reviewToken!==undefined && !locked) {
    return withCompanyConfigLock(configFile(),()=>configureOutcomeStorage(data,company,org,args,{inEarly,shares},true));
  }
  const {tries,...asks}=team ? chosenAddress(company,team,args.address,before.locations.find(v=>v.id===already)) : {tries:[undefined]};
  const tokenOf=link=>digest(json([company.id,fn,binding?selected:before,args.actorId??null,args.storageId??null,root,label,companyBindings,...(team ? [team,before.locations.find(v=>v.id===already)?.id ?? null] : []),...(link===undefined ? [] : [link])]));
  const link=approvedOf(tries,tokenOf,args.reviewToken),reviewToken=tokenOf(link);
  const place=team ? {path:team.path,drive:team.drive,...(link ? {address:link} : {})} : sharedPlace(kept);
  if(args.reviewToken===undefined) return {status:'preview',before,after:{scope:binding?'local binding':'new outcomes',root,label,...(place.path ? {...place,driveName:driveName(place.drive)} : {})},
    ...asks,...(team ? {onThisComputer:{root,driveRoot:team.driveRoot},notes:['whole-team','drafts-visible',...(before.locations.some(v=>v.id!==already) ? ['files-stay'] : []),...(team.personal ? ['personal-area'] : []),...(isUnseenMove(company,before.locations.find(v=>v.id===already),team,local) ? ['teammates-not-asked'] : [])]} : root && !binding && shares && !kept ? {notes:['each-teammate-picks']} : {}),reviewToken};
  requireThat(args.reviewToken===reviewToken,'Outcome storage changed; preview and approve again');
  const storageId=binding?selected.id:root?already ?? id('storage'):null;
  // One that is kept is connected already, and what was noted for it stays.
  if(root && !team && !kept) {
    if(!binding) guardFolder(root,root,storageId);
    if(!binding) store(root).create([...prefix(companyScope(company),fn,storageId),'storage.json'],json(identity(companyScope(company),fn,storageId)));
    replaceFile(configFile(),json(withConnected(local,company,[{id:storageId,root,place:binding ? storagePlace(data,company,fn,storageId) : undefined}])));
  }
  if(binding) return {status:'saved',storageId,scope:'local binding'};
  // The head chose this default here: it goes to Early at the next sign-in, until Early has it.
  const added=root ? {id:storageId,label,...(team ? {...place,address:place.address} : {})} : undefined;
  const chosen={format:'early-teams-outcome-storage',defaultStorageId:storageId,
    locations:already ? before.locations.some(v=>v.id===already) ? before.locations.map(v=>v.id===already ? {...v,...added} : v) : [...before.locations,added] : [...before.locations,...(added ? [added] : [])],defaultPending:true,
    ...(before.earlyDefaultStorageId!==undefined?{earlyDefaultStorageId:before.earlyDefaultStorageId}:{}),recordMetadata:nextRecordMetadata(before.recordMetadata?before:undefined)};
  // In a company kept in Early this is written only once Early has it, so nothing waits to be sent.
  const after=inEarly===undefined ? chosen : {...agreedSettings(chosen,locationsOf(chosen)),recordMetadata:chosen.recordMetadata};
  data.write(settingsPath(fn),json(after));
  return {status:'saved',...after,...(team ? {functionKey:fn,storageId,path:team.path,drive:team.drive,...(link===undefined ? {} : {address:link}),onThisComputer:{root,driveRoot:team.driveRoot}} : root && !kept ? {functionKey:fn,storageId,onThisComputer:{root}} : {})};
}
/** The folder this company was in before it moved to Early, when this computer has it; files that are not in Early stay there. */
export function previousWorkspaceOf(root,companyId) {
  try {
    const entry=(readConfig(configFile()).companies??[]).find(item=>item?.id===companyId && typeof item.previousWorkspace==='string');
    return entry && (entry.workspace===root || fs.realpathSync(entry.workspace)===fs.realpathSync(root)) && fs.statSync(entry.previousWorkspace).isDirectory() ? entry.previousWorkspace : undefined;
  } catch {return undefined;}
}
/** An outcome's files here, and for a moved company also those that stayed in its older folder, which is only read. */
function withPreviousFiles(data,entry) {
  const previous=previousWorkspaceOf(data.root,data.load(['company.json']).id);
  if(!previous) return data;
  const older=store(previous);
  const olderHas=parts=>{
    if(!entry.dir.every((part,index)=>parts[index]===part) || data.isFile(parts)) return false;
    try {return older.isFile(parts);} catch {return false;}
  };
  return {...data,read:(parts,...rest)=>(olderHas(parts)?older:data).read(parts,...rest),isFile:parts=>data.isFile(parts) || olderHas(parts),
    location:parts=>pathToFileURL(path.join(olderHas(parts)?previous:data.root,...parts)).href};
}
/** The folder that the company was in, for a teammate who connected it as the company's folder. */
function movedRoot(company) {
  const connected=readConfig(configFile()).outcomeStorage?.[company.id] ?? {};
  return Object.entries(connected).find(([storageId,root])=>typeof root==='string' && isMovedPlace(storageId) && isCompanyFolder(root,company,storageId))?.[1];
}
/** The working copy that an earlier build made, which is only read now; see earlier-copy.mjs. */
const copyOf=company=>readConfig(configFile()).companies?.find(entry=>entry.id===company.id)?.earlierCopy?.path;
/**
 * The same without a working copy: `open` gives the place of its files now, and those that are not there stayed in the older
 * folder, or in the working copy that an earlier build made. An outcome that has none there is only in that place, and where that can't be used here, only the older files open.
 */
function withOlderFolder(data,company,entry,open) {
  const folders=[copyOf(company),previousWorkspaceOf(data.root,company.id) ?? movedRoot(company)].filter(Boolean),at=parts=>entry.dir.every((part,index)=>parts[index]===part);
  const olderFolder=parts=>at(parts) ? folders.find(folder=>{try {return store(folder).isFile(parts);} catch {return false;}}) : undefined,isOlder=parts=>olderFolder(parts)!==undefined;
  if(!(entry.record.revisions ?? []).some(revision=>isOlder([...entry.dir,'revisions',revision.id+'.md']))) return open();
  let own;
  try {own=open();} catch(error) {
    if(error.code!=='OUTCOME_STORAGE_UNAVAILABLE') throw error;
    const away=()=>{throw error;};
    own={missing:error.message,older:true,isFile:()=>false,read:(_parts,optional)=>optional ? undefined : away(),create:away,write:away,remove:away,location:away};
  }
  const olderHas=parts=>!own.isFile(parts) && isOlder(parts);
  return {...own,isFile:parts=>own.isFile(parts) || olderHas(parts),read:(parts,...rest)=>(olderHas(parts) ? store(olderFolder(parts)) : own).read(parts,...rest),
    location:parts=>olderHas(parts) ? pathToFileURL(path.join(olderFolder(parts),...parts)).href : own.location(parts)};
}
/**
 * An outcome in a department's own storage, for a company that moved to Early as a new one: the storage is still
 * the older company's, so it is read through the older folder. Nothing is ever written there.
 */
function storedForPrevious(data,entry) {
  const companyId=data.load(['company.json']).id,previous=previousWorkspaceOf(data.root,companyId);
  if(!previous) return undefined;
  const refuse=()=>{ throw Object.assign(new Error('Department outcome storage unavailable: this output is kept in the storage of the older folder, which is only for reading. Set up storage for the department first.'),{code:'OUTCOME_STORAGE_UNAVAILABLE',refused:true}); };
  try {return {...outputContentStore(store(previous),entry),create:refuse,write:refuse,remove:refuse,scope:companyId,older:true};} catch {return undefined;}
}
/** The company's own folder for new outcomes, once it has one. Only companies kept in Early use shared folders. */
export const companyDefault=company=>keptInEarly(company) ? companyLocations(company)?.find(v=>v.default) : undefined;
/** Whether teammates use a place too. A department's folder from before shared folders is only for who connected it, unless the company has one. */
export const isShared=(company,{kind,path:shared})=>keptInEarly(company) && kind!=='local' && (kind==='company' || Boolean(shared || companyDefault(company)));
const notConnected=place=>Object.assign(new Error('Shared outcomes folder unavailable: this output is in '+place.name+', which isn\'t connected on this computer (storage '+place.id+').'),{code:'OUTCOME_STORAGE_UNAVAILABLE'});

const unavailableHere=message=>Object.assign(new Error(message),{code:'OUTCOME_STORAGE_UNAVAILABLE'});
const ONLY_THERE='This outcome is only on the computer where it was saved, so its files can\'t be opened here.';
const ONLY_IN_OLDER='This outcome is in the folder the company had before it moved to Early, or only on the computer where it was saved, so its files can\'t be opened here.';
const ONLY_IN_TASK='This was a working file of a task. Those stay on the computer that made them, and only until the task is closed.';

/** Where an output's files are. `taskId` is the task that a new version is saved for. A file that isn't there is `missing`, where only that says why. */
export function outputContentStore(data,entry,taskId) {
  const company=data.load(['company.json']),storageId=placeIdOf(company,entry);
  if(!storageId) return isWithoutFolder(company) ? withOlderFolder(data,company,entry,()=>temporaryContentStore(entry,company,taskId)) : withPreviousFiles(data,entry);
  const companyId=company.id,fn=entry.dir[1],place=companyPlace(company,storageId);
  if(place) return place.kind==='local' || (isMovedPlace(place.id) && isWithoutFolder(company)) ? withOlderFolder(data,company,entry,()=>companyContentStore(entry,company,place)) : companyContentStore(entry,company,place);
  const settings=outcomeStorageSettings(data,fn);
  const location=settings.locations.find(v=>v.id===storageId);
  const older=()=>storedForPrevious(data,entry);
  // Brought in from Early without its location (an older Early, or one that does not list it): the
  // output is still here as metadata, and its text is somewhere this workspace does not know.
  if(!location) {
    const stored=older();
    if(stored) return stored;
    throw Object.assign(new Error('Department outcome storage unavailable: this output is stored elsewhere, in a place this workspace does not know yet.'),{code:'OUTCOME_STORAGE_UNAVAILABLE'});
  }
  const root=readConfig(configFile()).outcomeStorage?.[companyId]?.[storageId];
  const shared=storagePlace(data,company,fn,storageId);
  const unavailable=()=>isShared(company,shared) ? notConnected(shared) : Object.assign(new Error('Department outcome storage unavailable: this output is stored externally at "'+location.label+'". Bind '+fn+' storage '+storageId+' to your local folder.'),{code:'OUTCOME_STORAGE_UNAVAILABLE'});
  if(!root) {
    const stored=older();
    if(stored) return stored;
    throw unavailable();
  }
  let target,scope,why;
  try {
    target=store(root);
    ({scope,why}=ownFolder(data,root,{company,functionKey:fn,storageId}));
    requireThat(scope,'Outcome storage identity changed');
  } catch {throw why===SHARED_BY_COPIES ? Object.assign(new Error(why),{code:'OUTCOME_STORAGE_UNAVAILABLE',refused:true}) : unavailable();}
  const base=outputsBase('department',scope,fn,storageId);
  guardFolder(root,path.join(root,...base,'storage.json'),storageId);
  return contentStore(entry,{root,scope,target,base,unavailable});
}
/** An outcome in the company's own shared folder. */
function companyContentStore(entry,company,place) {
  const root=readConfig(configFile()).outcomeStorage?.[company.id]?.[place.id],scope=company.earlyCompanyId;
  if(place.kind==='local') {
    const away=()=>unavailableHere(typeof root==='string' ? 'The folder for outcomes on this computer, '+root+', isn\'t there now.' : company.movedFromFolder ? ONLY_IN_OLDER : ONLY_THERE);
    if(typeof root!=='string' || !isLocalFolder(root,company)) throw away();
    const open=options=>namedFirst(root,localMarker(company),{companyId:scope},place.id,options);
    return {...contentStore(entry,{root,scope,target:open(),base:outputsBase('local',scope,entry.dir[1]),unavailable:away}),ofCompany:true,open,moved:isPrevious(root,company,configFile()),missing:'These files aren\'t in the folder for outcomes on this computer. They are only on the computer where the outcome was saved, or in the folder that was used then.'};
  }
  const unavailable=()=>notConnected(place);
  if(typeof root!=='string' || !isCompanyFolder(root,company,place.id)) throw unavailable();
  const open=options=>namedFirst(root,companyMarker(company),{companyId:scope,storageId:place.id},place.id,options);
  return {...contentStore(entry,{root,scope,target:open(),base:outputsBase('company',scope,entry.dir[1]),unavailable}),ofCompany:true,open,moved:isMovedPlace(place.id)};
}
/** The company's folder, which gets its ID file with the first file that is added, when it is the one that the company was in before it moved to Early. */
function namedFirst(root,marker,content,storageId,options) {
  const target=store(root,options),file=path.join(root,...marker);
  if(target.isFile(marker)) {guardFolder(root,file,storageId);return target;}
  guardFolder(root,movedGuard(root),storageId);
  const adding=add=>(...args)=>{if(!target.isFile(marker)) target.create(marker,json(content));return add(...args);};
  return {...target,create:adding(target.create),write:adding(target.write)};
}
/** A working result of a company without a working copy: each version is in the temporary folder of the task that made it. */
function temporaryContentStore(entry,company,taskId) {
  const folderOf=parts=>{
    const made=entry.record.revisions?.find(({id:revisionId})=>parts.at(-1)===revisionId+'.md' || parts.at(-1).startsWith(revisionId+'-'));
    const madeBy=made?.producedBy.taskId ?? taskId;
    requireThat(madeBy,'No version of this working result has the file '+parts.at(-1));
    return taskFolder(configFile(),company.id,madeBy);
  };
  const mapped=parts=>{
    requireThat(entry.dir.every((part,index)=>parts[index]===part) && parts[entry.dir.length]==='revisions','Only outcome content can use separate storage');
    return [SAVED,entry.record.id,...parts.slice(entry.dir.length)];
  };
  const isFile=parts=>fs.existsSync(folderOf(parts)) && store(folderOf(parts)).isFile(mapped(parts));
  return {missing:ONLY_IN_TASK,isFile,
    read:(parts,optional=false,...rest)=>{
      if(!fs.existsSync(folderOf(parts))) {if(optional) return undefined;throw unavailableHere(ONLY_IN_TASK);}
      return store(folderOf(parts)).read(mapped(parts),optional,...rest);
    },
    create:(parts,value)=>store(useTaskFolder(configFile(),company.id,path.basename(folderOf(parts)))).create(mapped(parts),value),
    write:(parts,value)=>store(folderOf(parts)).write(mapped(parts),value),
    remove:parts=>store(folderOf(parts)).remove(mapped(parts)),
    location:parts=>pathToFileURL(path.join(folderOf(parts),...mapped(parts))).href};
}
/** Reads and writes one outcome's files in a folder outside the workspace, once that is known to be its own. */
function contentStore(entry,{root,scope,target,base,unavailable}) {
  const mapped=parts=>{
    requireThat(entry.dir.every((p,i)=>parts[i]===p) && parts[entry.dir.length]==='revisions','Only outcome content can use separate storage');
    return [...base,entry.dir[2],entry.record.id,...parts.slice(entry.dir.length)];
  };
  return {root,scope,read:(parts,...args)=>{ const safe=mapped(parts);try{return target.read(safe,...args);}catch {throw unavailable();}},create:(parts,value)=>target.create(mapped(parts),value),
    isFile:parts=>target.isFile(mapped(parts)),
    write:(parts,value)=>target.write(mapped(parts),value),
    remove:parts=>target.remove(mapped(parts)),
    location:parts=>pathToFileURL(path.join(root,...mapped(parts))).href};
}
const OFFICE=/\.(?:docx|xlsx|pptx|docm|xlsm|pptm)$/i;
/**
 * How a saved file in a shared folder is now: 'ok', 'missing' (also one that is listed but can't be read, as before the
 * drive downloads it), 'differs', or 'office-differs': SharePoint and OneDrive write their own properties into Office files.
 */
export function fileState(source,parts,sha256) {
  let bytes;
  try {
    if(!source.isFile(parts)) return 'missing';
    bytes=source.read(parts,false,null);
  } catch {return 'missing';}
  if(digest(bytes)===sha256) return 'ok';
  return OFFICE.test(parts.at(-1)) ? 'office-differs' : 'differs';
}
/** What the user hears about a file that is not as it was saved. Nothing here can tell why, so it never says that someone deleted it. */
export const fileMessage=(name,state,source)=>state==='missing' && source?.missing ? source.missing : name+{
  missing:' hasn\'t arrived on this computer yet. It may still be syncing.',
  differs:' doesn\'t match the saved version. It may still be syncing, or someone edited it, so it isn\'t used as the approved version.',
  'office-differs':' doesn\'t exactly match the approved version. The drive can change Office files while syncing.'}[state];

export function readOutputContext(data,parts) {
  if(parts.length!==6 || parts[4]!=='revisions') return data.read(parts);
  const dir=parts.slice(0,4),raw=data.read([...dir,'output.json'],true);
  if(raw===undefined) return data.read(parts);
  const record=JSON.parse(raw);
  requireThat(record.id===dir[3] && Array.isArray(record.revisions),'Invalid outcome context metadata');
  const revision=record.revisions.find(r=>r.artifact==='revisions/'+parts[5]);
  const file=record.revisions.flatMap(r=>r.files??[]).find(f=>f.name===parts[5]);
  if(!revision && !file) {
    requireThat(!record.storageId,'Unknown outcome context revision or file');
    return data.read(parts);
  }
  const source=outputContentStore(data,{dir,record});
  const state=record.storageId || source.missing ? fileState(source,parts,(revision??file).sha256) : 'ok';
  requireThat(state==='ok',fileMessage(parts[5],state,source));
  const content=source.read(parts);
  requireThat(digest(content)===(revision??file).sha256,'Artifact changed; save a new revision instead');
  return content;
}

// Interrupted saves may leave unreferenced files. Reuse exact bytes on retry; never
// overwrite a different file or remove files that predated this attempt.
export function saveOutputBundle(source,dir,revisionId,content,files) {
  const created=[];
  try {
    for(const file of [...files,{name:revisionId+'.md',bytes:Buffer.from(content),sha256:digest(content)}]) {
      const parts=[...dir,'revisions',file.name];
      const previous=source.read(parts,true,null);
      if(previous!==undefined) {
        requireThat(digest(previous)===file.sha256,'Unreferenced output file differs; resolve the interrupted save before retrying');
      } else {source.create(parts,file.bytes);created.push({parts,sha256:file.sha256});}
    }
  } catch(error) {
    for(const file of created.reverse()) {
      try {if(digest(source.read(file.parts,false,null))===file.sha256) source.remove(file.parts);} catch {}
    }
    throw error;
  }
}

// Optional supporting files share the revision's destination. Names are revision-prefixed,
// so old links cannot be silently overwritten when a new revision is produced.
export function prepareOutputFiles(files,revisionId) {
  requireThat(files===undefined || (Array.isArray(files) && files.length<=20),'Use at most 20 supporting files');
  const names=new Set();
  return (files??[]).map(file=>{
    requireThat(file && Object.keys(file).every(k=>['name','base64'].includes(k)) &&
      typeof file.name==='string' && file.name.startsWith(revisionId+'-') && /^[A-Za-z0-9][\w.-]{0,159}$/.test(file.name) && !names.has(file.name),
      'Supporting file names must be unique, safe and prefixed with the revision, e.g. v1-report.pdf');
    names.add(file.name);
    requireThat(typeof file.base64==='string' && file.base64.length<=14_000_000 && /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(file.base64),'Invalid or oversized supporting file');
    const bytes=Buffer.from(file.base64,'base64');
    return {name:file.name,bytes,sha256:digest(bytes)};
  });
}

// Navigation only: check availability without reading/hashing historical document bytes.
// Keep approval/verified-preview checks separate from links to the original files.
export function revisionFileAccess(data,entry,revision,extraPaths=[],needsPreview=false) {
  if(!revision.artifact && revision.link) return undefined;
  const storageId=entry.record.storageId,fn=entry.dir[1],company=data.load(['company.json']);
  let label=storageId ? 'Department storage' : 'Company',place;
  if(storageId){try{place=storagePlace(data,company,fn,storageId);label=place?.label || label;}catch{/* Keep unavailable records navigable by their logical path. */}}
  const paths=[...(revision.artifact?[[...entry.dir,'revisions',revision.id+'.md']]:[]),
    ...(revision.files||[]).filter(f=>/\.(?:md|html|pdf)$/i.test(f.name)).map(f=>[...entry.dir,'revisions',f.name]),...extraPaths];
  let source,problem;
  try { source=outputContentStore(data,entry); } catch { problem='Storage is not configured or is unavailable'; }
  const scope=source?.scope ?? companyScope(company);
  const seen=new Set();
  const files=paths.flatMap(parts=>{
    const name=parts.join('/');if(seen.has(name))return [];seen.add(name);
    const relativePath=storageId ? [...outputsBase(place?.kind,scope,fn,storageId),entry.dir[2],entry.record.id,...parts.slice(entry.dir.length)].join('/') : name;
    const result={path:relativePath,format:parts.at(-1).split('.').at(-1).toLowerCase()};
    if(problem)return [{...result,unavailable:problem}];
    try {
      requireThat(source.isFile(parts),'File is missing');
      const target=source.location ? fileURLToPath(source.location(parts)) : path.join(data.root,...parts);
      fs.accessSync(target,fs.constants.R_OK);
      const relative=path.relative(path.join(data.root,'dashboard'),target);
      requireThat(relative && !path.isAbsolute(relative),'Relative link unavailable');
      return [{...result,href:relative.split(path.sep).map(encodeURIComponent).join('/')}];
    } catch { return [{...result,unavailable:'File is missing or unreadable'}]; }
  });
  const markdown=files.find(file=>file.format==='md');
  if(needsPreview && source && markdown?.href && files.filter(file=>file.format==='html' && file.href).length!==1){
    try {
      requireThat(/^[a-f0-9]{64}$/.test(revision.sha256),'Missing source digest');
      const previewParts=[...entry.dir,'revisions','previews',revision.id+'-'+revision.sha256+'-r1.html'];
      // A derived view stays beside its source. Existing previews avoid re-reading
      // historical content on every save/refresh; bump r1 when renderer output changes.
      if(!source.isFile(previewParts)){
        const content=source.read([...entry.dir,'revisions',revision.id+'.md']);
        requireThat(digest(content)===revision.sha256,'Source changed since this revision was saved');
        source.write(previewParts,markdownPreview(content,entry.record.title || revision.id));
      }
      const target=source.location?fileURLToPath(source.location(previewParts)):path.join(data.root,...previewParts);
      fs.accessSync(target,fs.constants.R_OK);
      const relative=path.relative(path.join(data.root,'dashboard'),target);
      requireThat(relative && !path.isAbsolute(relative),'Relative preview unavailable');
      markdown.previewHref=relative.split(path.sep).map(encodeURIComponent).join('/');
    }catch{markdown.previewUnavailable=true;}
  }
  return {label,files};
}
