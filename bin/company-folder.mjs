// Choosing the folder where a whole team keeps its outcomes: the company's here, a department's in outcome-storage.mjs.
// Early gets only the shared path and the drive's name; where the folder is on this computer goes to the user's config.json.
import { disk as fs } from './memory.mjs';
import {addressOf,approvedOf,chosenAddress,keepsAddresses} from './drive-links.mjs';
import {connectChosen,isApart} from './outcome-connect.mjs';
import {companyFolderId,departmentsWith,folderIdProblem,isUnseenMove,nameCompanyFolder,nameDepartmentFolder} from './outcome-storage.mjs';
import {driveName,placeName,takesFiles,teamFolder,usedByAnother} from './shared-drives.mjs';
import {digest,id,json,requireThat} from './store.mjs';
import {isMovedPlace} from './moved-folder.mjs';

const CLOSED='The shared folder can\'t be changed right now. Outcomes are still saved where they were. Nothing was changed.';
const TAKEN='Another company already keeps its outcomes in this folder. Choose another one, so that their departments don\'t mix. ';
/** What the user hears for a code that Early refuses a list of places with. */
export const REFUSED_PLACE={owner_or_admin_required:'Only the company\'s owner or a team admin can change this folder. Nothing was changed.',
  location_in_other_list:'This folder is already used for other outcomes of this company. Choose another one. Nothing was changed.',
  locations_invalid:'Early has no room for another folder in this list. Nothing was changed.'};
const shown=place=>place ? {path:place.path,drive:place.drive,driveName:driveName(place.drive),...(place.address ? {address:place.address} : {})} : null;

/**
 * Sets, changes or turns off the company's shared folder: {root, driveRoot?, address?} or {off: true}. Without `reviewToken` it is a
 * preview. `address` is what the user pasted for the folder on the web, or null for none; see chosenAddress. `available` says that Early keeps such folders now. The folder's ID file and this computer's connection are
 * not written here: see prepareFolder and folderSaved.
 */
export function chooseCompanyFolder(data,company,args,{available}) {
  const {root,driveRoot,address,off,reviewToken}=args,isOff=off===true;
  requireThat(Object.keys(args).every(field=>['root','driveRoot','address','off','reviewToken'].includes(field)) && (isOff ? [root,driveRoot,address].every(value=>value===undefined) : off===undefined && root!==undefined),
    'Pass root, the folder, with driveRoot when it is asked for; or turn the folder off');
  requireThat(available,CLOSED);
  // An Early that doesn't keep addresses refuses a list with one.
  const list=(Array.isArray(company.outcomeStorage) ? company.outcomeStorage : []).map(({address:link,...place})=>link && keepsAddresses(company) ? {...place,address:link} : place),before=list.find(place=>place.default===true);
  let after=null,folder,storageId,tries=[undefined],asks={};
  if(isOff) requireThat(before,company.name+' doesn\'t have a shared folder now, so there is nothing to turn off');
  else {
    folder=teamFolder({root,driveRoot});
    if(folder.status) return folder;
    requireThat(isApart(data,folder.root),'Outcome storage must be outside the company folder and its ancestors');
    requireThat(takesFiles(folder.root),'This folder takes no files from this computer. Choose one that you can edit. Nothing was changed');
    storageId=companyFolderId(folder.root,company);
    // A folder that is this company's already stays its own.
    requireThat(storageId || !usedByAnother(folder.root,[company.earlyCompanyId]),TAKEN+'Nothing was changed');
    const problem=folderIdProblem(list,folder,storageId);
    requireThat(!problem,problem);
    requireThat(!storageId || !departmentsWith(data,storageId).length,REFUSED_PLACE.location_in_other_list);
    ({tries,...asks}=chosenAddress(company,folder,address,list.find(place=>place.id===storageId)));
    after={path:folder.path,drive:folder.drive};
  }
  // An ID that Early doesn't list yet is from a try that it didn't take: what the user approved is the same.
  // Early may name a place's fields in another order.
  const tokenOf=link=>digest(json(['company-outcomes-folder',company.id,list.map(place=>Object.fromEntries(Object.entries(place).sort())),isOff,folder ?? null,list.find(place=>place.id===storageId)?.id ?? null,...(link===undefined ? [] : [link])]));
  const link=approvedOf(tries,tokenOf,reviewToken),token=tokenOf(link);
  if(link!==undefined) after={...after,address:link};
  const notes=['whole-team',...(isOff ? [] : ['drafts-visible']),...(before && before.id!==storageId ? ['files-stay'] : []),...(folder?.personal ? ['personal-area'] : []),...(folder && isUnseenMove(company,list.find(place=>place.id===storageId),folder) ? ['teammates-not-asked'] : [])];
  const onThisComputer=folder && {root:folder.root,driveRoot:folder.driveRoot};
  if(reviewToken===undefined) return {status:'preview',before:shown(before),after:shown(after),...(onThisComputer ? {onThisComputer} : {}),...asks,notes,reviewToken:token};
  requireThat(reviewToken===token,'The shared folder changed since the preview, so nothing was changed. Preview and approve again');
  if(isOff) {
    data.write(['company.json'],json({...company,outcomeStorage:list.map(place=>({...place,default:false}))}));
    return {status:'saved',before:shown(before),after:null,notes};
  }
  storageId??=id('storage');
  const place={id:storageId,...after,default:true},others=list.map(item=>item.id===storageId ? place : {...item,default:false});
  data.write(['company.json'],json({...company,outcomeStorage:others.includes(place) ? others : [...others,place]}));
  return {status:'saved',storageId,before:shown(before),after:shown(after),onThisComputer,notes};
}

