import { authorshipOf, stampRecord, stampChangedRecords } from './record-metadata.mjs';
import { digest, id, json, key, parseRecord, text, requireThat } from './store.mjs';
import { isDeepStrictEqual } from 'node:util';

const file = ['meetings', 'records.json'];
const configFile = ['meetings', 'config.json'];
const indexDirectory = ['meetings', 'action-index'];
const oldCombinedIndex = ['meetings', 'action-index.json'];
const indexFile = categoryId => [...indexDirectory, categoryId + '.json'];
const meetingLock = ['meetings', 'records.lock'];
const modes = ['disabled', 'summary-only', 'tracking'];
const optionalText = (v, label) => v == null ? null : text(v, label).trim();
function object(v, label) { requireThat(v && typeof v === 'object' && !Array.isArray(v), label + ' must be an object'); }
function choice(v, allowed, label) { requireThat(allowed.includes(v), 'Invalid ' + label); return v; }
export function safeMeetingUrl(v) {
  if (v == null) return null;
  let url; try { url = new URL(v); } catch { throw new Error('Invalid meeting URL'); }
  requireThat(['https:', 'http:'].includes(url.protocol) && !url.username && !url.password, 'Unsafe meeting URL');
  return url.href;
}
export function meetingMetadata(value) {
  object(value, 'Meeting metadata');
  const date = optionalText(value.date, 'Date');
  requireThat(!date || /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(Date.parse(date)) && new Date(date).toISOString().slice(0,10) === date, 'Use a valid YYYY-MM-DD date or null');
  const attendees = name => {
    requireThat(Array.isArray(value[name] ?? []), name + ' must be an array');
    return (value[name] ?? []).map(a => { object(a, 'Attendee'); return { name:text(a.name,'Attendee name').trim(), role:optionalText(a.role,'Role') }; });
  };
  const startTime = optionalText(value.startTime, 'Start time');
  requireThat(!startTime || /^([01]\d|2[0-3]):[0-5]\d$/.test(startTime), 'Use HH:mm start time or null');
  const timezone = optionalText(value.timezone, 'Timezone');
  if (timezone) { try { new Intl.DateTimeFormat('en', {timeZone:timezone}); } catch { throw new Error('Invalid timezone'); } }
  requireThat(!startTime || timezone, 'Known start time requires a timezone');
  const durationMinutes = value.durationMinutes ?? null;
  requireThat(durationMinutes === null || Number.isFinite(durationMinutes) && durationMinutes > 0, 'Invalid duration');
  requireThat(value.customerConfirmed==null || typeof value.customerConfirmed==='boolean','Customer confirmation must be boolean');
  return { title:text(value.title,'Meeting title').trim(), date, dateText:optionalText(value.dateText,'Partial date'), startTime, timezone, durationMinutes,
    type:choice(value.type ?? 'unknown',['video','phone','f2f','other','virtual','notes','unknown'],'meeting type'),
    customer:optionalText(value.customer,'Customer'), customerKey:value.customerKey == null ? null : key(value.customerKey,'customer key'),
    ...(value.customerConfirmed==null?{}:{customerConfirmed:value.customerConfirmed}),
    customerAttendees:attendees('customerAttendees'), earlyAttendees:attendees('earlyAttendees'),
    notes:optionalText(value.notes,'Notes'), transcript:optionalText(value.transcript,'Transcript'),
    sourceUrl:safeMeetingUrl(value.sourceUrl) };
}
export function readMeetings(data) {
  const source = data.read(file, true);
  if (!source) return [];
  const saved = parseRecord(source, file);
  requireThat(saved.schemaVersion === 1 && Array.isArray(saved.meetings), 'Unsupported meeting collection');
  return saved.meetings;
}
function recordedCategoryIds(meetings) {
  const ids = new Set();
  for (const meeting of meetings) {
    for (const record of [meeting, ...(meeting.history ?? [])]) {
      for (const finding of record.analysis?.findings ?? []) ids.add(finding.category);
      for (const id of Object.keys(record.analysis?.categoryNotes ?? {})) ids.add(id);
    }
  }
  return ids;
}

export function unconfiguredMeetingWorkflow(meetings) {
  return {schemaVersion:1,mode:meetings.length?'summary-only':'disabled',categories:[]};
}

