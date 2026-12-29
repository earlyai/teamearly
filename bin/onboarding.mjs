import { selectDepartmentSections } from './knowledge-selection.mjs';
import { authorshipOf, nextRecordMetadata } from './record-metadata.mjs';
import {knowledgeDocumentStore,knowledgeIndexOverview,readKnowledgeIndex,readKnowledgeDocument,knowledgeCategoryTitles,briefLeftover} from './knowledge-documents.mjs';
import { departmentContextStore, departmentStorage } from './department-knowledge.mjs';
import { departmentBriefPath } from './organization.mjs';
import {departmentTopicDefinitions,departmentTopicGroup,departmentTopicInventory,departmentTopicRequired} from './department-topics.mjs';
import { disk as fs, inMemory } from './memory.mjs';
import { join } from 'node:path';
import { digest, json, key, localLockPath, requireThat, text } from './store.mjs';
import { BRIEF_MAX_BYTES, briefProblem, refuse } from './early-limits.mjs';

const companyTopics = [
  ['Company and product', 'What does the company do today, and what is still planned?', ['Product']],
  ['Problem and alternatives', 'What problem do customers face, and how do they solve it today?', []],
  ['Market and audiences', 'Who is the initial market, buyer, champion, and daily user?', ['Audience']],
  ['Positioning and narrative', 'How do we describe the category and what makes our approach different?', []],
  ['Value pillars and proof', 'Which customer outcomes can we support with evidence or examples?', []],
  ['Voice and claim boundaries', 'What wording is approved, and what should we avoid claiming publicly?', []],
  ['Sources and open gaps', 'Which sources support the brief, and what needs verification?', []]
];

export function departmentTopicTitles(functionKey) {
  return departmentTopicDefinitions(functionKey).map(topic=>topic.title);
}

function briefSections(content) {
  const sections = [];
  let section, fence;
  for (const line of content.split(/\r?\n/)) {
    const marker = line.match(/^\s*(`{3,}|~{3,})/);
    if (marker) {
      if (!fence) fence = marker[1];
      else if (marker[1].startsWith(fence)) fence = undefined;
      continue;
    }
    if (fence) continue;
    const heading = line.match(/^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*$/);
    if (heading) {
      heading[2]=heading[2].replace(/[ \t]+#+[ \t]*$/,'');
      const level = heading[1].length;
      while (section && section.level >= level) section = section.parent;
      section = { level, title: heading[2].trim().toLowerCase(), displayTitle:heading[2].trim(), parent: section, lines: [] };
      sections.push(section);
    } else if (line.trim()) {
      for (let ancestor = section; ancestor; ancestor = ancestor.parent) ancestor.lines.push(line.trim());
    }
  }

  return sections;
}

export function companyTopicStatus(content = '') {
  const sections = briefSections(content);
  return companyTopics.map(([title, question, aliases]) => {
    const canonical = title.toLowerCase();
    const matches = sections.filter(s => s.title === canonical || aliases.some(a => a.toLowerCase() === s.title));
    const lines = matches.flatMap(s => s.lines);
    const classify = line => {
      const normalized = line.replace(/^[-*]\s+/, '').replace(/[*_`]/g, '').trim();
      const marker = normalized.match(/^(?:(.+?):\s*)?(unknown|not recorded|tbd|n\/a)[.!]?$/i);
      if (!marker) return /^status\s*:/i.test(normalized) ? 'metadata' : 'content';
      if (marker[1] && !/^status$/i.test(marker[1])) return 'field gap';
      return /^unknown[.!]?$/i.test(marker[2]) ? 'unknown' : 'empty';
    };
    const kinds = new Set(lines.map(classify).filter(kind => kind !== 'metadata'));
    let status = 'Not recorded';
    // An older brief may contain the answer under a different heading or in prose.
    if (!matches.length && content.trim()) status = 'Needs review';
    else if (matches.length > 1 || matches.some(s => s.title !== canonical) || kinds.has('field gap') ||
      (kinds.has('content') && kinds.size > 1) || (kinds.has('unknown') && kinds.has('empty'))) status = 'Needs review';
    else if (kinds.has('content')) status = 'In brief';
    else if (kinds.has('unknown')) status = 'Unknown';
    return {title, question, status};
  });
}

