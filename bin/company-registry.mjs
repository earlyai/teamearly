import {folderForNewCompany} from './company-folder.mjs';
import {foldersToSuggest} from './shared-drives.mjs';
import { disk as fs } from './memory.mjs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {absolute, digest, key, LEGACY_LOCK_GRACE_MS, readConfig, replaceFile, requireThat, withRecoverableLock} from './store.mjs';
import {coach} from './coach.mjs';
import {companyIdAt} from './company-settings.mjs';
import {makesCopies} from './backend.mjs';
import {localForNewCompany} from './this-computer.mjs';

const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const realPath=value=>{try{return fs.realpathSync(value);}catch{return path.resolve(value);}};
const samePath=(a,b)=>{
  try{return fs.realpathSync(a)===fs.realpathSync(b);}catch{return path.resolve(a)===path.resolve(b);}
};

export function withCompanyConfigLock(config, callback) {
  const directory = path.dirname(config);
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  // The config folder is on this computer already, so its lock stays beside it.
  return withRecoverableLock(path.join(fs.realpathSync(directory), 'companies.lock'), callback, LEGACY_LOCK_GRACE_MS);
}

export function onboardingHandoff(companyId, route, nextStep) {
  return {
    onboarding: { route, nextStep },
    freshSessionPrompt: `Use TeamEarly to open company ${companyId} from my registered companies. ` +
      `Continue Coach onboarding on the ${route} route at ${nextStep}.`,
  };
}

// Registry and launcher belong to this local account, never to a company workspace.
/** The approved welcome: when `include` is true, coaching is on, it was not dismissed, and it was
 * never shown, or `again` (creating another company) and it was not shown in the last hour, so one
 * creation's previews show it once. `again: 'always'` is for after a sign-in. Returning it records it as shown. */
const welcomeAgainAfterMs=60*60*1000;
export function eligibleWelcome(include, language, again=false) {
  if (!include) return {};
  try {
    const preferences=coach({action:'preferences'});
    const topic=preferences.topics.find(item=>item.id==='welcome');
    const shown=topic?.lastShownAt;
    const recent=again!=='always' && shown!==undefined && (!again || Date.now()-shown<welcomeAgainAfterMs);
    if (preferences.disabled || topic?.dismissed || recent) return {};
    const welcome=coach({action:'read',id:'welcome',...(language?{language}:{})}).answer;
    // A blocked settings folder (e.g. Codex's sandbox) must not cost the newcomer their welcome.
    try {coach({action:'seen',ids:['welcome'],confirm:true});} catch {}
    return {welcome};
  } catch {
    return {};
  }
}

/** After a sign-in the welcome comes every time, unless coaching is stopped or the welcome was dismissed. */
export const welcomeAfterSignIn=({language,...other}={})=>{
  requireThat(Object.keys(other).length===0,'welcome-after-sign-in takes only language');
  return eligibleWelcome(true,language,'always');
};

/** What the user approves when a company is created. The preview returns it, and saving needs it back, so a
 * company is never created from a request alone. `path` is null for the direct create-company operation. */
export const companyReviewToken=({name,ownerName,timeZone,path:folder=null,makeDefault=false,where,outcomesFolder})=>
  digest(JSON.stringify(['create-company',name,ownerName,timeZone??null,folder,makeDefault===true,...(where?[where]:[]),...(outcomesFolder?[{root:outcomesFolder.root,driveRoot:outcomesFolder.driveRoot??null,...(outcomesFolder.create?{create:true}:{})}]:outcomesFolder===false?[false]:[])]));
export const COMPANY_PREVIEW_NEXT='Nothing is created yet, in Early either. Show this setup, end your reply with one question asking for approval, '+
  'and wait for the user\'s answer. A request that already gave every detail, or said not to ask, is not approval: never save in the same turn as this preview. Only then save with this reviewToken and --confirm.';