function configRecord(input) {
  object(input,'Meeting workflow configuration');
  const mode = choice(input.mode,modes,'meeting workflow mode');
  requireThat(Array.isArray(input.categories),'Categories must be an array');
  const ids = new Set();
  const categories = input.categories.map(category => {
    object(category,'Meeting category');
    const id = key(category.id,'meeting category ID');
    const filenameKey=id.toLowerCase();
    requireThat(!ids.has(filenameKey),'Duplicate meeting category ID (case insensitive)');
    ids.add(filenameKey);
    const label = text(category.label,'Meeting category label').trim();
    const functionKey = category.functionKey == null ? null : key(category.functionKey,'receiving organization');
    return {id,label,...(functionKey ? {functionKey} : {})};
  });
  requireThat(mode!=='tracking' || categories.length>0,'Tracking needs at least one meeting category');
  return {schemaVersion:1,mode,categories};
}

/** At most this many categories, each label one line of at most this many characters, as Early keeps them. */
export const MEETING_CATEGORIES_MAX = 50;
export const MEETING_CATEGORY_LABEL_MAX = 120;
/** Anything that is not one line of plain text: control characters (line feed and carriage return
 * included) and the Unicode line and paragraph separators U+2028 and U+2029. Early refuses the same. */
const BREAK_OR_CONTROL = /[\p{Cc}\u2028\u2029]/u;

/**
 * Why Early would refuse these settings, or null. Checked only when settings are written here or
 * sent, never when existing settings are read, so older long labels keep working locally.
 */
export function meetingSettingsProblem({categories}, previous = null) {
  // Against earlier settings, only what this change adds counts: a category over the limit, or a
  // new or relabelled category. Older settings Early would refuse can still change their mode.
  const before = previous?.categories ?? [];
  if (categories.length > MEETING_CATEGORIES_MAX && categories.length > before.length) {
    return 'There can be at most '+MEETING_CATEGORIES_MAX+' meeting categories.';
  }
  const kept = new Set(before.map(({id, label}) => id+'\u0000'+label));
  const long = categories.find(({id, label}) => !kept.has(id+'\u0000'+label) &&
    (label.length > MEETING_CATEGORY_LABEL_MAX || BREAK_OR_CONTROL.test(label)));
  return long ? 'The label of "'+long.id+'" must be one line of 1 to '+MEETING_CATEGORY_LABEL_MAX+' characters.' : null;
}

/**
 * The digest Early keeps for meeting settings: SHA-256 of the UTF-8 JSON
 * [mode, [[id, label, functionKey or ""], ...]], with category order and exact strings.
 */
export const meetingSettingsDigest = (mode, categories) =>
  digest(JSON.stringify([mode, categories.map(({id, label, functionKey}) => [id, label, functionKey ?? ''])]));

/** The Early revision the saved settings last matched, if it is well formed. */
function earlyLink(value) {
  return value && Number.isSafeInteger(value.revision) && value.revision > 0 &&
    typeof value.sha256 === 'string' && /^[0-9a-f]{64}$/.test(value.sha256) ? {revision:value.revision,sha256:value.sha256} : null;
}

function configuredMeetingWorkflow(data) {
  const source=data.read(configFile,true);
  if(source===undefined)return null;
  const saved=JSON.parse(source);
  requireThat(saved?.schemaVersion===1,'Unsupported meeting workflow configuration');
  const record = configRecord(saved);
  for (const category of record.categories) {
    const prior = saved.categories.find(item=>item.id===category.id)?.recordMetadata;
    if (prior) category.recordMetadata = prior;
  }
  const early = earlyLink(saved.early);
  return {...record,...(saved.recordMetadata ? {recordMetadata:saved.recordMetadata} : {}),...(early ? {early} : {})};
}

/** The meeting settings as Early compares them: sha256 and early are null while nothing is configured. */
function meetingSettingsState(workflow) {
  if (!workflow.configured) return {...workflow,...authorshipOf(null),sha256:null,early:null};
  const problem = meetingSettingsProblem(workflow);
  // Creation time and authors travel beside the settings, outside the digest.
  return {...workflow,...authorshipOf(workflow.recordMetadata),
    sha256:meetingSettingsDigest(workflow.mode,workflow.categories),early:workflow.early ?? null,
    ...(problem ? {unsendable:problem} : {})};
}

export function readMeetingWorkflow(data, meetings) {
  const saved=configuredMeetingWorkflow(data);
  if(saved)return {...saved,configured:true};
  const records=meetings ?? readMeetings(data);
  const existingCategoryIds=[...recordedCategoryIds(records)].sort();
  return {...unconfiguredMeetingWorkflow(records),configured:false,
    ...(existingCategoryIds.length?{existingCategoryIds}:{})};
}