function topicText(line) {
  return line.replace(/^\s*(?:[-+*]|\d+[.)])\s+/, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_`]/g, '').trim();
}

export function departmentTopicStatus(content = '', functionKey) {
  const sections = briefSections(content).filter(section => section.level === 2 && section.title !== 'contents');
  const titles = [];
  for (const section of sections) {
    if (!titles.some(title => title.toLowerCase() === section.title)) titles.push(section.displayTitle);
  }
  return departmentTopicInventory(titles.map(title => {
    const lines = sections.filter(section => section.title === title.toLowerCase())
      .flatMap(section => section.lines.map(topicText));
    const needsConfirmation = lines.some(line => /^status:\s*(?:needs confirmation|partial)(?:[.!:]?(?:\s|$))/i.test(line));
    const first = lines.find(line => line && !/^(?:status:|(?:empty|unknown|not recorded|tbd|n\/a)[.!]?$)/i.test(line));
    const summary = first && first.length > 120 ? first.slice(0,119).trimEnd() + '…' : first ?? '';
    return {title, status:needsConfirmation ? 'Needs confirmation' : summary ? 'Ready' : 'Empty', summary};
  }),functionKey);
}

export function companyKnowledgeTopics(content='') {
  const names=briefSections(content).filter(section=>section.level===2).map(section=>section.title);
  const actual=departmentTopicStatus(content).filter(topic=>names.includes(topic.title.toLowerCase()));
  const used=new Set(),topics=[];
  for(const [title,,aliases] of companyTopics) {
    const matches=actual.filter(topic=>[title,...aliases].some(name=>name.toLowerCase()===topic.title.toLowerCase()));
    if(!matches.length) topics.push({title,status:'Empty',summary:''});
    for(const topic of matches){topics.push(topic);used.add(topic);}
  }
  const preamble=selectDepartmentSections(content,null)[0].content.replace(/^# .+$/gm,'').trim();
  return [...(preamble ? [{title:'Overview',status:'Ready',summary:'',overview:true}] : []),...topics,...actual.filter(topic=>!used.has(topic))];
}

const contentsStart = '<!-- early-teams:department-contents -->';
const contentsEnd = '<!-- /early-teams:department-contents -->';

function withoutDepartmentContents(content) {
  const start = content.indexOf(contentsStart);
  if (start >= 0) {
    const end = content.indexOf(contentsEnd, start);
    requireThat(start === content.lastIndexOf(contentsStart) && end >= start, 'Invalid generated department contents');
    content = content.slice(0,start) + content.slice(end + contentsEnd.length).replace(/^\n*/, '');
  }
  return content;
}

export function departmentContents(content, functionKey) {
  content = withoutDepartmentContents(content);
  const clean = value => value.replaceAll('|','\\|').replace(/[\r\n]/g,' ');
  const topics = departmentTopicStatus(content, functionKey);
  const rows = topics.map(topic => '| '+[topic.title,topic.summary || 'Context to collect',topic.status].map(clean).join(' | ')+' |');
  return contentsStart+'\n## Contents\n\n| Section | Context | Status |\n| --- | --- | --- |\n'+rows.join('\n')+
    '\n'+contentsEnd+'\n\n'+content.trimStart();
}

// No brief yet, Partial (saved, but a required topic is Empty or Needs confirmation) or Complete.
// "Other" is never required.
export function departmentBriefStatus(content = '', functionKey) {
  if (!content.trim()) return 'No brief yet';
  return departmentTopicStatus(content, functionKey).filter(topic => departmentTopicRequired(topic.title, functionKey))
    .every(topic => topic.status === 'Ready') ? 'Complete' : 'Partial';
}

const topicName = title => title.replace(/[*_`]/g,'').trim().toLowerCase();

/**
 * The brief's category index as Early keeps it beside the brief's text, {sha256 (of the brief it
 * indexes), categories}, or null for a brief without an index. One entry per category document, in
 * order (their texts make up the brief exactly), then one entry with no text per topic that has no
 * document. For a department, `required` marks exactly
 * the topics department-roster's Complete rule reads (each with that topic's status; never "Other"), so Early works
 * out the same "Complete" or "Partial" with no department-specific code. The company brief has no
 * such rule, so none of its entries is required. One-line fields are trimmed, as Early keeps them.
 */
