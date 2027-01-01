// The Outcomes folder: approving a revision makes it THE outcome. Its files are placed in
// Outcomes/<department>/<group>/<name>/ in the outcome's storage, or <department>/<group>/<name>/ in
// the company folder that a team shares, with the version kept in that folder's outcome.json. Revisions stay where they are as history. After placement TeamEarly does
// not manage the files: it never checks, repairs or removes them.
import { disk as fs, looksFor, onlyLoaded, outcomeNames } from './memory.mjs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {keptInEarly} from './backend.mjs';
import {digest,json,key,readConfig,requireThat,staging,store} from './store.mjs';
import {shownFolder} from './this-computer.mjs';
import {configFile,OLDER_FOLDER,outputContentStore,placeIdOf,storagePlace,THIS_COMPUTER} from './outcome-storage.mjs';
import {forgetPlacement,placedByApprover,rememberFolder,rememberPlacement,toPlace,waitingToPlace} from './placements.mjs';
import {keepsAddresses} from './drive-links.mjs';
import {destination} from './outcome-connect.mjs';
import {isWorkingOutput} from './output-kind.mjs';
import {departments} from './organization.mjs';
import {departmentFolderName,driveName,OWN_FOLDER} from './shared-drives.mjs';
import {isMovedPlace,isPrevious} from './moved-folder.mjs';

const FORMAT='early-teams-outcome';
const README='# Outcomes\n\nEach folder here holds the current approved version of one outcome. Its `outcome.json` says\n'+
  'which version it is, who approved it and when, and who produced it. Earlier versions are kept by\n'+
  'TeamEarly as history.\n\nTeamEarly places a new version when it is approved. It does not watch or repair these files, and\n'+
  'never deletes a file you add here.\n';
const FILLER=new Set('a an and as at be by for from in into is it its of on or the this that to vs with draft final approved interim intermediate html pdf md'.split(' '));
const RESERVED=new Set(['CON','PRN','AUX','NUL',...[1,2,3,4,5,6,7,8,9].flatMap(n=>['COM'+n,'LPT'+n])]);
const NAME=/^[A-Za-z0-9]+(?:-[0-9][0-9-]*)?_?$/;
const LEAF=/^[A-Za-z0-9][A-Za-z0-9_.-]{0,159}$/;
const pascal=text=>(text.match(/[A-Za-z0-9]+/g) ?? []).map(w=>w[0].toUpperCase()+w.slice(1).toLowerCase()).join('');
const revisionNumber=id=>Number(/^v(\d+)$/.exec(id ?? '')?.[1] ?? 0);

/** The fallback folder name from a title: its first 3 meaningful words, each capitalized, a date kept after a hyphen. */
export function shortOutcomeName(title) {
  const plain=String(title ?? '').normalize('NFKD').replace(/[̀-ͯ]/g,'').replace(/\([^)]*\)|\[[^\]]*\]/g,' ');
  const dates=plain.match(/\b\d{4}-\d{2}-\d{2}\b/g) ?? [];
  const words=(plain.replace(/\b\d{4}-\d{2}-\d{2}\b/g,' ').match(/[A-Za-z0-9]+/g) ?? [])
    .filter(word=>!FILLER.has(word.toLowerCase())).slice(0,3);
  if(!words.length) return '';
  // Each word keeps its own capitals (TeamEarly, AI); only its first letter is raised.
  const name=words.map(word=>word[0].toUpperCase()+word.slice(1)).join('').slice(0,60)+(dates.length?'-'+dates[0]:'');
  return RESERVED.has(name.toUpperCase()) ? name+'_' : name;
}

/** Checks a group ("messaging" or "campaigns/Q1Launch") and returns its segments. */
export function groupSegments(group) {
  requireThat(typeof group==='string','Choose a group for the outcome');
  const segments=group.split('/');
  requireThat(segments.length>=1 && segments.length<=2 && segments.every(part=>/^[A-Za-z0-9][A-Za-z0-9_-]{0,119}$/.test(part)),
    'A group is one folder or one folder and one subfolder, letters, digits, hyphens and underscores only (for example campaigns/Q1Launch)');
  return segments;
}

// Words in a PascalCase name: AI, Guide and EarlyForMarketers count 1, 1 and 3.
const nameWords=name=>name.split('-')[0].match(/[A-Z]+(?![a-z])|[A-Z][a-z0-9]*|[a-z0-9]+/g)?.length ?? 0;