export function meetingSourceCounts(entries){
  const calls = new Set();
  const companies = new Map();
  for(const {m} of entries){
    calls.add(m.id);
    if(m.metadata?.customerConfirmed===false)continue;
    const company = m.crm?.customerId ? 'crm:'+m.crm.provider+':'+m.crm.customerId
      : m.metadata?.customer && m.metadata?.customerKey ? 'local:'+m.metadata.customerKey : null;
    if(!company)continue;
    if(!companies.has(company))companies.set(company,new Set());
    companies.get(company).add(m.id);
  }
  const recurrence = companies.size>1 ? 'Across companies'
    : [...companies.values()].some(companyCalls=>companyCalls.size>1) ? 'Repeat calls at one company'
    : calls.size>1 ? 'Repeat calls' : '';
  return {calls:calls.size,companies:companies.size,recurrence};
}

function actionIndexes(workflow, meetings) {
  const categories=workflow.mode==='tracking' ? workflow.categories : [];
  const groupsByCategory=new Map(categories.map(({id})=>[id,new Map()]));
  const priorityRank={now:0,next:1,watch:2};
  for(const m of meetings) for(const f of m.analysis.findings) {
    if(f.disposition!=='proposed' || !groupsByCategory.has(f.category))continue;
    const groups=groupsByCategory.get(f.category);
    const groupKey=f.aggregationKey ? 'need:'+f.aggregationKey : 'finding:'+m.id+':'+f.id;
    if(!groups.has(groupKey))groups.set(groupKey,[]);
    groups.get(groupKey).push({m,f});
  }
  const byCategory=Object.fromEntries([...groupsByCategory].map(([categoryId,groups])=>[
    categoryId,[...groups.values()].map(entries=>{
      const first=entries[0].f;
      const named=entries.find(({f})=>f.aggregationTitle);
      const priority=entries.reduce((highest,{f})=>
        priorityRank[f.priority]<priorityRank[highest]?f.priority:highest,first.priority);
      return {aggregationKey:first.aggregationKey ?? null,title:named?.f.aggregationTitle ?? first.title,
        priority,...meetingSourceCounts(entries),sources:entries.map(({m,f})=>({
          meetingId:m.id,analysisRevision:m.analysisRevision ?? m.revision,findingId:f.id,
          title:f.title,functionKey:f.functionKey,customerFunction:f.customerFunction
        }))};
    }).sort((a,b)=>priorityRank[a.priority]-priorityRank[b.priority] || b.companies-a.companies ||
      b.calls-a.calls || a.title.localeCompare(b.title))
  ]));
  return byCategory;
}

function writeActionIndexes(data,workflow,meetings) {
  const indexes=actionIndexes(workflow,meetings);
  for(const categoryId of data.jsonIds(indexDirectory)){
    if(!Object.hasOwn(indexes,categoryId))data.remove(indexFile(categoryId));
  }
  for(const [categoryId,rows] of Object.entries(indexes)){
    const index=json({schemaVersion:1,categoryId,rows});
    if(data.read(indexFile(categoryId),true)!==index)data.write(indexFile(categoryId),index);
  }
  if(data.isFile(oldCombinedIndex))data.remove(oldCombinedIndex);
}

function invalidateActionIndexes(data,workflow) {
  if(workflow.mode!=='tracking')return;
  for(const {id:categoryId} of workflow.categories){
    const parts=indexFile(categoryId);
    if(data.isFile(parts))data.write(parts,json({schemaVersion:1,categoryId,pending:true}));
  }
}

function listMeetingActions(args,data) {
  const workflow=configuredMeetingWorkflow(data);
  requireThat(workflow?.mode==='tracking','Enable meeting action tracking to list categorized actions');
  const categoryId=key(args.categoryId,'meeting category ID');
  requireThat(workflow.categories.some(category=>category.id===categoryId),'Unknown meeting category');
  const source=data.read(indexFile(categoryId),true);
  const index=source===undefined?null:JSON.parse(source);
  requireThat(index?.schemaVersion===1 && index.categoryId===categoryId && Array.isArray(index.rows),
    'Meeting action index unavailable; refresh the dashboard to rebuild it');
  return index.rows;
}

export function meetingReporting(data, preview=false) {
  if(preview) {
    const meetings=readMeetings(data);
    return {meetings,workflow:readMeetingWorkflow(data,meetings)};
  }
  // Leave a never-enabled workspace free of meeting files and directories.
  if(!data.isFile(configFile) && !data.isFile(file)) {
    return {meetings:[],workflow:unconfiguredMeetingWorkflow([])};
  }
  return data.withLock(meetingLock,()=>{
    const meetings=readMeetings(data);
    const workflow=readMeetingWorkflow(data,meetings);
    writeActionIndexes(data,workflow,meetings);
    return {meetings,workflow};
  });
}