export function briefCategories(data, department) {
  const index = readKnowledgeIndex(data,department);
  if (!index) return null;
  const overview = knowledgeIndexOverview(data,department);
  const topics = overview.topics.map(topic=>({...topic,used:false}));
  const aliases = department ? () => [] : title => companyTopics.find(([name])=>name === title)?.[2] ?? [];
  const keys = new Set();
  const categories = index.documents.map(doc=>{
    const text = readKnowledgeDocument(data,department,index,doc.id);
    const topic = topics.find(topic=>!topic.used && [topic.title,...aliases(topic.title)].some(name=>topicName(name) === topicName(doc.title)));
    if (topic) topic.used = true;
    keys.add(doc.id);
    const bytes = Buffer.byteLength(text,'utf8');
    return {key:doc.id,title:doc.title.trim(),summary:doc.summary.trim(),status:(department && topic ? topic.status : doc.status).trim(),
      group:department ? departmentTopicGroup(doc.title,department) : null,required:Boolean(department && topic && departmentTopicRequired(topic.title,department)),
      // Early takes a whole number from 1; anything else (a hand-edited index) is sent as not recorded.
      revision:Number.isSafeInteger(doc.recordMetadata?.revision) && doc.recordMetadata.revision >= 1 ? doc.recordMetadata.revision : null,
      bytes,sha256:bytes ? digest(text) : null};
  });
  for (const topic of topics.filter(topic=>!topic.used)) {
    let key = digest('category:'+topic.title.toLowerCase());
    // A clash (a document already uses this key, or two topics share a title) takes the next free key.
    for (let n = 0; keys.has(key); n += 1) key = digest('topic:'+topic.title.toLowerCase()+(n ? ':'+n : ''));
    keys.add(key);
    categories.push({key,title:topic.title.trim(),summary:typeof topic.summary === 'string' ? topic.summary.trim() : '',status:topic.status.trim(),
      group:department ? topic.group : null,required:Boolean(department) && departmentTopicRequired(topic.title,department),revision:null,bytes:0,sha256:null});
  }
  return {sha256:index.sha256,categories};
}

// Indexed category documents are canonical; explicit legacy reads remain supported.
/**
 * `by` is the person (workspace ID) a saved edit is made by, as the command names them; it is recorded
 * in the brief's record metadata. Bringing in Early's version records no one.
 */
export function onboard(command, args, data, company, org, by) {
  const importing = command === 'import-context' || command === 'save-import-context';
  const migrating = ['migrate-context','save-migrate-context'].includes(command);
  const fields = migrating ? ['scope','functionKey','reviewToken'] : importing ? ['scope','functionKey','content','earlyRevision','sha256','reviewToken']
    : command === 'mark-context-synced' ? ['scope','functionKey','earlyRevision','sha256','earlySha256']
    : ['scope','functionKey', ...(command === 'read-context' ? ['overview','full','categories'] : ['edits']),
      ...(command === 'save-context' ? ['reviewToken'] : [])];
  requireThat(Object.keys(args).every(k => fields.includes(k)), 'Unknown onboarding field; check the scope and request');
  requireThat(['company','department'].includes(args.scope), 'Specify company or department scope');
  if (args.overview !== undefined) requireThat(typeof args.overview === 'boolean', 'overview must be a boolean');
  if (args.full !== undefined) requireThat(typeof args.full === 'boolean', 'full must be a boolean');
  requireThat(!(args.full && args.overview),'Choose index or full context');
  if (args.categories !== undefined) requireThat(args.categories === true && args.full === true,'categories:true goes with full:true');
  let path = ['knowledge', 'context.md'];
  if (args.scope === 'department') {
    const department = key(args.functionKey, 'department key');
    requireThat(org.teams.some(t => t.functionKey === department), 'Department does not exist: ' + department);
    path = departmentBriefPath(department);
    const storage = departmentStorage(data,company.id,department);
    if (storage.root) requireThat(!importing && command !== 'mark-context-synced',
      'Separate department context is not synchronized with company backend storage');
    data = departmentContextStore(data,company.id,department);
  } else requireThat(!Object.hasOwn(args,'functionKey'), 'Company scope cannot specify a department');
  if (migrating) {
    const existing = readKnowledgeIndex(data,args.functionKey);
    // An indexed brief migrates again only to resolve a single file an older build left beside it.
    if (existing && !briefLeftover(data,args.functionKey,existing)) return {status:'unchanged',migrated:true,sha256:existing.sha256};
  }
  if (command === 'read-context' && args.full !== true) return {destination:[...path.slice(0,-1),'index.json'].join('/'),...knowledgeIndexOverview(data,args.functionKey)};
  // Read the index before the text, whose sha256 must then be the one this index was made for.
  const indexed = command === 'read-context' && args.categories ? briefCategories(data,args.functionKey) : undefined;
  data = knowledgeDocumentStore(data,args.functionKey,content=>args.scope === 'department' ? departmentTopicStatus(content,args.functionKey) : companyTopicStatus(content),
    {allowLeftover:migrating});
  const destination = path.join('/');
  const writes = ['save-migrate-context','save-context','save-import-context','mark-context-synced'].includes(command);
  if (!writes) {
    const result = applyContext(command,args,data,company,path,destination);
    return indexed === undefined ? result : {...result,categories:indexed?.sha256 === result.sha256 ? indexed.categories : null};
  }

  if (inMemory(data.root)) return applyContext(command,args,data,company,path,destination,by);
  // Acquire before reading the brief, including on its first save. A busy or
  // abandoned lock must never be stolen from another writer.
  // The lock lives on this computer, not in the synced workspace; an older build's lock there
  // still blocks.
  const legacy = join(data.root, '.early-onboard-' + digest(destination) + '.lock');
  const lock = localLockPath(legacy);
  try { fs.mkdirSync(lock, {mode:0o700}); }
  catch (error) {
    if (error.code !== 'EEXIST') throw error;
    throw new Error('Brief locked by another save; retry after it finishes: ' + lock);
  }
  try {
    if (fs.existsSync(legacy)) throw new Error('Brief locked by another save; retry after it finishes: ' + legacy);
    return applyContext(command,args,data,company,path,destination,by);
  }
  finally { fs.rmdirSync(lock); }
}