/** Checks a saved folder name: no spaces, letters and digits, a hyphen only before a date or number. */
export function outcomeName(name) {
  requireThat(typeof name==='string' && name.length<=100 && NAME.test(name) && !RESERVED.has(name.toUpperCase()),
    'A folder name has no spaces, English letters and digits only, and a hyphen only before a date or number (for example CompanyStory)');
  return name;
}

/**
 * The location saved on a new outcome record, from the request or the defaults. A name another
 * outcome in the same department and group already has gets -2, -3 and so on.
 */
export function newOutcomeLocation(data,functionKey,{group,name,title,categoryKey}) {
  const chosenGroup=group ?? categoryKey;
  groupSegments(chosenGroup);
  const chosenName=name ?? shortOutcomeName(title);
  if(!chosenName) return {group:chosenGroup};
  outcomeName(chosenName);
  requireThat(name===undefined || nameWords(name)<=3,'Name the folder in 1 to 3 words that sum up the outcome, for example MarketLeaders');
  const taken=new Set();
  const take=location=>{ if(location?.group?.toLowerCase()===chosenGroup.toLowerCase() && location.name) taken.add(location.name.toLowerCase()); };
  for(const {location} of outcomeNames(functionKey) ?? []) take(location);
  onlyLoaded(()=>{
    for(const category of data.dirs(['outputs',functionKey])) for(const outputId of data.dirs(['outputs',functionKey,category])) {
      try {take(data.load(['outputs',functionKey,category,outputId,'output.json']).location);} catch {}
    }
  });
  let unique=chosenName;
  for(let n=2;taken.has(unique.toLowerCase());n++) unique=chosenName+'-'+n;
  return {group:chosenGroup,name:outcomeName(unique)};
}

function validLocation(location) {
  try {
    groupSegments(location?.group);
    if(location.name!==undefined) outcomeName(location.name);
    return true;
  } catch {return false;}
}

/** The name of a department's folder in the company folder; `moved` when that is the folder the company was in before it moved to Early. */
function departmentFolder(data,fn,moved) {
  let name=fn;
  try {name=departments(data.load(data.orgPath)).find(department=>department.functionKey===fn)?.name ?? fn;} catch {/* Its key, then. */}
  return departmentFolderName(name,fn,{moved});
}
/** Where a new department's outcomes will go, {place} as people see it, before it is there. Undefined for a company that isn't kept in Early. */
export function defaultFolder(data,company,functionKey,name) {
  if(!keptInEarly(company)) return undefined;
  const {kind,storageId}=destination(data,company,functionKey,'deliverable');
  if(kind!=='company') {
    const root=readConfig(configFile()).outcomeStorage?.[company.id]?.[THIS_COMPUTER];
    return {place:'only on this computer'+(kind==='private' && root ? ', '+shownFolder(root)+'/'+departmentFolderName(name,functionKey,{moved:isPrevious(root,company,configFile())}) : '')};
  }
  const {path:shared,drive}=storagePlace(data,company,functionKey,storageId),folder=departmentFolderName(name,functionKey,{moved:isMovedPlace(storageId)});
  return {place:shared ? driveName(drive)+', '+shared+'/'+folder : 'the company folder, '+folder};
}
/** A folder in the company folder by the name it has there: macOS and Windows find it by other capitals too. */
function nameThere(target,name) {
  const there=target.dirs([]),like=change=>there.find(item=>change(item)===change(name)),nfc=item=>item.normalize('NFC');
  return there.includes(name) ? name : like(nfc) ?? like(item=>nfc(item).toLowerCase()) ?? name;
}

/**
 * Where an outcome's folder lives: the storage, its label, the folder path inside it, and the company ID its outcome.json has there.
 * In the company folder it is the department's own folder, and an outcome can be in another one: `spare` is for when
 * something else has its place, and `old` is where TeamEarly up to 0.3.77 placed it. See findPlaced.
 */
export function outcomesTarget(data,entry,companyId) {
  const fn=entry.dir[1],storageId=placeIdOf(data.load(['company.json']),entry);
  if(!storageId) return {target:data,companyId,base:['Outcomes',fn],label:'Company workspace',relative:['Outcomes',fn]};
  let label='Department storage';
  try {label=storagePlace(data,data.load(['company.json']),fn,storageId)?.label || label;} catch {}
  // Reuses the storage identity check; throws OUTCOME_STORAGE_UNAVAILABLE when it is not connected here.
  const {root,scope,older,ofCompany,open,moved}=outputContentStore(data,entry);
  const own={base:[OWN_FOLDER,key(scope),'Outcomes',fn],relative:['Outcomes',fn]};
  if(!ofCompany) return {older,target:store(root),companyId:scope,label,...own};
  const target=open({places:true}),name=departmentFolder(data,fn,moved),place=folder=>({base:[folder],relative:[folder]});
  return {older,target,companyId:scope,label,...place(nameThere(target,name)),spare:place(nameThere(target,name+' ('+fn+')')),old:own};
}
/**
 * The folders in the company folder that can have a department's outcomes. People see and rename them, and a department can
 * be renamed too, so all are looked in: each outcome's own outcome.json says whose it is.
 */
