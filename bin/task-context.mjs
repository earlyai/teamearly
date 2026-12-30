import {readCompanyFile} from './outcome-connect.mjs';
import {isWithoutFolder,readOutputContext} from './outcome-storage.mjs';
import { requireThat } from './store.mjs';
import { departmentContextStore } from './department-knowledge.mjs';
import {knowledgeDocumentStore,readKnowledgeIndex,readKnowledgeDocument} from './knowledge-documents.mjs';

function selectSection(content, heading) {
  const lines = content.split(/\r?\n/);
  const headings = [];
  let fence;
  for (const [i, line] of lines.entries()) {
    const marker = /^ {0,3}((?:\x60{3,}|~{3,}))(.*)$/.exec(line);
    if (fence) {
      if (marker && marker[1][0] === fence[0] && marker[1].length >= fence.length && !marker[2].trim()) fence = undefined;
      continue;
    }
    if (marker) { fence = marker[1]; continue; }
    const match = /^ {0,3}(#{1,6})[ \t]+(.+)$/.exec(line);
    if (match) headings.push({i, depth:match[1].length, name:match[2].replace(/[ \t]+#+[ \t]*$/, '').trim()});
  }
  const hits = headings.filter(h => h.name === heading);
  requireThat(hits.length === 1, 'Missing or ambiguous context heading: ' + heading);
  const [start] = hits;
  const end = headings.find(h => h.i > start.i && h.depth <= start.depth);
  return lines.slice(start.i, end?.i ?? lines.length).join('\n').trimEnd();
}

/** What a reference to a file in the company folder starts with. */
const COMPANY_FOLDER = 'company-folder';

export function readTaskContext(data, refs = [], companyId) {
  requireThat(Array.isArray(refs), 'Context needed must be a list');
  return refs.map(ref => {
    requireThat(typeof ref === 'string', 'Expected a workspace Markdown path with an optional #Heading');
    const i = ref.indexOf('#');
    const path = i < 0 ? ref : ref.slice(0,i);
    const parts = path.split('/');
    if (parts[0] === COMPANY_FOLDER && path.endsWith('.md')) {
      const content = readCompanyFile(data,parts.slice(1));
      return {ref, content:i < 0 ? content : selectSection(content, ref.slice(i+1))};
    }
    requireThat(['knowledge','outputs'].includes(parts[0]) && parts.length > 1 && path.endsWith('.md'),
      'Use a Markdown document under knowledge/, outputs/ or, for a file in the company folder, '+COMPANY_FOLDER+'/');
    const department = parts[0] === 'knowledge' && parts[1] === 'teams' ? parts[2] : undefined;
    const isBrief = path === 'knowledge/context.md' || (department && parts.length === 4 && parts[3] === 'brief.md');
    const categoryPrefix = parts[0] === 'knowledge' && (department ? parts[3] === 'categories' : parts[1] === 'categories');
    const category = categoryPrefix && parts.length === (department ? 5 : 3);
    const configuredDepartment = department && (isBrief || category) && data.read(['knowledge','teams',department,'storage.json'],true);
    if (configuredDepartment) requireThat(companyId,'Company identity is required to resolve department storage');
    const source = configuredDepartment ? departmentContextStore(data,companyId,department) : data;
    let content;
    if (isBrief || category) {
      const index = readKnowledgeIndex(source,department);
      if (category) {
        requireThat(index,'No knowledge index; migrate the existing context first');
        content = readKnowledgeDocument(source,department,index,parts.at(-1).slice(0,-3));
      } else if (index && i >= 0) {
        const matches = index.documents.filter(doc=>doc.headings.includes(ref.slice(i+1)));
        requireThat(matches.length === 1,'Missing or ambiguous context heading: '+ref.slice(i+1));
        content = readKnowledgeDocument(source,department,index,matches[0].id);
        const selected = matches[0];
        if (selected.headingLevels?.[selected.headings.indexOf(ref.slice(i+1))] === 1) {
          for (const doc of index.documents.slice(index.documents.indexOf(selected)+1)) {
            if (doc.headingLevels?.[0] === 1) break;
            content += readKnowledgeDocument(source,department,index,doc.id);
            if (doc.headingLevels?.includes(1)) break;
          }
        }
      } else content = knowledgeDocumentStore(source,department).read(parts);
    } else {
      requireThat(!categoryPrefix,'Use a category reference from the knowledge index');
      requireThat(parts[0]==='outputs' || !isWithoutFolder(data.load(['company.json'])),
        'Only briefs and their topics are under knowledge/. Brand and other knowledge files are in the company folder: name this one by its path there, '+COMPANY_FOLDER+'/…');
      content = parts[0]==='outputs' ? readOutputContext(data,parts) : source.read(parts);
    }
    return {ref, content:i < 0 ? content : selectSection(content, ref.slice(i+1))};
  });
}
