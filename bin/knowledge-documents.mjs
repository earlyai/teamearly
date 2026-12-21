import {digest,json,requireThat} from './store.mjs';
import {nextRecordMetadata} from './record-metadata.mjs';
import {departmentTopicInventory,departmentTopicGroup} from './department-topics.mjs';

const hashPattern = /^[a-f0-9]{64}$/;
const basePath = department => department ? ['knowledge','teams',department] : ['knowledge'];

// The manifest is the commit point. Category versions are immutable, so a reader
// holding an older index continues to see a complete, consistent snapshot.
export function readKnowledgeIndex(data, department) {
  const raw = data.read([...basePath(department),'index.json'],true);
  if (raw === undefined) return undefined;
  let index;
  try { index = JSON.parse(raw); } catch { throw new Error('Invalid knowledge index: '+(department ?? 'company')); }
  requireThat(index?.format === 'early-teams-knowledge-index' && index.department === (department ?? null) &&
    hashPattern.test(index.sha256) && Array.isArray(index.documents) && Array.isArray(index.topics),
  'Invalid knowledge index: '+(department ?? 'company'));
  const ids = new Set();
  for (const doc of index.documents) {
    requireThat(hashPattern.test(doc.id) && hashPattern.test(doc.sha256) && typeof doc.title === 'string' &&
      typeof doc.summary === 'string' && doc.summary.length <= 120 && Array.isArray(doc.headings) &&
      doc.headings.every(heading=>typeof heading === 'string') && Array.isArray(doc.headingLevels) &&
      doc.headingLevels.length === doc.headings.length && doc.headingLevels.every(level=>Number.isInteger(level) && level>=1 && level<=6) &&
      doc.ref === [...basePath(department),'categories',doc.id+'.md'].join('/') && !ids.has(doc.id), 'Invalid knowledge category');
    ids.add(doc.id);
  }
  return index;
}

function categoryFile(department, doc) {
  return [...basePath(department),'categories',doc.id,doc.sha256+'.md'];
}

export function readKnowledgeDocument(data, department, index, id) {
  const doc = index.documents.find(doc=>doc.id === id);
  requireThat(doc,'Unknown department category; read the index again');
  const content = data.read(categoryFile(department,doc));
  requireThat(digest(content) === doc.sha256,'Knowledge category changed outside the plugin: '+doc.ref);
  return content;
}