function visiblePlaces(where) {
  if(!where.old) return [where];
  const first=[where,where.spare],known=new Set(first.map(({base})=>base[0]));
  return [...first,...where.target.dirs([]).filter(name=>name!==OWN_FOLDER && !name.startsWith('.') && !known.has(name)).map(name=>({base:[name],relative:[name]}))];
}
/** Where this outcome is placed: {base, relative, manifest, version}, the newest when it is in several, or undefined. It stops at version `enough`. */
function findPlaced(where,places,groupParts,name,outputId,enough=Infinity) {
  let best;
  for(const {base,relative} of places) {
    let manifest;
    try {manifest=readManifest(where.target,[...base,...groupParts,name]);}
    catch(error) {if(!where.old) throw error;} // Such as a link in a folder that isn't a department's.
    if(!owns(manifest,where.companyId,outputId)) continue;
    const version=Math.max(revisionNumber(manifest.revision),revisionNumber(manifest.pending?.revision));
    if(!best || version>best.version) best={base,relative,manifest,version};
    if(version>=enough) break;
  }
  return best;
}
/** The likely places first: a shared library can have hundreds of other folders. */
function everyPlace(where) {
  if(!where.old) return [where];
  const [first,spare,...others]=visiblePlaces(where);
  return [first,spare,where.old,...others];
}
/**
 * Where a version of an outcome goes: the department's folder it is in already, so that its links stay good, also after the
 * department was renamed; otherwise the department's folder. One in the old place stays there, but a newer version doesn't go there.
 */
function placeFor(where,groupParts,name,outputId,wanted) {
  if(!where.old) return where;
  const placed=findPlaced(where,visiblePlaces(where),groupParts,name,outputId),old=findPlaced(where,[where.old],groupParts,name,outputId);
  if(old && old.version>=wanted && !(placed?.version>=old.version)) return old;
  return placed ?? (isUsed(where,groupParts,name) ? where.spare : where);
}
/** Whether a file, a link or another TeamEarly outcome has the place of this one. A person's folder doesn't count: the user is told to move it. */
function isUsed({target,base},groupParts,name) {
  if(fs.lstatSync(path.join(target.root,...base),{throwIfNoEntry:false})?.isDirectory()===false) return true;
  try {return readManifest(target,[...base,...groupParts,name])?.format===FORMAT;} catch {return false;}
}

const readManifest=(target,folder)=>{
  const raw=target.read([...folder,'outcome.json'],true);
  if(raw===undefined) return undefined;
  try {return JSON.parse(raw);} catch {return null;}
};
const owns=(manifest,companyId,outputId)=>manifest?.format===FORMAT && manifest.companyId===companyId && manifest.outputId===outputId;