/** What is said first while nobody has answered where a new company keeps its outcomes. */
const ASK_OUTCOMES='Nothing is created yet. Ask where the company folder should be, as step 3 of host-skills/early-teams/early-create.md says, unless the user already said it. Then preview again with outcomesFolder, and only then show the setup.';
/** Added to the texts below: [before saving, after it]. */
const MORE_NEXT=[
];
/** The same, for a company that starts in a folder where Early can be signed in to: saving it gives it to the whole team, so the question has to say so. */
const mayGoToEarly=({local,existing}={},earlyOn=false)=>earlyOn && local!==true && existing===undefined;
export const companyPreviewNext=(args,earlyOn)=>(mayGoToEarly(args,earlyOn)
  ?'Before you show this, find out whether the user is signed in to Early: load the tools whoami, get_company and create_company together, then call whoami and get_company (with ifExists: true). Signed in, and the team has no company there yet: '+
    'the question must say that everyone on their Early team will get this company, and name the signed-in email as the account that will own it; after their yes, call create_company with this company\'s name before you save here. '+
    'Signed in, and the team has a company: the user joins that one instead. Not signed in: ask only whether to create it. '+(MORE_NEXT[0]??'')
  :'')+COMPANY_PREVIEW_NEXT;
/** What is left after saving such a company here: the team has it only once Early does. */
export const companySavedNext=(args,earlyOn)=>mayGoToEarly(args,earlyOn)
  ?{next:'This saved the company on this computer; it is not linked to Early yet. If the user is signed in to Early and get_company or create_company already returned this company, create nothing more there. '+
    'If neither did, their team must have it too: load create_company and call it with this company\'s name now. Then finish step 7 of host-skills/early-teams/early-company.md (link it, time zone, owner) before you reply. '+(MORE_NEXT[1]??'')}
  :{};
export function requireReviewedCompany(args,reviewToken) {
  requireThat(args.reviewToken===reviewToken,args.reviewToken===undefined
    ?'Nothing was created. Run this without --confirm, show the user the setup and wait for their approval; then save with its reviewToken. A request that gave every detail, or said not to ask, is not approval'
    :'The setup changed since the preview, so nothing was created. Preview it and get approval again');
}

/** Whether this adds a company in Early: always, where companies start there, unless the user asked for one only on
 * this computer (`local`) or the team already has it there, kept in step with a folder (`existing`). */
export const addsInEarly=(args,startsInEarly)=>args.action==='add' && startsInEarly && args.local!==true && args.existing===undefined;

