import {markdownPreview} from './markdown-preview.mjs';
import {withCompanyConfigLock} from './company-registry.mjs';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {digest,id,json,key,readConfig,replaceFile,requireThat,store} from './store.mjs';
import {requireDepartmentHead} from './department-knowledge.mjs';
import {nextRecordMetadata} from './record-metadata.mjs';
import {knowledgeStorageLabelProblem,normalizedName} from './early-limits.mjs';

const configFile=()=>process.env.EARLY_TEAMS_CONFIG || path.join(os.homedir(),'.config','early-teams','config.json');
const settingsPath=fn=>['knowledge','teams',key(fn),'outcome-storage.json'];
const prefix=(companyId,fn,storageId)=>['early-teams',key(companyId),key(fn),'outcomes',key(storageId)];
const identity=(companyId,fn,storageId)=>({companyId,functionKey:fn,storageId});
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
/**
 * A department's outcome storage locations as Early keeps them: [{id, label, default}] in the saved
 * order, each name normalized as Early stores it. `default` marks the department's shared default:
 * Early's, as last recorded here, unless this workspace's head chose one not yet in Early. Where this
 * workspace saves new outputs is `defaultStorageId`, which recording Early's list never changes.
 * Never a folder: roots live only in the user's own config.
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
    return [{id:entry.id,label:normalizedName(entry.label),default:entry.default===true}];
  });
}

const own=v=>!v.addedFromEarly;
const renamed=v=>own(v) && v.early && normalizedName(v.label)!==v.early.label;
const defaultPending=settings=>settings.defaultPending===true ||
  (settings.defaultStorageId!==null && settings.earlyDefaultStorageId===undefined && !settings.locations.some(v=>v.early));
/** The department's shared default: this workspace's choice while it is not in Early yet, else Early's as recorded. */
const sharedDefault=settings=>defaultPending(settings) || settings.earlyDefaultStorageId===undefined
  ? settings.defaultStorageId : settings.earlyDefaultStorageId;

/** The settings after taking Early's list, keeping this workspace's own changes not yet in Early. */
function agreedSettings(settings,list) {
  const early=earlyLocations(list),local=new Map(settings.locations.map(v=>[v.id,v]));
  const locations=early.map(e=>{
    const v=local.get(e.id);
    const keepName=v && renamed(v) && normalizedName(v.label)!==e.label;
    return {id:e.id,label:keepName?v.label:e.label,...(v && own(v)?{}:{addedFromEarly:true}),early:{label:e.label,default:e.default}};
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
    locations:v.locations.map(x=>({id:x.id,label:x.label,addedFromEarly:x.addedFromEarly===true,early:x.early ? {label:x.early.label,default:x.early.default} : null}))});
  return plain(a)===plain(b);
};

/**
 * What to do for a department's locations, given Early's list (null when Early does not have the
 * department): {send} with the list to send when this workspace has changes of its own not in Early;
 * {record: true} when only this workspace's copy needs Early's; or {} when they agree.
 */
