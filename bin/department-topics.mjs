// Suggested categories classify context; they never constrain a custom document's body.
const shared = [
  ['Remit', []], ['Priorities', ['Goals & priorities']], ['Ways of working', []],
  ['Handoffs', []], ['Tools & integrations', ['Tools & measurement']], ['Reference material', []]
];
const specific = {marketing:[
  'Audience & buying journey', 'Positioning & messaging', 'Brand & voice',
  'Website & content', 'SEO / GEO', 'Channels & campaigns'
]};
const normalized = title => title.replace(/[*_`]/g,'').trim().toLowerCase();

export function departmentTopicDefinitions(functionKey) {
  return [...shared.map(([title,aliases])=>({title,aliases,group:'shared'})),
    ...(Object.hasOwn(specific,functionKey) ? specific[functionKey] : []).map(title=>({title,aliases:[],group:'specific'})),
    {title:'Other',aliases:[],group:'custom',required:false}];
}

// "Other" is a placeholder for context that fits no topic: it is listed with its status, but a
// department brief is Complete without it. Every other topic counts toward Complete.
export function departmentTopicRequired(title,functionKey) {
  return departmentTopicDefinitions(functionKey).find(topic=>
    [topic.title,...topic.aliases].some(name=>normalized(name)===normalized(title)))?.required !== false;
}

export function departmentTopicGroup(title,functionKey) {
  return departmentTopicDefinitions(functionKey).find(topic=>
    [topic.title,...topic.aliases].some(name=>normalized(name)===normalized(title)))?.group ?? 'custom';
}

// Recognize legacy aliases without renaming headings or inventing duplicate gaps.
// If both headings already exist, preserve both rather than silently merging content.
export function departmentTopicInventory(existing,functionKey,documentTitles) {
  const result=[], used=new Set();
  for(const definition of departmentTopicDefinitions(functionKey)) {
    const matches=existing.filter(topic=>[definition.title,...definition.aliases]
      .some(name=>normalized(name)===normalized(topic.title)));
    if(!matches.length) result.push({title:definition.title,status:'Empty',summary:'',group:definition.group});
    const isDocument=topic=>documentTitles?.some(title=>normalized(title)===normalized(topic.title));
    for(const topic of matches) {
      used.add(topic);
      // PR #89 indexes may contain a synthetic empty alias alongside the real
      // document. Remove only that placeholder, never a saved empty document.
      if(documentTitles && matches.some(isDocument) && !isDocument(topic) && topic.status==='Empty' && !topic.summary) continue;
      result.push({...topic,group:definition.group});
    }
  }
  return [...result,...existing.filter(topic=>!used.has(topic)).map(topic=>({...topic,group:'custom'}))];
}