const briefMetadataFormat = 'early-teams-brief-metadata';

function readBriefMetadata(data, path) {
  try {
    const raw = data.read(path,true);
    if (raw === undefined) return {};
    const saved = JSON.parse(raw);
    const validEntry = entry => entry === null || (
      typeof entry?.sha256 === 'string' && /^[a-f0-9]{64}$/.test(entry.sha256) &&
      Number.isSafeInteger(entry.recordMetadata?.revision) && entry.recordMetadata.revision > 0
    );
    if (saved?.format === briefMetadataFormat && saved.schemaVersion === 1 &&
        validEntry(saved.current) && validEntry(saved.pending)) return {saved};
  } catch { /* Preserve unreadable or foreign files and keep the brief accessible. */ }
  return {blocked:true};
}

/** The Early brief revision this workspace's brief last matched: {revision, sha256}, or undefined. */
function earlyLink(saved) {
  const early = saved?.early;
  return early && Number.isSafeInteger(early.revision) && early.revision > 0 &&
    typeof early.sha256 === 'string' && /^[a-f0-9]{64}$/.test(early.sha256) ? early : undefined;
}

function earlyRevisionOf(value) {
  requireThat(Number.isSafeInteger(value) && value > 0, 'earlyRevision must be a positive whole number');
  return value;
}

const briefMetadataPath = path => [...path.slice(0,-1),path.at(-1).replace(/\.md$/,'.metadata.json')];

function matchingBriefMetadata(saved, content) {
  if (content === undefined) return undefined;
  const hash = digest(content);
  return [saved?.pending,saved?.current].find(entry=>entry?.sha256===hash);
}

export function briefRecordMetadata(data,path,content) {
  if (content === undefined) return undefined;
  return matchingBriefMetadata(readBriefMetadata(data,briefMetadataPath(path)).saved,content)?.recordMetadata;
}