export function outcomeLocationsPlan(data,fn,list) {
  const settings=outcomeStorageSettings(data,fn);
  const early=earlyLocations(list);
  const pending=settings.locations.some(v=>(own(v) && !v.early) || renamed(v)) || defaultPending(settings);
  const after=agreedSettings(settings,list);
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
export function recordOutcomeLocations(data,fn,list) {
  const before=outcomeStorageSettings(data,fn);
  const after=agreedSettings(before,list);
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
/** `inEarly` is Early's list for a company kept there: a teammate's locations are shown, reviewed and sent on, never dropped. */
export function configureOutcomeStorage(data,company,org,args,inEarly,locked=false) {
  requireThat(Object.keys(args).every(k=>['functionKey','root','label','storageId','actorId','reviewToken'].includes(k)), 'Unknown outcome storage field');
  const fn=key(args.functionKey);
  requireThat(org.teams.some(t=>t.functionKey===fn),'Department does not exist');
  const saved=outcomeStorageSettings(data,fn),binding=args.storageId!==undefined;
  const before=inEarly===undefined || binding ? saved : {...agreedSettings(saved,inEarly),...(saved.recordMetadata?{recordMetadata:saved.recordMetadata}:{})};
  if(args.root===undefined) return before;
  if(!binding) requireDepartmentHead(org,fn,args.actorId);
  const local=readConfig(configFile()), companyBindings=local.outcomeStorage?.[company.id] ?? {};
  let root=null;
  if(args.root!==null) {
    requireThat(typeof args.root==='string' && path.isAbsolute(args.root),'Choose an existing absolute outcome folder');
    root=fs.realpathSync(args.root);
    requireThat(root!==data.root && !root.startsWith(data.root+path.sep) && !data.root.startsWith(root+path.sep),'Outcome storage must be outside the company folder and its ancestors');
    store(root);fs.accessSync(root,fs.constants.R_OK | (binding?0:fs.constants.W_OK));
  }
  // Early shows this name for the location, so it is a name the user gave, never a path or link.
  const label=normalizedName(args.label ?? 'Department outcomes');
  requireThat(typeof label==='string' && label && label.length<=100 && !/[\\/\r\n]/.test(label) && !knowledgeStorageLabelProblem(label),'Use a short shareable storage label, not a path');
  const selected=binding ? before.locations.find(v=>v.id===args.storageId) : null;
  requireThat(!binding || (selected && root),'Choose an existing storage ID and accessible folder to bind');
  if(binding) {
    const marker=store(root).load([...prefix(company.id,fn,selected.id),'storage.json']);
    requireThat(json(marker)===json(identity(company.id,fn,selected.id)),'Folder does not match this outcome storage');
  }
  if(args.reviewToken!==undefined && !locked) {
    return withCompanyConfigLock(configFile(),()=>configureOutcomeStorage(data,company,org,args,inEarly,true));
  }
  const reviewToken=digest(json([company.id,fn,before,args.actorId??null,args.storageId??null,root,label,companyBindings]));
  if(args.reviewToken===undefined) return {status:'preview',before,after:{scope:binding?'local binding':'new outcomes',root,label},reviewToken};
  requireThat(args.reviewToken===reviewToken,'Outcome storage changed; preview and approve again');
  const storageId=binding?selected.id:root?id('storage'):null;
  if(root) {
    if(!binding) store(root).create([...prefix(company.id,fn,storageId),'storage.json'],json(identity(company.id,fn,storageId)));
    replaceFile(configFile(),json({...local,outcomeStorage:{...local.outcomeStorage,[company.id]:{...companyBindings,[storageId]:root}}}));
  }
  if(binding) return {status:'saved',storageId,scope:'local binding'};
  // The head chose this default here: it goes to Early at the next sign-in, until Early has it.
  const chosen={format:'early-teams-outcome-storage',defaultStorageId:storageId,
    locations:[...before.locations,...(root?[{id:storageId,label}]:[])],defaultPending:true,
    ...(before.earlyDefaultStorageId!==undefined?{earlyDefaultStorageId:before.earlyDefaultStorageId}:{}),recordMetadata:nextRecordMetadata(before.recordMetadata?before:undefined)};
  // In a company kept in Early this is written only once Early has it, so nothing waits to be sent.
  const after=inEarly===undefined ? chosen : {...agreedSettings(chosen,locationsOf(chosen)),recordMetadata:chosen.recordMetadata};
  data.write(settingsPath(fn),json(after));
  return {status:'saved',...after};
}
/** The folder this company was in before it moved to Early, when this computer has it; files that are not in Early stay there. */
export function previousWorkspaceOf(root,companyId) {
  try {
    const entry=(readConfig(configFile()).companies??[]).find(item=>item?.id===companyId && typeof item.previousWorkspace==='string');
    return entry && fs.realpathSync(entry.workspace)===fs.realpathSync(root) && fs.statSync(entry.previousWorkspace).isDirectory() ? entry.previousWorkspace : undefined;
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
/**
 * An outcome in a department's own storage, for a company that moved to Early as a new one: the storage is still
 * the older company's, so it is read through the older folder. Nothing is ever written there.
 */
function storedForPrevious(data,entry) {
  const previous=previousWorkspaceOf(data.root,data.load(['company.json']).id);
  if(!previous) return undefined;
  const refuse=()=>{ throw Object.assign(new Error('Department outcome storage unavailable: this output is kept in the storage of the older folder, which is only for reading. Set up storage for the department first.'),{code:'OUTCOME_STORAGE_UNAVAILABLE'}); };
  try {return {...outputContentStore(store(previous),entry),create:refuse,write:refuse,remove:refuse};} catch {return undefined;}
}
export function outputContentStore(data,entry) {
  const storageId=entry.record.storageId;
  if(!storageId) return withPreviousFiles(data,entry);
  const companyId=data.load(['company.json']).id,fn=entry.dir[1];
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
  const unavailable=()=>Object.assign(new Error('Department outcome storage unavailable: this output is stored externally at "'+location.label+'". Bind '+fn+' storage '+storageId+' to your local folder.'),{code:'OUTCOME_STORAGE_UNAVAILABLE'});
  if(!root) {
    const stored=older();
    if(stored) return stored;
    throw unavailable();
  }
  let target;
  const base=prefix(companyId,fn,storageId);
  try {
    requireThat(fs.realpathSync(root)===root,'Outcome storage path changed');
    target=store(root);
    requireThat(json(target.load([...base,'storage.json']))===json(identity(companyId,fn,storageId)),'Outcome storage identity changed');
  } catch {throw unavailable();}
  const mapped=parts=>{
    requireThat(entry.dir.every((p,i)=>parts[i]===p) && parts[entry.dir.length]==='revisions','Only outcome content can use separate storage');
    return [...base,entry.dir[2],entry.record.id,...parts.slice(entry.dir.length)];
  };
  return {root,read:(parts,...args)=>{ const safe=mapped(parts);try{return target.read(safe,...args);}catch {throw unavailable();}},create:(parts,value)=>target.create(mapped(parts),value),
    isFile:parts=>target.isFile(mapped(parts)),
    write:(parts,value)=>target.write(mapped(parts),value),
    remove:parts=>target.remove(mapped(parts)),
    location:parts=>pathToFileURL(path.join(root,...mapped(parts))).href};
}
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
  const content=outputContentStore(data,{dir,record}).read(parts);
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
  const storageId=entry.record.storageId,companyId=data.load(['company.json']).id,fn=entry.dir[1];
  let label=storageId ? 'Department storage' : 'Company';
  if(storageId){try{label=outcomeStorageSettings(data,fn).locations.find(v=>v.id===storageId)?.label || label;}catch{/* Keep unavailable records navigable by their logical path. */}}
  const paths=[...(revision.artifact?[[...entry.dir,'revisions',revision.id+'.md']]:[]),
    ...(revision.files||[]).filter(f=>/\.(?:md|html|pdf)$/i.test(f.name)).map(f=>[...entry.dir,'revisions',f.name]),...extraPaths];
  let source,problem;
  try { source=outputContentStore(data,entry); } catch { problem='Storage is not configured or is unavailable'; }
  const seen=new Set();
  const files=paths.flatMap(parts=>{
    const name=parts.join('/');if(seen.has(name))return [];seen.add(name);
    const relativePath=storageId ? [...prefix(companyId,fn,storageId),entry.dir[2],entry.record.id,...parts.slice(entry.dir.length)].join('/') : name;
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