/** Refuses settings that drop a category saved analyses use or name a department the workspace lacks. */
function checkMeetingSettings(next,meetings,org,previous) {
  const ids=new Set(next.categories.map(category=>category.id));
  for(const id of recordedCategoryIds(meetings))
    requireThat(ids.has(id),'Keep the existing meeting category ID '+id+' for saved analyses');
  for(const {functionKey} of next.categories)
    requireThat(!functionKey || org.teams.some(team=>team.functionKey===functionKey),'Unknown receiving department: '+functionKey);
  const problem=meetingSettingsProblem(next,previous);
  requireThat(!problem,problem);
}

/**
 * Saves new settings, keeping category record history. `early` is the Early revision they now match
 * (an import); when omitted, a local change keeps the link it was based on. There is no way to clear it.
 */
function writeMeetingSettings(data,meetings,current,previous,next,early = undefined) {
  const at = new Date().toISOString();
  for (const category of next.categories) {
    const prior = previous?.categories.find(item=>item.id===category.id)?.recordMetadata;
    if (prior) category.recordMetadata = prior;
  }
  stampChangedRecords(next.categories,previous?.categories ?? [],category=>category.id,at);
  stampRecord(next,previous,at);
  const link = early ?? previous?.early;
  if (link) next.early = link;
  invalidateActionIndexes(data,current);
  data.write(configFile,json(next));
  writeActionIndexes(data,next,meetings);
  return {...next,configured:true,unchanged:false};
}

function configureMeetingWorkflow(args,data,org) {
  return data.withLock(meetingLock,()=>{
    const meetings=readMeetings(data);
    const current=readMeetingWorkflow(data,meetings);
    const next=configRecord({mode:args.mode,categories:args.categories ?? current.categories});
    const previous=current.configured ? configuredMeetingWorkflow(data) : null;
    const unchanged=previous!==null && isDeepStrictEqual(configRecord(previous),next);
    if(unchanged) {
      writeActionIndexes(data,previous,meetings);
      return {...previous,configured:true,unchanged};
    }
    checkMeetingSettings(next,meetings,org,previous);
    return writeMeetingSettings(data,meetings,current,previous,next);
  });
}

const settingsView = ({mode,categories}) =>
  ({mode,categories:categories.map(({id,label,functionKey})=>({id,label,functionKey:functionKey ?? null}))});

/**
 * Brings Early's meeting settings in: a preview with a review token, then the save with --confirm.
 * Early's exact mode and categories must match its sha256; the same checks as a local change apply.
 */
function importMeetingSettings(args,data,org,save) {
  requireThat(Object.keys(args).every(name=>['mode','categories','earlyRevision','sha256','reviewToken'].includes(name)),
    'Import takes Early\'s mode, categories, earlyRevision and sha256, and the review token to save');
  requireThat(Number.isSafeInteger(args.earlyRevision) && args.earlyRevision > 0,'earlyRevision must be 1 or more');
  requireThat(Array.isArray(args.categories),'Categories must be an array');
  const exact=args.categories.map(category=>{
    object(category,'Meeting category');
    return {id:category.id,label:category.label,functionKey:category.functionKey ?? null};
  });
  const run=()=>{
    const meetings=readMeetings(data);
    const current=readMeetingWorkflow(data,meetings);
    const next=configRecord({mode:args.mode,categories:exact});
    // After configRecord trims labels, so a label Early would not have saved as given never matches.
    requireThat(meetingSettingsDigest(next.mode,next.categories)===args.sha256,
      'The mode and categories do not match Early\'s revision; read them from Early again');
    const previous=current.configured ? configuredMeetingWorkflow(data) : null;
    requireThat(!previous || !isDeepStrictEqual(configRecord(previous),next),
      'The meeting settings already match; mark them synced instead');
    // Early's settings are new to this workspace, so every label is checked.
    checkMeetingSettings(next,meetings,org,null);
    const before=previous ? settingsView(previous) : null;
    const after=settingsView(next);
    const reviewToken=digest(json(['import-meeting-settings',before,after,args.earlyRevision]));
    if(!save) return {status:'preview',before,after,reviewToken};
    requireThat(args.reviewToken===reviewToken,'Meeting settings changed; preview and approve again');
    const saved=writeMeetingSettings(data,meetings,current,previous,next,{revision:args.earlyRevision,sha256:args.sha256});
    return {status:'saved',...meetingSettingsState(saved)};
  };
  return save ? data.withLock(meetingLock,run) : run();
}