// Ignore headings inside fenced examples. Keep all original bytes, including
// preamble and whitespace, so reviewed edits and backend hashes remain exact.
function chunks(content) {
  const headings = [];
  let offset = 0, fence;
  for (const line of content.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
    const marker = /^ {0,3}(`{3,}|~{3,})(.*)/.exec(line);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = undefined;
    } else if (marker) fence = marker[1];
    else {
      const heading = /^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*\r?$/.exec(line.replace(/\n$/,''));
      if (heading) headings.push({offset,level:heading[1].length,title:heading[2].replace(/[ \t]+#+$/,'').trim()});
    }
    offset += line.length;
  }
  const starts = headings.filter(h=>h.level === 2);
  if (!starts.length || starts[0].offset > 0) starts.unshift({offset:0,title:'Overview',preamble:true});
  const occurrences = new Map();
  return starts.map((start,i)=>{
    const end = starts[i+1]?.offset ?? content.length;
    const identity = (start.preamble ? 'preamble:' : 'category:')+start.title.toLowerCase();
    const occurrence = (occurrences.get(identity) ?? 0)+1;
    occurrences.set(identity,occurrence);
    // Preserve existing IDs for the first occurrence; distinguish repeated legacy
    // headings deterministically without rewriting their text or refusing imports.
    const id = digest(identity+(occurrence===1 ? '' : '\0occurrence:'+occurrence));
    return {id,title:start.title,content:content.slice(start.offset,end),
      headings:headings.filter(h=>h.offset >= start.offset && h.offset < end).map(h=>h.title),
      headingLevels:headings.filter(h=>h.offset >= start.offset && h.offset < end).map(h=>h.level)};
  });
}

export const knowledgeCategoryTitles = content => chunks(content).map(chunk=>chunk.title);

/**
 * The single-file brief (`brief.md`, or the company's `context.md`) left beside an index:
 * {ref, content, matches, newer}, or undefined. `matches` says whether its text is the indexed
 * brief's. `newer` says the brief's save record (its .metadata.json) names this text as its latest
 * save: an older build, which writes only the single file, saved it after the brief moved to
 * categories. Otherwise it is text from before the split, which the indexed brief already replaced.
 */
export function briefLeftover(data, department, index = readKnowledgeIndex(data,department)) {
  if (!index) return undefined;
  const parts = [...basePath(department),department ? 'brief.md' : 'context.md'];
  const content = data.read(parts,true);
  if (content === undefined) return undefined;
  const sha256 = digest(content), matches = sha256 === index.sha256;
  let newer = false;
  if (!matches) {
    try {
      const saved = JSON.parse(data.read([...parts.slice(0,-1),parts.at(-1).replace(/\.md$/,'.metadata.json')],true) ?? 'null');
      newer = [saved?.pending,saved?.current].some(entry=>entry?.sha256 === sha256);
    } catch { /* An unreadable record names no save. */ }
  }
  return {ref:parts.join('/'),content,matches,newer};
}

export const leftoverMessage = leftover => 'An older TeamEarly build saved '+leftover.ref+
  ' after this brief moved to categories, and its text differs. Preview migrate-context to review it before reading or saving the brief.';

/**
 * Reads and writes the brief through its index and categories. A differing leftover single file
 * (see briefLeftover) stops a read, so an edit an older build saved is never silently dropped, unless
 * `allowLeftover` (migrate-context, which shows and resolves it).
 */
export function knowledgeDocumentStore(data, department, topicsFor = ()=>[], {allowLeftover = false} = {}) {
  const brief = [...basePath(department),department ? 'brief.md' : 'context.md'].join('/');
  return {...data,
    leftover: () => briefLeftover(data,department),
    read(parts,...args) {
      if (parts.join('/') !== brief) return data.read(parts,...args);
      const index = readKnowledgeIndex(data,department);
      if (!index) return data.read(parts,...args); // Explicit legacy full read only.
      const leftover = allowLeftover ? undefined : briefLeftover(data,department,index);
      requireThat(!leftover?.newer,leftover && leftoverMessage(leftover));
      const content = index.documents.map(doc=>readKnowledgeDocument(data,department,index,doc.id)).join('');
      requireThat(digest(content) === index.sha256,'Knowledge index content mismatch');
      return content;
    },
    write(parts,content) {
      if (parts.join('/') !== brief) return data.write(parts,content);
      const previous = readKnowledgeIndex(data,department);
      const topics = topicsFor(content);
      const documents = chunks(content).map(chunk=>{
        const sha256 = digest(chunk.content);
        const old = previous?.documents.find(doc=>doc.id === chunk.id);
        const topic = topicsFor(chunk.content).find(topic=>topic.title.toLowerCase() === chunk.title.toLowerCase());
        const doc = {id:chunk.id,title:chunk.title,sha256,headings:chunk.headings,headingLevels:chunk.headingLevels,
          summary:(topic?.summary ?? chunk.content.split(/\r?\n/).find(line=>line.trim() && !/^\s*(?:#|Status:|<!--)/.test(line)) ?? '').slice(0,120),status:topic?.status ?? 'Status not recorded',
          ref:[...basePath(department),'categories',chunk.id+'.md'].join('/'),
          recordMetadata:old?.sha256 === sha256 ? old.recordMetadata : nextRecordMetadata(old)};
        const file = categoryFile(department,doc);
        const existing = data.read(file,true);
        // Publish atomically. An orphan left by an interrupted earlier attempt can
        // be restored from this reviewed content, whose hash defines the filename.
        // Never replace a corrupted version referenced by the current snapshot.
        if (existing !== chunk.content) {
          requireThat(!previous?.documents.some(item=>item.id===doc.id && item.sha256===doc.sha256),
            'Knowledge category version is corrupted: '+doc.ref);
          data.write(file,chunk.content);
        }
        return doc;
      });
      data.write([...basePath(department),'index.json'],json({format:'early-teams-knowledge-index',
        department:department ?? null,sha256:digest(content),recordMetadata:nextRecordMetadata(previous),topics,documents}));
    }
  };
}

export function knowledgeIndexOverview(data,department) {
  const index = readKnowledgeIndex(data,department);
  if (!index) {
    const requiresIndex = Boolean(data.isFile?.([...basePath(department),department ? 'brief.md' : 'context.md']));
    return {overview:true,exists:false,requiresIndex,topics:department && !requiresIndex ? departmentTopicInventory([],department) : [],documents:[],
      message:requiresIndex ? 'Legacy context exists. Preview migrate-context to create its index.' : 'No context yet. Ready to onboard.'};
  }
  // Only whether a leftover exists: the overview never opens the brief's text.
  const leftover = [...basePath(department),department ? 'brief.md' : 'context.md'];
  return {overview:true,exists:true,recordMetadata:index.recordMetadata,sha256:index.sha256,
    ...(data.isFile?.(leftover) ? {leftover:{ref:leftover.join('/')},
      message:'An older TeamEarly build left '+leftover.join('/')+' beside this brief\'s categories. Preview migrate-context to review it; a full read stops while it holds a later save.'} : {}),
    topics:(department ? departmentTopicInventory(index.topics,department,index.documents.map(doc=>doc.title)) : index.topics)
      .map(({title,status,summary,group})=>({title,status,...(department?{group}:{}),...(typeof summary==='string'?{summary:summary.slice(0,120)}:{})})),
    documents:index.documents.map(({id,title,summary,status,ref,recordMetadata})=>
      ({id,title,summary,status,ref,recordMetadata,...(department?{group:departmentTopicGroup(title,department)}:{})}))};
}