function applyContext(command,args,data,company,path,destination,by) {
  const original = data.read(path, true);
  const current = original ?? '';
  const topics = content => args.scope === 'department' ? {topics:departmentTopicStatus(content,args.functionKey)} : {};
  const metadataPath = briefMetadataPath(path);
  const {saved,blocked} = readBriefMetadata(data,metadataPath);
  const matching = matchingBriefMetadata(saved,original);
  // The Early revision this brief last matched; company and department briefs are both kept in step.
  const early = earlyLink(saved);
  const leftover = ['migrate-context','save-migrate-context'].includes(command) ? data.leftover?.() : undefined;
  if (leftover) {
    // The brief is indexed (original is its indexed text); an older build saved the single file after.
    const reviewToken = digest(json([company.id,data.root,destination,current,leftover.content,'leftover']));
    if (command === 'migrate-context') return {status:'preview',leftover:true,destination,matches:leftover.matches,newer:leftover.newer,sha256:digest(current),reviewToken,
      ...(leftover.newer ? {current,proposed:leftover.content,change:'An older TeamEarly build saved this text after the brief moved to categories. Saving makes it the brief\'s next revision and removes the single file'}
        : {change:leftover.matches ? 'Remove the leftover single-file copy; the brief does not change'
          : 'Remove the leftover single file; it holds text from before the brief moved to categories, which the brief already replaced. The brief does not change'})};
    requireThat(args.reviewToken === reviewToken,'Context changed; preview migration again');
    const result = !leftover.newer ? {saved:destination,sha256:digest(current),...(matching ? {recordMetadata:matching.recordMetadata} : {})} : (()=>{
      requireThat(!blocked,'Cannot save the brief because '+metadataPath.join('/')+
        ' is not recognized as TeamEarly brief metadata; the existing files were preserved');
      return writeBrief(data,path,metadataPath,destination,saved,matching,original,leftover.content,early,early,by);
    })();
    try { data.remove(path); } catch (error) { result.cleanupWarning='Brief saved; leftover single file removal failed: '+error.message; }
    return {...result,migrated:true,leftover:true,changed:leftover.newer};
  }
  if (['migrate-context','save-migrate-context'].includes(command)) {
    requireThat(original !== undefined, 'No existing context to migrate');
    requireThat(!blocked,'Repair context metadata before migration');
    const reviewToken = digest(json([company.id,data.root,destination,current,'split-context']));
    if (command === 'migrate-context') return {status:'preview',destination,sha256:digest(current),reviewToken,categories:knowledgeCategoryTitles(current),...topics(current),change:'Split into index and category documents; preserve exact context text'};
    requireThat(args.reviewToken === reviewToken,'Context changed; preview migration again');
    data.write(path,current);
    let cleanupWarning;
    try { data.remove(path); } catch (error) { cleanupWarning='Index saved; legacy brief removal failed: '+error.message; }
    return {saved:destination,migrated:true,sha256:digest(current),recordMetadata:matching?.recordMetadata,
      ...(cleanupWarning ? {cleanupWarning} : {})};
  }
  if (command === 'read-context') return { destination, exists:original !== undefined,
    ...(args.overview ? {overview:true} : {content:current}),
    ...(matching ? {recordMetadata:matching.recordMetadata} : {}), ...topics(current),
    // Creation time and authors of this text, sent beside it to Early, outside its digest.
    ...authorshipOf(matching?.recordMetadata),
    sha256: original === undefined ? null : digest(current), early: early ?? null };
  if (command === 'mark-context-synced') {
    const revision = earlyRevisionOf(args.earlyRevision);
    requireThat(original !== undefined && args.sha256 === digest(current),
      'The brief changed since it was compared; read it and compare again');
    // Early's own hash for that revision must match too, so a brief changed in transit is never marked.
    requireThat(args.earlySha256 === args.sha256, 'Early\'s revision is not the same text as this brief; compare again');
    requireThat(!blocked, 'Cannot record the revision because '+metadataPath.join('/')+
      ' is not recognized as TeamEarly brief metadata; the existing files were preserved');
    if (early?.revision === revision && early.sha256 === args.sha256) return {destination, early, changed:false};
    const linked = {revision, sha256:args.sha256};
    // A brief written before metadata existed gets its journal here, with this content as revision 1.
    const journal = saved ?? {format:briefMetadataFormat,schemaVersion:1,
      current:{sha256:args.sha256,recordMetadata:nextRecordMetadata({})},pending:null};
    if (saved) data.write(metadataPath,json({...journal,early:linked}));
    else data.create(metadataPath,json({...journal,early:linked}));
    return {destination, early:linked, changed:true};
  }
  if (command === 'import-context' || command === 'save-import-context') {
    const revision = earlyRevisionOf(args.earlyRevision);
    requireThat(typeof args.content === 'string' && args.content.trim() !== '', 'Supply the brief content');
    requireThat(args.sha256 === digest(args.content),
      'The brief content does not match Early\'s revision; read it from Early again');
    requireThat(args.content !== current, 'No changes to save');
    const reviewToken = digest(json([company.id, data.root, destination, original ?? null, 'import', revision, args.content]));
    if (command === 'import-context') return {destination, current, proposed:args.content, earlyRevision:revision, reviewToken};
    requireThat(args.reviewToken === reviewToken, 'Preview the current changes and get approval before saving');
    requireThat(!blocked,'Cannot save the brief because '+metadataPath.join('/')+
      ' is not recognized as TeamEarly brief metadata; the existing files were preserved');
    return writeBrief(data,path,metadataPath,destination,saved,matching,original,args.content,
      {revision, sha256:args.sha256}, early);
  }

  requireThat(!blocked,'Cannot save the brief because '+metadataPath.join('/')+
    ' is not recognized as TeamEarly brief metadata; the existing files were preserved');
  requireThat(Array.isArray(args.edits) && args.edits.length, 'Supply the proposed edits');
  let proposed = args.scope === 'department' ? withoutDepartmentContents(current) : current;
  for (const edit of args.edits) {
    requireThat(edit && typeof edit === 'object' && !Array.isArray(edit), 'Invalid edit');
    const deleting = edit.delete === true;
    const fields = deleting ? ['before','delete'] : ['before','after'];
    requireThat(Object.keys(edit).every(k => fields.includes(k)), 'Unknown or conflicting edit fields');
    if (deleting) text(edit.before, 'Exact text to delete');
    const after = deleting ? '' : text(edit.after, 'New text');
    if (edit.before === undefined) {
      proposed += (proposed && !proposed.endsWith('\n\n') ? (proposed.endsWith('\n') ? '\n' : '\n\n') : '') + after;
    } else {
      const before = text(args.scope === 'department' ? withoutDepartmentContents(edit.before) : edit.before, 'Exact previous text');
      const start = proposed.indexOf(before);
      requireThat(start >= 0 && proposed.lastIndexOf(before) === start,
        'Previous text is missing or ambiguous; read the brief and preview again');
      proposed = proposed.slice(0,start) + after + proposed.slice(start + before.length);
    }
  }
  requireThat(proposed !== current, 'No changes to save');
  refuse(briefProblem(proposed) && 'The brief would be over ' + BRIEF_MAX_BYTES.toLocaleString('en-US') + ' bytes');
  const reviewToken = digest(json([company.id, data.root, destination, original ?? null, args.edits, proposed]));
  if (command === 'preview-context') return {destination, edits:args.edits, proposed, reviewToken, ...topics(proposed)};
  requireThat(args.reviewToken === reviewToken, 'Preview the current changes and get approval before saving');
  return writeBrief(data,path,metadataPath,destination,saved,matching,original,proposed,early,early,by);
}