/** The new file names for a revision's files: version prefix dropped, the report named after the folder. */
export function placedFiles(revision,name,content) {
  const labels=new Map();
  for(const match of (content ?? '').matchAll(/^\[(Open [^\]]+)\]\(\s*(?:\.\/)?([^)\s#?]+)[^)]*\)/gim)) labels.set(match[2],match[1]);
  const files=[];
  if(revision.artifact) files.push({name:name+'.md',source:revision.id+'.md',sha256:revision.sha256});
  const taken=new Set(files.map(file=>file.name.toLowerCase()));
  for(const file of revision.files ?? []) {
    const stripped=file.name.replace(/^v\d+-/,'');
    // Two files that reduce to the same name keep their saved names.
    const placed=LEAF.test(stripped) && !taken.has(stripped.toLowerCase()) && stripped.toLowerCase()!=='outcome.json' ? stripped : file.name;
    taken.add(placed.toLowerCase());
    files.push({name:placed,source:file.name,sha256:file.sha256,...(labels.has(file.name)?{label:labels.get(file.name)}:{})});
  }
  return files;
}

/** Rewrites only link targets that name one of this revision's files: Markdown destinations and HTML href/src. */
export function rewriteLinks(text,renames) {
  const swap=(prefix,target,rest)=>renames.has(target) ? prefix+renames.get(target)+rest : null;
  return text
    .replace(/(\]\(\s*)(\.\/)?([^)\s#?"']+)((?:[#?][^)\s]*)?(?:\s+"[^"]*")?\s*\))/g,
      (all,open,dot='',target,rest)=>swap(open+dot,target,rest) ?? all)
    .replace(/(\b(?:href|src)\s*=\s*(["']))(\.\/)?([^"'#?]+)((?:[#?][^"']*)?\2)/gi,
      (all,open,_quote,dot='',target,rest)=>swap(open+dot,target,rest) ?? all);
}

// Overwrites an existing file in place, so OneDrive and SharePoint keep the item and its shared link.
// outcome.json is never written this way: it is replaced in one step, so a crash cannot corrupt it.
function writeFile(target,parts,bytes) {
  if(target.isFile(parts) && !staging()) fs.writeFileSync(path.join(target.root,...parts),bytes);
  else target.write(parts,bytes);
}

// Who approved the revision and when, and who produced it, with names from the organization record.
function approvalDetails(data,revision) {
  let task,org;
  try {task=data.load(['work',key(revision.approval.taskId),'task.json']);} catch {return null;}
  try {org=data.load(data.orgPath);} catch {org={};}
  const people=[...(org.humans ?? []),...(org.hires ?? []),...(org.retiredHires ?? [])];
  const person=id=>id ? {id,name:people.find(p=>p.id===id)?.name ?? null} : null;
  const approval=task.approvals?.find(a=>a.id===revision.approval.approvalId);
  const producer=revision.recordMetadata?.createdBy ?? task.steps?.find(s=>s.id===revision.producedBy?.stepId)?.contributorId;
  return {decidedAt:approval?.decidedAt ?? null,approvedBy:person(approval?.approverId),producedBy:person(producer)};
}

function nameTaken(target,parent,name,companyId,outputId) {
  const lower=name.toLowerCase();
  const match=target.dirs(parent).find(dir=>dir.toLowerCase()===lower);
  if(!match) return false;
  if(fs.readdirSync(path.join(target.root,...parent,match)).length===0) return false;
  return !owns(readManifest(target,[...parent,match]),companyId,outputId);
}

export const withoutPaths=message=>String(message).replace(/(?:[A-Za-z]:)?[\\/][^\s'"]*[\\/][^\s'"]*/g,'(a local folder)');

/** Every approved deliverable, hidden or not: the outcomes that belong in Outcomes. */
export function approvedOutcomes(data) {
  const found=[];
  for(const fn of data.dirs(['outputs'])) for(const category of data.dirs(['outputs',fn])) for(const outputId of data.dirs(['outputs',fn,category])) {
    const dir=['outputs',fn,category,outputId];
    let record;
    try {record=data.load([...dir,'output.json']);} catch {continue;}
    if(record?.id!==outputId || !Array.isArray(record.revisions) || isWorkingOutput(record,category)) continue;
    const revision=record.revisions.find(r=>r.id===record.currentApprovedRevisionId);
    if(revision?.approval) found.push({dir,record,revision});
  }
  return found;
}

/** The same to place: of a company in memory, those that the command loaded and those that still wait for this computer. */
const approvedHere=(data,company)=>looksFor(waitingToPlace(configFile(),company.id).map(id=>({kind:'output',id})),()=>onlyLoaded(()=>approvedOutcomes(data)));

/** Leaves the approved version for this computer to place, where only the computer that approved it does; see placements.mjs. */
export function placeLater(company,record,revisionId) {
  if(placedByApprover(company,record)) rememberPlacement(configFile(),company.id,record.id,revisionId);
}

/**
 * Places every approved outcome whose folder is missing, older or mid-update. One outcome's problem
 * never stops the others. Returns {placed, pending, conflicts, notConnected} for the reply.
 * `force` (an output ID) places that outcome's approved version again even when it is already there:
 * only for an explicit re-approval, which restores its files. An ordinary refresh never repairs.
 */
export function placeOutcomes(data,company,{force}={}) {
  const result={placed:[],pending:[],conflicts:[],notConnected:[],skipped:[]};
  const assigned=new Map();
  for(const entry of approvedHere(data,company)) {
    try {
      const placed=placeHere(data,company,entry,assigned,force===entry.record.id);
      if(placed) result[placed.bucket].push(placed.item);
      // Its finished task still has to say where the files are now.
      if(placed?.bucket==='placed' && keptInEarly(company)) rememberFolder(configFile(),company.id,entry.record.id);
    } catch(error) {
      result.pending.push({outputId:entry.record.id,title:entry.record.title,revision:entry.revision.id,reason:withoutPaths(error.message)});
    }
  }
  return result;
}

function placeHere(data,company,entry,assigned,force) {
  const {record,revision}=entry;
  if(!placedByApprover(company,record)) return placeOutcome(data,company,entry,assigned,force);
  // Asked for here, so this computer goes on trying until it is placed.
  if(force) placeLater(company,record,revision.id);
  const waiting=toPlace(configFile(),company.id,record.id);
  if(waiting!==revision.id) {
    if(revisionNumber(waiting) && revisionNumber(waiting)<revisionNumber(revision.id)) forgetPlacement(configFile(),company.id,record.id);
    return unconnected(data,entry,company);
  }
  const result=placeOutcome(data,company,entry,assigned,force);
  if(!result || ['placed','skipped'].includes(result.bucket)) forgetPlacement(configFile(),company.id,record.id);
  return result;
}

/** What to say about an outcome that another computer places: only that its storage is not connected here. */
function unconnected(data,entry,company) {
  // One without a storage is only on the computer that has it.
  if(!entry.record.storageId) return null;
  try {outcomesTarget(data,entry,company.id);return null;}
  catch(error) {
    if(error.code!=='OUTCOME_STORAGE_UNAVAILABLE') throw error;
    return notConnected(entry,error);
  }
}
const notConnected=({record,revision},error)=>({bucket:'notConnected',item:{outputId:record.id,title:record.title,revision:revision.id,storageId:record.storageId,reason:error.message}});

function placeOutcome(data,company,entry,assigned,force=false) {
  const {record,revision}=entry;
  const summary={outputId:record.id,title:record.title,revision:revision.id};
  let where;
  try {where=outcomesTarget(data,entry,company.id);}
  catch(error) {
    if(error.code!=='OUTCOME_STORAGE_UNAVAILABLE') throw error;
    return notConnected(entry,error);
  }
  // Added there it would be in a folder that no teammate looks in.
  if(where.older) return notConnected(entry,new Error(OLDER_FOLDER));
  const {target,companyId}=where;
  const location=resolveLocation(data,company,entry,where,assigned);
  const groupParts=groupSegments(location.group);
  const wanted=revisionNumber(revision.id);
  const place=placeFor(where,groupParts,location.name,record.id,wanted);
  const folder=[...place.base,...groupParts,location.name];
  const relative=[...place.relative,...groupParts,location.name];
  const manifest=readManifest(target,folder);
  if(manifest===null || (manifest!==undefined && !owns(manifest,companyId,record.id)) || (manifest===undefined && nameTaken(target,[...place.base,...groupParts],location.name,companyId,record.id)))
    return {bucket:'conflicts',item:{...summary,path:relative.join('/'),reason:'The folder '+relative.join('/')+' is not TeamEarly\'s; move it to place this outcome'}};
  const placedNumber=revisionNumber(manifest?.revision);
  const pendingNumber=revisionNumber(manifest?.pending?.revision);
  const current=manifest?.status==='current' && placedNumber===wanted && !manifest.pending;
  const done={bucket:'placed',item:{...summary,storage:where.label,path:relative.join('/'),main:relative.concat(manifest?.main ?? []).join('/')}};
  if(current && !force) return null;
  // Never place an older version than the one placed or pending here (another computer may be ahead).
  // A re-approval places its version again only when no newer version is pending.
  const resume=pendingNumber===wanted || (force && placedNumber===wanted && pendingNumber<=wanted);
  if(!resume && wanted<=Math.max(placedNumber,pendingNumber)) {
    // A re-approval is told why nothing changed; an ordinary refresh stays quiet.
    return force ? {bucket:'skipped',item:{...summary,reason:'A newer version, '+(manifest.pending?.revision ?? manifest.revision)+', is already in Outcomes or being placed there, so these files were not restored.'}} : null;
  }
  const source=outputContentStore(data,entry);
  const content=revision.artifact ? source.read([...entry.dir,'revisions',revision.id+'.md']) : '';
  const files=placedFiles(revision,location.name,content);
  // 1. Every source file is readable and is the approved one.
  const bytes=new Map();
  for(const file of files) {
    const value=source.read([...entry.dir,'revisions',file.source],false,null);
    requireThat(file.sha256===undefined || digest(value)===file.sha256,'Saved file changed since approval: '+file.source);
    bytes.set(file.name,value);
  }
  // 2. Check every new name before writing anything: a name TeamEarly does not own is a person's file.
  const owned=new Set([...(manifest?.files ?? []),...(manifest?.pending?.files ?? [])].map(file=>file.name.toLowerCase()));
  const existing=fs.existsSync(path.join(target.root,...folder)) ? fs.readdirSync(path.join(target.root,...folder)) : [];
  const clash=files.find(file=>existing.some(name=>name.toLowerCase()===file.name.toLowerCase()) && !owned.has(file.name.toLowerCase()));
  if(clash) return {bucket:'conflicts',item:{...summary,path:relative.join('/'),reason:'A file you added, '+clash.name+', has the name of a file in the new version; move it to place this outcome'}};
  // 3. Mark the update. A newer version replacing an interrupted one keeps the interrupted names owned.
  const approval=approvalDetails(data,revision);
  const kept=manifest?.pending && !resume ? [...(manifest.files ?? []),...manifest.pending.files.filter(file=>!(manifest.files ?? []).some(old=>old.name===file.name))] : (manifest?.files ?? []);
  const pendingFiles=files.map(({name,source:from,label})=>({name,source:from,...(label?{label}:{})}));
  const base={format:FORMAT,companyId,outputId:record.id,...(record.storageId?{storageId:record.storageId}:{}),
    title:record.title,department:entry.dir[1],group:location.group,name:location.name};
  const meta={main:revision.artifact ? location.name+'.md' : null,link:revision.link ?? null,
    approvedAt:approval?.decidedAt ?? null,approvedBy:approval?.approvedBy ?? null,producedBy:approval?.producedBy ?? null,taskId:revision.producedBy?.taskId ?? null};
  target.write([...folder,'outcome.json'],json({...base,status:'updating',revision:manifest?.revision ?? null,
    main:manifest?.main ?? null,files:kept,pending:{revision:revision.id,files:pendingFiles},link:manifest?.link ?? null,
    approvedAt:manifest?.approvedAt ?? null,approvedBy:manifest?.approvedBy ?? null,producedBy:manifest?.producedBy ?? null,taskId:manifest?.taskId ?? null}));
  // 4. Write the files, with links between them pointing at their new names.
  const renames=new Map(files.map(file=>[file.source,file.name]));
  for(const file of files) {
    let value=bytes.get(file.name);
    if(/\.(?:md|html?)$/i.test(file.name)) value=Buffer.from(rewriteLinks(value.toString('utf8'),renames));
    writeFile(target,[...folder,file.name],value);
  }
  // 5. Remove owned files the new version does not use.
  for(const old of kept) if(!files.some(file=>file.name.toLowerCase()===old.name.toLowerCase())) target.remove([...folder,old.name]);
  // 6. Finish.
  target.write([...folder,'outcome.json'],json({...base,status:'current',revision:revision.id,...meta,files:pendingFiles,pending:null}));
  // The company folder itself is people's own place.
  const readme=[...place.base.slice(0,-1),'README.md'];
  if(readme.length>1 && !target.isFile(readme)) target.write(readme,README);
  // `link` opens the main file on this computer, from this user's own folder for the storage, or is
  // the approved https address of an outcome that is only a link.
  return {...done,item:{...done.item,main:meta.main ? relative.concat(meta.main).join('/') : null,
    link:meta.main ? pathToFileURL(path.join(target.root,...folder,meta.main)).href : revision.link ?? null}};
}

// The record's location, or one chosen now for an outcome approved before Outcomes existed. A chosen
// location is written into the record once, so it is synced to Early with the record.
function resolveLocation(data,company,entry,where,assigned) {
  const {record}=entry;
  if(validLocation(record.location) && record.location.name) return record.location;
  // A bad saved name must not move the outcome out of a valid group: the dashboard groups by it.
  const group=validLocation({group:record.location?.group}) ? record.location.group : entry.dir[2];
  groupSegments(group);
  const parent=[...where.base,...groupSegments(group)];
  // Early holds the record of a company kept there, so a location chosen here is found again by its folder.
  const save=location=>keptInEarly(company) ? location : saveLocation(data,entry,location);
  // Reuse a folder this outcome already has.
  const own=ownFolder(where,groupSegments(group),record.id);
  if(own) return save({group,name:own});
  const key=parent.join('/').toLowerCase();
  const used=assigned.get(key) ?? new Set();
  assigned.set(key,used);
  const base=outcomeName(shortOutcomeName(record.title) || pascal(group.split('/').at(-1)) || 'Outcome');
  let name=base;
  for(let n=2;used.has(name.toLowerCase()) || nameTaken(where.target,parent,name,where.companyId,record.id);n++) name=base+'-'+n;
  used.add(name.toLowerCase());
  return save({group,name});
}

function ownFolder(where,groupParts,outputId) {
  for(const {base} of everyPlace(where)) {
    const parent=[...base,...groupParts];
    try {
      const found=where.target.dirs(parent).find(dir=>owns(readManifest(where.target,[...parent,dir]),where.companyId,outputId));
      if(found) return found;
    } catch(error) {if(!where.old) throw error;}
  }
  return undefined;
}

function saveLocation(data,entry,location) {
  const latest=data.load([...entry.dir,'output.json']);
  if(!(validLocation(latest.location) && latest.location.name)) {
    latest.location=location;
    data.write([...entry.dir,'output.json'],json(latest));
  }
  return location;
}

/** Why this computer doesn't place this version, when another one does. */
function placedElsewhere(data,entry,revision) {
  const company=data.load(['company.json']);
  return placedByApprover(company,entry.record) && toPlace(configFile(),company.id,entry.record.id)!==revision.id
    ? 'Not in the Outcomes folder yet. The computer where it was approved adds it. If it doesn\'t, approve the approved version again.' : undefined;
}

/**
 * What the dashboard shows for an approved outcome: its placed files, read from its Outcomes folder,
 * and whether the approved version is placed yet. Never reads the revisions.
 */
export function outcomePlacement(data,entry,companyId,revision) {
  const {folder:_folder,...shown}=placementHere(data,entry,companyId,revision);
  return shown;
}
/** The location of an outcome by its record, or by the folder it has when its record names none. */
function locationHere(where,entry) {
  const {location}=entry.record;
  if(validLocation(location) && location.name) return location;
  const group=validLocation({group:location?.group}) ? location.group : entry.dir[2];
  let name;
  try {name=ownFolder(where,groupSegments(group),entry.record.id);} catch {}
  return {group,name};
}
/**
 * The folder that has an outcome's files, as Early keeps it: {folder, names}, with the department's folder first and the names
 * its outcome.json lists; `at` is the folder here, and `inGoogle` says that Early takes its ID in Google Drive. Null when it has none to tell: only a link, or files in TeamEarly's own folder, which nobody
 * looks in. Undefined when this computer can't tell, such as before they are placed.
 */
export function placedFolder(data,entry) {
  const company=data.load(['company.json']),storageId=placeIdOf(company,entry);
  if(storageId && storagePlace(data,company,entry.dir[1],storageId)?.kind==='department') return null;
  let where;
  try {where=outcomesTarget(data,entry,company.id);}
  catch(error) {if(error.code==='OUTCOME_STORAGE_UNAVAILABLE') return undefined;throw error;}
  const location=where.older ? {} : locationHere(where,entry);
  if(!location.name) return undefined;
  const groupParts=groupSegments(location.group);
  const found=findPlaced(where,everyPlace(where),groupParts,location.name,entry.record.id,revisionNumber(entry.record.currentApprovedRevisionId));
  if(!found) return undefined;
  const names=(Array.isArray(found.manifest?.files) ? found.manifest.files : []).flatMap(file=>[file?.name,file?.source]).filter(name=>typeof name==='string');
  if(!names.length || found.base===where.old?.base) return null;
  return {folder:[found.base.at(-1),...groupParts,location.name].join('/').normalize('NFC'),names,at:path.join(where.target.root,...found.base,...groupParts,location.name),
    ...(keepsAddresses(company) && storagePlace(data,company,entry.dir[1],storageId)?.drive==='google-drive' ? {inGoogle:true} : {})};
}
/** The same with `folder`, where its files are on this computer. */
function placementHere(data,entry,companyId,revision) {
  let where;
  try {where=outcomesTarget(data,entry,companyId);}
  catch(error) {
    if(error.code!=='OUTCOME_STORAGE_UNAVAILABLE') throw error;
    const label=storageLabel(data,entry);
    const location=entry.record.location;
    const path=validLocation(location) && location.name ?
      [...unconnectedPlace(data,entry),...groupSegments(location.group),location.name].join('/') : undefined;
    return {state:'not-connected',label,path,reason:'This outcome is in '+label+', which is not connected on this computer.'};
  }
  const elsewhere=placedElsewhere(data,entry,revision);
  const missing=(where.older ? OLDER_FOLDER : elsewhere) ?? 'Not placed in Outcomes yet.';
  const location=locationHere(where,entry);
  if(!location.name) return {state:'pending',reason:missing};
  const groupParts=groupSegments(location.group);
  const found=findPlaced(where,everyPlace(where),groupParts,location.name,entry.record.id,revisionNumber(revision.id));
  const {base,relative:place,manifest}=found ?? where;
  const folder=[...base,...groupParts,location.name];
  const relative=[...place,...groupParts,location.name];
  if(!found) return {state:'pending',path:relative.join('/'),reason:missing};
  const placed=manifest.revision;
  const ready=manifest.status==='current' && placed===revision.id && !manifest.pending;
  const files=ready || placed ? (manifest.files ?? []).filter(file=>typeof file?.name==='string' && LEAF.test(file.name)).map(file=>{
    const target=path.join(where.target.root,...folder,file.name);
    const relativeHref=path.relative(path.join(data.root,'dashboard'),target);
    const format=file.name.split('.').at(-1).toLowerCase();
    return {path:[...relative,file.name].join('/'),format,...(file.label?{label:file.label}:{}),
      ...(fs.existsSync(target) && relativeHref && !path.isAbsolute(relativeHref) ? {href:relativeHref.split(path.sep).map(encodeURIComponent).join('/')} : {unavailable:'File is missing'})};
  }) : [];
  return {folder:path.join(where.target.root,...folder),state:ready?'current':'pending',label:where.label,path:relative.join('/'),placedRevision:placed ?? null,
    main:manifest.main ? [...relative,manifest.main].join('/') : null,files,
    ...(ready ? {} : {reason:elsewhere ?? (manifest.pending ? 'Update in progress; it continues on the next refresh.' : missing)})};
}

/**
 * A result's own files as links that open on this computer: from its Outcomes folder once the approved version is
 * there, otherwise (a working result, or one that is not approved or placed) as they were saved. One that is not
 * here is `unavailable`.
 */
export function resultFiles(data,entry,companyId,revision) {
  const working=isWorkingOutput(entry.record,entry.dir[2]);
  if(!working && revision.approval && revision.id===entry.record.currentApprovedRevisionId) {
    const placement=placementHere(data,entry,companyId,revision);
    if(placement.state==='current') {
      return placement.files.map(({path:shown,label})=>{
        const name=shown.split('/').at(-1), file=path.join(placement.folder,name);
        return {name,...(label?{label}:{}),...(fs.existsSync(file)?{link:pathToFileURL(file).href}:{unavailable:true})};
      });
    }
  }
  let source;
  try {source=outputContentStore(data,entry);} catch(error) {if(error.code!=='OUTCOME_STORAGE_UNAVAILABLE') throw error;}
  const at=name=>[...entry.dir,'revisions',name];
  const content=revision.artifact && source?.isFile(at(revision.id+'.md')) ? source.read(at(revision.id+'.md')) : '';
  return placedFiles(revision,revision.id,content).map(({name,source:saved,label})=>({name,...(label?{label}:{}),
    ...(source?.isFile(at(saved)) ? {link:source.location?.(at(saved)) ?? pathToFileURL(path.join(source.root,...at(saved))).href} : {unavailable:true})}));
}

function storageLabel(data,entry) {
  try {const company=data.load(['company.json']);return storagePlace(data,company,entry.dir[1],placeIdOf(company,entry))?.label || 'department storage';}
  catch {return 'department storage';}
}

/** Where an outcome of a storage that isn't connected here is, as the user would see it there. */
function unconnectedPlace(data,entry) {
  const fn=entry.dir[1];
  try {const company=data.load(['company.json']);if(['company','local'].includes(storagePlace(data,company,fn,placeIdOf(company,entry))?.kind)) return [departmentFolder(data,fn)];} catch {/* As below. */}
  return ['Outcomes',fn];
}

/** The location line shown before the Outcomes question. Read-only. */
export function outcomeLocationPreview(data,company,entry) {
  const location=entry.record.location;
  const groupParts=groupSegments(location.group);
  let storage='Company workspace',connected=true,place=['Outcomes',entry.dir[1]];
  if(placeIdOf(company,entry)) {
    storage=storageLabel(data,entry);
    try {
      const where=outcomesTarget(data,entry,company.id);
      place=(location.name ? placeFor(where,groupParts,location.name,entry.record.id,Infinity) : where).relative;
    } catch(error) {
      if(error.code!=='OUTCOME_STORAGE_UNAVAILABLE') throw error;
      connected=false;
      place=unconnectedPlace(data,entry);
    }
  }
  return {storage,group:location.group,name:location.name ?? null,path:[...place,...groupParts,...(location.name?[location.name]:[])].join('/'),connected};
}