/** What a new company's folder will be, before there is a company: {path, place, drive, …} as its preview shows it, or needs-drive-root. `isNew` is one that will be made. `own` are the IDs in Early that this company can have already, after a creation that stopped. */
export function folderForNewCompany(args,own=[]) {
  requireThat(args && typeof args==='object' && !Array.isArray(args) && Object.keys(args).every(field=>['root','driveRoot','create','address'].includes(field)) && [undefined,true,false].includes(args.create) && ['undefined','string'].includes(typeof args.address),
    'outcomesFolder takes root, driveRoot, create and address, as its preview shows it, or is false for only on this computer');
  const {address:_shown,...at}=args,folder=teamFolder(at);
  if(folder.status) return folder;
  requireThat(takesFiles(folder.root),'This folder takes no files from this computer. Choose one that you can edit. Nothing was created');
  requireThat(!usedByAnother(folder.root,own),TAKEN+'Nothing was created');
  const address=folder.isNew ? undefined : addressOf(folder);
  return {...shown({...folder,address}),place:placeName(folder.drive,folder.driveRoot,folder.path),...(folder.isNew ? {isNew:true} : {}),onThisComputer:{root:folder.root,driveRoot:folder.driveRoot},
    notes:['whole-team','drafts-visible',...(folder.personal ? ['personal-area'] : []),
      // A folder in Dropbox looks the same here whether it is shared or not.
      ...(folder.drive==='dropbox' ? ['check-shared'] : [])]};
}
/** Makes the folder that was approved with a new company, only where its drive still is. */
export function makeFolder({root,driveRoot}) {
  const folder=teamFolder({root,driveRoot,create:true});
  requireThat(!folder.status,'Where this drive starts isn\'t known now');
  fs.mkdirSync(folder.root,{recursive:true});
}

const isChoice=(command,result)=>['company-outcomes-folder','department-outcome-storage'].includes(command) && result?.status==='saved' && result.onThisComputer;
/** Writes the ID file of a folder that was just chosen, before Early hears of it: no teammate then finds a folder without one. */
export function prepareFolder(company,command,result) {
  // One that isn't in a shared drive gets its ID file with the save itself.
  if(!isChoice(command,result) || !result.onThisComputer.driveRoot) return;
  // The folder that the company was in before it moved to Early is known without one, and gets it with its first new outcome.
  if(isMovedPlace(result.storageId)) return;
  const {root}=result.onThisComputer;
  if(command==='department-outcome-storage') nameDepartmentFolder(root,company,result.functionKey,result.storageId); else nameCompanyFolder(root,company,result.storageId);
}
/** Connects that folder on this computer, once Early has it. */
export function folderSaved(company,command,result) {
  if(!isChoice(command,result)) return;
  const {storageId,onThisComputer,after,path:shared,drive}=result;
  connectChosen(company,{id:storageId,...onThisComputer,place:after ?? {path:shared,drive}});
}