// Writes the Markdown through the metadata journal. `early` is the Early revision the new content
// matches (kept from before on a local edit, which the next sync then compares against). Until the
// Markdown is written the journal keeps `earlyBefore`, so an interrupted import never links the old
// text to the new revision.
function writeBrief(data,path,metadataPath,destination,saved,matching,original,proposed,early,earlyBefore,by) {
  // Prefer the revision matching the Markdown. If a sync changed the bytes,
  // preserve the revision sequence even if a prior write was interrupted.
  const currentEntry = matching ?? saved?.pending ?? saved?.current ?? null;
  const recordMetadata = nextRecordMetadata(currentEntry ?? (original === undefined ? null : {}),undefined,undefined,by);
  const pending = {sha256:digest(proposed),recordMetadata};
  const journal = {format:briefMetadataFormat,schemaVersion:1,current:currentEntry,pending,
    ...(earlyBefore ? {early:earlyBefore} : {})};
  const staged = json(journal);
  if (saved) data.write(metadataPath,staged);
  else data.create(metadataPath,staged);
  try {
    data.write(path,proposed);
  } catch (error) {
    try {
      if (data.read(metadataPath,true) === staged) {
        if (saved) data.write(metadataPath,json(saved));
        else data.remove(metadataPath);
      }
    } catch { /* Readers can still resolve the last saved content from the journal. */ }
    throw error;
  }
  // The saved brief's digest, as read-context shows it: what the user approved, for sending to Early.
  const sha256 = digest(data.read(path));
  try {
    // Settled: replace the journal's `early` (still the link from before the write) with the new one.
    const {early:_staleLink, ...settled} = journal;
    data.write(metadataPath,json({...settled,current:pending,pending:null,...(early ? {early} : {})}));
  } catch {
    // The pending entry still matches the saved Markdown and can be used on retry.
    return {saved:destination,sha256,recordMetadata,metadataPending:true};
  }
  return {saved:destination,sha256,recordMetadata,...(early ? {early} : {})};
}
