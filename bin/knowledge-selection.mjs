// Pure function: also serialized into the offline dashboard. Select source text
// before rendering so links and fenced examples cannot change section boundaries.
export function selectDepartmentSections(content,title) {
  const headings=[];
  let offset=0,fence,parent;
  for(const line of content.match(/[^\n]*\n|[^\n]+$/g) ?? []) {
    const marker=/^ {0,3}(`{3,}|~{3,})(.*)/.exec(line);
    if(fence) {
      if(marker && marker[1][0]===fence[0] && marker[1].length>=fence.length && !marker[2].trim()) fence=undefined;
    } else if(marker) fence=marker[1];
    else {
      const heading=/^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*\r?$/.exec(line.replace(/\n$/,''));
      if(heading) {
        const name=heading[2].replace(/[ \t]+#+$/,'').trim(),level=heading[1].length;
        if(level===1) parent=name;
        headings.push({offset,body:offset+line.length,title:name,level,parent});
      }
    }
    offset+=line.length;
  }
  if(title===null) return [{content:content.slice(0,headings.find(h=>h.level===2)?.offset ?? content.length)}];
  return headings.filter(h=>h.level===2 && h.title.toLowerCase()===title.trim().toLowerCase()).map(h=>{
    const end=headings.find(next=>next.offset>h.offset && next.level<=2)?.offset ?? content.length;
    return {parent:h.parent,content:content.slice(h.body,end)};
  });
}