/** Records that the saved settings match an Early revision; it changes nothing else. */
function markMeetingSettingsSynced(args,data) {
  requireThat(Object.keys(args).every(name=>['earlyRevision','sha256','earlySha256'].includes(name)),
    'Mark synced takes earlyRevision, sha256 and earlySha256');
  requireThat(Number.isSafeInteger(args.earlyRevision) && args.earlyRevision > 0,'earlyRevision must be 1 or more');
  return data.withLock(meetingLock,()=>{
    const saved=configuredMeetingWorkflow(data);
    requireThat(saved,'There are no meeting settings to mark; bring Early\'s in with import-meeting-settings');
    requireThat(args.sha256===meetingSettingsDigest(saved.mode,saved.categories),
      'The meeting settings changed since they were compared; read them and compare again');
    requireThat(args.earlySha256===args.sha256,'Early\'s revision is not the same meeting settings; compare again');
    const early={revision:args.earlyRevision,sha256:args.sha256};
    if(isDeepStrictEqual(saved.early,early)) return {early,changed:false};
    const stored=JSON.parse(data.read(configFile));
    data.write(configFile,json({...stored,early}));
    return {early,changed:true};
  });
}

function summaryAnalysis(value) {
  object(value,'Analysis');
  requireThat(value.findings===undefined || Array.isArray(value.findings) && !value.findings.length,
    'Enable tracking before saving categorized findings');
  requireThat(value.categoryNotes===undefined || value.categoryNotes && typeof value.categoryNotes==='object' &&
    !Array.isArray(value.categoryNotes) && !Object.keys(value.categoryNotes).length,
    'Summary-only analysis does not use category notes');
  return {summary:text(value.summary,'Meeting summary'),findings:[],categoryNotes:{}};
}