export function companyOperation(args,{config,confirmed,openWorkspace,createCompany,personNamed,personWithId,continues=()=>undefined,startsInEarly=false,earlyOn=false,webUrl=()=>undefined,checkNew=()=>{},addInEarly}) {
  const action=args.action??'list';
  requireThat(['list','add','join','use','open'].includes(action),'Use company list, add, join, use or open');
  requireThat(!(args.local && args.existing!==undefined),'Use local or existing, not both');
  requireThat(args.existing===undefined || (typeof args.existing==='string' && args.existing.trim()),'existing must be the id of the team\'s company in Early');
  for(const field of ['makeDefault','replacePath','local']) requireThat(args[field]===undefined || typeof args[field]==='boolean',field+' must be boolean');
  requireThat(args.language===undefined || args.language==='he','language must be he when given');
  requireThat(args.outcomesFolder===undefined || args.outcomesFolder===false || addsInEarly(args,startsInEarly),'outcomesFolder is only for a company in Early');
  // A company that is only in Early has no folder, so its ID stands where another one's path is.
  const placeOf=workspace=>workspace===undefined ? null : companyIdAt(config,workspace) ?? workspace;
  const shown=({workspace,...entry})=>companyIdAt(config,workspace)===undefined ? {...entry,workspace} : entry;
  function registry() {
    const settings=readConfig(config);
    requireThat(settings.companies===undefined || Array.isArray(settings.companies),'Invalid company registry');
    const companies=(settings.companies??[]).map(entry=>{
      requireThat(entry && typeof entry.id==='string' && typeof entry.name==='string' && path.isAbsolute(entry.workspace??''),'Invalid company registration');
      return {...entry};
    });
    requireThat(new Set(companies.map(c=>c.id)).size===companies.length,'Duplicate company IDs in registry');
    if(settings.defaultWorkspace && !companies.some(c=>samePath(c.workspace,settings.defaultWorkspace))) {
      try {
        const {company,data}=openWorkspace(settings.defaultWorkspace);
        if(!companies.some(c=>c.id===company.id)) companies.push({id:company.id,name:company.name,workspace:data.root});
      } catch { /* Preserve an inaccessible legacy default without selecting another company. */ }
    }
    return {settings,companies};
  }
  function inspect(entry) {
    try {
      const {company,data}=openWorkspace(entry.workspace);
      requireThat(company.id===entry.id,'Company ID at the registered path changed');
      // What the team sees is on the web; this computer has no page to open.
      const web=webUrl(company);
      if(web) return {...entry,name:company.name,earlyCompanyId:company.earlyCompanyId,status:'available',dashboardUrl:web,webUrl:web};
      const dashboard=path.join(data.root,'dashboard','index.html');
      let dashboardUrl=null;
      try {fs.accessSync(dashboard,fs.constants.R_OK); if(fs.statSync(dashboard).isFile()) dashboardUrl=pathToFileURL(dashboard).href;}catch{}
      return {...entry,name:company.name,earlyCompanyId:company.earlyCompanyId??null,status:'available',dashboardUrl};
    } catch {return {...entry,status:'unavailable',dashboardUrl:null};}
  }
  function choose(companies,selector) {
    requireThat(typeof selector==='string' && selector.trim(),'Supply a company name or ID');
    const byId=companies.find(c=>c.id===selector);
    const matches=byId?[byId]:companies.filter(c=>c.name.toLowerCase()===selector.trim().toLowerCase());
    requireThat(matches.length===1,matches.length?'Company name is ambiguous; select by ID':'Company is not registered; use company join with its accessible path');
    const entry=inspect(matches[0]);
    requireThat(entry.status==='available','Company is unavailable or its ID changed; no other company was selected');
    return entry;
  }
  function resultFor(entry) {
    return {company:{id:entry.id,name:entry.name},...(shown(entry).workspace?{workspace:entry.workspace}:{}),dashboardUrl:entry.dashboardUrl,...(entry.webUrl?{webUrl:entry.webUrl}:{}),
      ...(entry.dashboardUrl?{}:{dashboardMessage:'No accessible dashboard yet. Refresh it in a session selected for this company.'})};
  }
  function launcher(entries) {
    fs.mkdirSync(path.dirname(config),{recursive:true,mode:0o700});
    const destination=path.join(path.dirname(config),'companies.html');
    requireThat(!entries.some(c=>{const relative=path.relative(realPath(c.workspace),realPath(path.dirname(config)));return relative==='' || (!relative.startsWith('..'+path.sep) && relative!=='..' && !path.isAbsolute(relative));}),'Personal launcher must be outside company folders');
    const html='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'"><title>My companies · TeamEarly</title>'+
      '<style>body{font:16px/1.5 system-ui;background:#f6f7f9;color:#272a2f;max-width:760px;margin:40px auto;padding:20px}h1{font-size:28px}ul{list-style:none;padding:0}li{background:white;border:1px solid #e0e5f1;border-radius:12px;padding:18px;margin:12px 0}a{color:#6547c8}small{display:block;color:#626775;overflow-wrap:anywhere}code{overflow-wrap:anywhere}</style>'+
      '<h1>My companies</h1><p>Open a dashboard. Your session and default company stay unchanged.</p><ul>'+entries.map(c=>'<li><strong>'+escape(c.name)+'</strong>'+(c.webUrl?'':'<small>'+escape(c.workspace)+'</small><small>'+escape(c.id)+'</small>')+
        (c.status==='available' && c.dashboardUrl?'<a href="'+escape(c.dashboardUrl)+'">Open dashboard →</a>':'<span>'+(c.status==='available'?'Dashboard not generated':'Unavailable')+'</span>')+'</li>').join('')+
      '</ul><details><summary>Manage companies in Claude or Codex</summary><p><code>/teamearly:company add</code></p><p><code>/teamearly:company join &lt;path&gt;</code></p><p><code>/teamearly:company use &lt;company ID&gt;</code> sets the default for new sessions.</p></details></html>';
    replaceFile(destination,html);
    return pathToFileURL(destination).href;
  }
  function run() {
    const {settings,companies}=registry();
    const inspected=companies.map(inspect);
    const defaultEntry=settings.defaultWorkspace?companies.find(c=>samePath(c.workspace,settings.defaultWorkspace)):undefined;
    if(action==='list') return {companies:inspected.map(shown),defaultCompanyId:defaultEntry?.id??null,defaultWorkspace:defaultEntry && !shown(defaultEntry).workspace ? null : settings.defaultWorkspace??null};
    if(action==='open') {
      if(args.selector) return resultFor(choose(inspected,args.selector));
      if(inspected.length===1) return resultFor(choose(inspected,inspected[0].id));
      return {launcherUrl:launcher(inspected),companies:inspected.map(shown)};
    }
    if(action==='use') {
      const entry=choose(inspected,args.selector);
      if(!confirmed) return {status:'preview',action,before:placeOf(settings.defaultWorkspace),after:placeOf(entry.workspace),companyId:entry.id};
      replaceFile(config,JSON.stringify({...settings,companies,defaultCompanyId:entry.id,defaultWorkspace:entry.workspace},null,2)+'\n');
      return {status:'saved',...resultFor(entry),affects:'new sessions only',freshSessionPrompt:'Use TeamEarly to open company '+entry.id+' from my registered companies. If I’m new to Early, have the Coach help me get started.'};
    }
    const filled=field=>typeof args[field]==='string' && args[field].trim();
    const firstCompany=!companies.length && !settings.defaultWorkspace;
    // Where a company in Early keeps its outcomes is always asked. A preview without an answer can still be saved, as by callers that don't know this question.
    const unasked=!confirmed && addsInEarly(args,startsInEarly) && args.outcomesFolder===undefined;
    // A creation that stopped can have made this company, and named its folder, already.
    const own=[args.companyId,...inspected.filter(c=>c.name===args.name).map(c=>c.earlyCompanyId)].filter(Boolean);
    const askOutcomes=()=>unasked?{outcomesFolders:foldersToSuggest(filled('name'),{own})}:{};
    if(action==='add' && !confirmed) {
      // A preview may start with nothing: say what is missing, and bring the welcome along.
      const missing=['name','ownerName'].filter(field=>!filled(field));
      if(missing.length) return {...eligibleWelcome(true,args.language,!firstCompany),status:'needs-details',action,missing:[...missing,...(unasked?['outcomesFolder']:[])],...askOutcomes(),...(unasked?{next:ASK_OUTCOMES}:{})};
    }
    if(action==='join' && !filled('path') && args.companyId!==undefined) {
      // It is open here already and has no folder; what is new is who uses it on this computer.
      const entry=companies.find(c=>c.id===args.companyId && companyIdAt(config,c.workspace)===c.id);
      requireThat(entry,'Pass path, the company\'s folder. A company in Early is opened with open-from-early first');
      requireThat(filled('humanId') && args.personName===undefined,'Pass humanId, the ID of the person: add-person returns it for someone new');
      const humanId=key(args.humanId,'humanId');
      if(!confirmed) return {status:'preview',action,company:shown(entry),humanId};
      replaceFile(config,JSON.stringify({...settings,companies:companies.map(c=>c===entry?{...c,humanId}:c)},null,2)+'\n');
      return {...eligibleWelcome(true,args.language),status:'saved',...resultFor(inspect(entry)),registered:true,...onboardingHandoff(entry.id,'existing-company','company-orientation')};
    }
    if(action==='join' && !confirmed && !filled('path')) return {...eligibleWelcome(true,args.language),status:'needs-details',action,missing:['path']};
    if(addsInEarly(args,startsInEarly)) {
      requireThat(filled('name') && filled('ownerName'),'Supply company name and human owner');
      requireThat(args.path===undefined,'Leave out path: the company is in Early, and its team opens it on the web');
      checkNew(args);
      // As given: whether this is the first company changes once it is here, and a rerun has the same approval.
      // Once Early has the company, a folder that is away stops nothing: it is only not connected then.
      let onlyHere;
      if(!makesCopies() && (args.outcomesFolder===false || args.outcomesFolder?.onlyHere===true)) {
        const {onlyHere:_onlyHere,...chosen}=args.outcomesFolder || {};
        requireThat(Object.keys(chosen).every(field=>['root','create'].includes(field)),'outcomesFolder takes onlyHere, root and create for a folder on this computer');
        try {onlyHere=localForNewCompany(args.name,chosen.root===undefined ? undefined : chosen,own);}
        catch(error) {if(!confirmed || args.companyId===undefined) throw error;onlyHere={onlyHere:true,root:chosen.root};}
        // The folder itself is what is approved: whether it is there yet changes while the company is made.
        args={...args,outcomesFolder:{onlyHere:true,root:onlyHere.root}};
      }
      const outcomesFolder=onlyHere ?? ((confirmed && args.companyId!==undefined) || [undefined,false].includes(args.outcomesFolder) ? undefined : folderForNewCompany(args.outcomesFolder,own));
      if(outcomesFolder?.status) return {...outcomesFolder,action};
      const reviewToken=companyReviewToken({...args,where:'early '+args.makeDefault});
      if(!confirmed) return {...eligibleWelcome(true,args.language,!firstCompany),status:'preview',action,name:args.name,ownerName:args.ownerName,
        makeDefault:args.makeDefault??firstCompany,...(outcomesFolder?{outcomesFolder}:args.outcomesFolder===false?{outcomesFolder:false}:{}),...(unasked?{missing:['outcomesFolder'],...askOutcomes()}:{}),
        reviewToken,next:unasked?ASK_OUTCOMES:COMPANY_PREVIEW_NEXT};
      requireReviewedCompany(args,reviewToken);
      return addInEarly(args);
    }
    const requested=absolute(args.path);
    if(action==='add') {
      requireThat(filled('name') && filled('ownerName'),'Supply company name and human owner');
      requireThat(!fs.existsSync(requested),'Company add requires a new folder; use join for an existing company');
      // A first company becomes the default without asking.
      const makeDefault=args.makeDefault??firstCompany;
      const reviewToken=companyReviewToken({...args,path:requested,makeDefault,where:args.local?'here':args.existing?'existing '+args.existing:undefined});
      if(!confirmed) return {...eligibleWelcome(true,args.language,!firstCompany),status:'preview',action,name:args.name,ownerName:args.ownerName,
        next:companyPreviewNext(args,earlyOn),path:requested,makeDefault,reviewToken};
      requireReviewedCompany(args,reviewToken);
      const created=createCompany({...args,makeDefault:false},requested);
      const entry={id:created.company.id,name:created.company.name,workspace:created.workspace,humanId:created.owner.id};
      companies.push(entry);
      replaceFile(config,JSON.stringify({...settings,companies,...(makeDefault?{defaultWorkspace:entry.workspace,defaultCompanyId:entry.id}:{})},null,2)+'\n');
      return {...companySavedNext(args,earlyOn),...created,status:'saved',savedDefault:makeDefault,...onboardingHandoff(entry.id,'new-company','company-context')};
    }
    const {company,data}=openWorkspace(requested);
    const moved=continues(data.root,company.id);
    requireThat(!moved,company.name+' has moved to Early and '+moved);
    const entry={id:company.id,name:company.name,workspace:data.root};
    const previous=companies.find(c=>c.id===entry.id);
    if(previous && !samePath(previous.workspace,entry.workspace)) {
      requireThat(args.replacePath===true,'This company ID is registered at another path. Review both locations and explicitly set replacePath to relocate it');
    }
    if(!confirmed) return {status:'preview',action,company:entry,previousWorkspace:previous?.workspace??null};
    const next=companies.filter(c=>c.id!==entry.id);
    requireThat(!next.some(c=>samePath(c.workspace,entry.workspace)),'This path is registered to another company ID');
    // The person joining, by ID or name, becomes this machine's session human; a join without either keeps the one saved.
    requireThat(!(filled('humanId') && filled('personName')),'Pass humanId or personName, not both');
    const humanId=filled('humanId')?personWithId(entry.workspace,args.humanId)
      :filled('personName')?personNamed(entry.workspace,args.personName):previous?.humanId;
    if(humanId) entry.humanId=humanId;
    next.push(entry);
    const movedDefault=previous && settings.defaultWorkspace && samePath(settings.defaultWorkspace,previous.workspace);
    replaceFile(config,JSON.stringify({...settings,companies:next,...(movedDefault?{defaultWorkspace:entry.workspace,defaultCompanyId:entry.id}:{})},null,2)+'\n');
    return {
      ...eligibleWelcome(true,args.language),
      status:'saved',
      ...resultFor(inspect(entry)),
      registered:true,
      ...onboardingHandoff(entry.id,'existing-company','company-orientation'),
    };
  }
  // Adding in Early waits for Early, and takes the lock itself once it has something to write.
  if(confirmed && ['add','join','use'].includes(action) && !addsInEarly(args,startsInEarly)) {
    return withCompanyConfigLock(config,run);
  }
  return run();
}