function analysis(value, org, workflow, useTeamDefaults) {
  object(value, 'Analysis');
  requireThat(value.coverageChecked === true, 'Complete transcript coverage check before saving analysis');
  requireThat(Array.isArray(value.findings), 'Findings must be an array');
  const ids = new Set();
  const categories = new Map(workflow.categories.map(category=>[category.id,category]));
  const findings = value.findings.map(f => {
    object(f,'Finding'); const fid=key(f.id,'finding ID'); requireThat(!ids.has(fid),'Duplicate finding ID'); ids.add(fid);
    requireThat(categories.has(f.category),'Invalid finding category: choose a configured meeting category ID');
    const ownerId=f.ownerId ?? null;
    requireThat(!ownerId || [...org.humans,...org.hires.filter(h=>!h.retiredAt)].some(h=>h.id===ownerId),'Unknown or retired owner');
    const functionKey=f.functionKey === undefined && useTeamDefaults
      ? categories.get(f.category).functionKey ?? null : f.functionKey ?? null;
    const customerFunction=optionalText(f.customerFunction,'Customer function');
    const aggregationTitle=optionalText(f.aggregationTitle,'Shared need title');
    requireThat(!aggregationTitle || f.aggregationKey!=null,'Shared need title requires an aggregation key');
    requireThat(!functionKey || org.teams.some(t=>t.functionKey===functionKey),'Unknown receiving organization');
    requireThat(Array.isArray(f.evidence) && f.evidence.length,'Every finding needs source evidence');
    const disposition=choice(f.disposition ?? 'proposed',['proposed','learning','no-action'],'disposition');
    if(disposition==='proposed') text(f.proposedAction,'Proposed action');
    const priority=choice(f.priority,['now','next','watch'],'priority');
    requireThat(priority!=='watch' || disposition!=='proposed','Watch is retained learning, not a proposed task');
    const destination=f.destination == null ? null : {label:text(f.destination.label,'Destination label'),url:safeMeetingUrl(f.destination.url)};
    let target;
    requireThat(f.humanFollowUp===undefined || typeof f.humanFollowUp==='boolean','humanFollowUp must be boolean');
    requireThat(!(f.humanFollowUp===false && f.target!=null),'Internal actions cannot have a follow-up target');
    if(f.target!=null) {
      object(f.target,'Follow-up target');
      const names=t=>({person:optionalText(t.person,'Target person'),company:optionalText(t.company,'Target company')});
      target={...names(f.target),intermediary:optionalText(f.target.intermediary,'Intermediary')};
      if(f.target.crm!=null) {
        const c=f.target.crm;
        requireThat(c.verified===true && (c.person || c.company),'Verified CRM target with a known name required');
        target.crm={...names(c),verified:true,provider:text(c.provider,'CRM provider'),recordId:text(c.recordId,'CRM target ID'),url:safeMeetingUrl(c.url)};
        requireThat(target.crm.url,'CRM target URL required');
      }
    }
    requireThat(!destination || destination.url,'Destination requires a URL');
    return {id:fid,category:f.category,title:text(f.title,'Short action title').trim(),priority,
      priorityReason:text(f.priorityReason,'Priority reason'),
      origin:choice(f.origin,['customer-request','reported-pain','reported-behavior','participant-advice','participant-objection','commitment','analyst-recommendation'],'origin'),
      summary:text(f.summary,'Finding summary'),implication:text(f.implication,'Implication'),
      proposedAction:optionalText(f.proposedAction,'Proposed action'), disposition,
      noActionReason:disposition==='no-action'?text(f.noActionReason,'No-action reason'):null,
      ownerId,functionKey,destination,...(customerFunction?{customerFunction}:{}),...(target?{target}:{}),...(f.humanFollowUp===undefined?{}:{humanFollowUp:f.humanFollowUp}),
      aggregationKey:f.aggregationKey == null?null:key(f.aggregationKey,'aggregation key'),
      ...(aggregationTitle?{aggregationTitle}:{}),
      evidence:f.evidence.map(e=>({locator:text(e.locator,'Source locator'),text:text(e.text,'Evidence text'),
        strength:choice(e.strength,['strong','medium','weak'],'evidence strength'),
        attribution:choice(e.attribution,['participant','interviewer','mixed','secondhand'],'attribution'),verbatim:e.verbatim===true}))};
  });
  const categoryNotes={};
  for(const category of Object.keys(value.categoryNotes ?? {})) {
    requireThat(categories.has(category),'Invalid category note: choose a configured meeting category ID');
    if(!findings.some(f=>f.category===category)) Object.defineProperty(categoryNotes,category,{
      value:text(value.categoryNotes[category],'No-finding explanation for '+category),enumerable:true
    });
  }
  return {summary:text(value.summary,'Analysis summary'),coverageChecked:true,coverageNotes:text(value.coverageNotes,'Coverage notes'),findings,categoryNotes};
}
export function meetingOperation(command,args,data,org) {
  if(command==='list-meeting-actions')return listMeetingActions(args,data);
  if(command==='import-meeting-settings') return importMeetingSettings(args,data,org,false);
  if(command==='save-import-meeting-settings') return importMeetingSettings(args,data,org,true);
  if(command==='mark-meeting-settings-synced') return markMeetingSettingsSynced(args,data);
  if(command==='configure-meeting-workflow') return configureMeetingWorkflow(args,data,org);
  if(command==='save-meeting') return data.withLock(meetingLock,()=>operate(command,args,data,org));
  return operate(command,args,data,org);
}

function meetingEvidence(meeting) {
  return {revision:meeting.revision,createdAt:meeting.revision === 1 ? meeting.updatedAt :
    meeting.history?.find(item=>item.revision===1)?.updatedAt};
}

// A repair records past execution, never an approved plan or an approved output.
export function repairMeeting(args,data,org) {
  return data.withLock(meetingLock,()=>{
    const all=readMeetings(data), m=all.find(row=>row.id===args.meetingId);
    requireThat(m && !args.taskId,'Select an existing meeting, not an existing task');
    const taskId='task_repair_'+key(m.id), stepId='analysis';
    const {hireId,playbookId,processedDate,timezone}=args;
    requireThat(org.hires.some(h=>h.id===hireId),'Unknown contributor');
    requireThat(typeof processedDate==='string' && /^\d{4}-\d{2}-\d{2}$/.test(processedDate)
      && !Number.isNaN(Date.parse(processedDate)) && new Date(processedDate).toISOString().startsWith(processedDate+'T'),'Invalid processing date');
    new Intl.DateTimeFormat('en',{timeZone:text(timezone,'Processing timezone')});
    const facts={meetingId:m.id,sourceKey:m.sourceKey,revision:args.expectedRevision,hireId,playbookId,
      processedDate,timezone,provenance:text(args.provenance,'Repair provenance')};
    const dir=['work',taskId], path=[...dir,'task.json'], prior=data.read(path,true);
    const existingTask=prior && JSON.parse(prior);
    requireThat(!prior || existingTask.id===taskId && isDeepStrictEqual(existingTask.repair?.facts,facts),'Conflicting repair task');
    if(m.repair) {
      requireThat(existingTask && isDeepStrictEqual(m.repair,existingTask.repair),'Conflicting meeting repair');
      return {taskId,meetingId:m.id,alreadyRepaired:true};
    }
    requireThat(!m.taskId && m.revision===args.expectedRevision,'Expected current untracked meeting revision');
    const repair=existingTask?.repair ?? {facts,recordedAt:new Date().toISOString()};
    const title='Analyze '+(m.metadata?.title || m.sourceKey);
    const brief='Retrospective record: '+title+'\n\nProcessed '+processedDate+' ('+timezone+'). Exact time and approval not recorded.\n\nSource: '+m.sourceKey+'\nResult: '+m.id+' revision '+m.revision+'\nProvenance: '+facts.provenance+'\n';
    const briefPath=[...dir,'brief.md'], old=data.read(briefPath,true);
    requireThat(old===undefined || old===brief,'Conflicting repair brief');
    if(old===undefined) data.create(briefPath,brief);
    if(!prior) {
      const step = stampRecord({id:stepId,title,kind:'work',status:'done',contributorId:hireId,playbookId,
        actualContributorIds:[hireId],dependsOn:[],inputs:[m.sourceKey],produced:[],note:m.id+' revision '+m.revision},null,repair.recordedAt);
      data.create(path,json(stampRecord({id:taskId,title,status:'completed',ownerId:org.ownerId,repair,
        approvals:[],outcome:null,steps:[step]},null,repair.recordedAt)));
    }
    stampRecord(m,m,repair.recordedAt,meetingEvidence(m));
    Object.assign(m,{taskId,stepId,contributorId:hireId,repair});
    data.write(file,json({schemaVersion:1,meetings:all}));
    return {meetingId:m.id,taskId,alreadyRepaired:false};
  });
}
function operate(command,args,data,org) {
  const all=readMeetings(data);
  if(command==='list-meetings') return all.map(m=>({id:m.id,revision:m.revision,sourceKey:m.sourceKey,authority:m.authority,metadata:m.metadata,crm:m.crm,analysisTitle:m.analysis.summary,...(m.recordMetadata ? {recordMetadata:m.recordMetadata} : {})}));
  if(command==='show-meeting') { const m=all.find(m=>m.id===args.meetingId);requireThat(m,'Unknown meeting');return m; }
  const workflow=readMeetingWorkflow(data,all);
  if(command==='meeting-workflow')return meetingSettingsState(workflow);
  object(args.meeting,'Meeting'); const input=args.meeting;
  const existing=args.meetingId?all.find(m=>m.id===args.meetingId):null;
  requireThat(!args.meetingId || existing,'Unknown meeting; omit meetingId to create');
  requireThat(!existing || args.expectedRevision===existing.revision,'Stale meeting revision; read before updating');
  const authority=choice(input.authority ?? 'local',['local','crm'],'authority');
  const metadata=authority==='local'?meetingMetadata(input.metadata):null;
  let crm=null;
  if(authority==='crm') {
    requireThat(input.metadata == null,'CRM owns metadata; supply pointers, not a duplicate local record');
    object(input.crm,'CRM reference');
    crm={provider:text(input.crm.provider,'CRM provider'),activityId:text(input.crm.activityId,'CRM activity ID'),
      activityUrl:safeMeetingUrl(input.crm.activityUrl),customerId:optionalText(input.crm.customerId,'CRM customer ID'),customerUrl:safeMeetingUrl(input.crm.customerUrl)};
    requireThat(crm.activityUrl,'CRM activity URL required');
  }
  const sourceKey=text(input.sourceKey,'Stable source key').trim();
  requireThat(!existing || existing.sourceKey===sourceKey,'Meeting source key cannot change');
  requireThat(!all.some(m=>m.id!==existing?.id && (m.sourceKey===sourceKey || crm && m.crm?.provider===crm.provider && m.crm.activityId===crm.activityId)),
    'Meeting already registered; update the existing record');
  const intent=choice(args.intent ?? (existing && input.stepId===undefined ? 'metadata' : 'analysis'),
    ['analysis','metadata'],'meeting save intent');
  let result;
  if(intent==='metadata') {
    requireThat(existing,'Metadata corrections require an existing meeting');
    if(!isDeepStrictEqual(existing.analysis,input.analysis)){
      const submitted=existing.analysis.coverageChecked
        ? analysis(input.analysis,org,workflow,false) : summaryAnalysis(input.analysis);
      requireThat(isDeepStrictEqual(existing.analysis,submitted),'Metadata corrections cannot create or change analysis');
    }
    result=existing.analysis;
  } else {
    requireThat(workflow.mode!=='disabled','Enable the meeting workflow before saving analysis');
    requireThat(workflow.mode!=='summary-only' || !existing?.analysis.findings.length,
      'Enable tracking before revising a categorized analysis');
    result=workflow.mode==='tracking' ? analysis(input.analysis,org,workflow,true) : summaryAnalysis(input.analysis);
  }
  let taskId=existing?.taskId ?? null, stepId=existing?.stepId ?? null;
  let contributorId=existing?.contributorId ?? null;
  if(intent==='analysis') {
    requireThat(input.taskId && input.stepId && input.contributorId,'Analysis requires its approved task, step and contributor');
    taskId=key(input.taskId,'task ID');
    const task=data.load(['work',taskId,'task.json']);
    const step=task.steps.find(s=>s.id===input.stepId);
    requireThat(task.id===taskId && task.planApprovedAt && task.status==='in-progress' &&
      step?.kind==='work' && step.playbookId &&
      (step.status!=='done' || existing?.taskId===taskId && existing.stepId===step.id && step.produced.length>0) &&
      !task.steps.some(s=>s.status==='done' && s.dependsOn.includes(step.id)) &&
      step.contributorId===input.contributorId && org.hires.some(h=>h.id===input.contributorId && !h.retiredAt) &&
      step.dependsOn.every(dep=>task.steps.some(s=>s.id===dep && s.status==='done')),
      'Choose the active assigned persona work step with finished dependencies');
    requireThat(Array.isArray(step.inputs) && step.inputs.includes(sourceKey),
      'Meeting source key must match an input on the approved step');
    stepId=step.id; contributorId=step.contributorId;
  } else {
    requireThat([['taskId',taskId],['stepId',stepId],['contributorId',contributorId]].every(
      ([k,v])=>input[k]===undefined || input[k]===v),'Metadata corrections cannot reattribute analysis');
  }
  const updated={id:existing?.id ?? id('meeting'),revision:(existing?.revision ?? 0)+1,authority,sourceKey,metadata,crm,taskId,
    ...(existing?.repair ? {repair:existing.repair} : {}),
    analysisRevision:intent==='analysis'?(existing?.revision ?? 0)+1:existing.analysisRevision ?? existing.revision,
    stepId,contributorId,analysis:result,history:existing?[...(existing.history ?? []),{revision:existing.revision,analysis:existing.analysis,updatedAt:existing.updatedAt,
      taskId:existing.taskId ?? null,stepId:existing.stepId ?? null,contributorId:existing.contributorId ?? null}]:[],updatedAt:new Date().toISOString()};
  stampRecord(updated,existing,updated.updatedAt,existing ? meetingEvidence(existing) : undefined);
  const next=all.filter(m=>m.id!==updated.id).concat(updated);
  invalidateActionIndexes(data,workflow);
  data.write(file,json({schemaVersion:1,meetings:next}));
  if(workflow.mode==='tracking')writeActionIndexes(data,workflow,next);
  return {meetingId:updated.id,revision:updated.revision,recordMetadata:updated.recordMetadata,saved:file.join('/')};
}
// Connector-supplied metadata is rendered only into the derived snapshot, never into the source records.
export function meetingSnapshot(meetings, snapshots=[]) {
  requireThat(Array.isArray(snapshots),'crmSnapshots must be an array');
  const seen=new Set();
  for(const s of snapshots) {
    object(s,'CRM snapshot'); requireThat(!seen.has(s.meetingId),'Duplicate CRM snapshot');seen.add(s.meetingId);
    const m=meetings.find(m=>m.id===s.meetingId);
    requireThat(m?.authority==='crm' && m.crm.provider===s.provider && m.crm.activityId===s.activityId,'CRM snapshot does not match a registered activity');
    requireThat(typeof s.fetchedAt==='string' && !Number.isNaN(Date.parse(s.fetchedAt)),'CRM snapshot needs fetchedAt');
    meetingMetadata(s.metadata);
  }
  return meetings.map(m=>{const s=snapshots.find(s=>s.meetingId===m.id);return {...m,metadata:m.metadata ?? (s?meetingMetadata(s.metadata):null),fetchedAt:s?.fetchedAt ?? null};});
}
